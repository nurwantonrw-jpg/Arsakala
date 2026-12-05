import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  CheckSquare,
  ClipboardEdit,
  Clock,
  FileCheck2,
  Plus,
  UserCheck,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { ArsakalaBrandMark, BukuKerjaSymbol, SubjectRealisticSymbol } from '../components/RealisticIcons';
import { SCHOOL_ASSETS, SchoolAssetImage } from '../components/SchoolAssetImage';
import { apiFetch } from '../utils/api';
import { formatDateId, formatDateTimeId } from '../utils/formatters';
import { getSubjectTheme } from '../utils/subjectTheme';

export function DashboardView() {
  const { workspace, activeYearId, activeSemester, setNavigation, user, mutateAndRefresh } = useWorkspace();
  const [quickAttendanceMap, setQuickAttendanceMap] = useState<
    Record<string, 'Hadir' | 'Sakit' | 'Izin' | 'Tanpa Keterangan'>
  >({});
  const [savingAttendance, setSavingAttendance] = useState(false);

  const todayInfo = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;
    const weekdays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
    return {
      iso,
      weekday: weekdays[now.getDay()],
      formatted: formatDateId(iso),
    };
  }, []);

  useEffect(() => {
    if (!workspace) return;
    setQuickAttendanceMap((prev) => {
      const next: Record<string, 'Hadir' | 'Sakit' | 'Izin' | 'Tanpa Keterangan'> = {};
      for (const st of workspace.students.filter((s) => s.status === 'aktif')) {
        next[st.id] = prev[st.id] || 'Hadir';
      }
      return next;
    });
  }, [workspace]);

  const stats = useMemo(() => {
    if (!workspace) {
      return {
        activeStudents: 0,
        draftDocs: 0,
        readyDocs: 0,
        activeTps: 0,
        lessonPlans: 0,
        pendingAssessments: 0,
        bookProgress: [],
        followUps: [],
      };
    }

    const activeStudents = workspace.students.filter((s) => s.status === 'aktif').length;
    const allStatusDocs = [
      ...workspace.curriculumRefs.map((d) => d.status),
      ...workspace.lessonPlans.map((d) => d.status),
      ...workspace.learningResources.map((d) => d.status),
      ...workspace.assessments.map((d) => d.docStatus),
      ...workspace.cocurricularPrograms.map((d) => d.status),
    ];
    const draftDocs = allStatusDocs.filter((s) => s === 'Draf' || s === 'Perlu revisi').length;
    const readyDocs = allStatusDocs.filter((s) => s === 'Siap digunakan' || s === 'Disahkan').length;
    const activeTps = workspace.learningObjectives.filter((t) => t.status === 'Aktif').length;
    const lessonPlans = workspace.lessonPlans.length;
    const pendingAssessments = workspace.assessments.filter(
      (a) => a.stageStatus === 'belum_dilaksanakan' || a.stageStatus === 'perlu_dinilai'
    ).length;

    const calcPct = (done: number, target: number) => Math.min(100, Math.round((done / Math.max(1, target)) * 100));
    const bookProgress = [
      {
        title: 'Buku 1 · Data Dasar & Kalender',
        detail: `${workspace.subjects.filter((s) => s.isActive).length} mapel aktif · ${workspace.calendarEvents.length} agenda`,
        pct: calcPct(workspace.calendarEvents.length + workspace.schedules.length, 10),
        menu: 'administrasi_umum' as const,
      },
      {
        title: 'Buku 2 · Kurikulum (CP, TP, ATP)',
        detail: `${activeTps} TP aktif · ${workspace.learningSequences.length} alur ATP`,
        pct: calcPct(activeTps + workspace.learningSequences.length, 8),
        menu: 'kurikulum' as const,
      },
      {
        title: 'Buku 3 · Prota & Promes',
        detail: `${workspace.annualPlans.length} Prota · ${workspace.semesterPlans.length} Promes`,
        pct: calcPct(workspace.annualPlans.length + workspace.semesterPlans.length, 6),
        menu: 'kurikulum' as const,
      },
      {
        title: 'Buku 4 · Modul Ajar, LKPD & Jurnal',
        detail: `${lessonPlans} modul · ${workspace.teachingJournals.length} jurnal mengajar`,
        pct: calcPct(lessonPlans + workspace.learningResources.length + workspace.teachingJournals.length, 6),
        menu: 'pembelajaran' as const,
      },
      {
        title: 'Buku 5 · Asesmen, Rubrik & Nilai',
        detail: `${workspace.assessments.length} asesmen · ${workspace.assessmentResults.length} entri nilai`,
        pct: calcPct(workspace.assessments.length + workspace.rubrics.length, 5),
        menu: 'asesmen' as const,
      },
      {
        title: 'Buku 6 · Administrasi Wali Kelas',
        detail: `${workspace.attendanceRecords.length} presensi · ${workspace.portfolios.length} portofolio`,
        pct: calcPct(workspace.attendanceRecords.length + workspace.classHabits.length, 10),
        menu: 'wali_kelas' as const,
      },
      {
        title: 'Buku 7 · Kokurikuler & Pelaporan',
        detail: `${workspace.cocurricularPrograms.length} program · ${workspace.reportDescriptions.filter((r) => r.teacherApproved).length} rapor disetujui`,
        pct: calcPct(workspace.cocurricularPrograms.length + workspace.reportDescriptions.length, 4),
        menu: 'pelaporan' as const,
      },
    ];

    const tpWithMod = new Set(workspace.lessonPlans.map((l) => l.tpId));
    const unlinkedTps = workspace.learningObjectives.filter((t) => t.status === 'Aktif' && !tpWithMod.has(t.id));
    const unanalyzedAssessments = workspace.assessments.filter((a) => a.stageStatus !== 'dianalisis');
    const needRevDocs = workspace.semesterPlans.filter((p) => Boolean(p.calendarImpactWarning));
    const unverifiedCps = workspace.curriculumRefs.filter((c) => c.docType === 'CP' && !c.isVerified);

    const followUps = [
      unverifiedCps.length > 0 && {
        title: `${unverifiedCps.length} rumusan CP Fase C belum ditandai terverifikasi resmi`,
        menu: 'kurikulum' as const,
        sub: 'cp',
      },
      unlinkedTps.length > 0 && {
        title: `${unlinkedTps.length} TP aktif belum dihubungkan ke Modul Ajar`,
        menu: 'pembelajaran' as const,
        sub: 'pustaka',
      },
      unanalyzedAssessments.length > 0 && {
        title: `${unanalyzedAssessments.length} asesmen belum selesai dinilai / dianalisis`,
        menu: 'asesmen' as const,
        sub: 'analisis',
      },
      needRevDocs.length > 0 && {
        title: `${needRevDocs.length} jadwal Promes perlu tinjauan dampak kalender`,
        menu: 'kurikulum' as const,
        sub: 'promes',
      },
    ].filter(Boolean) as Array<{ title: string; menu: 'kurikulum' | 'pembelajaran' | 'asesmen'; sub: string }>;

    return {
      activeStudents,
      draftDocs,
      readyDocs,
      activeTps,
      lessonPlans,
      pendingAssessments,
      bookProgress,
      followUps,
    };
  }, [workspace]);

  if (!workspace) return null;

  const activeYear = workspace.academicYears.find((y) => y.id === activeYearId);
  const school = workspace.schools[0];
  const teacher = workspace.teachers[0];
  const activeClass = workspace.classrooms[0];
  const upcomingEvents = workspace.calendarEvents
    .filter((e) => e.semester === activeSemester)
    .slice(0, 4);
  const recentLogs = workspace.auditLogs.slice(0, 6);
  const canWrite = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';

  const schoolName = school?.name || 'SD Negeri Poncol 3';
  const rombelName = activeClass?.rombelName || 'V-A';

  const summaryCards = [
    {
      label: 'Murid Aktif Kelas V',
      value: stats.activeStudents,
      note: `Rombel ${rombelName} · Tahun ${activeYear?.name || '2026/2027'}`,
      onClick: () => setNavigation('data_dasar', 'murid'),
    },
    {
      label: 'Dokumen Draf / Revisi',
      value: stats.draftDocs,
      note: 'Menunggu pemeriksaan guru',
      onClick: () => setNavigation('kurikulum', 'cp'),
    },
    {
      label: 'Dokumen Siap / Disahkan',
      value: stats.readyDocs,
      note: 'Terverifikasi siap cetak',
      onClick: () => setNavigation('dokumen', 'ekspor'),
    },
    {
      label: 'TP Aktif Kelas V',
      value: stats.activeTps,
      note: 'Target tahunan dalam Fase C',
      onClick: () => setNavigation('kurikulum', 'tp'),
    },
    {
      label: 'Modul Ajar Tersedia',
      value: stats.lessonPlans,
      note: 'Prinsip Pembelajaran Mendalam',
      onClick: () => setNavigation('pembelajaran', 'pustaka'),
    },
    {
      label: 'Asesmen Perlu Dinilai',
      value: stats.pendingAssessments,
      note: 'Diagnostik, formatif & sumatif',
      onClick: () => setNavigation('asesmen', 'nilai'),
    },
  ];

  return (
    <div>
      <PageHeader
        breadcrumbs={['Beranda', 'Ringkasan Administrasi']}
        title={`Selamat bekerja, ${teacher?.fullName || user?.fullName || 'Guru Kelas V'}`}
        description={`${schoolName} · Tahun Ajaran ${activeYear?.name || '2026/2027'} · Semester ${activeSemester}. Kelola seluruh buku kerja administrasi kelas V tahun demi tahun dengan rapi.`}
        actions={
          canWrite ? (
            <>
              <button
                type="button"
                onClick={() => setNavigation('data_dasar', 'tahun')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 whitespace-nowrap"
              >
                <CalendarPlus className="h-4 w-4 text-brand" /> Siapkan Tahun Ajaran Baru
              </button>
              <button
                type="button"
                onClick={() => setNavigation('pembelajaran', 'editor')}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="h-4 w-4" /> Tambah Modul Ajar
              </button>
              <button
                type="button"
                onClick={() => setNavigation('wali_kelas', 'presensi')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 whitespace-nowrap"
              >
                <UserCheck className="h-4 w-4" /> Input Presensi
              </button>
            </>
          ) : null
        }
      />

      {/* Bilah Identitas Ramping Sekolah & Wali Kelas (Above the Fold) */}
      <div className="ledger-card mb-5 grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex items-center justify-between gap-4 bg-slate-900 px-5 py-4 text-white lg:col-span-7">
          <SchoolAssetImage
            src={SCHOOL_ASSETS.SCHOOL_COURTYARD}
            alt={`Lingkungan sekolah ${schoolName}`}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/55" />
          <div className="relative z-10 flex min-w-0 items-center gap-3.5">
            <div className="flex shrink-0 items-center -space-x-2">
              <div className="h-12 w-12 overflow-hidden rounded-xl border border-amber-300/80 bg-white p-1 shadow-sm">
                <SchoolAssetImage
                  src={SCHOOL_ASSETS.EMBLEM_CREST}
                  alt={`Lambang ${schoolName}`}
                  className="h-full w-full object-contain"
                />
              </div>
              <ArsakalaBrandMark className="h-7 w-7 rounded-md shadow-md ring-2 ring-slate-950/80" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wide text-amber-300">
                ARSAKALA · Satuan Pendidikan Resmi
              </div>
              <h2 className="truncate font-display text-lg font-bold tracking-tight text-white">
                {schoolName}
              </h2>
              <p className="truncate text-xs text-slate-200">
                {school?.address || 'Kec. Poncol, Kab. Magetan'} · Rombel {rombelName} · TA{' '}
                <span className="font-mono-tabular font-semibold">{activeYear?.name || '2026/2027'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNavigation('data_dasar', 'sekolah')}
            className="relative z-10 shrink-0 rounded-lg border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs hover:bg-white/25 whitespace-nowrap"
          >
            Profil &amp; Kop
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-slate-200 px-5 py-3.5 lg:col-span-5 lg:border-t-0 lg:border-l dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-xs dark:border-slate-700">
              <SchoolAssetImage
                src={SCHOOL_ASSETS.TEACHER_PORTRAIT}
                alt={teacher?.fullName || 'Wali Kelas V'}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-brand">
                Wali Kelas {rombelName} · Semester {activeSemester}
              </div>
              <h3 className="truncate font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                {teacher?.fullName || user?.fullName || 'Nurwanto, S.Pd.'}
              </h3>
              <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                {teacher?.nipNuptk && teacher.nipNuptk !== '-'
                  ? `NIP/NUPTK ${teacher.nipNuptk}`
                  : 'NIP/NUPTK belum diisi'}{' '}
                · {teacher?.workEmail || 'guru.kelas5@sdnponcol3.sch.id'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNavigation('data_dasar', 'guru')}
            className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-brand hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Sunting
          </button>
        </div>
      </div>

      {/* Meja Kerja Pagi: Agenda Mengajar Hari Ini & Presensi Cepat 1 Klik */}
      <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="ledger-card rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-brand uppercase">
                <Clock className="h-3.5 w-3.5" /> Meja Kerja Pagi · {todayInfo.weekday}, {todayInfo.formatted}
              </div>
              <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
                Jadwal Mengajar &amp; Jurnal Hari Ini
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setNavigation('administrasi_umum', 'jadwal')}
              className="text-xs font-medium text-brand hover:underline"
            >
              Jadwal Lengkap
            </button>
          </div>

          {(() => {
            const todaySchedules = workspace.schedules
              .filter((s) => s.dayOfWeek === todayInfo.weekday)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            const todayJournals = workspace.teachingJournals.filter((j) => j.date === todayInfo.iso);

            if (todaySchedules.length === 0) {
              return (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Tidak ada jadwal tatap muka rutin untuk hari {todayInfo.weekday}.
                  </p>
                  <p className="mt-1">
                    Anda dapat memanfaatkan waktu untuk menyiapkan Modul Ajar, memeriksa LKPD, atau meninjau Pekan Efektif.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setNavigation('pembelajaran', 'jurnal')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Buka Jurnal Mengajar
                    </button>
                    <button
                      type="button"
                      onClick={() => setNavigation('administrasi_umum', 'minggu_efektif')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Cek Pekan Efektif
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {todaySchedules.map((sc) => {
                  const sub = workspace.subjects.find((s) => s.id === sc.subjectId);
                  const theme = getSubjectTheme(sub?.code || sc.subjectId, sc.subjectName);
                  const journalFilled = todayJournals.some((j) => j.subjectId === sc.subjectId);
                  return (
                    <div key={sc.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <SubjectRealisticSymbol
                          subjectCode={sub?.code || ''}
                          subjectName={sc.subjectName}
                          className="h-8 w-8 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`font-mono-tabular text-[11px] font-bold ${theme.codeTextClass}`}>
                              {sub?.code || theme.shortCode}
                            </span>
                            <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {sc.subjectName}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                            {sc.startTime}–{sc.endTime} · {sc.roomName} · {sc.teacherName}
                          </div>
                        </div>
                      </div>
                      {journalFilled ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Jurnal Diisi
                        </span>
                      ) : canWrite ? (
                        <button
                          type="button"
                          onClick={() =>
                            setNavigation('pembelajaran', 'jurnal', `${sc.subjectId}|${sc.startTime} - ${sc.endTime}`)
                          }
                          className="btn-brand shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                        >
                          Isi Jurnal
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </section>

        <section className="ledger-card rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          {(() => {
            const activeSt = workspace.students.filter((s) => s.status === 'aktif');
            const todayAtt = workspace.attendanceRecords.filter(
              (a) => a.date === todayInfo.iso && a.sessionLabel === 'Harian'
            );

            if (todayAtt.length > 0) {
              const hadir = todayAtt.filter((a) => a.status === 'Hadir').length;
              const sakit = todayAtt.filter((a) => a.status === 'Sakit').length;
              const izin = todayAtt.filter((a) => a.status === 'Izin').length;
              const alpa = todayAtt.filter((a) => a.status === 'Tanpa Keterangan').length;

              return (
                <div>
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div>
                      <div className="text-[11px] font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-400">
                        Presensi Harian Tercatat
                      </div>
                      <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
                        Kehadiran Kelas {rombelName} ({todayInfo.formatted})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNavigation('wali_kelas', 'presensi')}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      Koreksi / Rekap
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2.5 text-center">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-900 dark:bg-emerald-950/30">
                      <div className="font-mono-tabular text-xl font-bold text-emerald-800 dark:text-emerald-300">
                        {hadir}
                      </div>
                      <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Hadir</div>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 dark:border-amber-900 dark:bg-amber-950/30">
                      <div className="font-mono-tabular text-xl font-bold text-amber-800 dark:text-amber-300">
                        {sakit}
                      </div>
                      <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">Sakit</div>
                    </div>
                    <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 dark:border-blue-900 dark:bg-blue-950/30">
                      <div className="font-mono-tabular text-xl font-bold text-blue-800 dark:text-blue-300">
                        {izin}
                      </div>
                      <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400">Izin</div>
                    </div>
                    <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 dark:border-rose-900 dark:bg-rose-950/30">
                      <div className="font-mono-tabular text-xl font-bold text-rose-800 dark:text-rose-300">
                        {alpa}
                      </div>
                      <div className="text-[11px] font-medium text-rose-700 dark:text-rose-400">Alpa</div>
                    </div>
                  </div>
                  {todayAtt.filter((a) => a.status !== 'Hadir').length > 0 && (
                    <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                      Tidak hadir:{' '}
                      {todayAtt
                        .filter((a) => a.status !== 'Hadir')
                        .map((a) => {
                          const st = workspace.students.find((s) => s.id === a.studentId);
                          return `${st?.fullName || a.studentId} (${a.status})`;
                        })
                        .join(', ')}
                    </p>
                  )}
                </div>
              );
            }

            const handleSaveQuickAttendance = async () => {
              if (!activeClass || activeSt.length === 0) return;
              setSavingAttendance(true);
              try {
                const records = activeSt.map((s) => ({
                  classroomId: activeClass.id,
                  academicYearId: activeYearId,
                  studentId: s.id,
                  date: todayInfo.iso,
                  sessionLabel: 'Harian',
                  status: quickAttendanceMap[s.id] || 'Hadir',
                  note: 'Dicatat dari Meja Kerja Pagi',
                  evidenceRef: '',
                }));
                await mutateAndRefresh(
                  () =>
                    apiFetch('/api/attendance/batch', {
                      method: 'POST',
                      body: JSON.stringify({ records }),
                    }),
                  `Presensi ${records.length} murid hari ini tersimpan`
                );
              } finally {
                setSavingAttendance(false);
              }
            };

            const absentCount = activeSt.filter(
              (s) => (quickAttendanceMap[s.id] || 'Hadir') !== 'Hadir'
            ).length;

            return (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-400">
                      Presensi Cepat 1 Klik · Belum Diinput Hari Ini
                    </div>
                    <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
                      Daftar Hadir Kelas {rombelName} ({activeSt.length} Murid)
                    </h2>
                  </div>
                  {canWrite && activeSt.length > 0 && (
                    <button
                      type="button"
                      disabled={savingAttendance}
                      onClick={() => void handleSaveQuickAttendance()}
                      className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
                    >
                      <UserCheck className="h-3.5 w-3.5" />{' '}
                      {savingAttendance
                        ? 'Menyimpan...'
                        : absentCount === 0
                          ? 'Simpan: Semua Hadir'
                          : `Simpan (${activeSt.length - absentCount} H, ${absentCount} S/I/A)`}
                    </button>
                  )}
                </div>

                {activeSt.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada murid aktif pada tahun ajaran ini. Tambahkan murid di menu Data Dasar.
                  </p>
                ) : (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {activeSt.map((s) => {
                      const stStatus = quickAttendanceMap[s.id] || 'Hadir';
                      return (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-xs dark:border-slate-800"
                        >
                          <div className="min-w-0 truncate font-medium text-slate-800 dark:text-slate-100">
                            <span className="mr-1.5 font-mono-tabular text-[11px] text-slate-400">
                              {s.internalCode}
                            </span>
                            {s.fullName}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {(['Hadir', 'Sakit', 'Izin', 'Tanpa Keterangan'] as const).map((opt) => {
                              const shortLabel =
                                opt === 'Hadir' ? 'H' : opt === 'Sakit' ? 'S' : opt === 'Izin' ? 'I' : 'A';
                              const activeOpt = stStatus === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={!canWrite}
                                  title={opt}
                                  onClick={() =>
                                    setQuickAttendanceMap((prev) => ({
                                      ...prev,
                                      [s.id]: opt,
                                    }))
                                  }
                                  className={`h-6 w-6 rounded font-mono-tabular text-[11px] font-bold transition-colors ${
                                    activeOpt
                                      ? opt === 'Hadir'
                                        ? 'bg-emerald-700 text-white'
                                        : opt === 'Sakit'
                                          ? 'bg-amber-600 text-white'
                                          : opt === 'Izin'
                                            ? 'bg-blue-700 text-white'
                                            : 'bg-rose-700 text-white'
                                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                                  }`}
                                >
                                  {shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      </div>

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {summaryCards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={c.onClick}
            className="ledger-card group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</span>
              <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
            </div>
            <div className="mt-2 font-mono-tabular text-3xl font-bold text-slate-900 dark:text-slate-50">
              {c.value}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{c.note}</div>
          </button>
        ))}
      </div>

      {/* Progres Administrasi (Rak Ordner Buku Kerja 1-7 Realistis) & Perlu Ditindaklanjuti */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="ledger-card rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Rak Ordner Administrasi ARSAKALA (Buku Kerja 1–7)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Klik buku kerja untuk langsung menyunting dokumen terkait
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
              TA {activeYear?.name}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {stats.bookProgress.map((b, idx) => {
              const spineColors = [
                '#881320',
                '#0F766E',
                '#B45309',
                '#4338CA',
                '#15803D',
                '#9A3412',
                '#334155',
              ];
              const fillColor = spineColors[idx % spineColors.length]!;
              return (
                <button
                  key={b.title}
                  type="button"
                  onClick={() => setNavigation(b.menu)}
                  className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-stone-50/60 p-3 text-left transition-colors hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700 dark:hover:bg-slate-900"
                >
                  <BukuKerjaSymbol index={idx} className="h-11 w-10 shrink-0 transition-transform group-hover:-translate-y-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-900 group-hover:text-brand dark:text-slate-100">
                        {b.title}
                      </span>
                      <span className="shrink-0 font-mono-tabular text-xs font-bold text-slate-700 dark:text-slate-300">
                        {b.pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${b.pct}%`, backgroundColor: fillColor }}
                      />
                    </div>
                    <p className="mt-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{b.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <div className="space-y-6 lg:col-span-5">
          {/* Perlu Ditindaklanjuti */}
          <section className="ledger-card rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-50">Perlu Ditindaklanjuti</h2>
            {stats.followUps.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Tidak ada temuan mendesak saat ini.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.followUps.map((f, idx) => (
                  <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setNavigation(f.menu, f.sub)}
                      className="flex w-full items-start justify-between gap-3 text-left text-sm text-slate-700 hover:text-brand dark:text-slate-300"
                    >
                      <span>{f.title}</span>
                      <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Ruang Kerja & Media Konkret */}
          <section className="ledger-card rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-50">Meja Kerja &amp; Akses Cepat</h2>
            <div className="mb-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNavigation('pembelajaran', 'jurnal')}
                className="group overflow-hidden rounded-lg border border-slate-200 text-left dark:border-slate-800"
              >
                <div className="h-20 w-full overflow-hidden bg-slate-100">
                  <SchoolAssetImage
                    src={SCHOOL_ASSETS.TEACHER_DESK}
                    alt="Meja kerja administrasi guru SD Negeri Poncol 3"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="p-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">Jurnal &amp; Modul Ajar</div>
                  <div className="text-[11px] text-slate-500">Perangkat Harian</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setNavigation('pembelajaran', 'media')}
                className="group overflow-hidden rounded-lg border border-slate-200 text-left dark:border-slate-800"
              >
                <div className="h-20 w-full overflow-hidden bg-slate-100">
                  <SchoolAssetImage
                    src={SCHOOL_ASSETS.CONCRETE_MEDIA_KIT}
                    alt="Alat peraga dan media belajar konkret Kelas V"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="p-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">Media &amp; LKPD Kelas V</div>
                  <div className="text-[11px] text-slate-500">Alat Peraga Nyata</div>
                </div>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNavigation('pembelajaran', 'editor')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <BookOpen className="h-4 w-4 shrink-0 text-brand" />
                <span>Susun Modul</span>
              </button>
              <button
                type="button"
                onClick={() => setNavigation('wali_kelas', 'presensi')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <CheckSquare className="h-4 w-4 shrink-0 text-brand" />
                <span>Input Presensi</span>
              </button>
              <button
                type="button"
                onClick={() => setNavigation('asesmen', 'nilai')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ClipboardEdit className="h-4 w-4 shrink-0 text-brand" />
                <span>Input Nilai</span>
              </button>
              <button
                type="button"
                onClick={() => setNavigation('wali_kelas', 'catatan')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FileCheck2 className="h-4 w-4 shrink-0 text-brand" />
                <span>Catatan Murid</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Agenda & Aktivitas Terbaru */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="ledger-card rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Agenda Kalender Semester {activeSemester}
            </h2>
            <button
              type="button"
              onClick={() => setNavigation('administrasi_umum', 'kalender')}
              className="text-xs font-medium text-brand hover:underline"
            >
              Lihat Kalender
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada agenda kalender pada semester ini.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingEvents.map((ev) => (
                <div key={ev.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{ev.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-tabular">{formatDateId(ev.date)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{ev.sourceOrigin}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ledger-card rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Aktivitas &amp; Jejak Perubahan Terbaru</h2>
            <button
              type="button"
              onClick={() => setNavigation('pengaturan', 'audit')}
              className="text-xs font-medium text-brand hover:underline"
            >
              Semua Log
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada riwayat aktivitas tercatat.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentLogs.map((log) => (
                <div key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="text-sm text-slate-800 dark:text-slate-100">{log.summary}</div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{log.userName}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-tabular">{formatDateTimeId(log.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
