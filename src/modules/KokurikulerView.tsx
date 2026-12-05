import React, { useEffect, useState } from 'react';
import { BookOpen, Download, Edit3, Lock, Plus, ShieldCheck } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel } from '../components/StatusText';
import type { CoCurricularExecution, CoCurricularProgram, DocStatus } from '../types/app';
import { apiFetch } from '../utils/api';
import { formatDateId } from '../utils/formatters';

type TabKey = 'program' | 'pelaksanaan';

export function KokurikulerView() {
  const { workspace, activeSubTab, activeYearId, mutateAndRefresh, user, openPreview } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('program');

  const [progForm, setProgForm] = useState({
    id: '',
    name: '',
    schoolPolicyBasis: 'Program penguatan kokurikuler sekolah tahun ajaran aktif',
    theme: '',
    goal: '',
    targetDimensions: '',
    scheduleText: '',
    picName: '',
    crossSubjects: '',
    activityPlan: '',
    studentInvolvement: '',
    resourcesAndPartners: '',
    successIndicators: '',
    status: 'Draf' as DocStatus,
  });

  const [execForm, setExecForm] = useState({
    id: '',
    programId: '',
    date: new Date().toISOString().slice(0, 10),
    stage: 'Pelaksanaan Kegiatan',
    activity: '',
    attendanceSummary: '',
    evidenceRef: '',
    mediaConsentVerified: true,
    isPrivateGallery: true,
    studentReflection: '',
    teacherReflection: '',
    followUp: '',
  });

  useEffect(() => {
    if (activeSubTab === 'program' || activeSubTab === 'pelaksanaan') {
      setTab(activeSubTab);
    }
  }, [activeSubTab]);

  useEffect(() => {
    const firstProg = workspace?.cocurricularPrograms[0];
    if (firstProg && !execForm.programId) {
      setExecForm((prev) => ({ ...prev, programId: firstProg.id }));
    }
  }, [workspace, execForm.programId]);

  if (!workspace) return null;

  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';
  const activeYear = workspace.academicYears.find((y) => y.id === activeYearId);
  const programs = workspace.cocurricularPrograms.filter((p) => p.academicYearId === activeYearId);
  const programMap = new Map(workspace.cocurricularPrograms.map((p) => [p.id, p]));

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/cocurricular-programs', {
          method: 'POST',
          body: JSON.stringify({
            ...progForm,
            id: progForm.id || undefined,
            schoolId: workspace.schools[0]?.id || 'sch_contoh_01',
            academicYearId: activeYearId,
          }),
        }),
      'Program kokurikuler tersimpan'
    );
    setProgForm({
      id: '',
      name: '',
      schoolPolicyBasis: 'Program penguatan kokurikuler sekolah tahun ajaran aktif',
      theme: '',
      goal: '',
      targetDimensions: '',
      scheduleText: '',
      picName: '',
      crossSubjects: '',
      activityPlan: '',
      studentInvolvement: '',
      resourcesAndPartners: '',
      successIndicators: '',
      status: 'Draf',
    });
  };

  const handleEditProgram = (p: CoCurricularProgram) => {
    setProgForm({
      id: p.id,
      name: p.name,
      schoolPolicyBasis: p.schoolPolicyBasis,
      theme: p.theme,
      goal: p.goal,
      targetDimensions: p.targetDimensions,
      scheduleText: p.scheduleText,
      picName: p.picName,
      crossSubjects: p.crossSubjects,
      activityPlan: p.activityPlan,
      studentInvolvement: p.studentInvolvement,
      resourcesAndPartners: p.resourcesAndPartners,
      successIndicators: p.successIndicators,
      status: p.status,
    });
  };

  const handleEditExecution = (ex: CoCurricularExecution) => {
    setExecForm({
      id: ex.id,
      programId: ex.programId,
      date: ex.date,
      stage: ex.stage,
      activity: ex.activity,
      attendanceSummary: ex.attendanceSummary || '',
      evidenceRef: ex.evidenceRef || '',
      mediaConsentVerified: ex.mediaConsentVerified,
      isPrivateGallery: ex.isPrivateGallery,
      studentReflection: ex.studentReflection || '',
      teacherReflection: ex.teacherReflection || '',
      followUp: ex.followUp || '',
    });
  };

  const handleSaveExecution = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/cocurricular-executions', {
          method: 'POST',
          body: JSON.stringify({
            ...execForm,
            id: execForm.id || undefined,
          }),
        }),
      execForm.id ? 'Perubahan pelaksanaan kokurikuler tersimpan' : 'Pelaksanaan kokurikuler dicatat'
    );
    setExecForm((prev) => ({
      ...prev,
      id: '',
      activity: '',
      attendanceSummary: '',
      evidenceRef: '',
      studentReflection: '',
      teacherReflection: '',
      followUp: '',
    }));
  };

  const handleExportKokurikuler = () => {
    const activeSchool = workspace.schools[0];
    const activeClass = workspace.classrooms[0];
    const teacherName = workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.';
    openPreview({
      docKind: 'Program_Pelaksanaan_Kokurikuler',
      bookLabel: 'Buku Kerja 7 · Kokurikuler',
      title: 'Laporan Program & Pelaksanaan Kokurikuler Kelas V-A',
      subtitle: `Tahun Ajaran ${activeYear?.name || '2026/2027'}`,
      schoolName: activeSchool?.name || 'SD Negeri Poncol 3',
      teacherName,
      className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
      semesterLabel: 'Semester 1 & 2 (Ganjil & Genap)',
      yearName: activeYear?.name || '2026/2027',
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX', 'XLSX'],
      sections: [
        {
          heading: '1. Daftar Program Kokurikuler',
          table: {
            columns: ['Nama Program', 'Tema', 'Lintas Mapel', 'Jadwal', 'Penanggung Jawab', 'Status'],
            rows: programs.map((p) => [
              p.name,
              p.theme,
              p.crossSubjects,
              p.scheduleText,
              p.picName,
              p.status,
            ]),
          },
        },
        {
          heading: '2. Catatan Pelaksanaan & Refleksi',
          table: {
            columns: ['Tanggal', 'Program', 'Tahap', 'Kegiatan', 'Refleksi Guru', 'Izin Media'],
            rows: workspace.cocurricularExecutions.map((ex) => [
              formatDateId(ex.date),
              programMap.get(ex.programId)?.name || '-',
              ex.stage,
              ex.activity,
              ex.teacherReflection || '-',
              ex.mediaConsentVerified ? 'Terverifikasi' : 'Perlu Izin',
            ]),
          },
        },
      ],
    });
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={['Kokurikuler', 'Program & Pelaksanaan']}
        title="Administrasi Kegiatan Kokurikuler Kelas V"
        description="Perencanaan program kokurikuler lintas mata pelajaran dan dokumentasi pelaksanaan dengan kontrol izin publikasi foto/video murid."
        obligation="kebijakan_daerah_sekolah"
        actions={
          <button
            type="button"
            onClick={handleExportKokurikuler}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Pratinjau & Ekspor Laporan
          </button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'program', l: 'Program Kokurikuler' },
          { k: 'pelaksanaan', l: 'Pelaksanaan & Dokumentasi' },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k as TabKey)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.k
                ? 'bg-blue-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {t.l}
          </button>
        ))}
      </div>

      <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-slate-700 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-slate-300">
        <div className="flex items-start gap-2.5">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-900 dark:text-blue-400" />
          <div>
            <span className="font-bold text-slate-900 dark:text-slate-100">
              Acuan Kokurikuler Terkini (Permendikdasmen No. 10 & 13 Tahun 2025):
            </span>{' '}
            Program kokurikuler di SD menguatkan <strong>8 Dimensi Profil Lulusan</strong>,{' '}
            <strong>Gerakan 7 Kebiasaan Anak Indonesia Hebat</strong>, serta kolaborasi lintas mata pelajaran dan
            kemitraan sekolah. Semua contoh program siap disunting sesuai konteks sekolah Anda.
          </div>
        </div>
      </div>

      {tab === 'program' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold">Daftar Program Kokurikuler</h2>
            {programs.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada program kokurikuler tercatat untuk tahun ajaran ini.</p>
            ) : (
              <div className="space-y-3">
                {programs.map((p) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-slate-500">
                          Tema: {p.theme} · Jadwal: {p.scheduleText || '-'} · PIC: {p.picName || '-'}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">{p.name}</h3>
                      </div>
                      <div className="flex items-center gap-3">
                        <DocStatusLabel status={p.status} />
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleEditProgram(p)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50 dark:border-slate-700"
                          >
                            <Edit3 className="h-3 w-3" /> Sunting
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                      <strong>Tujuan:</strong> {p.goal}
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-slate-600 md:grid-cols-2 dark:text-slate-400">
                      <div>
                        <strong>Dimensi / Profil:</strong> {p.targetDimensions || '-'}
                      </div>
                      <div>
                        <strong>Kaitan Lintas Mapel:</strong> {p.crossSubjects || '-'}
                      </div>
                      <div>
                        <strong>Rencana Kegiatan:</strong> {p.activityPlan || '-'}
                      </div>
                      <div>
                        <strong>Indikator Keberhasilan:</strong> {p.successIndicators || '-'}
                      </div>
                      {p.studentInvolvement && (
                        <div>
                          <strong>Pelibatan Murid:</strong> {p.studentInvolvement}
                        </div>
                      )}
                      {p.resourcesAndPartners && (
                        <div>
                          <strong>Sumber Daya & Mitra:</strong> {p.resourcesAndPartners}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {canEdit && (
            <form
              onSubmit={handleSaveProgram}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {progForm.id ? 'Sunting Program Kokurikuler' : 'Tambah Program Kokurikuler'}
                </h3>
                {progForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setProgForm({
                        id: '',
                        name: '',
                        schoolPolicyBasis: 'Program penguatan kokurikuler sekolah tahun ajaran aktif',
                        theme: '',
                        goal: '',
                        targetDimensions: '',
                        scheduleText: '',
                        picName: '',
                        crossSubjects: '',
                        activityPlan: '',
                        studentInvolvement: '',
                        resourcesAndPartners: '',
                        successIndicators: '',
                        status: 'Draf',
                      })
                    }
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Batal sunting
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Nama program kokurikuler *"
                  value={progForm.name}
                  onChange={(e) => setProgForm({ ...progForm, name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={progForm.status}
                  onChange={(e) => setProgForm({ ...progForm, status: e.target.value as DocStatus })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Draf">Draf</option>
                  <option value="Siap digunakan">Siap digunakan</option>
                  <option value="Disahkan">Disahkan</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Tema kegiatan *"
                  value={progForm.theme}
                  onChange={(e) => setProgForm({ ...progForm, theme: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Jadwal pelaksanaan (mis. Jumat, 2 JP/pekan)"
                  value={progForm.scheduleText}
                  onChange={(e) => setProgForm({ ...progForm, scheduleText: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Penanggung jawab (PIC)"
                  value={progForm.picName}
                  onChange={(e) => setProgForm({ ...progForm, picName: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Dasar kebijakan sekolah"
                  value={progForm.schoolPolicyBasis}
                  onChange={(e) => setProgForm({ ...progForm, schoolPolicyBasis: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Dimensi / nilai sasaran (mis. Bernalar kritis, Gotong royong)"
                  value={progForm.targetDimensions}
                  onChange={(e) => setProgForm({ ...progForm, targetDimensions: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Keterkaitan lintas mata pelajaran"
                  value={progForm.crossSubjects}
                  onChange={(e) => setProgForm({ ...progForm, crossSubjects: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Tujuan program *"
                  value={progForm.goal}
                  onChange={(e) => setProgForm({ ...progForm, goal: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Rencana rangkaian aktivitas"
                  value={progForm.activityPlan}
                  onChange={(e) => setProgForm({ ...progForm, activityPlan: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Indikator keberhasilan"
                  value={progForm.successIndicators}
                  onChange={(e) => setProgForm({ ...progForm, successIndicators: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Peran & pelibatan aktif murid"
                  value={progForm.studentInvolvement}
                  onChange={(e) => setProgForm({ ...progForm, studentInvolvement: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Sumber daya, alat & mitra (orang tua / komunitas)"
                  value={progForm.resourcesAndPartners}
                  onChange={(e) => setProgForm({ ...progForm, resourcesAndPartners: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" /> Simpan Program Kokurikuler
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'pelaksanaan' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold">Catatan Pelaksanaan & Dokumentasi Kegiatan</h2>
            <p className="mb-4 text-xs text-slate-500">
              Dokumentasi foto/video murid harus memperhatikan verifikasi izin publikasi dari sekolah/orang tua dan bersifat galeri privat kelas secara bawaan.
            </p>
            {workspace.cocurricularExecutions.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada catatan pelaksanaan kegiatan.</p>
            ) : (
              <div className="space-y-3">
                {workspace.cocurricularExecutions.map((ex) => (
                  <div key={ex.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-bold">
                        {programMap.get(ex.programId)?.name || 'Program'} — {ex.stage}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          {ex.mediaConsentVerified ? (
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                          )}
                          {ex.mediaConsentVerified ? 'Izin dokumentasi terverifikasi' : 'Belum verifikasi izin media'}
                        </span>
                        <span>· {ex.isPrivateGallery ? 'Galeri Privat Sekolah' : 'Boleh dibagikan terbatas'}</span>
                        <span className="font-mono-tabular">· {formatDateId(ex.date)}</span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleEditExecution(ex)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                          >
                            <Edit3 className="h-3 w-3" /> Sunting
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">{ex.activity}</p>
                    <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-slate-500 md:grid-cols-2">
                      <div>Kehadiran: {ex.attendanceSummary || '-'}</div>
                      <div>Bukti / Ref: {ex.evidenceRef || '-'}</div>
                      <div>Refleksi murid: {ex.studentReflection || '-'}</div>
                      <div>Refleksi guru: {ex.teacherReflection || '-'}</div>
                    </div>
                    {ex.followUp && (
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                        Tindak lanjut: {ex.followUp}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {canEdit && (
            <form
              onSubmit={handleSaveExecution}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {execForm.id ? 'Sunting Pelaksanaan Kegiatan Kokurikuler' : 'Catat Pelaksanaan Kegiatan Kokurikuler'}
                </h3>
                {execForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setExecForm({
                        id: '',
                        programId: programs[0]?.id || '',
                        date: new Date().toISOString().slice(0, 10),
                        stage: 'Pelaksanaan Kegiatan',
                        activity: '',
                        attendanceSummary: '',
                        evidenceRef: '',
                        mediaConsentVerified: true,
                        isPrivateGallery: true,
                        studentReflection: '',
                        teacherReflection: '',
                        followUp: '',
                      })
                    }
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Batal sunting
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <select
                  required
                  value={execForm.programId}
                  onChange={(e) => setExecForm({ ...execForm, programId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={execForm.date}
                  onChange={(e) => setExecForm({ ...execForm, date: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Tahap kegiatan (mis. Observasi / Aksi)"
                  value={execForm.stage}
                  onChange={(e) => setExecForm({ ...execForm, stage: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Deskripsi aktivitas terlaksana *"
                  value={execForm.activity}
                  onChange={(e) => setExecForm({ ...execForm, activity: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Ringkasan kehadiran peserta"
                  value={execForm.attendanceSummary}
                  onChange={(e) => setExecForm({ ...execForm, attendanceSummary: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Referensi dokumentasi / tautan internal"
                  value={execForm.evidenceRef}
                  onChange={(e) => setExecForm({ ...execForm, evidenceRef: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Refleksi murid"
                  value={execForm.studentReflection}
                  onChange={(e) => setExecForm({ ...execForm, studentReflection: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Refleksi guru"
                  value={execForm.teacherReflection}
                  onChange={(e) => setExecForm({ ...execForm, teacherReflection: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Tindak lanjut"
                  value={execForm.followUp}
                  onChange={(e) => setExecForm({ ...execForm, followUp: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-5 text-xs text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={execForm.mediaConsentVerified}
                    onChange={(e) => setExecForm({ ...execForm, mediaConsentVerified: e.target.checked })}
                  />
                  Izin publikasi foto/video murid telah diverifikasi
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={execForm.isPrivateGallery}
                    onChange={(e) => setExecForm({ ...execForm, isPrivateGallery: e.target.checked })}
                  />
                  Simpan sebagai galeri privat sekolah (bawaan aman)
                </label>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" /> Simpan Catatan Pelaksanaan
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
