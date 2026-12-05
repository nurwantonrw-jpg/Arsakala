import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarPlus,
  Download,
  Edit3,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { SubjectRealisticSymbol } from '../components/RealisticIcons';
import { DocStatusLabel } from '../components/StatusText';
import type { CalendarEvent, ScheduleItem } from '../types/app';
import { apiFetch } from '../utils/api';
import { parseSpreadsheetFile } from '../utils/exporters';
import { formatDateId } from '../utils/formatters';
import { calculateEffectiveWeekAnalysis } from '../utils/pekanEfektif';
import { buildSchedulePrintPayload } from '../utils/printBuilders';
import { getSubjectTheme } from '../utils/subjectTheme';

type TabKey = 'kalender' | 'minggu_efektif' | 'jadwal' | 'tugas';

const SCHOOL_ACTIVITY_OPTIONS: Array<{
  id: string;
  name: string;
  category: NonNullable<ScheduleItem['slotCategory']>;
}> = [
  { id: 'act_upacara', name: 'Upacara Bendera', category: 'upacara_pembiasaan' },
  { id: 'act_pembiasaan', name: 'Pembiasaan Pagi', category: 'upacara_pembiasaan' },
  { id: 'act_kokurikuler', name: 'Kokurikuler', category: 'kokurikuler' },
  { id: 'act_tahfidz', name: 'Tahfidz', category: 'tahfidz' },
  { id: 'act_komputer', name: 'Komputer', category: 'ekstra_sekolah' },
  { id: 'act_pramuka', name: 'Pramuka', category: 'ekstra_sekolah' },
  { id: 'act_ishoma', name: 'ISHOMA (Istirahat, Sholat & Makan)', category: 'istirahat' },
];

