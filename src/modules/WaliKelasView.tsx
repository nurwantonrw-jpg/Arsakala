import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Edit2, Grid, MessageSquare, Plus, Printer, Save, Shield, Shuffle, Users } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel } from '../components/StatusText';
import type { AttendanceRecord, SeatingLayout, SeatingSeat, Student } from '../types/app';
import { apiFetch } from '../utils/api';
import { formatDateId, formatDateTimeId } from '../utils/formatters';
import { buildMonthlyBlankAttendancePayload } from '../utils/printBuilders';

type TabKey = 'presensi' | 'denah' | 'catatan' | 'portofolio' | 'komunikasi' | 'mutasi' | 'pembiasaan';

function buildGridSeats(
  rows: number,
  cols: number,
  existingSeats?: SeatingSeat[],
  fallbackStudents?: Student[]
): SeatingSeat[] {
  const total = rows * cols * 2;
  const result: SeatingSeat[] = [];
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      for (const side of ['Kiri', 'Kanan'] as const) {
        const idx = result.length;
        const prev = existingSeats?.find((s) => s.seatIndex === idx);
        const studentId = prev ? prev.studentId : fallbackStudents && idx < fallbackStudents.length ? fallbackStudents[idx]!.id : null;
        result.push({
          seatIndex: idx,
          row: r,
          deskCol: c,
          side,
          studentId,
        });
      }
    }
  }
  return result.slice(0, total);
}

const MESSAGE_TEMPLATES = [
  {
    label: 'Apresiasi & Perkembangan Positif',
    text: 'Yth. Bapak/Ibu Wali Murid, kami ingin berbagi kabar baik mengenai perkembangan ananda dalam kegiatan belajar di kelas V-A pekan ini. Terima kasih atas dukungan belajar di rumah.',
  },
  {
    label: 'Undangan Pendampingan Belajar Ringan',
    text: 'Yth. Bapak/Ibu Wali Murid, untuk menguatkan pemahaman materi di kelas V-A, ananda dijadwalkan mengikuti sesi pendampingan belajar ringan bersama guru kelas. Mohon dukungan dan konfirmasinya.',
  },
  {
    label: 'Konfirmasi Kehadiran / Izin',
    text: 'Yth. Bapak/Ibu Wali Murid, kami mengonfirmasi status kehadiran ananda hari ini. Semoga ananda dalam keadaan sehat dan siap kembali mengikuti kegiatan kelas.',
  },
];

