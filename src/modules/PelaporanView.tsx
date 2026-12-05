import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Plus, Sparkles } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel } from '../components/StatusText';
import { SubjectRealisticSymbol } from '../components/RealisticIcons';
import type { DocStatus } from '../types/app';
import { apiFetch } from '../utils/api';
import { formatDateId } from '../utils/formatters';

type TabKey = 'rekap' | 'rapor' | 'refleksi' | 'laporan';

const REPORT_SECTION_OPTIONS = [
  { key: 'identitas', label: 'Identitas Sekolah, Rombel V-A, & Guru' },
  { key: 'pembelajaran', label: 'Ringkasan Keterlaksanaan TP & Modul Ajar' },
  { key: 'kehadiran', label: 'Rekapitulasi Kehadiran Murid' },
  { key: 'asesmen', label: 'Rekap Hasil Asesmen Tervalidasi per Mapel' },
  { key: 'tindak_lanjut', label: 'Program Remedial & Pengayaan' },
  { key: 'kokurikuler', label: 'Pelaksanaan Program Kokurikuler' },
  { key: 'pembiasaan', label: 'Kegiatan Pembiasaan Kelas Positif' },
  { key: 'refleksi', label: 'Refleksi Profesional Guru' },
];

export function PelaporanView() {
  const { workspace, activeSubTab, activeYearId, activeSemester, mutateAndRefresh, user, openPreview } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('rekap');
  const [selectedSubjectId, setSelectedSubjectId] = useState('sub_bind');
  const [selectedStudentId, setSelectedStudentId] = useState('stu_01');

  // Rapor description editor state
  const [raporForm, setRaporForm] = useState({
    finalScoreDisplay: '',
    formulaExplanation: '',
    evidenceSummary: '',
    descriptionText: '',
    aiDraftUsed: false,
    teacherApproved: false,
    status: 'Draf' as DocStatus,
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState('');

  // Teacher reflection form
  const [reflForm, setReflForm] = useState({
    subjectId: 'sub_bind',
    tpId: 'tp_bind_01',
    lessonPlanId: '',
    scopeType: 'TP' as 'Pertemuan' | 'TP' | 'Mapel' | 'Semester',
    date: new Date().toISOString().slice(0, 10),
    whatWorked: '',
    visibleEvidence: '',
    studentsNeedingSupport: '',
    obstacles: '',
    nextChanges: '',
  });

  // Class report sections selector
  const [selectedSections, setSelectedSections] = useState<Record<string, boolean>>({
    identitas: true,
    pembelajaran: true,
    kehadiran: true,
    asesmen: true,
    tindak_lanjut: true,
    kokurikuler: true,
    pembiasaan: true,
    refleksi: true,
  });
  const [hideStudentPii, setHideStudentPii] = useState(true);

  useEffect(() => {
    if (['rekap', 'rapor', 'refleksi', 'laporan'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  useEffect(() => {
    if (!workspace) return;
    const firstSub = workspace.subjects[0]?.id || '';
    const firstStu = workspace.students[0]?.id || '';
    const firstTp = workspace.learningObjectives[0]?.id || '';
    if (firstSub && !workspace.subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(firstSub);
    }
    if (firstStu && !workspace.students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(firstStu);
    }
    setReflForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
    }));
  }, [workspace, activeYearId, selectedSubjectId, selectedStudentId]);

  const activeStudents = useMemo(
    () => (workspace?.students || []).filter((s) => s.status === 'aktif'),
    [workspace]
  );

  // Sync existing rapor record or auto-compute validated summary when student/subject changes
  const validatedSummary = useMemo(() => {
    if (!workspace) return { count: 0, avg: null as number | null, category: 'Belum Dinilai', evidence: '' };
    const subjectAssessments = workspace.assessments.filter((a) => a.subjectId === selectedSubjectId);
    const asmIds = new Set(subjectAssessments.map((a) => a.id));
    const tpMap = new Map(workspace.learningObjectives.map((t) => [t.id, t]));

    const validatedRows = workspace.assessmentResults.filter(
      (r) => r.studentId === selectedStudentId && asmIds.has(r.assessmentId) && r.isValidated
    );

    const nums = validatedRows.map((r) => r.numericScore).filter((n): n is number => n !== null);
    const avg = nums.length > 0 ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null;
    const latestCat = validatedRows[0]?.categoryGrade || 'Belum Dinilai';
    const evidenceParts = validatedRows.map((r) => {
      const tp = tpMap.get(r.tpId);
      return `${tp?.code || r.tpId}: ${r.evidenceNote || r.descriptionNote || r.categoryGrade}`;
    });

    return {
      count: validatedRows.length,
      avg,
      category: latestCat,
      evidence: evidenceParts.join('; '),
    };
  }, [workspace, selectedStudentId, selectedSubjectId]);

  useEffect(() => {
    if (!workspace) return;
    const existing = workspace.reportDescriptions.find(
      (r) =>
        r.studentId === selectedStudentId &&
        r.subjectId === selectedSubjectId &&
        r.academicYearId === activeYearId &&
        r.semester === activeSemester
    );
    if (existing) {
      setRaporForm({
        finalScoreDisplay: existing.finalScoreDisplay,
        formulaExplanation: existing.formulaExplanation,
        evidenceSummary: existing.evidenceSummary,
        descriptionText: existing.descriptionText,
        aiDraftUsed: existing.aiDraftUsed,
        teacherApproved: existing.teacherApproved,
        status: existing.status,
      });
    } else {
      setRaporForm({
        finalScoreDisplay: validatedSummary.avg !== null ? String(validatedSummary.avg) : validatedSummary.category,
        formulaExplanation: `Rata-rata dari ${validatedSummary.count} nilai asesmen yang sudah divalidasi guru (nilai draf belum dihitung).`,
        evidenceSummary: validatedSummary.evidence || 'Belum ada bukti nilai tervalidasi pada mapel ini.',
        descriptionText: '',
        aiDraftUsed: false,
        teacherApproved: false,
        status: 'Draf',
      });
    }
    setAiNote('');
  }, [workspace, selectedStudentId, selectedSubjectId, activeYearId, activeSemester, validatedSummary]);

  if (!workspace) return null;

  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';
  const isKepsek = user?.role === 'kepala_sekolah';
  const activeYear = workspace.academicYears.find((y) => y.id === activeYearId);
  const activeClass = workspace.classrooms[0];
  const activeSchool = workspace.schools[0];
  const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
  const studentMap = new Map(workspace.students.map((s) => [s.id, s]));
  const tpMap = new Map(workspace.learningObjectives.map((t) => [t.id, t]));

  // Rekap table per subject ONLY from validated scores
  const subjectAssessments = workspace.assessments.filter((a) => a.subjectId === selectedSubjectId);
  const subjectAsmIds = new Set(subjectAssessments.map((a) => a.id));
  const draftPendingCount = workspace.assessmentResults.filter(
    (r) => subjectAsmIds.has(r.assessmentId) && !r.isValidated
  ).length;

  const recapRows = activeStudents.map((st) => {
    const validated = workspace.assessmentResults.filter(
      (r) => r.studentId === st.id && subjectAsmIds.has(r.assessmentId) && r.isValidated
    );
    const nums = validated.map((r) => r.numericScore).filter((n): n is number => n !== null);
    const avg = nums.length > 0 ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : null;
    const latestCat = validated[0]?.categoryGrade || 'Belum Dinilai';
    const rep = workspace.reportDescriptions.find(
      (d) => d.studentId === st.id && d.subjectId === selectedSubjectId && d.semester === activeSemester
    );
    return {
      student: st,
      validatedCount: validated.length,
      avg,
      latestCat,
      reportApproved: rep?.teacherApproved ?? false,
      reportStatus: rep?.status || 'Belum disusun',
    };
  });

  const handleDraftRaporAi = async () => {
    setAiLoading(true);
    setAiNote('');
    try {
      const subjectName = subjectMap.get(selectedSubjectId)?.name || 'Mata Pelajaran';
      const res = await apiFetch<{
        status: string;
        result: { draftDescription?: string; teacherReviewNote?: string };
      }>('/api/ai/draft', {
        method: 'POST',
        body: JSON.stringify({
          action: 'draft_rapor',
          payload: {
            // Privacy guardrail: no student PII sent externally
            subjectName,
            scoreCategory: raporForm.finalScoreDisplay || validatedSummary.category,
            evidenceSummary: raporForm.evidenceSummary,
          },
        }),
      });
      if (res.result.draftDescription) {
        setRaporForm((prev) => ({
          ...prev,
          descriptionText: res.result.draftDescription || prev.descriptionText,
          aiDraftUsed: true,
          teacherApproved: false,
          status: 'Draf',
        }));
      }
      setAiNote(`${res.status}. ${res.result.teacherReviewNote || 'Silakan tinjau, sesuaikan nama/konteks murid, lalu centang persetujuan guru.'}`);
    } catch (err) {
      setAiNote(err instanceof Error ? err.message : 'Gagal membuat draf narasi AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveRapor = async (e: React.FormEvent, overrideStatus?: DocStatus) => {
    e.preventDefault();
    const nextStatus = overrideStatus || (raporForm.teacherApproved ? 'Siap digunakan' : 'Draf');
    await mutateAndRefresh(
      () =>
        apiFetch('/api/report-descriptions', {
          method: 'POST',
          body: JSON.stringify({
            academicYearId: activeYearId,
            semester: activeSemester,
            studentId: selectedStudentId,
            subjectId: selectedSubjectId,
            ...raporForm,
            status: nextStatus,
          }),
        }),
      'Deskripsi capaian / rapor tersimpan'
    );
  };

  const handleExportRekapNilai = () => {
    const subjName = subjectMap.get(selectedSubjectId)?.name || 'Mapel';
    const teacherName = workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.';
    openPreview({
      docKind: 'Rekap_Nilai',
      bookLabel: 'Buku Kerja 7 · Rekap Hasil Belajar',
      title: `Rekap Hasil Belajar Tervalidasi — ${subjName}`,
      subtitle: `Kelas ${activeClass?.rombelName || 'V-A'} · Semester ${activeSemester} · ${activeYear?.name || ''}`,
      subjectName: subjName,
      schoolName: activeSchool?.name || 'SD Negeri Poncol 3',
      teacherName,
      className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
      semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
      yearName: activeYear?.name || '2026/2027',
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'portrait',
      allowedFormats: ['PDF', 'DOCX', 'XLSX', 'CSV'],
      sections: [
        {
          heading: 'Ketentuan Perhitungan',
          paragraphs: [
            `Nilai rekap hanya menghitung entri asesmen berstatus Divalidasi. Ambang sekolah saat ini: ${activeClass?.passingThreshold || 75} (${activeClass?.passingPolicyLabel || 'KKTP Sekolah'}).`,
          ],
          table: {
            columns: ['ID', 'Nama Murid', 'Jml Nilai Tervalidasi', 'Rata-rata', 'Kategori', 'Persetujuan Rapor'],
            rows: recapRows.map((r) => [
              r.student.internalCode,
              r.student.fullName,
              String(r.validatedCount),
              r.avg !== null ? String(r.avg) : '-',
              r.latestCat,
              r.reportApproved ? 'Disetujui Guru' : r.reportStatus,
            ]),
          },
        },
      ],
    });
  };

  const handleGenerateClassReport = () => {
    const sections = [];

    if (selectedSections.identitas) {
      sections.push({
        heading: '1. Identitas Sekolah & Rombel',
        paragraphs: [
          `Sekolah: ${activeSchool?.name || '-'} (NPSN: ${activeSchool?.npsn || '-'})`,
          `Kelas / Fase: ${activeClass?.rombelName || 'V-A'} (${activeClass?.phase || 'Fase C'})`,
          `Tahun Ajaran / Semester: ${activeYear?.name || '2026/2027'} / Semester ${activeSemester}`,
          `Wali Kelas: ${activeClass?.homeroomTeacherName || '-'} | Jumlah Murid Aktif: ${activeStudents.length}`,
        ],
      });
    }

    if (selectedSections.pembelajaran) {
      const tps = workspace.learningObjectives.filter((t) => t.academicYearId === activeYearId);
      const modules = workspace.lessonPlans.filter((m) => m.academicYearId === activeYearId);
      const journals = workspace.teachingJournals.filter((j) => j.academicYearId === activeYearId);
      sections.push({
        heading: '2. Ringkasan Perencanaan & Keterlaksanaan Pembelajaran',
        paragraphs: [
          `Total Tujuan Pembelajaran (TP) Kelas V tercatat: ${tps.length} TP (${tps.filter((t) => t.status === 'Aktif').length} Aktif).`,
          `Total Modul Ajar Pembelajaran Mendalam: ${modules.length} modul (${modules.filter((m) => m.status === 'Disahkan' || m.status === 'Siap digunakan').length} siap/disahkan).`,
          `Total Jurnal Mengajar Terealisasi: ${journals.length} pertemuan.`,
        ],
      });
    }

    if (selectedSections.kehadiran) {
      const totalHadir = workspace.attendanceRecords.filter((a) => a.status === 'Hadir').length;
      const totalSakit = workspace.attendanceRecords.filter((a) => a.status === 'Sakit').length;
      const totalIzin = workspace.attendanceRecords.filter((a) => a.status === 'Izin').length;
      const totalAlpa = workspace.attendanceRecords.filter((a) => a.status === 'Tanpa Keterangan').length;
      sections.push({
        heading: '3. Rekapitulasi Kehadiran Kelas',
        paragraphs: [
          `Total catatan presensi: Hadir ${totalHadir}, Sakit ${totalSakit}, Izin ${totalIzin}, Tanpa Keterangan ${totalAlpa}.`,
        ],
        table: hideStudentPii
          ? undefined
          : {
              columns: ['ID', 'Nama Murid', 'Hadir', 'Sakit', 'Izin', 'Tanpa Keterangan'],
              rows: activeStudents.map((st) => {
                const recs = workspace.attendanceRecords.filter((r) => r.studentId === st.id);
                return [
                  st.internalCode,
                  st.fullName,
                  String(recs.filter((r) => r.status === 'Hadir').length),
                  String(recs.filter((r) => r.status === 'Sakit').length),
                  String(recs.filter((r) => r.status === 'Izin').length),
                  String(recs.filter((r) => r.status === 'Tanpa Keterangan').length),
                ];
              }),
            },
      });
    }

    if (selectedSections.asesmen) {
      sections.push({
        heading: '4. Ringkasan Hasil Asesmen Tervalidasi per Mata Pelajaran',
        table: {
          columns: ['Mata Pelajaran', 'Jumlah Asesmen', 'Entri Tervalidasi', 'Rata-rata Kelas'],
          rows: workspace.subjects
            .filter((s) => s.isActive)
            .map((subj) => {
              const asms = workspace.assessments.filter((a) => a.subjectId === subj.id);
              const ids = new Set(asms.map((a) => a.id));
              const vals = workspace.assessmentResults.filter((r) => ids.has(r.assessmentId) && r.isValidated);
              const nums = vals.map((r) => r.numericScore).filter((n): n is number => n !== null);
              const avg = nums.length > 0 ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1) : '-';
              return [subj.name, String(asms.length), String(vals.length), avg];
            }),
        },
      });
    }

    if (selectedSections.tindak_lanjut) {
      sections.push({
        heading: '5. Rekap Tindak Lanjut Remedial & Pengayaan',
        paragraphs: [
          `Total rencana tindak lanjut: ${workspace.remedialPlans.length} (Selesai: ${
            workspace.remedialPlans.filter((r) => r.status === 'Selesai').length
          }).`,
        ],
      });
    }

    if (selectedSections.kokurikuler) {
      sections.push({
        heading: '6. Pelaksanaan Program Kokurikuler',
        paragraphs: workspace.cocurricularPrograms.map(
          (p) => `${p.name} (${p.theme}) — Status: ${p.status} · Pelaksanaan tercatat: ${
            workspace.cocurricularExecutions.filter((e) => e.programId === p.id).length
          } sesi.`
        ),
      });
    }

    if (selectedSections.pembiasaan) {
      sections.push({
        heading: '7. Catatan Pembiasaan Kelas Positif',
        paragraphs: workspace.classHabits.slice(0, 6).map(
          (h) => `${formatDateId(h.date)} (${h.category}): ${h.activity} — ${h.executionNote}`
        ),
      });
    }

    if (selectedSections.refleksi) {
      sections.push({
        heading: '8. Refleksi Profesional Guru',
        paragraphs: workspace.teacherReflections.map(
          (r) => `[${r.scopeType} · ${formatDateId(r.date)}] Berhasil: ${r.whatWorked} | Perbaikan: ${r.nextChanges}`
        ),
      });
    }

    const teacherName = workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.';
    openPreview({
      docKind: 'Laporan_Kelas',
      bookLabel: 'Buku Kerja 7 · Laporan Kelas',
      title: `Laporan Administrasi & Pembelajaran Kelas ${activeClass?.rombelName || 'V-A'}`,
      subtitle: `Semester ${activeSemester} · Tahun Ajaran ${activeYear?.name || '2026/2027'}${
        hideStudentPii ? ' (Ringkasan Tanpa PII Murid)' : ''
      }`,
      schoolName: activeSchool?.name || 'SD Negeri Poncol 3',
      teacherName,
      className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
      semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
      yearName: activeYear?.name || '2026/2027',
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX'],
      sections,
    });
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={['Pelaporan', 'Rekap, Rapor & Refleksi']}
        title="Pelaporan Hasil Belajar, Deskripsi Rapor & Refleksi Guru"
        description="Rekap nilai hanya menarik entri asesmen yang sudah divalidasi guru. Narasi rapor tidak pernah disahkan otomatis dan wajib persetujuan eksplisit guru."
        obligation="regulasi_nasional"
      />

      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'rekap', l: 'Rekap Hasil Belajar' },
          { k: 'rapor', l: 'Deskripsi Capaian / Rapor' },
          { k: 'refleksi', l: 'Refleksi Guru' },
          { k: 'laporan', l: 'Laporan Kelas (Kepsek/Pengawas)' },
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

      {/* REKAP HASIL BELAJAR */}
      {tab === 'rekap' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Rekapitulasi Nilai Tervalidasi</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Rumus: rata-rata dari nilai asesmen berstatus <strong>Divalidasi</strong>. Nilai draf ({draftPendingCount} entri) otomatis tidak diikutsertakan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SubjectRealisticSymbol
                subjectCode={subjectMap.get(selectedSubjectId)?.code}
                subjectName={subjectMap.get(selectedSubjectId)?.name}
                className="h-7 w-7 shrink-0"
              />
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {workspace.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportRekapNilai}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Pratinjau & Ekspor
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Nama Murid</th>
                  <th className="py-2 pr-3 text-right">Asesmen Tervalidasi</th>
                  <th className="py-2 pr-3 text-right">Rata-rata Numerik</th>
                  <th className="py-2 pr-3">Kategori Terkini</th>
                  <th className="py-2">Status Deskripsi Rapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recapRows.map((r) => (
                  <tr key={r.student.id}>
                    <td className="py-2.5 pr-3 font-mono-tabular">{r.student.internalCode}</td>
                    <td className="py-2.5 pr-3 font-medium">{r.student.fullName}</td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular">{r.validatedCount}</td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular font-semibold">
                      {r.avg !== null ? r.avg : '-'}
                    </td>
                    <td className="py-2.5 pr-3">{r.latestCat}</td>
                    <td className="py-2.5">
                      {r.reportApproved ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Disetujui Guru · {r.reportStatus}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(r.student.id);
                            setTab('rapor');
                          }}
                          className="text-blue-800 hover:underline dark:text-blue-400"
                        >
                          {r.reportStatus} · Susun / Tinjau
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DESKRIPSI CAPAIAN / RAPOR */}
      {tab === 'rapor' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleSaveRapor(e)}
            className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold">Penyusun Deskripsi Capaian / Rapor Semester {activeSemester}</h2>
              <div className="flex flex-wrap gap-2">
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.internalCode})
                    </option>
                  ))}
                </select>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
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

            <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>Ringkasan Tervalidasi ({studentMap.get(selectedStudentId)?.fullName}):</strong>{' '}
                  {validatedSummary.count} entri tervalidasi · Nilai/Kategori: <strong>{raporForm.finalScoreDisplay || '-'}</strong>
                </div>
                <DocStatusLabel status={raporForm.status} />
              </div>
              <div className="mt-1 text-slate-600 dark:text-slate-400">{raporForm.formulaExplanation}</div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Bukti Ketercapaian TP Terpilih
                </label>
                <textarea
                  rows={2}
                  value={raporForm.evidenceSummary}
                  onChange={(e) => setRaporForm({ ...raporForm, evidenceSummary: e.target.value })}
                  disabled={!canEdit}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Narasi Deskripsi Capaian Rapor
                  </label>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={() => void handleDraftRaporAi()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-60 dark:border-slate-700 dark:text-blue-300"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {aiLoading ? 'Menyusun draf...' : 'Saran Draf Narasi Rapor (AI)'}
                    </button>
                  )}
                </div>
                {aiNote && (
                  <p className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                    {aiNote}
                  </p>
                )}
                <textarea
                  rows={4}
                  required
                  placeholder="Tuliskan deskripsi capaian yang spesifik, positif, faktual, dan konstruktif..."
                  value={raporForm.descriptionText}
                  onChange={(e) => setRaporForm({ ...raporForm, descriptionText: e.target.value })}
                  disabled={!canEdit}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              {canEdit && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={raporForm.teacherApproved}
                    onChange={(e) => setRaporForm({ ...raporForm, teacherApproved: e.target.checked })}
                  />
                  Saya telah memeriksa kesesuaian bukti TP dan menyetujui narasi rapor ini (persetujuan eksplisit guru)
                </label>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-500">
                {raporForm.aiDraftUsed && 'Catatan: Menggunakan bantuan draf AI (wajib diverifikasi guru).'}
              </div>
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Simpan Deskripsi Rapor
                  </button>
                )}
                {isKepsek && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => void handleSaveRapor(e, 'Perlu revisi')}
                      className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800"
                    >
                      Tandai Perlu Revisi
                    </button>
                    <button
                      type="button"
                      onClick={(e) => void handleSaveRapor(e, 'Disahkan')}
                      className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Sahkan Deskripsi Rapor
                    </button>
                  </>
                )}
              </div>
            </div>
          </form>

          {/* List all saved report descriptions */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold">Daftar Deskripsi Rapor Tersimpan</h3>
            {workspace.reportDescriptions.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada deskripsi rapor tersimpan.</p>
            ) : (
              <div className="space-y-2.5">
                {workspace.reportDescriptions.map((d) => (
                  <div key={d.id} className="rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>
                        {studentMap.get(d.studentId)?.fullName} — {subjectMap.get(d.subjectId)?.name} (Sem {d.semester})
                      </strong>
                      <div className="flex items-center gap-2">
                        <span>{d.teacherApproved ? 'Disetujui Guru' : 'Belum disetujui guru'}</span>
                        <span aria-hidden="true">·</span>
                        <DocStatusLabel status={d.status} />
                      </div>
                    </div>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{d.descriptionText}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REFLEKSI GURU */}
      {tab === 'refleksi' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold">Catatan & Rekap Refleksi Guru</h2>
            <div className="space-y-3">
              {workspace.teacherReflections.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <strong className="text-slate-900 dark:text-slate-100">
                      Lingkup {r.scopeType} · {subjectMap.get(r.subjectId)?.name || 'Umum Kelas'} ·{' '}
                      {tpMap.get(r.tpId)?.code || ''}
                    </strong>
                    <span className="font-mono-tabular">{formatDateId(r.date)}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 text-xs md:grid-cols-2">
                    <div>
                      <strong>Yang berjalan baik:</strong> {r.whatWorked}
                    </div>
                    <div>
                      <strong>Bukti belajar terlihat:</strong> {r.visibleEvidence || '-'}
                    </div>
                    <div>
                      <strong>Murid butuh dukungan:</strong> {r.studentsNeedingSupport || '-'}
                    </div>
                    <div>
                      <strong>Kendala & perubahan berikutnya:</strong> {r.obstacles || '-'} → {r.nextChanges}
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
                    apiFetch('/api/teacher-reflections', {
                      method: 'POST',
                      body: JSON.stringify({
                        ...reflForm,
                        academicYearId: activeYearId,
                        semester: activeSemester,
                      }),
                    }),
                  'Refleksi guru tersimpan'
                );
              }}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-4 text-sm font-bold">Tambah Refleksi Guru (Pertanyaan Pemandu)</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <select
                  value={reflForm.scopeType}
                  onChange={(e) =>
                    setReflForm({ ...reflForm, scopeType: e.target.value as 'Pertemuan' | 'TP' | 'Mapel' | 'Semester' })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Pertemuan">Per Pertemuan</option>
                  <option value="TP">Per TP</option>
                  <option value="Mapel">Per Mapel</option>
                  <option value="Semester">Akhir Semester</option>
                </select>
                <select
                  value={reflForm.subjectId}
                  onChange={(e) => setReflForm({ ...reflForm, subjectId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={reflForm.date}
                  onChange={(e) => setReflForm({ ...reflForm, date: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="1. Apa yang berjalan baik pada pembelajaran ini? *"
                  value={reflForm.whatWorked}
                  onChange={(e) => setReflForm({ ...reflForm, whatWorked: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="2. Bukti belajar murid yang paling terlihat"
                  value={reflForm.visibleEvidence}
                  onChange={(e) => setReflForm({ ...reflForm, visibleEvidence: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="3. Murid yang membutuhkan dukungan lanjutan"
                  value={reflForm.studentsNeedingSupport}
                  onChange={(e) => setReflForm({ ...reflForm, studentsNeedingSupport: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="4. Kendala lapangan yang ditemui"
                  value={reflForm.obstacles}
                  onChange={(e) => setReflForm({ ...reflForm, obstacles: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="5. Perubahan konkret pada pertemuan / periode berikutnya *"
                  value={reflForm.nextChanges}
                  onChange={(e) => setReflForm({ ...reflForm, nextChanges: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" /> Simpan Refleksi Guru
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* LAPORAN KELAS */}
      {tab === 'laporan' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-1 text-base font-bold">Penyusun Laporan Kelas untuk Kepala Sekolah & Pengawas</h2>
          <p className="mb-4 text-xs text-slate-500">
            Pilih bagian laporan yang ingin digabungkan menjadi satu dokumen PDF atau DOCX siap cetak.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {REPORT_SECTION_OPTIONS.map((opt) => (
              <label
                key={opt.key}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium dark:border-slate-800"
              >
                <input
                  type="checkbox"
                  checked={Boolean(selectedSections[opt.key])}
                  onChange={(e) => setSelectedSections({ ...selectedSections, [opt.key]: e.target.checked })}
                />
                {opt.label}
              </label>
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={hideStudentPii}
                onChange={(e) => setHideStudentPii(e.target.checked)}
              />
              Sajikan sebagai ringkasan agregat kelas tanpa merinci identitas pribadi murid (disarankan saat dibagikan ke pengawas eksternal)
            </label>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={handleGenerateClassReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Download className="h-4 w-4" /> Buka Pratinjau & Ekspor Laporan Kelas
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