const DAY_ORDER: Array<ScheduleItem['dayOfWeek']> = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function AdministrasiUmumView() {
  const { workspace, activeSubTab, activeSemester, activeYearId, mutateAndRefresh, user, openPreview } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('kalender');

  useEffect(() => {
    if (['kalender', 'minggu_efektif', 'jadwal', 'tugas'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  // Kalender states
  const calFormRef = useRef<HTMLFormElement | null>(null);
  const [calForm, setCalForm] = useState({
    id: '',
    date: '2026-09-04',
    endDate: '2026-09-04',
    title: '',
    dayType: 'kegiatan_khusus',
    category: 'kegiatan_sekolah',
    sourceOrigin: 'Keputusan Sekolah',
    notes: '',
    isConfirmed: true,
  });

  // Minggu efektif manual adjustment & note
  const [manualAdjWeeks, setManualAdjWeeks] = useState(0);
  const [customEffNote, setCustomEffNote] = useState(
    'Dihitung otomatis dari rentang semester, hari libur, dan jadwal asesmen sekolah. Sesuaikan koreksi bila ada agenda khusus.'
  );
  const [calTemplateBusy, setCalTemplateBusy] = useState(false);

  const activeYear = workspace?.academicYears.find((y) => y.id === activeYearId);
  const activeClass = workspace?.classrooms[0];
  const defaultTeacher = workspace?.teachers[0]?.fullName || 'Wali Kelas V SD Negeri Poncol 3, S.Pd.';

  // Jadwal states (mendukung Tambah & Sunting seperti CP)
  const schedFormRef = useRef<HTMLFormElement | null>(null);
  const [schedViewMode, setSchedViewMode] = useState<'matriks' | 'daftar'>('matriks');
  const [schedTemplateBusy, setSchedTemplateBusy] = useState(false);
  const [schedForm, setSchedForm] = useState<{
    id: string;
    dayOfWeek: ScheduleItem['dayOfWeek'];
    startTime: string;
    endTime: string;
    subjectId: string;
    customSubjectName: string;
    roomName: string;
    teacherName: string;
    exceptionNote: string;
    slotCategory: NonNullable<ScheduleItem['slotCategory']>;
    jpCount: number;
  }>({
    id: '',
    dayOfWeek: 'Senin',
    startTime: '07:35',
    endTime: '08:45',
    subjectId: 'sub_pkn',
    customSubjectName: '',
    roomName: 'Ruang 5A',
    teacherName: defaultTeacher,
    exceptionNote: '',
    slotCategory: 'mapel',
    jpCount: 2,
  });

  useEffect(() => {
    if (!workspace) return;
    setSchedForm((prev) => {
      if (prev.id) return prev;
      const isKnownSub =
        prev.subjectId === 'custom' ||
        workspace.subjects.some((s) => s.id === prev.subjectId) ||
        SCHOOL_ACTIVITY_OPTIONS.some((a) => a.id === prev.subjectId);
      return {
        ...prev,
        roomName: activeClass?.roomName || prev.roomName,
        teacherName: workspace.teachers[0]?.fullName || prev.teacherName,
        subjectId: isKnownSub ? prev.subjectId : workspace.subjects[0]?.id || '',
      };
    });
  }, [workspace, activeClass]);

  // Pembagian tugas states
  const [dutyForm, setDutyForm] = useState({
    title: '',
    category: 'Kegiatan Rutin',
    scheduleText: '',
    description: '',
    documentRef: '',
  });

  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';

  const semesterEvents = useMemo(() => {
    if (!workspace) return [];
    return workspace.calendarEvents.filter((e) => e.semester === activeSemester);
  }, [workspace, activeSemester]);

  const sortedSchedules = useMemo(() => {
    if (!workspace) return [];
    return [...workspace.schedules].sort((a, b) => {
      const dayDiff = DAY_ORDER.indexOf(a.dayOfWeek) - DAY_ORDER.indexOf(b.dayOfWeek);
      if (dayDiff !== 0) return dayDiff;
      return a.startTime.localeCompare(b.startTime);
    });
  }, [workspace]);

  const scheduleConflict = useMemo(() => {
    if (!workspace) return null;
    return workspace.schedules.find(
      (s) =>
        s.id !== schedForm.id &&
        s.dayOfWeek === schedForm.dayOfWeek &&
        ((schedForm.startTime >= s.startTime && schedForm.startTime < s.endTime) ||
          (schedForm.endTime > s.startTime && schedForm.endTime <= s.endTime))
    );
  }, [workspace, schedForm]);

  const effectiveAnalysis = useMemo(() => {
    if (!workspace) return null;
    return calculateEffectiveWeekAnalysis({
      academicYear: activeYear,
      classroom: activeClass,
      semester: activeSemester,
      calendarEvents: workspace.calendarEvents,
      subjects: workspace.subjects,
      annualPlans: workspace.annualPlans,
      semesterPlans: workspace.semesterPlans,
      manualNonEffectiveAdjustment: manualAdjWeeks,
    });
  }, [workspace, activeYear, activeClass, activeSemester, manualAdjWeeks]);

  if (!workspace || !effectiveAnalysis) return null;

  const learningDays = effectiveAnalysis.learningDaysPerWeek;
  const effectiveWeeks = effectiveAnalysis.effectiveWeeks;
  const estimatedEffectiveDays = effectiveAnalysis.estimatedEffectiveDays;

  const resetCalForm = () => {
    setCalForm({
      id: '',
      date: activeSemester === 1 ? '2026-09-04' : '2027-02-15',
      endDate: activeSemester === 1 ? '2026-09-04' : '2027-02-15',
      title: '',
      dayType: 'kegiatan_khusus',
      category: 'kegiatan_sekolah',
      sourceOrigin: 'Keputusan Sekolah',
      notes: '',
      isConfirmed: true,
    });
  };

  const handleLoadMagetanTemplates = async () => {
    const hasSampleDemoEvents = workspace.calendarEvents.some(
      (e) => /^cal_0[1-6]$/.test(e.id) || e.sourceOrigin.includes('Contoh') || e.sourceOrigin.includes('Perlu Verifikasi SKB Resmi')
    );
    const replaceDemoEvents = hasSampleDemoEvents
      ? window.confirm(
          'Ditemukan agenda contoh lama pada kalender. Klik OK untuk menggantinya dengan rujukan resmi Kaldik Provinsi Jawa Timur, Kab. Magetan & SKB 3 Menteri (Semester 1 & 2), atau Cancel untuk hanya menambah agenda yang belum ada.'
        )
      : false;

    setCalTemplateBusy(true);
    try {
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{ ok: boolean; addedCount: number; removedDemoCount: number }>('/api/calendar-events/sync-magetan', {
            method: 'POST',
            body: JSON.stringify({ academicYearId: activeYearId, replaceDemoEvents }),
          }),
        'Kalender Pendidikan resmi Jatim & Kab. Magetan disinkronkan'
      );
      if (res.addedCount === 0 && res.removedDemoCount === 0) {
        await mutateAndRefresh(async () => true, 'Seluruh agenda resmi Kaldik Jatim & Magetan Semester 1–2 sudah lengkap');
      }
    } finally {
      setCalTemplateBusy(false);
    }
  };

  const handleEditCalendarEvent = (ev: CalendarEvent) => {
    setCalForm({
      id: ev.id,
      date: ev.date,
      endDate: ev.endDate || ev.date,
      title: ev.title,
      dayType: ev.dayType,
      category: ev.category,
      sourceOrigin: ev.sourceOrigin,
      notes: ev.notes || '',
      isConfirmed: ev.isConfirmed,
    });
    setTimeout(() => {
      calFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleToggleConfirmEvent = async (ev: CalendarEvent) => {
    await mutateAndRefresh(
      () =>
        apiFetch('/api/calendar-events', {
          method: 'POST',
          body: JSON.stringify({ ...ev, isConfirmed: !ev.isConfirmed }),
        }),
      !ev.isConfirmed ? `Agenda "${ev.title}" ditandai terkonfirmasi SK` : `Status konfirmasi "${ev.title}" diubah ke perlu tinjauan`
    );
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const wasEditing = Boolean(calForm.id);
    await mutateAndRefresh(
      () =>
        apiFetch('/api/calendar-events', {
          method: 'POST',
          body: JSON.stringify({
            ...calForm,
            id: calForm.id || undefined,
            academicYearId: activeYearId,
            semester: activeSemester,
          }),
        }),
      wasEditing ? 'Perubahan agenda kalender tersimpan' : 'Agenda kalender tersimpan (dampak Promes diperiksa)'
    );
    resetCalForm();
  };

  const handleImportCal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const rows = await parseSpreadsheetFile(file);
    for (const r of rows) {
      if (r.date && r.title) {
        await apiFetch('/api/calendar-events', {
          method: 'POST',
          body: JSON.stringify({
            academicYearId: activeYearId,
            semester: activeSemester,
            date: r.date,
            endDate: r.endDate || r.date,
            title: r.title,
            dayType: r.dayType || 'belum_ditentukan',
            category: r.category || 'kegiatan_sekolah',
            sourceOrigin: r.sourceOrigin || 'Impor XLSX/CSV (Perlu Konfirmasi)',
            notes: r.notes || '',
            isConfirmed: false,
          }),
        });
      }
    }
    await mutateAndRefresh(async () => true, `${rows.length} baris kalender diimpor untuk ditinjau`);
    e.target.value = '';
  };

  const resetSchedForm = () => {
    setSchedForm({
      id: '',
      dayOfWeek: 'Senin',
      startTime: '07:35',
      endTime: '08:45',
      subjectId: workspace.subjects[0]?.id || 'sub_pkn',
      customSubjectName: '',
      roomName: activeClass?.roomName || 'Ruang 5A',
      teacherName: defaultTeacher,
      exceptionNote: '',
      slotCategory: 'mapel',
      jpCount: 2,
    });
  };

  const handleEditSchedule = (item: ScheduleItem) => {
    const knownSub = workspace.subjects.some((s) => s.id === item.subjectId);
    const knownAct = SCHOOL_ACTIVITY_OPTIONS.find((a) => a.id === item.subjectId);
    setSchedForm({
      id: item.id,
      dayOfWeek: item.dayOfWeek,
      startTime: item.startTime,
      endTime: item.endTime,
      subjectId: knownSub || knownAct ? item.subjectId : 'custom',
      customSubjectName: knownSub || knownAct ? '' : item.subjectName,
      roomName: item.roomName || activeClass?.roomName || 'Ruang 5A',
      teacherName: item.teacherName || defaultTeacher,
      exceptionNote: item.exceptionNote || '',
      slotCategory: item.slotCategory || knownAct?.category || 'mapel',
      jpCount: typeof item.jpCount === 'number' ? item.jpCount : 2,
    });
    setTimeout(() => {
      schedFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleApplyPoncol3Schedule = async () => {
    if (
      workspace.schedules.length > 0 &&
      !window.confirm(
        'Muat ulang template Jadwal Pelajaran Resmi Kelas V SD Negeri Poncol 3 (Senin–Jumat)? Slot jadwal tahun ajaran ini akan digantikan oleh susunan jadwal resmi.'
      )
    ) {
      return;
    }
    setSchedTemplateBusy(true);
    try {
      await mutateAndRefresh(
        () =>
          apiFetch('/api/schedules/apply-poncol3', {
            method: 'POST',
            body: JSON.stringify({ academicYearId: activeYearId, classroomId: activeClass?.id }),
          }),
        'Jadwal resmi Kelas V SD Negeri Poncol 3 berhasil dimuat'
      );
      resetSchedForm();
    } finally {
      setSchedTemplateBusy(false);
    }
  };

  const handleAddOrUpdateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = workspace.subjects.find((s) => s.id === schedForm.subjectId);
    const act = SCHOOL_ACTIVITY_OPTIONS.find((a) => a.id === schedForm.subjectId);
    const resolvedName =
      sub?.name || act?.name || schedForm.customSubjectName.trim() || 'Kegiatan Kelas';
    const resolvedCategory = act?.category || (sub ? 'mapel' : schedForm.slotCategory);
    const wasEditing = Boolean(schedForm.id);

    await mutateAndRefresh(
      () =>
        apiFetch('/api/schedules', {
          method: 'POST',
          body: JSON.stringify({
            id: schedForm.id || undefined,
            dayOfWeek: schedForm.dayOfWeek,
            startTime: schedForm.startTime,
            endTime: schedForm.endTime,
            subjectId: schedForm.subjectId === 'custom' ? `act_custom_${Date.now()}` : schedForm.subjectId,
            subjectName: resolvedName,
            roomName: schedForm.roomName,
            teacherName: schedForm.teacherName,
            exceptionNote: schedForm.exceptionNote,
            slotCategory: resolvedCategory,
            jpCount: Number(schedForm.jpCount || 0),
            academicYearId: activeYearId,
            classroomId: activeClass?.id,
          }),
        }),
      wasEditing ? 'Perubahan slot jadwal tersimpan' : 'Slot jadwal pelajaran ditambahkan'
    );
    resetSchedForm();
  };

  const handleAddDuty = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/class-duties', {
          method: 'POST',
          body: JSON.stringify({
            ...dutyForm,
            academicYearId: activeYearId,
            classroomId: activeClass?.id,
            isActive: true,
            obligationCategory: 'kebijakan_daerah_sekolah',
          }),
        }),
      'Tugas wali kelas ditambahkan'
    );
    setDutyForm({ title: '', category: 'Kegiatan Rutin', scheduleText: '', description: '', documentRef: '' });
  };

  const handleExportSchedule = () => {
    openPreview(
      buildSchedulePrintPayload({
        workspace,
        activeYearId,
        activeSemester,
        userName: user?.fullName,
      })
    );
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={['Administrasi Umum', 'Kalender & Jadwal']}
        title="Kalender Pendidikan, Minggu Efektif, Jadwal & Pembagian Tugas"
        description="Kalender pendidikan berasal dari kalender resmi daerah dan kebijakan sekolah. Setiap tanggal mencatat sumber data dan memengaruhi pemeriksaan Promes."
        obligation="kebijakan_daerah_sekolah"
      />

      <div className="mb-6 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'kalender', l: 'Kalender Pendidikan' },
          { k: 'minggu_efektif', l: 'Analisis Minggu Efektif' },
          { k: 'jadwal', l: 'Jadwal Pelajaran' },
          { k: 'tugas', l: 'Pembagian Tugas' },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k as TabKey)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.k
                ? 'btn-brand'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {t.l}
          </button>
        ))}
      </div>

      {tab === 'kalender' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Agenda Kalender Semester {activeSemester}</h2>
                <p className="text-xs text-slate-500">
                  Diselaraskan dengan Kaldik Provinsi Jawa Timur, Dinas Dikpora Kab. Magetan &amp; SKB 3 Menteri. Klik <strong>Sunting</strong> untuk menyesuaikan tanggal lokal sekolah.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <button
                    type="button"
                    disabled={calTemplateBusy}
                    onClick={() => void handleLoadMagetanTemplates()}
                    className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                  >
                    <CalendarCheck2 className="h-3.5 w-3.5" />{' '}
                    {calTemplateBusy ? 'Menyinkronkan...' : 'Sinkronkan Kaldik Jatim & Magetan'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    openPreview({
                      docKind: 'Kalender_Pendidikan',
                      bookLabel: 'Buku Kerja 1 · Kalender Pendidikan',
                      title: `Kalender Pendidikan Semester ${activeSemester}`,
                      subtitle: `Kelas ${activeClass?.rombelName || 'V-A'} (${activeSemester === 1 ? 'Ganjil' : 'Genap'})`,
                      schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                      teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                      className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
                      semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
                      yearName: activeYear?.name || '2026/2027',
                      version: 'v1',
                      createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                      preferredOrientation: 'landscape',
                      allowedFormats: ['PDF', 'DOCX', 'XLSX'],
                      sections: [
                        {
                          heading: 'Daftar Agenda Kalender Pendidikan',
                          table: {
                            columns: ['Tanggal', 'Judul Agenda', 'Jenis Hari', 'Sumber Data', 'Catatan'],
                            rows: semesterEvents.map((ev) => [
                              `${formatDateId(ev.date)}${ev.endDate !== ev.date ? ` s.d. ${formatDateId(ev.endDate)}` : ''}`,
                              ev.title,
                              ev.dayType,
                              ev.sourceOrigin,
                              ev.notes || '-',
                            ]),
                          },
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                >
                  <Download className="h-3.5 w-3.5" /> Ekspor Kalender
                </button>
                {canEdit && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700">
                    <Upload className="h-3.5 w-3.5" /> Impor CSV/XLSX
                    <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportCal} className="hidden" />
                  </label>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-4 font-semibold">Tanggal</th>
                    <th className="py-2.5 pr-4 font-semibold">Agenda</th>
                    <th className="py-2.5 pr-4 font-semibold">Jenis Hari</th>
                    <th className="py-2.5 pr-4 font-semibold">Sumber Data</th>
                    <th className="py-2.5 pr-4 font-semibold">Konfirmasi</th>
                    {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {semesterEvents.map((ev) => (
                    <tr key={ev.id} className={calForm.id === ev.id ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''}>
                      <td className="py-3 pr-4 font-mono-tabular text-xs whitespace-nowrap">
                        {formatDateId(ev.date)}
                        {ev.endDate && ev.endDate !== ev.date ? ` – ${formatDateId(ev.endDate)}` : ''}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{ev.title}</div>
                        {ev.notes && <div className="text-xs text-slate-500">{ev.notes}</div>}
                      </td>
                      <td className="py-3 pr-4 text-xs capitalize text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {ev.dayType.replace('_', ' ')}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">{ev.sourceOrigin}</td>
                      <td className="py-3 pr-4">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => void handleToggleConfirmEvent(ev)}
                            title="Klik untuk ubah status konfirmasi SK resmi"
                            className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <DocStatusLabel status={ev.isConfirmed ? 'Siap digunakan' : 'Perlu revisi'} />
                          </button>
                        ) : (
                          <DocStatusLabel status={ev.isConfirmed ? 'Siap digunakan' : 'Perlu revisi'} />
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditCalendarEvent(ev)}
                            className="mr-1.5 inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-brand hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Sunting
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void mutateAndRefresh(
                                () => apiFetch(`/api/calendar-events/${ev.id}`, { method: 'DELETE' }),
                                'Agenda dihapus'
                              )
                            }
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                            aria-label="Hapus agenda"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <form
              ref={calFormRef}
              onSubmit={handleAddEvent}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <CalendarPlus className="h-4 w-4 text-brand" />{' '}
                  {calForm.id ? 'Sunting Agenda Kalender Pendidikan' : 'Tambah Tanggal Kalender'}
                </h3>
                {calForm.id && (
                  <button
                    type="button"
                    onClick={resetCalForm}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <X className="h-3.5 w-3.5" /> Batal Sunting
                  </button>
                )}
              </div>
              {calForm.id && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  Mode Sunting Agenda Aktif: mengubah <strong>{calForm.title}</strong> ({formatDateId(calForm.date)}). Klik{' '}
                  <strong>Simpan Perubahan Agenda</strong> setelah selesai.
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Tanggal Mulai *</label>
                  <input
                    type="date"
                    required
                    value={calForm.date}
                    onChange={(e) => setCalForm({ ...calForm, date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Tanggal Akhir</label>
                  <input
                    type="date"
                    value={calForm.endDate}
                    onChange={(e) => setCalForm({ ...calForm, endDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Jenis Hari</label>
                  <select
                    value={calForm.dayType}
                    onChange={(e) => setCalForm({ ...calForm, dayType: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="efektif">Efektif Belajar</option>
                    <option value="libur">Libur</option>
                    <option value="kegiatan_khusus">Kegiatan Khusus</option>
                    <option value="belum_ditentukan">Belum Ditentukan</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Judul Agenda / Libur *</label>
                  <input
                    type="text"
                    required
                    value={calForm.title}
                    onChange={(e) => setCalForm({ ...calForm, title: e.target.value })}
                    placeholder="mis. Rapat Dewan Guru / Peringatan Hari Guru"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Kategori</label>
                  <select
                    value={calForm.category}
                    onChange={(e) => setCalForm({ ...calForm, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="awal_akhir_semester">Awal / Akhir Semester</option>
                    <option value="libur_nasional">Libur Nasional / Cuti Bersama</option>
                    <option value="libur_sekolah">Libur Khusus / Semester Sekolah</option>
                    <option value="asesmen">Asesmen / Ujian</option>
                    <option value="kegiatan_sekolah">Kegiatan Sekolah</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Sumber / Asal Data *</label>
                  <input
                    type="text"
                    required
                    value={calForm.sourceOrigin}
                    onChange={(e) => setCalForm({ ...calForm, sourceOrigin: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Catatan Pelaksanaan (Opsional)</label>
                  <input
                    type="text"
                    value={calForm.notes}
                    onChange={(e) => setCalForm({ ...calForm, notes: e.target.value })}
                    placeholder="Keterangan tambahan atau rujukan surat edaran"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={calForm.isConfirmed}
                    onChange={(e) => setCalForm({ ...calForm, isConfirmed: e.target.checked })}
                    className="h-4 w-4 rounded"
                  />
                  Tandai sudah terkonfirmasi SK / Edaran Resmi
                </label>
                <div className="flex gap-2">
                  {calForm.id && (
                    <button
                      type="button"
                      onClick={resetCalForm}
                      className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      Batal
                    </button>
                  )}
                  <button type="submit" className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">
                    {calForm.id ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {calForm.id ? 'Simpan Perubahan Agenda' : 'Simpan Tanggal Kalender'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'minggu_efektif' && (
        <div className="space-y-6">
          <div className="ledger-card rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Analisis Pekan Efektif & JP Efektif — Semester {activeSemester}</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Dihitung otomatis dari rentang semester ({formatDateId(effectiveAnalysis.startDate)} –{' '}
                  {formatDateId(effectiveAnalysis.endDate)}) dan agenda libur/asesmen pada Kalender Pendidikan.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openPreview({
                    docKind: 'Analisis_Pekan_Efektif',
                    bookLabel: 'Buku Kerja 1 · Analisis Pekan Efektif',
                    title: `Analisis Pekan Efektif Semester ${activeSemester}`,
                    subtitle: `Kelas ${activeClass?.rombelName || 'V-A'} (${learningDays} Hari Belajar/Minggu)`,
                    schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                    teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                    className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
                    semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
                    yearName: activeYear?.name || '2026/2027',
                    version: 'v1',
                    createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                    preferredOrientation: 'landscape',
                    allowedFormats: ['PDF', 'DOCX', 'XLSX'],
                    sections: [
                      {
                        heading: '1. Ringkasan Pekan Efektif Semester',
                        paragraphs: [
                          `Rentang Semester ${activeSemester}: ${formatDateId(effectiveAnalysis.startDate)} s.d. ${formatDateId(effectiveAnalysis.endDate)}`,
                          `Jumlah Minggu Kalender: ${effectiveAnalysis.totalCalendarWeeks} minggu | Minggu Tidak Efektif: ${effectiveAnalysis.totalNonEffectiveWeeks} minggu (termasuk koreksi guru ${manualAdjWeeks >= 0 ? `+${manualAdjWeeks}` : manualAdjWeeks})`,
                          `Total Pekan Efektif (JPE): ${effectiveWeeks} Pekan | Estimasi Hari Efektif (${learningDays} hari/minggu): ${estimatedEffectiveDays} Hari`,
                          `Catatan Guru: ${customEffNote}`,
                        ],
                      },
                      {
                        heading: '2. Rincian Pekan Efektif per Bulan',
                        table: {
                          columns: ['Bulan', 'Minggu Kalender', 'Minggu Tidak Efektif', 'Pekan Efektif', 'Agenda Terkait'],
                          rows: effectiveAnalysis.monthlyRows.map((m) => [
                            m.monthLabel,
                            String(m.totalWeeks),
                            String(m.nonEffectiveWeeks),
                            String(m.effectiveWeeks),
                            m.relatedEvents.join('; ') || '-',
                          ]),
                        },
                      },
                      {
                        heading: '3. Audit Kecukupan Jam Pelajaran (JP) per Mata Pelajaran',
                        table: {
                          columns: ['Mata Pelajaran', 'JP/Minggu', 'Total JP Efektif', 'Alokasi Prota (JP)', 'Selisih', 'Status'],
                          rows: effectiveAnalysis.subjectAudits.map((a) => [
                            a.subjectName,
                            String(a.weeklyHours),
                            String(a.availableJp),
                            String(a.protaJp),
                            String(a.deltaProtaJp),
                            a.statusLabel,
                          ]),
                        },
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Ekspor Laporan Pekan Efektif
              </button>
            </div>

            {/* Summary KPI Bar */}
            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[11px] font-medium text-slate-500">Minggu Kalender</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-50">
                  {effectiveAnalysis.totalCalendarWeeks}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[11px] font-medium text-slate-500">Minggu Tidak Efektif</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-700 dark:text-amber-400">
                  {effectiveAnalysis.totalNonEffectiveWeeks}
                </div>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-900 dark:bg-blue-950/30">
                <div className="text-[11px] font-semibold text-blue-900 dark:text-blue-300">Pekan Efektif (JPE)</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-blue-900 dark:text-blue-300">
                  {effectiveWeeks} Pekan
                </div>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/30">
                <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">Estimasi Hari Efektif</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-800 dark:text-emerald-300">
                  {estimatedEffectiveDays} Hari
                </div>
              </div>
            </div>

            {/* Rincian per Bulan */}
            <h3 className="mb-2 text-xs font-bold tracking-wide text-slate-700 uppercase dark:text-slate-300">
              Rincian Pekan Efektif per Bulan (Semester {activeSemester})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3 font-semibold">Bulan</th>
                    <th className="py-2 pr-3 text-right font-semibold">Minggu Kalender</th>
                    <th className="py-2 pr-3 text-right font-semibold">Tidak Efektif</th>
                    <th className="py-2 pr-3 text-right font-semibold">Pekan Efektif</th>
                    <th className="py-2 font-semibold">Agenda / Libur Tercatat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {effectiveAnalysis.monthlyRows.map((row) => (
                    <tr key={row.monthKey}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">{row.monthLabel}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{row.totalWeeks}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular text-amber-700 dark:text-amber-400">
                        {row.nonEffectiveWeeks}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular font-bold text-blue-900 dark:text-blue-400">
                        {row.effectiveWeeks}
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-400">
                        {row.relatedEvents.length > 0 ? row.relatedEvents.join('; ') : 'Pembelajaran reguler'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Koreksi Manual Guru */}
            <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-3 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <label className="mb-1 block text-xs font-medium">Koreksi Minggu Tidak Efektif (+/-)</label>
                <input
                  type="number"
                  min={-10}
                  max={10}
                  value={manualAdjWeeks}
                  onChange={(e) => setManualAdjWeeks(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium">Catatan Penyesuaian Guru</label>
                <input
                  type="text"
                  value={customEffNote}
                  onChange={(e) => setCustomEffNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Audit Kecukupan JP Efektif vs Prota/Promes */}
          <div className="ledger-card rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-slate-50">
              Audit Kecukupan Jam Pelajaran (JP) Semester {activeSemester}
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              Membandingkan kapasitas JP Efektif ({effectiveWeeks} pekan × JP/minggu) dengan alokasi Prota dan Promes Kelas V.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3 font-semibold">Mata Pelajaran</th>
                    <th className="py-2 pr-3 text-right font-semibold">JP/Minggu</th>
                    <th className="py-2 pr-3 text-right font-semibold">JP Efektif Tersedia</th>
                    <th className="py-2 pr-3 text-right font-semibold">Alokasi Prota</th>
                    <th className="py-2 pr-3 text-right font-semibold">Alokasi Promes</th>
                    <th className="py-2 text-right font-semibold">Status Kecukupan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {effectiveAnalysis.subjectAudits.map((a) => (
                    <tr key={a.subjectId}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">{a.subjectName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{a.weeklyHours} JP</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular font-semibold">{a.availableJp} JP</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{a.protaJp} JP</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{a.promesJp} JP</td>
                      <td className="py-2.5 text-right">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                            a.statusLabel === 'Melebihi JP Efektif'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : a.statusLabel === 'Sesuai'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {a.statusLabel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'jadwal' && (
        <div className="space-y-6">
          <div className="ledger-card rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Jadwal Pelajaran Kelas {activeClass?.rombelName}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Klik tombol <strong>Sunting</strong> pada baris atau kartu jadwal untuk menyesuaikan jam, mata pelajaran, guru pengampu, atau ruang—seperti metode sunting CP.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() => setSchedViewMode('matriks')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      schedViewMode === 'matriks'
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    Matriks Mingguan
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchedViewMode('daftar')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      schedViewMode === 'daftar'
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    Daftar Slot ({sortedSchedules.length})
                  </button>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={schedTemplateBusy}
                    onClick={() => void handleApplyPoncol3Schedule()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900/30 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100 disabled:opacity-60 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300 whitespace-nowrap"
                  >
                    <CalendarCheck2 className="h-3.5 w-3.5" />{' '}
                    {schedTemplateBusy ? 'Memuat...' : 'Muat Jadwal Resmi SDN Poncol 3'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportSchedule}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" /> Pratinjau & Cetak Jadwal
                </button>
              </div>
            </div>

            {schedViewMode === 'matriks' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
                  {(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'] as const).map((day) => {
                    const daySlots = sortedSchedules.filter((s) => s.dayOfWeek === day);
                    const totalJp = daySlots.reduce(
                      (acc, item) => acc + (typeof item.jpCount === 'number' ? item.jpCount : item.slotCategory === 'istirahat' || item.slotCategory === 'upacara_pembiasaan' ? 0 : 1),
                      0
                    );
                    return (
                      <div
                        key={day}
                        className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 bg-blue-900 px-3.5 py-2.5 text-white rounded-t-xl dark:border-slate-800">
                          <span className="text-xs font-bold tracking-wide uppercase">{day}</span>
                          <span className="font-mono-tabular text-[11px] font-medium text-blue-100">
                            {totalJp} JP
                          </span>
                        </div>
                        <div className="flex-1 space-y-2 p-2.5">
                          {daySlots.length === 0 ? (
                            <p className="py-6 text-center text-xs text-slate-400">Belum ada jadwal</p>
                          ) : (
                            daySlots.map((slot) => {
                              const isActiveEdit = schedForm.id === slot.id;
                              const isBreak = slot.slotCategory === 'istirahat';
                              const isRoutine =
                                slot.slotCategory === 'upacara_pembiasaan' ||
                                slot.slotCategory === 'kokurikuler' ||
                                slot.slotCategory === 'tahfidz' ||
                                slot.slotCategory === 'ekstra_sekolah';
                              const theme = !isBreak && !isRoutine ? getSubjectTheme(slot.subjectId, slot.subjectName) : null;
                              return (
                                <div
                                  key={slot.id}
                                  className={`rounded-lg border p-2.5 transition-colors ${
                                    isActiveEdit
                                      ? 'border-blue-700 bg-blue-50 ring-1 ring-blue-700 dark:border-blue-500 dark:bg-blue-950/40'
                                      : isBreak
                                        ? 'border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/80'
                                        : isRoutine
                                          ? 'border-amber-200/80 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/15'
                                          : `${theme?.cardClass || 'border-slate-200 dark:border-slate-800'} ${theme?.headerTintClass || 'bg-white dark:bg-slate-900'}`
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                    <span className="font-mono-tabular font-semibold">
                                      {slot.startTime}–{slot.endTime}
                                    </span>
                                    {typeof slot.jpCount === 'number' && slot.jpCount > 0 && (
                                      <span className={`font-mono-tabular font-semibold ${theme?.codeTextClass || ''}`}>
                                        {slot.jpCount} JP
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1 flex items-start gap-2">
                                    <SubjectRealisticSymbol
                                      subjectCode={slot.subjectId}
                                      subjectName={slot.subjectName}
                                      className="mt-0.5 h-6 w-6 shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs font-bold leading-snug text-slate-900 dark:text-slate-100">
                                        {slot.subjectName}
                                      </div>
                                      <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                                        {slot.teacherName}
                                      </div>
                                    </div>
                                  </div>
                                  {slot.exceptionNote && (
                                    <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                                      {slot.exceptionNote}
                                    </div>
                                  )}
                                  {canEdit && (
                                    <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                                      <button
                                        type="button"
                                        onClick={() => handleEditSchedule(slot)}
                                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-blue-900 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/50"
                                      >
                                        <Edit3 className="h-3 w-3" /> Sunting
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void mutateAndRefresh(
                                            () => apiFetch(`/api/schedules/${slot.id}`, { method: 'DELETE' }),
                                            'Slot jadwal dihapus'
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:text-red-600"
                                        aria-label={`Hapus ${slot.subjectName}`}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500">
                  Jeda harian: Istirahat pagi 09.55–10.15 · Sholat Dhuhur Senin–Kamis 12.35–13.05 · ISHOMA Jumat 11.25–12.35 (35 menit per JP).
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                      <th className="py-2.5 pr-4 font-semibold">Hari</th>
                      <th className="py-2.5 pr-4 font-semibold">Jam</th>
                      <th className="py-2.5 pr-4 font-semibold">JP</th>
                      <th className="py-2.5 pr-4 font-semibold">Mata Pelajaran / Kegiatan</th>
                      <th className="py-2.5 pr-4 font-semibold">Ruang</th>
                      <th className="py-2.5 pr-4 font-semibold">Guru Pengampu</th>
                      {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sortedSchedules.map((s) => (
                      <tr key={s.id} className={schedForm.id === s.id ? 'bg-blue-50/60 dark:bg-blue-950/20' : ''}>
                        <td className="py-3 pr-4 font-medium">{s.dayOfWeek}</td>
                        <td className="py-3 pr-4 font-mono-tabular text-xs whitespace-nowrap">
                          {s.startTime} – {s.endTime}
                        </td>
                        <td className="py-3 pr-4 font-mono-tabular text-xs">
                          {typeof s.jpCount === 'number' ? (s.jpCount > 0 ? `${s.jpCount} JP` : 'Non-JP') : '-'}
                        </td>
                        <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            <SubjectRealisticSymbol
                              subjectCode={s.subjectId}
                              subjectName={s.subjectName}
                              className="h-6 w-6 shrink-0"
                            />
                            <div>
                              <div>{s.subjectName}</div>
                              {s.exceptionNote && (
                                <div className="text-xs font-normal text-slate-500 dark:text-slate-400">
                                  {s.exceptionNote}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">{s.roomName}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">{s.teacherName}</td>
                        {canEdit && (
                          <td className="py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleEditSchedule(s)}
                              className="mr-1.5 inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-300 dark:hover:bg-blue-950/40"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Sunting
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void mutateAndRefresh(
                                  () => apiFetch(`/api/schedules/${s.id}`, { method: 'DELETE' }),
                                  'Slot jadwal dihapus'
                                )
                              }
                              className="rounded p-1.5 text-slate-400 hover:text-red-600"
                              aria-label="Hapus jadwal"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {canEdit && (
            <form
              ref={schedFormRef}
              onSubmit={handleAddOrUpdateSchedule}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {schedForm.id ? 'Sunting Slot Jadwal Pelajaran' : 'Tambah Slot Jadwal Pelajaran'}
                </h3>
                {schedForm.id && (
                  <button
                    type="button"
                    onClick={resetSchedForm}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <X className="h-3.5 w-3.5" /> Batal Sunting
                  </button>
                )}
              </div>

              {schedForm.id && (
                <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
                  Mode Sunting Aktif: mengubah slot hari <strong>{schedForm.dayOfWeek}</strong> ({schedForm.startTime}–
                  {schedForm.endTime}). Klik <strong>Simpan Perubahan Jadwal</strong> setelah selesai.
                </div>
              )}

              {scheduleConflict && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Peringatan bentrok jam dengan <strong>{scheduleConflict.subjectName}</strong> (
                    {scheduleConflict.startTime}–{scheduleConflict.endTime}). Anda tetap dapat menyimpan pengecualian
                    dengan mengisi catatan.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Hari</label>
                  <select
                    value={schedForm.dayOfWeek}
                    onChange={(e) =>
                      setSchedForm({ ...schedForm, dayOfWeek: e.target.value as ScheduleItem['dayOfWeek'] })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {DAY_ORDER.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Jam Mulai &amp; Selesai</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      required
                      value={schedForm.startTime}
                      onChange={(e) => setSchedForm({ ...schedForm, startTime: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="time"
                      required
                      value={schedForm.endTime}
                      onChange={(e) => setSchedForm({ ...schedForm, endTime: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Jumlah JP (0 untuk Istirahat/Upacara)</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={schedForm.jpCount}
                    onChange={(e) => setSchedForm({ ...schedForm, jpCount: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Mata Pelajaran / Kegiatan</label>
                  <select
                    value={schedForm.subjectId}
                    onChange={(e) => {
                      const val = e.target.value;
                      const pickedSub = workspace.subjects.find((s) => s.id === val);
                      const pickedAct = SCHOOL_ACTIVITY_OPTIONS.find((a) => a.id === val);
                      setSchedForm((prev) => ({
                        ...prev,
                        subjectId: val,
                        slotCategory: pickedAct ? pickedAct.category : 'mapel',
                        teacherName: pickedSub?.teacherName || prev.teacherName,
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <optgroup label="Mata Pelajaran Kelas V">
                      {workspace.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Kegiatan Sekolah & Pembiasaan">
                      {SCHOOL_ACTIVITY_OPTIONS.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.name}
                        </option>
                      ))}
                      <option value="custom">Kegiatan / Mapel Kustom (Ketik Nama)</option>
                    </optgroup>
                  </select>
                </div>
                {schedForm.subjectId === 'custom' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">Nama Kegiatan / Mapel Kustom *</label>
                    <input
                      type="text"
                      required
                      placeholder="mis. Ekstrakurikuler Drumband / BTQ"
                      value={schedForm.customSubjectName}
                      onChange={(e) => setSchedForm({ ...schedForm, customSubjectName: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-medium">Ruang / Lokasi</label>
                  <input
                    type="text"
                    placeholder="Ruang 5A / Halaman Sekolah"
                    value={schedForm.roomName}
                    onChange={(e) => setSchedForm({ ...schedForm, roomName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Guru / Pembimbing</label>
                  <input
                    type="text"
                    placeholder="Guru Pengampu"
                    value={schedForm.teacherName}
                    onChange={(e) => setSchedForm({ ...schedForm, teacherName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className={schedForm.subjectId === 'custom' ? 'md:col-span-3' : 'md:col-span-2'}>
                  <label className="mb-1 block text-xs font-medium">Keterangan Jam / Catatan Pengecualian (Opsional)</label>
                  <input
                    type="text"
                    placeholder="mis. Jam ke-1 s.d. ke-2 (2 JP)"
                    value={schedForm.exceptionNote}
                    onChange={(e) => setSchedForm({ ...schedForm, exceptionNote: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                {schedForm.id && (
                  <button
                    type="button"
                    onClick={resetSchedForm}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  {schedForm.id ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {schedForm.id ? 'Simpan Perubahan Jadwal' : 'Tambah Jadwal'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'tugas' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold">Pembagian Tugas Wali Kelas, Piket & Kegiatan Rutin</h2>
              <button
                type="button"
                onClick={() =>
                  openPreview({
                    docKind: 'Pembagian_Tugas',
                    bookLabel: 'Buku Kerja 1 · Pembagian Tugas',
                    title: 'Pembagian Tugas Wali Kelas, Piket & Kegiatan Rutin',
                    subtitle: `Kelas ${activeClass?.rombelName || 'V-A'} · ${workspace.schools[0]?.name || 'SD Negeri Poncol 3'}`,
                    schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                    teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                    className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
                    semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
                    yearName: activeYear?.name || '2026/2027',
                    version: 'v1',
                    createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                    preferredOrientation: 'landscape',
                    allowedFormats: ['PDF', 'DOCX', 'XLSX'],
                    sections: [
                      {
                        heading: 'Daftar Pembagian Tugas & SK Terkait',
                        table: {
                          columns: ['No', 'Nama Tugas', 'Kategori', 'Jadwal / Rujukan SK', 'Uraian Tugas', 'Status'],
                          rows: workspace.classDuties.map((d, idx) => [
                            String(idx + 1),
                            d.title,
                            d.category,
                            `${d.scheduleText} (${d.documentRef || '-'})`,
                            d.description,
                            d.isActive ? 'Aktif' : 'Diarsipkan',
                          ]),
                        },
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Pratinjau & Cetak Tugas
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {workspace.classDuties.map((d) => (
                <div key={d.id} className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{d.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {d.category} · {d.scheduleText} · {d.documentRef || 'Tanpa nomor SK'}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{d.description}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <DocStatusLabel status={d.isActive ? 'Aktif' : 'Diarsipkan'} />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          void mutateAndRefresh(
                            () =>
                              apiFetch('/api/class-duties', {
                                method: 'POST',
                                body: JSON.stringify({ ...d, isActive: !d.isActive }),
                              }),
                            'Status tugas diperbarui'
                          )
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                      >
                        {d.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {canEdit && (
            <form onSubmit={handleAddDuty} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-sm font-bold">Tambah Catatan Tugas / Tanggung Jawab</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Nama tugas *"
                  value={dutyForm.title}
                  onChange={(e) => setDutyForm({ ...dutyForm, title: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={dutyForm.category}
                  onChange={(e) => setDutyForm({ ...dutyForm, category: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Wali Kelas">Wali Kelas</option>
                  <option value="Piket">Piket</option>
                  <option value="Kegiatan Rutin">Kegiatan Rutin</option>
                  <option value="Tugas Sekolah">Tugas Sekolah</option>
                </select>
                <input
                  type="text"
                  placeholder="Jadwal pelaksanaan"
                  value={dutyForm.scheduleText}
                  onChange={(e) => setDutyForm({ ...dutyForm, scheduleText: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Dokumen pendukung / nomor SK"
                  value={dutyForm.documentRef}
                  onChange={(e) => setDutyForm({ ...dutyForm, documentRef: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Rincian tugas"
                  value={dutyForm.description}
                  onChange={(e) => setDutyForm({ ...dutyForm, description: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  <Plus className="h-4 w-4" /> Simpan Tugas
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