export function WaliKelasView() {
  const { workspace, activeSubTab, activeYearId, activeSemester, mutateAndRefresh, user, openPreview } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('presensi');

  // Attendance
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attSession, setAttSession] = useState('Harian');
  const [blankMonth, setBlankMonth] = useState(new Date().toISOString().slice(0, 7));
  const [attEntries, setAttEntries] = useState<Record<string, { status: AttendanceRecord['status']; note: string }>>({});
  const [correctionModal, setCorrectionModal] = useState<{
    record: AttendanceRecord;
    studentName: string;
    newStatus: AttendanceRecord['status'];
    reason: string;
  } | null>(null);

  // Notes
  const [noteForm, setNoteForm] = useState({
    studentId: 'stu_01',
    date: new Date().toISOString().slice(0, 10),
    category: 'Akademik',
    context: '',
    factualObservation: '',
    teacherInterpretation: '',
    teacherAction: '',
    followUp: '',
    isSensitive: false,
    approvedForReport: false,
  });

  // Portfolio
  const [portForm, setPortForm] = useState({
    studentId: 'stu_01',
    subjectId: 'sub_bind',
    tpId: 'tp_bind_01',
    date: new Date().toISOString().slice(0, 10),
    title: '',
    workType: 'Karya Tulis',
    fileOrLink: '',
    studentReflection: '',
    teacherComment: '',
    shareWithParent: true,
    includeInReport: false,
  });

  // Parent Contact
  const [conForm, setConForm] = useState({
    studentId: 'stu_01',
    date: new Date().toISOString().slice(0, 10),
    topic: '',
    factualSummary: MESSAGE_TEMPLATES[0]!.text,
    channel: 'Pesan Resmi Sekolah',
    contactedParty: '',
    followUp: '',
    status: 'perlu_dihubungi',
  });

  // Mutation
  const [mutForm, setMutForm] = useState({
    studentId: 'stu_08',
    changeDate: new Date().toISOString().slice(0, 10),
    newStatus: 'mutasi_keluar' as 'mutasi_keluar' | 'nonaktif' | 'aktif',
    originOrDestinationSchool: '',
    documentNumber: '',
    notes: '',
  });

  // Habit
  const [habForm, setHabForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Literasi',
    activity: '',
    goal: '',
    participants: 'Seluruh murid kelas V-A yang hadir',
    executionNote: '',
    reflection: '',
  });

  // Seating Layout (Denah Kelas)
  const [seatingDraft, setSeatingDraft] = useState<SeatingLayout | null>(null);
  const [selectedSeatIdx, setSelectedSeatIdx] = useState<number | null>(null);

  // WhatsApp Weekly Digest
  const [waDraft, setWaDraft] = useState('');
  const [waCopied, setWaCopied] = useState(false);
  const [waPersonalStuId, setWaPersonalStuId] = useState('');
  const [waPersonalCopied, setWaPersonalCopied] = useState(false);

  useEffect(() => {
    if (['presensi', 'denah', 'catatan', 'portofolio', 'komunikasi', 'mutasi', 'pembiasaan'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  useEffect(() => {
    if (!workspace) return;
    const firstStu = workspace.students[0]?.id || '';
    const firstSub = workspace.subjects[0]?.id || '';
    const firstTp = workspace.learningObjectives[0]?.id || '';
    setNoteForm((p) => ({
      ...p,
      studentId: workspace.students.some((s) => s.id === p.studentId) ? p.studentId : firstStu,
    }));
    setPortForm((p) => ({
      ...p,
      studentId: workspace.students.some((s) => s.id === p.studentId) ? p.studentId : firstStu,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
    }));
    setConForm((p) => ({
      ...p,
      studentId: workspace.students.some((s) => s.id === p.studentId) ? p.studentId : firstStu,
    }));
    setMutForm((p) => ({
      ...p,
      studentId: workspace.students.some((s) => s.id === p.studentId) ? p.studentId : firstStu,
    }));
  }, [workspace, activeYearId]);

  const activeStudents = useMemo(
    () => (workspace?.students || []).filter((s) => s.status === 'aktif'),
    [workspace]
  );

  useEffect(() => {
    const map: Record<string, { status: AttendanceRecord['status']; note: string }> = {};
    for (const s of activeStudents) {
      map[s.id] = { status: 'Hadir', note: '' };
    }
    setAttEntries(map);
  }, [activeStudents]);

  const activeClass = workspace?.classrooms[0];
  const activeSchool = workspace?.schools[0];
  const activeYear = workspace?.academicYears.find((y) => y.id === activeYearId);
  const homeroomTeacher = workspace?.teachers[0];

  useEffect(() => {
    if (!workspace || !activeClass) return;
    const saved = workspace.seatingLayouts.find((l) => l.classroomId === activeClass.id);
    if (saved) {
      setSeatingDraft(saved);
    } else {
      const sorted = [...activeStudents].sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
      setSeatingDraft({
        id: `seat_${activeYearId}_${activeClass.id}`,
        schoolId: activeSchool?.id || 'sch_contoh_01',
        academicYearId: activeYearId,
        classroomId: activeClass.id,
        title: `Denah Tempat Duduk Kelas ${activeClass.rombelName}`,
        deskColumns: 4,
        deskRows: 3,
        teacherDeskPosition: 'depan_kanan',
        seats: buildGridSeats(3, 4, undefined, sorted),
        notes: 'Baris depan diprioritaskan bagi peserta didik yang membutuhkan pendampingan penglihatan dan fokus.',
        updatedAt: new Date().toISOString(),
      });
    }
    setSelectedSeatIdx(null);
  }, [workspace, activeClass, activeSchool, activeYearId, activeStudents]);

  const buildWeeklyWaMessage = () => {
    if (!workspace) return '';
    const todayStr = new Date().toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    const fourteenDaysLater = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);

    const recentAtt = workspace.attendanceRecords.filter((r) => r.date >= sevenDaysAgo && r.date <= todayStr);
    const attSource = recentAtt.length > 0 ? recentAtt : workspace.attendanceRecords;
    const hadir = attSource.filter((r) => r.status === 'Hadir').length;
    const sakit = attSource.filter((r) => r.status === 'Sakit').length;
    const izin = attSource.filter((r) => r.status === 'Izin').length;
    const alpa = attSource.filter((r) => r.status === 'Tanpa Keterangan').length;

    const upcomingCal = workspace.calendarEvents
      .filter((c) => c.date >= todayStr && c.date <= fourteenDaysLater)
      .slice(0, 4);

    const agendaLines =
      upcomingCal.length > 0
        ? upcomingCal.map((c) => `- ${formatDateId(c.date)}: ${c.title}`).join('\n')
        : '- Senin 07.00: Upacara Bendera & Selasa-Jumat 07.00: Pembiasaan Pagi\n- Kamis: Kokurikuler & Komputer, Jumat: Ekstrakurikuler Pramuka';

    const cocProg = workspace.cocurricularPrograms[0];

    return [
      `Assalamu'alaikum Wr. Wb. / Selamat Pagi Bapak/Ibu Wali Murid Kelas ${activeClass?.rombelName || 'V-A'} ${activeSchool?.name || 'SD Negeri Poncol 3'}.`,
      '',
      `Berikut kami sampaikan informasi mingguan perkembangan kelas (${activeYear?.name || '2026/2027'}, Semester ${activeSemester}):`,
      '',
      `*1. Rekap Kehadiran Kelas:*`,
      `- Hadir: ${hadir} catatan · Sakit: ${sakit} · Izin: ${izin} · Tanpa Keterangan: ${alpa}`,
      '',
      `*2. Agenda & Jadwal Penting Mendatang:*`,
      agendaLines,
      cocProg ? `- Program Kokurikuler aktif: "${cocProg.name}" (${cocProg.theme})` : '',
      '',
      `*3. Imbauan Pendampingan di Rumah:*`,
      `- Mohon memastikan ananda hadir sebelum pukul 07.00 WIB, membawa buku tulis sesuai jadwal mapel harian, serta menjaga kesehatan dan waktu istirahat.`,
      '',
      `Terima kasih atas kerja sama Bapak/Ibu sekalian.`,
      `Salam hangat,`,
      `${homeroomTeacher?.fullName || 'Wali Kelas V'}`,
      `${activeSchool?.name || 'SD Negeri Poncol 3'}`,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
  };

  useEffect(() => {
    if (!workspace) return;
    if (!waDraft) {
      setWaDraft(buildWeeklyWaMessage());
    }
    if (!waPersonalStuId && activeStudents[0]) {
      setWaPersonalStuId(activeStudents[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace, activeYearId, activeSemester]);

  if (!workspace) return null;

  const studentMap = new Map(workspace.students.map((s) => [s.id, s]));
  const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const records = activeStudents.map((s) => ({
      classroomId: activeClass?.id,
      academicYearId: activeYearId,
      studentId: s.id,
      date: attDate,
      sessionLabel: attSession,
      status: attEntries[s.id]?.status || 'Hadir',
      note: attEntries[s.id]?.note || '',
      evidenceRef: '',
    }));
    await mutateAndRefresh(
      () => apiFetch('/api/attendance/batch', { method: 'POST', body: JSON.stringify({ records }) }),
      `Presensi ${formatDateId(attDate)} tersimpan`
    );
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionModal) return;
    await mutateAndRefresh(
      () =>
        apiFetch('/api/attendance/correct', {
          method: 'POST',
          body: JSON.stringify({
            attendanceId: correctionModal.record.id,
            newStatus: correctionModal.newStatus,
            reason: correctionModal.reason,
          }),
        }),
      'Koreksi presensi dicatat dalam riwayat'
    );
    setCorrectionModal(null);
  };

  const attendanceRecap = activeStudents.map((st) => {
    const recs = workspace.attendanceRecords.filter((r) => r.studentId === st.id);
    return {
      student: st,
      hadir: recs.filter((r) => r.status === 'Hadir').length,
      sakit: recs.filter((r) => r.status === 'Sakit').length,
      izin: recs.filter((r) => r.status === 'Izin').length,
      alpa: recs.filter((r) => r.status === 'Tanpa Keterangan').length,
    };
  });

  return (
    <div>
      <PageHeader
        breadcrumbs={['Wali Kelas', 'Administrasi Murid V-A']}
        title="Administrasi Wali Kelas: Presensi, Catatan Faktual, Portofolio, Komunikasi & Mutasi"
        description="Presensi anti-duplikasi dengan riwayat koreksi tercatat. Catatan perkembangan memisahkan pengamatan faktual dari opini, serta murid mutasi dinonaktifkan tanpa menghapus riwayat."
        obligation="kebijakan_daerah_sekolah"
      />

      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'presensi', l: 'Presensi / Kehadiran' },
          { k: 'denah', l: 'Denah Kelas' },
          { k: 'catatan', l: 'Catatan Perkembangan' },
          { k: 'portofolio', l: 'Portofolio Murid' },
          { k: 'komunikasi', l: 'Komunikasi Orang Tua' },
          { k: 'mutasi', l: 'Mutasi & Status' },
          { k: 'pembiasaan', l: 'Pembiasaan Kelas' },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k as TabKey)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.k
                ? 'bg-blue-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {t.l}
          </button>
        ))}
      </div>

      {/* PRESENSI */}
      {tab === 'presensi' && (
        <div className="space-y-6">
          {canEdit && (
            <form onSubmit={handleSaveAttendance} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold">Input Presensi Harian / Sesi</h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={attSession}
                    onChange={(e) => setAttSession(e.target.value)}
                    placeholder="Sesi (mis. Harian)"
                    className="w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">ID</th>
                      <th className="py-2 pr-3">Nama Murid</th>
                      <th className="py-2 pr-3">Status Kehadiran</th>
                      <th className="py-2">Catatan (Opsional)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeStudents.map((st) => {
                      const entry = attEntries[st.id] || { status: 'Hadir', note: '' };
                      return (
                        <tr key={st.id}>
                          <td className="py-2 pr-3 font-mono-tabular">{st.internalCode}</td>
                          <td className="py-2 pr-3 font-medium">{st.fullName}</td>
                          <td className="py-2 pr-3">
                            <select
                              value={entry.status}
                              onChange={(e) =>
                                setAttEntries((prev) => ({
                                  ...prev,
                                  [st.id]: { ...entry, status: e.target.value as AttendanceRecord['status'] },
                                }))
                              }
                              className="rounded border border-slate-300 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-950"
                            >
                              <option value="Hadir">Hadir</option>
                              <option value="Sakit">Sakit</option>
                              <option value="Izin">Izin</option>
                              <option value="Tanpa Keterangan">Tanpa Keterangan</option>
                            </select>
                          </td>
                          <td className="py-2">
                            <input
                              type="text"
                              value={entry.note}
                              onChange={(e) =>
                                setAttEntries((prev) => ({ ...prev, [st.id]: { ...entry, note: e.target.value } }))
                              }
                              placeholder="Keterangan singkat bila perlu"
                              className="w-full rounded border border-slate-300 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-950"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  Simpan Presensi Tanggal {formatDateId(attDate)}
                </button>
              </div>
            </form>
          )}

          {/* Rekap & Blanko Bulanan */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold">Rekap Kehadiran Murid &amp; Blanko Bulanan</h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  aria-label="Pilih bulan blanko presensi"
                  value={blankMonth}
                  onChange={(e) => setBlankMonth(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono-tabular text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() =>
                    openPreview(
                      buildMonthlyBlankAttendancePayload({
                        workspace,
                        activeYearId,
                        activeSemester,
                        monthStr: blankMonth,
                        userName: homeroomTeacher?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                      })
                    )
                  }
                  className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" /> Cetak Blanko Bulanan
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openPreview({
                      docKind: 'Rekap_Presensi',
                      bookLabel: 'Buku Kerja 6 · Administrasi Wali Kelas',
                      title: 'Rekapitulasi Kehadiran Peserta Didik Kelas V-A',
                      subtitle: `Tahun Ajaran ${activeYear?.name || '2026/2027'} · Semester ${activeSemester}`,
                      schoolName: activeSchool?.name || 'SD Negeri Poncol 3',
                      teacherName: homeroomTeacher?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                      className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
                      semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
                      yearName: activeYear?.name || '2026/2027',
                      version: 'v1',
                      createdBy: homeroomTeacher?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                      preferredOrientation: 'portrait',
                      allowedFormats: ['PDF', 'DOCX', 'XLSX', 'CSV'],
                      sections: [
                        {
                          heading: 'Ringkasan Kehadiran per Murid',
                          table: {
                            columns: ['ID', 'Nama Murid', 'Hadir', 'Sakit', 'Izin', 'Tanpa Keterangan'],
                            rows: attendanceRecap.map((r) => [
                              r.student.internalCode,
                              r.student.fullName,
                              String(r.hadir),
                              String(r.sakit),
                              String(r.izin),
                              String(r.alpa),
                            ]),
                          },
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" /> Pratinjau &amp; Ekspor Rekap
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Nama Murid</th>
                    <th className="py-2 pr-3 text-right">Hadir</th>
                    <th className="py-2 pr-3 text-right">Sakit</th>
                    <th className="py-2 pr-3 text-right">Izin</th>
                    <th className="py-2 text-right">Tanpa Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {attendanceRecap.map((r) => (
                    <tr key={r.student.id}>
                      <td className="py-2.5 pr-3 font-mono-tabular">{r.student.internalCode}</td>
                      <td className="py-2.5 pr-3 font-medium">{r.student.fullName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{r.hadir}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{r.sakit}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{r.izin}</td>
                      <td className="py-2.5 text-right font-mono-tabular">{r.alpa}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Log Catatan Presensi & Koreksi */}
            <h4 className="mt-6 mb-2 text-sm font-bold">Catatan Harian & Koreksi Presensi</h4>
            <div className="space-y-2">
              {workspace.attendanceRecords.slice(0, 10).map((rec) => {
                const stu = studentMap.get(rec.studentId);
                return (
                  <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                    <div>
                      <span className="font-mono-tabular font-semibold">{formatDateId(rec.date)}</span> ({rec.sessionLabel}) ·{' '}
                      <span className="font-medium">{stu?.fullName}</span> · Status: <strong>{rec.status}</strong>
                      {rec.note && ` (${rec.note})`}
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setCorrectionModal({
                            record: rec,
                            studentName: stu?.fullName || rec.studentId,
                            newStatus: rec.status,
                            reason: '',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-50"
                      >
                        <Edit2 className="h-3 w-3" /> Koreksi
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {workspace.attendanceCorrections.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Jejak Koreksi Presensi
                </h4>
                {workspace.attendanceCorrections.map((c) => (
                  <div key={c.id} className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-mono-tabular">{formatDateTimeId(c.correctedAt)}</span> · {c.studentName} (
                    {formatDateId(c.date)}): {c.oldStatus} → <strong>{c.newStatus}</strong> · Alasan: {c.reason} (oleh{' '}
                    {c.correctedBy})
                  </div>
                ))}
              </div>
            )}
          </div>

          {correctionModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
              <form
                onSubmit={handleSubmitCorrection}
                className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <h3 className="text-base font-bold">Koreksi Presensi Tercatat</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {correctionModal.studentName} · Tanggal {formatDateId(correctionModal.record.date)} (Nilai lama:{' '}
                  {correctionModal.record.status})
                </p>
                <div className="mt-4 space-y-3">
                  <select
                    value={correctionModal.newStatus}
                    onChange={(e) =>
                      setCorrectionModal({
                        ...correctionModal,
                        newStatus: e.target.value as AttendanceRecord['status'],
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="Hadir">Hadir</option>
                    <option value="Sakit">Sakit</option>
                    <option value="Izin">Izin</option>
                    <option value="Tanpa Keterangan">Tanpa Keterangan</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Alasan koreksi presensi *"
                    value={correctionModal.reason}
                    onChange={(e) => setCorrectionModal({ ...correctionModal, reason: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCorrectionModal(null)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
                  >
                    Batal
                  </button>
                  <button type="submit" className="rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white">
                    Simpan Koreksi
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* DENAH TEMPAT DUDUK KELAS */}
      {tab === 'denah' && seatingDraft && (() => {
        const assignedIds = new Set(seatingDraft.seats.map((s) => s.studentId).filter(Boolean) as string[]);
        const unassignedStudents = activeStudents.filter((st) => !assignedIds.has(st.id));
        const todayIso = new Date().toISOString().slice(0, 10);
        const todayAttendanceMap = new Map(
          workspace.attendanceRecords.filter((r) => r.date === todayIso).map((r) => [r.studentId, r.status])
        );

        const handleSeatClick = (seatIdx: number) => {
          if (!canEdit) return;
          if (selectedSeatIdx === null) {
            setSelectedSeatIdx(seatIdx);
            return;
          }
          if (selectedSeatIdx === seatIdx) {
            setSelectedSeatIdx(null);
            return;
          }
          const nextSeats = seatingDraft.seats.map((s) => ({ ...s }));
          const a = nextSeats.find((s) => s.seatIndex === selectedSeatIdx);
          const b = nextSeats.find((s) => s.seatIndex === seatIdx);
          if (a && b) {
            const temp = a.studentId;
            a.studentId = b.studentId;
            b.studentId = temp;
            setSeatingDraft({ ...seatingDraft, seats: nextSeats });
          }
          setSelectedSeatIdx(null);
        };

        const handleAssignStudent = (seatIdx: number, studentId: string | null) => {
          const nextSeats = seatingDraft.seats.map((s) => {
            if (s.seatIndex === seatIdx) return { ...s, studentId };
            if (studentId && s.studentId === studentId) return { ...s, studentId: null };
            return s;
          });
          setSeatingDraft({ ...seatingDraft, seats: nextSeats });
        };

        const handleAutoArrange = (mode: 'alpha' | 'gender_pair') => {
          const sorted = [...activeStudents].sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
          let ordered = sorted;
          if (mode === 'gender_pair') {
            const boys = sorted.filter((s) => s.gender === 'L');
            const girls = sorted.filter((s) => s.gender === 'P');
            const others = sorted.filter((s) => s.gender !== 'L' && s.gender !== 'P');
            const paired: Student[] = [];
            const maxLen = Math.max(boys.length, girls.length);
            for (let i = 0; i < maxLen; i++) {
              if (boys[i]) paired.push(boys[i]!);
              if (girls[i]) paired.push(girls[i]!);
            }
            ordered = [...paired, ...others];
          }
          const nextSeats = seatingDraft.seats.map((s, idx) => ({
            ...s,
            studentId: ordered[idx]?.id || null,
          }));
          setSeatingDraft({ ...seatingDraft, seats: nextSeats });
          setSelectedSeatIdx(null);
        };

        const handleChangeGridSize = (cols: number, rows: number) => {
          setSeatingDraft({
            ...seatingDraft,
            deskColumns: cols,
            deskRows: rows,
            seats: buildGridSeats(rows, cols, seatingDraft.seats),
          });
          setSelectedSeatIdx(null);
        };

        const handleSaveLayout = async () => {
          await mutateAndRefresh(
            () =>
              apiFetch('/api/seating-layouts', {
                method: 'POST',
                body: JSON.stringify(seatingDraft),
              }),
            'Denah tempat duduk kelas V tersimpan'
          );
        };

        const handlePreviewLayout = () => {
          const tableRows: string[][] = [];
          for (let r = 1; r <= seatingDraft.deskRows; r++) {
            for (let c = 1; c <= seatingDraft.deskColumns; c++) {
              const leftSeat = seatingDraft.seats.find((s) => s.row === r && s.deskCol === c && s.side === 'Kiri');
              const rightSeat = seatingDraft.seats.find((s) => s.row === r && s.deskCol === c && s.side === 'Kanan');
              const lStu = leftSeat?.studentId ? studentMap.get(leftSeat.studentId) : null;
              const rStu = rightSeat?.studentId ? studentMap.get(rightSeat.studentId) : null;
              tableRows.push([
                `Baris ${r}`,
                `Meja ${c}`,
                lStu ? `${lStu.fullName} (${lStu.internalCode})` : 'Kosong',
                rStu ? `${rStu.fullName} (${rStu.internalCode})` : 'Kosong',
              ]);
            }
          }
          openPreview({
            docKind: 'Denah_Kelas',
            bookLabel: 'Buku Kerja 6 · Denah Tempat Duduk',
            title: seatingDraft.title || `Denah Tempat Duduk Kelas ${activeClass?.rombelName || 'V-A'}`,
            subtitle: `Tahun Ajaran ${activeYear?.name || '2026/2027'} · Formasi ${seatingDraft.deskColumns} Meja × ${seatingDraft.deskRows} Baris`,
            schoolName: activeSchool?.name || 'SD Negeri Poncol 3',
            teacherName: homeroomTeacher?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
            className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
            semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
            yearName: activeYear?.name || '2026/2027',
            version: 'v1',
            createdBy: homeroomTeacher?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
            preferredOrientation: 'landscape',
            allowedFormats: ['PDF', 'DOCX'],
            sections: [
              {
                heading: 'Tata Letak Posisi Duduk Peserta Didik',
                paragraphs: [
                  `Posisi Meja Guru: ${
                    seatingDraft.teacherDeskPosition === 'depan_kanan'
                      ? 'Depan Kanan (dekat papan tulis)'
                      : seatingDraft.teacherDeskPosition === 'depan_tengah'
                      ? 'Depan Tengah'
                      : 'Depan Kiri'
                  }`,
                  `Jumlah Murid Terpasang: ${assignedIds.size} dari ${activeStudents.length} murid aktif`,
                  seatingDraft.notes ? `Catatan Pengaturan: ${seatingDraft.notes}` : '',
                ].filter(Boolean),
                table: {
                  columns: ['Baris', 'Meja', 'Kursi Kiri', 'Kursi Kanan'],
                  rows: tableRows,
                },
              },
            ],
          });
        };

        return (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-50">
                    <Grid className="h-4 w-4 text-blue-800 dark:text-blue-400" /> Denah Tempat Duduk {activeClass?.rombelName || 'V-A'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Klik dua kursi berturut-turut untuk menukar posisi duduk murid, atau pilih kursi kosong untuk menempatkan murid. {assignedIds.size}/{activeStudents.length} murid aktif terpasang.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handlePreviewLayout}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Pratinjau & Cetak Denah
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void handleSaveLayout()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <Save className="h-3.5 w-3.5" /> Simpan Denah Kelas
                    </button>
                  )}
                </div>
              </div>

              {canEdit && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="font-medium text-slate-600 dark:text-slate-400">Formasi Meja:</label>
                    <select
                      value={`${seatingDraft.deskColumns}x${seatingDraft.deskRows}`}
                      onChange={(e) => {
                        const [c, r] = e.target.value.split('x').map(Number);
                        handleChangeGridSize(c || 4, r || 3);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="3x3">3 Meja × 3 Baris (18 Kursi)</option>
                      <option value="4x3">4 Meja × 3 Baris (24 Kursi)</option>
                      <option value="4x4">4 Meja × 4 Baris (32 Kursi)</option>
                    </select>
                    <select
                      value={seatingDraft.teacherDeskPosition}
                      onChange={(e) =>
                        setSeatingDraft({
                          ...seatingDraft,
                          teacherDeskPosition: e.target.value as SeatingLayout['teacherDeskPosition'],
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="depan_kanan">Meja Guru: Depan Kanan</option>
                      <option value="depan_tengah">Meja Guru: Depan Tengah</option>
                      <option value="depan_kiri">Meja Guru: Depan Kiri</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleAutoArrange('alpha')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <Users className="h-3.5 w-3.5" /> Susun Urut Nama
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAutoArrange('gender_pair')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <Shuffle className="h-3.5 w-3.5" /> Selang-Seling L–P
                    </button>
                  </div>
                </div>
              )}

              {/* Area Depan Kelas: Papan Tulis & Meja Guru */}
              <div className="mb-5 space-y-3">
                <div className="rounded-lg border-2 border-slate-700 bg-slate-800 py-2 text-center text-xs font-bold tracking-widest text-slate-100 uppercase dark:border-slate-600">
                  PAPAN TULIS & LAYAR PROYEKTOR — DEPAN KELAS {activeClass?.rombelName || 'V-A'}
                </div>
                <div
                  className={`flex ${
                    seatingDraft.teacherDeskPosition === 'depan_kanan'
                      ? 'justify-end'
                      : seatingDraft.teacherDeskPosition === 'depan_tengah'
                      ? 'justify-center'
                      : 'justify-start'
                  }`}
                >
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    Meja Guru · {homeroomTeacher?.fullName || 'Wali Kelas V'}
                  </div>
                </div>
              </div>

              {/* Grid Meja Berpasangan */}
              <div className="space-y-4">
                {Array.from({ length: seatingDraft.deskRows }, (_, rIdx) => {
                  const rowNum = rIdx + 1;
                  return (
                    <div
                      key={rowNum}
                      className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
                        seatingDraft.deskColumns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
                      }`}
                    >
                      {Array.from({ length: seatingDraft.deskColumns }, (_, cIdx) => {
                        const colNum = cIdx + 1;
                        const pair = seatingDraft.seats.filter((s) => s.row === rowNum && s.deskCol === colNum);
                        return (
                          <div
                            key={`${rowNum}-${colNum}`}
                            className="rounded-xl border border-slate-200 bg-stone-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-950/60"
                          >
                            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                              <span>
                                Baris {rowNum} · Meja {colNum}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {pair.map((seat) => {
                                const stu = seat.studentId ? studentMap.get(seat.studentId) : null;
                                const isSelected = selectedSeatIdx === seat.seatIndex;
                                const todayStatus = stu ? todayAttendanceMap.get(stu.id) : undefined;
                                return (
                                  <div key={seat.seatIndex} className="flex flex-col">
                                    <button
                                      type="button"
                                      onClick={() => handleSeatClick(seat.seatIndex)}
                                      className={`flex min-h-[74px] flex-col justify-between rounded-lg border p-2 text-left text-xs transition-colors ${
                                        isSelected
                                          ? 'border-blue-700 bg-blue-50 ring-2 ring-blue-300 dark:border-blue-500 dark:bg-blue-950/50'
                                          : stu
                                          ? 'border-slate-300 bg-white hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900'
                                          : 'border-dashed border-slate-300 bg-slate-100/60 text-slate-400 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900/40'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
                                        <span>{seat.side}</span>
                                        {stu && (
                                          <span className="font-mono-tabular font-semibold">
                                            {stu.internalCode} · {stu.gender || '-'}
                                          </span>
                                        )}
                                      </div>
                                      <div className="my-1 line-clamp-2 font-semibold text-slate-900 dark:text-slate-100">
                                        {stu ? stu.fullName : 'Kursi Kosong'}
                                      </div>
                                      {stu && (
                                        <div className="text-[10px] text-slate-500">
                                          {todayStatus ? `Hari ini: ${todayStatus}` : stu.supportNeedNote ? 'Perlu perhatian duduk' : 'Aktif'}
                                        </div>
                                      )}
                                    </button>
                                    {canEdit && isSelected && (
                                      <div className="mt-1.5 flex flex-col gap-1">
                                        <select
                                          value={seat.studentId || ''}
                                          onChange={(e) => {
                                            handleAssignStudent(seat.seatIndex, e.target.value || null);
                                            setSelectedSeatIdx(null);
                                          }}
                                          className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                                        >
                                          <option value="">-- Kosongkan kursi --</option>
                                          {activeStudents.map((st) => (
                                            <option key={st.id} value={st.id}>
                                              {st.internalCode} · {st.fullName}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {unassignedStudents.length > 0 && (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs dark:border-amber-900/60 dark:bg-amber-950/20">
                  <div className="font-semibold text-amber-900 dark:text-amber-200">
                    Murid Aktif Belum Menempati Kursi ({unassignedStudents.length}):
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {unassignedStudents.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          if (!canEdit) return;
                          const targetIdx =
                            selectedSeatIdx !== null
                              ? selectedSeatIdx
                              : seatingDraft.seats.find((s) => !s.studentId)?.seatIndex;
                          if (targetIdx !== undefined && targetIdx !== null) {
                            handleAssignStudent(targetIdx, st.id);
                            setSelectedSeatIdx(null);
                          }
                        }}
                        className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200"
                      >
                        + Tempatkan {st.fullName} ({st.internalCode})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Catatan Pengaturan Tempat Duduk
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={seatingDraft.notes}
                  onChange={(e) => setSeatingDraft({ ...seatingDraft, notes: e.target.value })}
                  placeholder="mis. Rotasi kursi setiap awal bulan; murid berkacamata di baris 1."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* CATATAN PERKEMBANGAN */}
      {tab === 'catatan' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold">Catatan Perkembangan Murid (Faktual vs Interpretasi)</h2>
            <div className="space-y-3">
              {workspace.studentNotes.map((n) => (
                <div key={n.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-bold">
                      {studentMap.get(n.studentId)?.fullName} · {n.category}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      {n.isSensitive && (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <Shield className="h-3.5 w-3.5" /> Akses Terbatas
                        </span>
                      )}
                      <span className="font-mono-tabular">{formatDateId(n.date)}</span>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Pengamatan Faktual:</span>{' '}
                      {n.factualObservation}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Interpretasi / Catatan Guru:</span>{' '}
                      {n.teacherInterpretation || '-'}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Tindakan & Tindak Lanjut:</span>{' '}
                      {n.teacherAction} {n.followUp ? `· ${n.followUp}` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void mutateAndRefresh(
                  () =>
                    apiFetch('/api/student-notes', {
                      method: 'POST',
                      body: JSON.stringify({ ...noteForm, status: 'Aktif' }),
                    }),
                  'Catatan perkembangan tersimpan'
                );
              }}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-4 text-sm font-bold">Tambah Catatan Perkembangan</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <select
                  value={noteForm.studentId}
                  onChange={(e) => setNoteForm({ ...noteForm, studentId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
                <select
                  value={noteForm.category}
                  onChange={(e) => setNoteForm({ ...noteForm, category: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {['Akademik', 'Sosial', 'Kebiasaan Belajar', 'Kehadiran', 'Komunikasi'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={noteForm.date}
                  onChange={(e) => setNoteForm({ ...noteForm, date: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Pengamatan faktual (apa yang terlihat/terjadi tanpa label) *"
                  value={noteForm.factualObservation}
                  onChange={(e) => setNoteForm({ ...noteForm, factualObservation: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Interpretasi / analisis awal guru (terpisah dari fakta)"
                  value={noteForm.teacherInterpretation}
                  onChange={(e) => setNoteForm({ ...noteForm, teacherInterpretation: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Tindakan guru & tindak lanjut"
                  value={noteForm.teacherAction}
                  onChange={(e) => setNoteForm({ ...noteForm, teacherAction: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={noteForm.isSensitive}
                    onChange={(e) => setNoteForm({ ...noteForm, isSensitive: e.target.checked })}
                  />
                  Tandai sensitif (akses terbatas)
                </label>
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-4 w-4" /> Simpan Catatan
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* PORTOFOLIO */}
      {tab === 'portofolio' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold">Portofolio Karya & Produk Belajar Murid</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {workspace.portfolios.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500">
                    {studentMap.get(p.studentId)?.fullName} · {subjectMap.get(p.subjectId)?.name} · {p.workType} ·{' '}
                    {formatDateId(p.date)}
                  </div>
                  <h3 className="mt-1 text-sm font-bold">{p.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Refleksi murid: {p.studentReflection || '-'}</p>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">Komentar guru: {p.teacherComment || '-'}</p>
                  <div className="mt-2 text-[11px] text-slate-500">
                    {p.shareWithParent ? 'Dibagikan ke orang tua' : 'Internal kelas'} ·{' '}
                    {p.includeInReport ? 'Dimasukkan ke lampiran laporan' : 'Arsip portofolio'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void mutateAndRefresh(
                  () =>
                    apiFetch('/api/portfolios', {
                      method: 'POST',
                      body: JSON.stringify({ ...portForm, semester: activeSemester }),
                    }),
                  'Portofolio murid tersimpan'
                );
              }}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-4 text-sm font-bold">Tambah Karya Portofolio</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <select
                  value={portForm.studentId}
                  onChange={(e) => setPortForm({ ...portForm, studentId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
                <select
                  value={portForm.subjectId}
                  onChange={(e) => setPortForm({ ...portForm, subjectId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Judul karya / produk *"
                  value={portForm.title}
                  onChange={(e) => setPortForm({ ...portForm, title: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Refleksi murid"
                  value={portForm.studentReflection}
                  onChange={(e) => setPortForm({ ...portForm, studentReflection: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Komentar guru"
                  value={portForm.teacherComment}
                  onChange={(e) => setPortForm({ ...portForm, teacherComment: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-4 w-4" /> Simpan Portofolio
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* KOMUNIKASI ORANG TUA */}
      {tab === 'komunikasi' && (() => {
        const selectedPersonalStu = studentMap.get(waPersonalStuId) || activeStudents[0];
        const personalRecs = selectedPersonalStu
          ? workspace.attendanceRecords.filter((r) => r.studentId === selectedPersonalStu.id)
          : [];
        const personalHadir = personalRecs.filter((r) => r.status === 'Hadir').length;
        const personalPort = selectedPersonalStu
          ? workspace.portfolios.find((p) => p.studentId === selectedPersonalStu.id)
          : undefined;
        const personalMessage = selectedPersonalStu
          ? [
              `Assalamu'alaikum / Selamat Pagi ${selectedPersonalStu.guardianRelation || 'Bapak/Ibu'} ${
                selectedPersonalStu.guardianName || selectedPersonalStu.fullName
              },`,
              '',
              `Saya ${homeroomTeacher?.fullName || 'Wali Kelas V'} dari ${activeSchool?.name || 'SD Negeri Poncol 3'} ingin menyampaikan kabar perkembangan ananda *${selectedPersonalStu.fullName}* di kelas ${activeClass?.rombelName || 'V-A'}.`,
              `- Catatan kehadiran aktif: ${personalHadir} hari tercatat hadir.`,
              personalPort ? `- Karya portofolio terbaru: "${personalPort.title}" (${personalPort.teacherComment || 'baik'}).` : '',
              '',
              'Mohon dukungan dan koordinasinya di rumah. Terima kasih.',
            ]
              .filter(Boolean)
              .join('\n')
          : '';

        const copyToClipboard = async (text: string, which: 'digest' | 'personal') => {
          try {
            await navigator.clipboard.writeText(text);
            if (which === 'digest') {
              setWaCopied(true);
              setTimeout(() => setWaCopied(false), 2500);
            } else {
              setWaPersonalCopied(true);
              setTimeout(() => setWaPersonalCopied(false), 2500);
            }
          } catch {
            // fallback ignored if clipboard blocked
          }
        };

        return (
          <div className="space-y-6">
            {/* Generator Pesan Rekap Mingguan Paguyuban WhatsApp */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-50">
                    <MessageSquare className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    Generator Pesan Rekap Mingguan Paguyuban WhatsApp
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Otomatis merangkum presensi 7 hari terakhir, agenda kalender pendidikan mendatang, serta program kokurikuler kelas V untuk dibagikan ke grup wali murid.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setWaDraft(buildWeeklyWaMessage())}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    Susun Ulang dari Data Terbaru
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyToClipboard(waDraft, 'digest')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    {waCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {waCopied ? 'Pesan Tersalin!' : 'Salin Pesan Grup WhatsApp'}
                  </button>
                </div>
              </div>
              <textarea
                rows={9}
                value={waDraft}
                onChange={(e) => setWaDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/60 p-3 text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />

              {/* Sapaan Personal Orang Tua */}
              {selectedPersonalStu && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Sapaan Personal Wali Murid:
                      </span>
                      <select
                        value={selectedPersonalStu.id}
                        onChange={(e) => setWaPersonalStuId(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        {activeStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName} ({s.guardianName || 'Wali'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            setConForm({
                              ...conForm,
                              studentId: selectedPersonalStu.id,
                              topic: `Laporan Mingguan ${selectedPersonalStu.fullName}`,
                              factualSummary: personalMessage,
                              contactedParty: `${selectedPersonalStu.guardianRelation || 'Wali'} (${selectedPersonalStu.guardianName || '-'})`,
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                        >
                          Salin ke Log Komunikasi
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void copyToClipboard(personalMessage, 'personal')}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        {waPersonalCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {waPersonalCopied ? 'Tersalin' : 'Salin Sapaan'}
                      </button>
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-xs text-slate-600 dark:text-slate-400">{personalMessage}</p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 text-base font-bold">Buku Penghubung & Log Komunikasi Orang Tua</h2>
              <div className="space-y-3">
                {workspace.parentContacts.map((c) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-bold">
                        {studentMap.get(c.studentId)?.fullName} — {c.topic}
                      </div>
                      <DocStatusLabel status={c.status} />
                    </div>
                    <p className="mt-1 whitespace-pre-line text-xs text-slate-700 dark:text-slate-300">{c.factualSummary}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateId(c.date)} · {c.channel} · {c.contactedParty}
                    </p>
                  </div>
                ))}
              </div>
            </div>

          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void mutateAndRefresh(
                  () => apiFetch('/api/parent-contacts', { method: 'POST', body: JSON.stringify(conForm) }),
                  'Catatan komunikasi orang tua tersimpan'
                );
              }}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-3 text-sm font-bold">Catat Komunikasi (Dengan Template Pesan Sopan & Netral)</h3>
              <div className="mb-3 flex flex-wrap gap-2">
                {MESSAGE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setConForm({ ...conForm, topic: tpl.label, factualSummary: tpl.text })}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50 dark:border-slate-700"
                  >
                    Template: {tpl.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <select
                  value={conForm.studentId}
                  onChange={(e) => setConForm({ ...conForm, studentId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Topik komunikasi *"
                  value={conForm.topic}
                  onChange={(e) => setConForm({ ...conForm, topic: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={conForm.status}
                  onChange={(e) => setConForm({ ...conForm, status: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="perlu_dihubungi">Perlu dihubungi</option>
                  <option value="sudah_dihubungi">Sudah dihubungi</option>
                  <option value="menunggu_tanggapan">Menunggu tanggapan</option>
                  <option value="selesai">Selesai</option>
                </select>
                <textarea
                  rows={2}
                  required
                  placeholder="Ringkasan faktual pesan *"
                  value={conForm.factualSummary}
                  onChange={(e) => setConForm({ ...conForm, factualSummary: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-4 w-4" /> Simpan Komunikasi
                </button>
              </div>
            </form>
          )}
        </div>
        );
      })()}

      {/* MUTASI */}
      {tab === 'mutasi' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold">Riwayat Mutasi & Status Murid</h2>
            <p className="mb-4 text-xs text-slate-500">
              Murid yang mutasi tidak dihapus permanen melainkan dinonaktifkan dari rombel agar riwayat nilai, presensi, dan portofolio tetap terjaga.
            </p>
            {workspace.studentMutations.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada catatan perubahan mutasi murid pada rombel ini.</p>
            ) : (
              <div className="space-y-2.5">
                {workspace.studentMutations.map((m) => (
                  <div key={m.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <strong>{m.studentName}</strong> · {formatDateId(m.changeDate)} · Status: {m.initialStatus} →{' '}
                    <strong>{m.newStatus}</strong> · Sekolah asal/tujuan: {m.originOrDestinationSchool || '-'} · No. Dok:{' '}
                    {m.documentNumber || '-'}
                  </div>
                ))}
              </div>
            )}
          </div>

          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!window.confirm('Ubah status keaktifan murid ini? Riwayat nilai dan presensi sebelumnya tetap tersimpan.')) {
                  return;
                }
                void mutateAndRefresh(
                  () => apiFetch('/api/student-mutations', { method: 'POST', body: JSON.stringify(mutForm) }),
                  'Status mutasi murid diperbarui'
                );
              }}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-4 text-sm font-bold">Catat Perubahan Status / Mutasi Murid</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <select
                  value={mutForm.studentId}
                  onChange={(e) => setMutForm({ ...mutForm, studentId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.status})
                    </option>
                  ))}
                </select>
                <select
                  value={mutForm.newStatus}
                  onChange={(e) => setMutForm({ ...mutForm, newStatus: e.target.value as 'mutasi_keluar' | 'nonaktif' | 'aktif' })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="mutasi_keluar">Mutasi Keluar (Nonaktifkan)</option>
                  <option value="nonaktif">Nonaktif</option>
                  <option value="aktif">Aktifkan Kembali</option>
                </select>
                <input
                  type="date"
                  value={mutForm.changeDate}
                  onChange={(e) => setMutForm({ ...mutForm, changeDate: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Sekolah asal / tujuan"
                  value={mutForm.originOrDestinationSchool}
                  onChange={(e) => setMutForm({ ...mutForm, originOrDestinationSchool: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Nomor surat mutasi"
                  value={mutForm.documentNumber}
                  onChange={(e) => setMutForm({ ...mutForm, documentNumber: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Catatan tambahan"
                  value={mutForm.notes}
                  onChange={(e) => setMutForm({ ...mutForm, notes: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white">
                  Perbarui Status Murid
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* PEMBIASAAN */}
      {tab === 'pembiasaan' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold">Pembiasaan & Catatan Kelas Positif</h2>
            <p className="mb-4 text-xs text-slate-500">
              Pendekatan positif dan deskriptif untuk kegiatan literasi, numerasi, kebersihan, disiplin positif, dan budaya sekolah.
            </p>
            <div className="space-y-3">
              {workspace.classHabits.map((h) => (
                <div key={h.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs text-slate-500">
                    {formatDateId(h.date)} · {h.category} · Peserta: {h.participants}
                  </div>
                  <h3 className="mt-0.5 text-sm font-bold">{h.activity}</h3>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{h.executionNote}</p>
                  <p className="mt-1 text-xs text-slate-500">Refleksi: {h.reflection}</p>
                </div>
              ))}
            </div>
          </div>

          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void mutateAndRefresh(
                  () =>
                    apiFetch('/api/class-habits', {
                      method: 'POST',
                      body: JSON.stringify({ ...habForm, classroomId: activeClass?.id }),
                    }),
                  'Kegiatan pembiasaan dicatat'
                );
              }}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-4 text-sm font-bold">Catat Pembiasaan Kelas</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  type="date"
                  value={habForm.date}
                  onChange={(e) => setHabForm({ ...habForm, date: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={habForm.category}
                  onChange={(e) => setHabForm({ ...habForm, category: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {['Literasi', 'Numerasi', 'Kebersihan', 'Disiplin Positif', 'Budaya Sekolah', 'Lainnya'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Nama kegiatan pembiasaan *"
                  value={habForm.activity}
                  onChange={(e) => setHabForm({ ...habForm, activity: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Tujuan"
                  value={habForm.goal}
                  onChange={(e) => setHabForm({ ...habForm, goal: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Pelaksanaan"
                  value={habForm.executionNote}
                  onChange={(e) => setHabForm({ ...habForm, executionNote: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="h-4 w-4" /> Simpan Pembiasaan
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
