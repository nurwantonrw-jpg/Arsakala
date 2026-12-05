import React, { useEffect, useState } from 'react';
import { BookCheck, CheckSquare, Database, Download, Eye, FileArchive, History, RotateCcw, Save, Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel, ObligationText } from '../components/StatusText';
import { SubjectRealisticSymbol } from '../components/RealisticIcons';
import type { DocumentVersion, SupervisionRecord } from '../types/app';
import { apiFetch } from '../utils/api';
import { formatDateId, formatDateTimeId } from '../utils/formatters';
import {
  buildAnnualBundlePayload,
  buildAtpPrintPayload,
  buildBukuKerjaPayload,
  buildPromesPrintPayload,
  buildProtaPrintPayload,
  buildSchedulePrintPayload,
} from '../utils/printBuilders';

type TabKey = 'template' | 'supervisi' | 'ekspor' | 'versi';

const DEFAULT_BUKU_KERJA: Array<{
  bookNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  bookTitle: string;
  checklist: string[];
}> = [
  {
    bookNumber: 1,
    bookTitle: 'Buku Kerja 1 · Data Dasar, Kalender Pendidikan & Minggu Efektif',
    checklist: [
      'Profil sekolah, NIP Kepala Sekolah & identitas Guru Wali lengkap',
      'Kalender Pendidikan & Analisis Pekan Efektif Semester 1–2 terhitung',
      'Jadwal Pelajaran mingguan & Pembagian Tugas sesuai SK sekolah',
    ],
  },
  {
    bookNumber: 2,
    bookTitle: 'Buku Kerja 2 · Kurikulum (KSP, CP Fase C, Analisis CP, TP & ATP)',
    checklist: [
      'KSP & CP Fase C ditelaah dan ditandai sumber resmi',
      'TP terukur & disusun berurutan menjadi ATP per semester',
    ],
  },
  {
    bookNumber: 3,
    bookTitle: 'Buku Kerja 3 · Program Tahunan (Prota) & Program Semester (Promes)',
    checklist: [
      'Alokasi JP Prota & Promes tidak melampaui JP efektif semester',
      'Promes mencantumkan pekan asesmen sumatif dan agenda khusus',
    ],
  },
  {
    bookNumber: 4,
    bookTitle: 'Buku Kerja 4 · Modul Ajar, Bahan Ajar, LKPD & Jurnal Mengajar',
    checklist: [
      'Modul Ajar memuat prinsip Pembelajaran Mendalam & diferensiasi',
      'Bahan ajar / LKPD / media belajar dan Jurnal Mengajar harian terisi',
    ],
  },
  {
    bookNumber: 5,
    bookTitle: 'Buku Kerja 5 · Asesmen, Bank Soal, Rubrik & Program Remedial/Pengayaan',
    checklist: [
      'Kisi-kisi soal, rubrik penilaian & asesmen formatif/sumatif terdokumentasi',
      'Analisis ketuntasan KKTP serta tindak lanjut remedial/pengayaan berjalan',
    ],
  },
  {
    bookNumber: 6,
    bookTitle: 'Buku Kerja 6 · Administrasi Wali Kelas, Denah, Presensi & Buku Penghubung',
    checklist: [
      'Presensi harian murid, denah tempat duduk & pembiasaan kelas tertib',
      'Catatan perkembangan faktual, portofolio & komunikasi orang tua terdokumentasi',
    ],
  },
  {
    bookNumber: 7,
    bookTitle: 'Buku Kerja 7 · Kokurikuler, Refleksi Guru & Arsip Laporan Semester',
    checklist: [
      'Program & jurnal pelaksanaan kokurikuler 7 Kebiasaan terlaksana',
      'Refleksi guru dan arsip pelaporan / cadangan data JSON aman',
    ],
  },
];

export function DokumenView() {
  const { workspace, activeSubTab, activeYearId, activeSemester, mutateAndRefresh, user, openPreview, setNavigation, notifySave } =
    useWorkspace();
  const [tab, setTab] = useState<TabKey>('template');
  const [searchVersion, setSearchVersion] = useState('');
  const [selectedVersion, setSelectedVersion] = useState<DocumentVersion | null>(null);
  const [quickSubjectId, setQuickSubjectId] = useState('sub_bind');
  const [editingSupBook, setEditingSupBook] = useState<SupervisionRecord | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    if (['template', 'supervisi', 'ekspor', 'versi'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  useEffect(() => {
    if (!workspace) return;
    const firstSub = workspace.subjects[0]?.id || '';
    if (firstSub && !workspace.subjects.some((s) => s.id === quickSubjectId)) {
      setQuickSubjectId(firstSub);
    }
  }, [workspace, activeYearId, quickSubjectId]);

  if (!workspace) return null;

  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';
  const canSupervise = Boolean(user);
  const school = workspace.schools[0];
  const teacher = workspace.teachers[0];
  const activeClass = workspace.classrooms[0];
  const activeYear = workspace.academicYears.find((y) => y.id === activeYearId);
  const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
  const tpMap = new Map(workspace.learningObjectives.map((t) => [t.id, t]));

  const filteredVersions = workspace.documentVersions.filter(
    (v) =>
      v.title.toLowerCase().includes(searchVersion.toLowerCase()) ||
      v.entityType.toLowerCase().includes(searchVersion.toLowerCase()) ||
      v.changeSummary.toLowerCase().includes(searchVersion.toLowerCase())
  );

  const handleRestoreVersion = async (ver: DocumentVersion) => {
    if (!window.confirm(`Pulihkan "${ver.title}" ke Versi ${ver.versionNumber}? Versi baru akan dicatat.`)) {
      return;
    }
    await mutateAndRefresh(
      () => apiFetch(`/api/document-versions/${ver.id}/restore`, { method: 'POST' }),
      `Berhasil memulihkan ${ver.title} ke versi ${ver.versionNumber}`
    );
    setSelectedVersion(null);
  };

  const printCtx = {
    workspace,
    activeYearId,
    activeSemester,
    subjectId: quickSubjectId,
    userName: teacher?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
  };

  const launchTemplatePreview = (docKind: string) => {
    const subj = subjectMap.get(quickSubjectId);
    const subjName = subj?.name || 'Semua Mapel';
    const classLabel = `Kelas ${activeClass?.gradeLevel || 'V'} (${activeClass?.rombelName || 'V-A'} · ${activeClass?.phase || 'Fase C'})`;
    const semLabel = activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)';

    if (docKind === 'Prota') {
      openPreview(buildProtaPrintPayload(printCtx));
      return;
    }

    if (docKind === 'Promes') {
      openPreview(buildPromesPrintPayload(printCtx));
      return;
    }

    if (docKind === 'ATP') {
      openPreview(buildAtpPrintPayload(printCtx));
      return;
    }

    if (docKind === 'Jadwal_Pelajaran') {
      openPreview(buildSchedulePrintPayload(printCtx));
      return;
    }

    if (docKind === 'Modul_Ajar') {
      const mod =
        workspace.lessonPlans.find((m) => m.subjectId === quickSubjectId) || workspace.lessonPlans[0];
      if (!mod) {
        setNavigation('pembelajaran', 'editor');
        return;
      }
      openPreview({
        docKind: 'Modul_Ajar',
        bookLabel: 'Buku Kerja 4 · Modul Ajar',
        title: `Modul Ajar: ${mod.title}`,
        subtitle: `${subjectMap.get(mod.subjectId)?.name || subjName} · ${mod.meetingNumber} · ${mod.durationMinutes} menit`,
        subjectName: subjectMap.get(mod.subjectId)?.name || subjName,
        className: classLabel,
        semesterLabel: `Semester ${mod.semester} (${mod.semester === 1 ? 'Ganjil' : 'Genap'})`,
        yearName: activeYear?.name || '2026/2027',
        version: 'v1',
        createdBy: teacher?.fullName || user?.fullName || 'Guru',
        allowedFormats: ['PDF', 'DOCX'],
        sections: [
          {
            heading: 'Prinsip & Pengalaman Pembelajaran Mendalam',
            paragraphs: [
              `TP Terkait: ${tpMap.get(mod.tpId)?.code || ''} — ${tpMap.get(mod.tpId)?.statement || ''}`,
              `Berkesadaran: ${mod.deepLearningPrinciples.berkesadaran}`,
              `Bermakna: ${mod.deepLearningPrinciples.bermakna}`,
              `Menggembirakan: ${mod.deepLearningPrinciples.menggembirakan}`,
              `1) Memahami (${mod.learningExperience.memahami.minutes} mnt): ${mod.learningExperience.memahami.teacherActivity}`,
              `2) Mengaplikasikan (${mod.learningExperience.mengaplikasikan.minutes} mnt): ${mod.learningExperience.mengaplikasikan.teacherActivity}`,
              `3) Merefleksikan (${mod.learningExperience.merefleksikan.minutes} mnt): ${mod.learningExperience.merefleksikan.teacherActivity}`,
            ],
          },
          {
            heading: 'Diferensiasi & Rencana Asesmen',
            paragraphs: [
              `Diferensiasi Konten: ${mod.differentiation.content}`,
              `Diferensiasi Proses: ${mod.differentiation.process}`,
              `Diferensiasi Produk: ${mod.differentiation.product}`,
              `Asesmen (${mod.assessmentPlan.type}): ${mod.assessmentPlan.technique} — ${mod.assessmentPlan.instrument}`,
            ],
          },
        ],
      });
      return;
    }

    if (docKind === 'Jurnal_Mengajar') {
      openPreview({
        docKind: 'Jurnal_Mengajar',
        bookLabel: 'Buku Kerja 4 · Jurnal Mengajar',
        title: 'Jurnal Mengajar Harian',
        subtitle: `${classLabel} · ${semLabel}`,
        subjectName: 'Semua Mata Pelajaran Kelas V',
        className: classLabel,
        semesterLabel: semLabel,
        yearName: activeYear?.name || '2026/2027',
        version: 'v1',
        createdBy: teacher?.fullName || user?.fullName || 'Guru',
        preferredOrientation: 'landscape',
        allowedFormats: ['PDF', 'DOCX', 'XLSX'],
        sections: [
          {
            heading: 'Catatan Pelaksanaan Pembelajaran Harian',
            table: {
              columns: ['Tanggal', 'Mapel', 'Materi', 'Kegiatan Terlaksana', 'Kendala', 'Tindak Lanjut'],
              rows: workspace.teachingJournals.map((j) => [
                formatDateId(j.date),
                subjectMap.get(j.subjectId)?.name || '-',
                j.material,
                j.activitiesRealized,
                j.obstacles || '-',
                j.followUp || '-',
              ]),
            },
          },
        ],
      });
      return;
    }

    if (docKind.includes('Asesmen') || docKind.includes('Kisi') || docKind.includes('Rubrik') || docKind.includes('Remedial')) {
      openPreview(buildBukuKerjaPayload(5, printCtx));
      return;
    }
    if (docKind.includes('Presensi')) {
      openPreview(buildBukuKerjaPayload(6, printCtx));
      return;
    }
    if (docKind.includes('Rapor') || docKind.includes('Rekap') || docKind.includes('Kokurikuler')) {
      openPreview(buildBukuKerjaPayload(7, printCtx));
      return;
    }
    if (docKind.includes('LKPD')) {
      openPreview(buildBukuKerjaPayload(4, printCtx));
      return;
    }
    openPreview(buildBukuKerjaPayload(2, printCtx));
  };

  const mergedSupervisions: SupervisionRecord[] = DEFAULT_BUKU_KERJA.map((tpl) => {
    const existing = workspace.supervisionRecords.find(
      (r) => r.semester === activeSemester && r.bookNumber === tpl.bookNumber
    );
    if (existing) return existing;
    return {
      id: `sup_${activeYearId}_s${activeSemester}_b${tpl.bookNumber}`,
      schoolId: school?.id || 'sch_contoh_01',
      academicYearId: activeYearId,
      semester: activeSemester,
      bookNumber: tpl.bookNumber,
      bookTitle: tpl.bookTitle,
      supervisorName: school?.principalName || 'YAYUK LESTARI, S.Pd',
      supervisorNip: school?.principalNip || '19800330 200901 2 006',
      supervisionDate: '',
      status: 'Belum Diperiksa',
      checklistItems: tpl.checklist.map((label) => ({ label, checked: false })),
      notes: '',
      followUp: '',
      updatedAt: new Date().toISOString(),
    };
  });

  const handleSaveSupervision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupBook) return;
    await mutateAndRefresh(
      () =>
        apiFetch('/api/supervisions', {
          method: 'POST',
          body: JSON.stringify(editingSupBook),
        }),
      `Supervisi Buku Kerja ${editingSupBook.bookNumber} tersimpan`
    );
    setEditingSupBook(null);
  };

  const handleDownloadOneClickBackup = async () => {
    setBackupBusy(true);
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Backup_SDN_Poncol3_KelasV_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notifySave('saved', 'Cadangan JSON berhasil diunduh');
    } catch (err) {
      notifySave('error', err instanceof Error ? err.message : 'Gagal membuat cadangan.');
    } finally {
      setBackupBusy(false);
    }
  };

  const launchAnnualBundlePreview = () => {
    openPreview(buildAnnualBundlePayload(printCtx));
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={['Dokumen', 'Template, Supervisi & Bundel Arsip']}
        title="Pusat Dokumen, Supervisi Buku Kerja 1–7 & Bundel Arsip"
        description="Akses template standar administrasi kelas V, kelola supervisi Kepala Sekolah untuk Buku Kerja 1–7, serta unduh bundel arsip tahunan dan cadangan basis data."
        obligation="alat_bantu_direkomendasikan"
      />

      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'template', l: `Pusat Template (${workspace.documentTemplates.length})` },
          { k: 'supervisi', l: 'Supervisi & Bundel Tahunan' },
          { k: 'ekspor', l: 'Pratinjau & Ekspor Cepat' },
          { k: 'versi', l: `Arsip & Riwayat Versi (${workspace.documentVersions.length})` },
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

      {/* PUSAT TEMPLATE */}
      {tab === 'template' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">14 Template Dokumen Standar Kelas V</h2>
            <div className="flex items-center gap-2 text-xs">
              <SubjectRealisticSymbol
                subjectCode={subjectMap.get(quickSubjectId)?.code}
                subjectName={subjectMap.get(quickSubjectId)?.name}
                className="h-6 w-6 shrink-0"
              />
              <span className="text-slate-500">Mapel pratinjau:</span>
              <select
                value={quickSubjectId}
                onChange={(e) => setQuickSubjectId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {workspace.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {workspace.documentTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Versi {tpl.version} · Pemilik: {tpl.owner} · {formatDateId(tpl.updatedAt)}
                    </span>
                    <DocStatusLabel status={tpl.status} />
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">{tpl.name}</h3>
                  <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                    Format didukung: <strong>{tpl.supportedFormats.join(' / ')}</strong>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <ObligationText category={tpl.obligationCategory} />
                  <button
                    type="button"
                    onClick={() => launchTemplatePreview(tpl.docKind)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Download className="h-3.5 w-3.5" /> Gunakan / Pratinjau
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUPERVISI & BUNDEL ARSIP TAHUNAN */}
      {tab === 'supervisi' && (
        <div className="space-y-6">
          {/* Bundel Arsip Tahunan & Backup 1 Klik */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-50">
                  <FileArchive className="h-4 w-4 text-blue-800 dark:text-blue-400" />
                  Bundel Arsip Tahunan Buku Kerja 1–7 & Cadangan Data
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
                  Cetak atau ekspor satu berkas gabungan lengkap untuk arsip tahunan maupun pemeriksaan pengawas, atau unduh cadangan lengkap seluruh basis data SQLite dalam format JSON.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadOneClickBackup()}
                  disabled={backupBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Database className="h-3.5 w-3.5" />
                  {backupBusy ? 'Menyiapkan JSON...' : 'Unduh Backup JSON (1 Klik)'}
                </button>
                <button
                  type="button"
                  onClick={launchAnnualBundlePreview}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Download className="h-3.5 w-3.5" /> Pratinjau & Cetak Bundel Lengkap (PDF / DOCX)
                </button>
              </div>
            </div>
          </div>

          {/* Supervisi Kepala Sekolah (Buku Kerja 1-7) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-50">
                  <BookCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  Supervisi Administrasi Kepala Sekolah — Semester {activeSemester}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Supervisor: {school?.principalName || 'YAYUK LESTARI, S.Pd'} ·{' '}
                  {mergedSupervisions.filter((s) => s.status === 'Layak / Disahkan').length}/7 Buku Kerja Disahkan
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openPreview({
                    docKind: 'Rekap_Supervisi_Buku_Kerja',
                    bookLabel: 'Buku Kerja 7 · Lembar Supervisi',
                    title: 'Instrumen & Rekap Supervisi Kepala Sekolah (Buku Kerja 1–7)',
                    subtitle: `Tahun Ajaran ${activeYear?.name || '2026/2027'} · Semester ${activeSemester}`,
                    subjectName: 'Supervisi Administrasi Guru Kelas',
                    yearName: activeYear?.name || '2026/2027',
                    version: 'v1',
                    createdBy: teacher?.fullName || user?.fullName || 'Guru Kelas V',
                    preferredOrientation: 'landscape',
                    allowedFormats: ['PDF', 'DOCX'],
                    sections: [
                      {
                        heading: `Hasil Pemeriksaan Administrasi ARSAKALA Kelas ${activeClass?.rombelName || 'V-A'}`,
                        table: {
                          columns: ['Buku', 'Nama Buku Kerja', 'Status', 'Tanggal', 'Catatan Kepala Sekolah', 'Tindak Lanjut'],
                          rows: mergedSupervisions.map((s) => [
                            `Buku ${s.bookNumber}`,
                            s.bookTitle,
                            s.status,
                            s.supervisionDate ? formatDateId(s.supervisionDate) : '-',
                            s.notes || '-',
                            s.followUp || '-',
                          ]),
                        },
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Pratinjau & Cetak Lembar Supervisi
              </button>
            </div>

            <div className="space-y-3">
              {mergedSupervisions.map((sup) => {
                const checkedCount = sup.checklistItems.filter((c) => c.checked).length;
                const isEditing = editingSupBook?.bookNumber === sup.bookNumber && editingSupBook.semester === sup.semester;
                return (
                  <div
                    key={sup.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isEditing
                        ? 'border-blue-500 bg-blue-50/30 dark:border-blue-700 dark:bg-blue-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                            Buku {sup.bookNumber}
                          </span>
                          <span>·</span>
                          <span>
                            Checklist: {checkedCount}/{sup.checklistItems.length}
                          </span>
                          {sup.supervisionDate && (
                            <>
                              <span>·</span>
                              <span className="font-mono-tabular">{formatDateId(sup.supervisionDate)}</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">{sup.bookTitle}</h3>
                        {sup.notes && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                            Catatan: {sup.notes}
                            {sup.followUp ? ` · Tindak lanjut: ${sup.followUp}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <DocStatusLabel status={sup.status} />
                        <button
                          type="button"
                          onClick={() => openPreview(buildBukuKerjaPayload(sup.bookNumber, printCtx))}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-900/30 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                        >
                          <Eye className="h-3.5 w-3.5" /> Cetak Buku {sup.bookNumber}
                        </button>
                        {canSupervise && (
                          <button
                            type="button"
                            onClick={() => setEditingSupBook(isEditing ? null : { ...sup, checklistItems: sup.checklistItems.map((i) => ({ ...i })) })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <CheckSquare className="h-3.5 w-3.5" /> {isEditing ? 'Tutup' : 'Periksa / Isi'}
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && editingSupBook && (
                      <form onSubmit={handleSaveSupervision} className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-xs font-medium">Status Supervisi</label>
                            <select
                              value={editingSupBook.status}
                              onChange={(e) =>
                                setEditingSupBook({
                                  ...editingSupBook,
                                  status: e.target.value as SupervisionRecord['status'],
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            >
                              <option value="Belum Diperiksa">Belum Diperiksa</option>
                              <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                              <option value="Layak / Disahkan">Layak / Disahkan</option>
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium">Tanggal Pemeriksaan</label>
                            <input
                              type="date"
                              value={editingSupBook.supervisionDate}
                              onChange={(e) =>
                                setEditingSupBook({ ...editingSupBook, supervisionDate: e.target.value })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium">Nama Supervisor (Kepala Sekolah)</label>
                            <input
                              type="text"
                              value={editingSupBook.supervisorName}
                              onChange={(e) =>
                                setEditingSupBook({ ...editingSupBook, supervisorName: e.target.value })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>
                        </div>

                        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Checklist Kelengkapan Komponen:
                          </div>
                          {editingSupBook.checklistItems.map((item, idx) => (
                            <label key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                              <input
                                type="checkbox"
                                checked={item.checked}
                                onChange={(e) => {
                                  const next = editingSupBook.checklistItems.map((it, i) =>
                                    i === idx ? { ...it, checked: e.target.checked } : it
                                  );
                                  setEditingSupBook({ ...editingSupBook, checklistItems: next });
                                }}
                                className="mt-0.5 h-4 w-4 rounded"
                              />
                              <span>{item.label}</span>
                            </label>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium">Catatan Supervisi Kepala Sekolah</label>
                            <textarea
                              rows={2}
                              value={editingSupBook.notes}
                              onChange={(e) => setEditingSupBook({ ...editingSupBook, notes: e.target.value })}
                              placeholder="Catatan kelengkapan, kesesuaian kalender, atau apresiasi"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium">Rencana Tindak Lanjut Guru</label>
                            <textarea
                              rows={2}
                              value={editingSupBook.followUp}
                              onChange={(e) => setEditingSupBook({ ...editingSupBook, followUp: e.target.value })}
                              placeholder="Perbaikan atau penyesuaian yang akan dilakukan"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingSupBook(null)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                          >
                            <Save className="h-3.5 w-3.5" /> Simpan Hasil Supervisi
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* EKSPOR CEPAT */}
      {tab === 'ekspor' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Cetak Lengkap per Buku Kerja (Buku 1 – Buku 7)</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Setiap Buku Kerja dicetak lengkap dengan halaman sampul bersih tanpa logo SD/Pemda serta identitas lengkap guru, kelas, semester, tahun ajaran, dan sekolah.
                </p>
              </div>
              <button
                type="button"
                onClick={launchAnnualBundlePreview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileArchive className="h-3.5 w-3.5" /> Bundel Lengkap Buku 1–7
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {DEFAULT_BUKU_KERJA.map((bk) => (
                <button
                  key={bk.bookNumber}
                  type="button"
                  onClick={() => openPreview(buildBukuKerjaPayload(bk.bookNumber, printCtx))}
                  className="flex flex-col items-start justify-between rounded-xl border border-slate-200 p-4 text-left hover:border-blue-400 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div>
                    <div className="text-[11px] font-bold tracking-wide text-amber-700 uppercase dark:text-amber-400">
                      Buku Kerja {bk.bookNumber}
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {bk.bookTitle.replace(`Buku Kerja ${bk.bookNumber} · `, '')}
                    </div>
                  </div>
                  <div className="mt-3 flex w-full items-center justify-between text-xs text-slate-500">
                    <span>Sampul + PDF · DOCX</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-800 dark:text-blue-400">
                      <Eye className="h-3.5 w-3.5" /> Pratinjau &amp; Cetak
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Pratinjau Cetak &amp; Ekspor Perangkat Satuan</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pilih mata pelajaran di kanan untuk mencetak Prota, Promes, ATP, atau Modul Ajar khusus satu mapel beserta sampulnya.
                </p>
              </div>
              <select
                value={quickSubjectId}
                onChange={(e) => setQuickSubjectId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {workspace.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { kind: 'Jadwal_Pelajaran', label: 'Jadwal Pelajaran Mingguan (Matriks)', formats: 'PDF · DOCX · XLSX' },
                { kind: 'Prota', label: 'Program Tahunan (Prota)', formats: 'PDF · DOCX · XLSX' },
                { kind: 'Promes', label: 'Program Semester (Promes)', formats: 'PDF · DOCX · XLSX' },
                { kind: 'ATP', label: 'Alur Tujuan Pembelajaran (ATP)', formats: 'PDF · DOCX · XLSX' },
                { kind: 'Modul_Ajar', label: 'Modul Ajar Pembelajaran Mendalam', formats: 'PDF · DOCX' },
                { kind: 'Jurnal_Mengajar', label: 'Jurnal Mengajar Harian', formats: 'PDF · DOCX · XLSX' },
              ].map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => launchTemplatePreview(item.kind)}
                  className="flex flex-col items-start justify-between rounded-xl border border-slate-200 p-4 text-left hover:border-blue-400 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.label}</div>
                  <div className="mt-2 flex w-full items-center justify-between text-xs text-slate-500">
                    <span>{item.formats}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-800 dark:text-blue-400">
                      <Eye className="h-3.5 w-3.5" /> Pratinjau
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* RIWAYAT VERSI */}
      {tab === 'versi' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Arsip & Riwayat Versi Dokumen</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Setiap pengesahan atau revisi KSP, CP, dan Modul Ajar dicatat otomatis beserta salinan JSON lengkapnya.
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari judul atau jenis..."
                  value={searchVersion}
                  onChange={(e) => setSearchVersion(e.target.value)}
                  className="rounded-lg border border-slate-300 py-1.5 pr-3 pl-8 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            {filteredVersions.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada riwayat versi dokumen yang sesuai filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">Waktu</th>
                      <th className="py-2 pr-3">Jenis</th>
                      <th className="py-2 pr-3">Judul Dokumen</th>
                      <th className="py-2 pr-3">Versi</th>
                      <th className="py-2 pr-3">Pengubah</th>
                      <th className="py-2 pr-3">Ringkasan Perubahan</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredVersions.map((ver) => (
                      <tr key={ver.id}>
                        <td className="py-2.5 pr-3 font-mono-tabular">{formatDateTimeId(ver.createdAt)}</td>
                        <td className="py-2.5 pr-3">{ver.entityType}</td>
                        <td className="py-2.5 pr-3 font-medium">{ver.title}</td>
                        <td className="py-2.5 pr-3 font-mono-tabular">v{ver.versionNumber}</td>
                        <td className="py-2.5 pr-3">{ver.changedBy}</td>
                        <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">{ver.changeSummary}</td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedVersion(ver)}
                            className="mr-2 inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-50 dark:border-slate-700"
                          >
                            <History className="h-3 w-3" /> Lihat Snapshot
                          </button>
                          {canEdit && (ver.entityType === 'LessonPlan' || ver.entityType === 'CurriculumReference') && (
                            <button
                              type="button"
                              onClick={() => void handleRestoreVersion(ver)}
                              className="inline-flex items-center gap-1 rounded bg-blue-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                            >
                              <RotateCcw className="h-3 w-3" /> Pulihkan
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedVersion && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  Snapshot {selectedVersion.title} (Versi {selectedVersion.versionNumber})
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedVersion(null)}
                  className="text-xs text-slate-500 hover:underline"
                >
                  Tutup
                </button>
              </div>
              <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] dark:border-slate-800 dark:bg-slate-950">
                {JSON.stringify(JSON.parse(selectedVersion.snapshotJson || '{}'), null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
