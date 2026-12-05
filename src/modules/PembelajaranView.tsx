import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Plus,
  Printer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel } from '../components/StatusText';
import { SubjectRealisticSymbol } from '../components/RealisticIcons';
import type { DocStatus, LearningResource, LessonPlan, TeachingJournal } from '../types/app';
import { apiFetch } from '../utils/api';
import { formatDateId } from '../utils/formatters';
import { getSubjectTheme } from '../utils/subjectTheme';

type TabKey = 'pustaka' | 'editor' | 'bahan_ajar' | 'lkpd' | 'media' | 'jurnal';

function emptyLessonPlan(subjectId: string, tpId: string, yearId: string, semester: 1 | 2): LessonPlan {
  return {
    id: '',
    schoolId: 'sch_contoh_01',
    academicYearId: yearId,
    classroomId: 'cls_5a_2026',
    subjectId,
    tpId,
    cpId: '',
    atpId: '',
    title: '',
    meetingNumber: 'Pertemuan 1',
    semester,
    durationMinutes: 70,
    topic: '',
    studentReadiness: '',
    diagnosticLinkNote: '',
    deepLearningPrinciples: {
      berkesadaran: '',
      bermakna: '',
      menggembirakan: '',
    },
    learningExperience: {
      memahami: {
        goal: '',
        teacherActivity: '',
        studentActivity: '',
        starterQuestion: '',
        media: '',
        minutes: 20,
        evidence: '',
      },
      mengaplikasikan: {
        goal: '',
        teacherActivity: '',
        studentActivity: '',
        starterQuestion: '',
        media: '',
        minutes: 35,
        evidence: '',
      },
      merefleksikan: {
        goal: '',
        teacherActivity: '',
        studentActivity: '',
        starterQuestion: '',
        media: '',
        minutes: 15,
        evidence: '',
      },
    },
    meetingGoal: '',
    successCriteria: '',
    evidenceOfLearning: '',
    activities: { opening: '', core: '', closing: '' },
    differentiation: { content: '', process: '', product: '' },
    mediaAndSources: '',
    assessmentPlan: { type: 'Formatif', technique: '', instrument: '', followUp: '' },
    reflection: { studentReflection: '', teacherReflection: '', improvementNote: '' },
    reflectiveChecklist: {
      ageAppropriate: false,
      schoolContextAligned: false,
      resourcesAvailable: false,
      deepLearningApplied: false,
    },
    status: 'Draf',
    obligationCategory: 'alat_bantu_direkomendasikan',
    updatedAt: new Date().toISOString(),
  };
}

export function PembelajaranView() {
  const { workspace, activeSubTab, navFilter, activeSemester, activeYearId, mutateAndRefresh, user, openPreview } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('pustaka');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [form, setForm] = useState<LessonPlan>(() => emptyLessonPlan('sub_mat', 'tp_mat_02', activeYearId, activeSemester));
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [consistencyResult, setConsistencyResult] = useState<{
    overallNote: string;
    mismatches: Array<{ area: string; severity: string; finding: string; recommendation: string }>;
  } | null>(null);

  // Resource / LKPD / Media form
  const [resForm, setResForm] = useState({
    id: '',
    resourceType: 'lkpd' as 'bahan_ajar' | 'lkpd' | 'media',
    subjectId: 'sub_mat',
    tpId: 'tp_mat_02',
    lessonPlanId: '',
    title: '',
    topic: '',
    sourceOrigin: 'Disusun Guru Kelas V-A',
    licenseInfo: 'Penggunaan Internal Sekolah',
    isSourceVerified: true,
    copyrightWarning: false,
    formatType: 'Lembar Kerja Cetak (Hemat Tinta)',
    deviceRequirement: 'Tidak memerlukan perangkat digital',
    offlineFallbackNote: 'Tersedia versi cetak luring',
    lkpdTaskType: 'Observasi',
    goal: '',
    instructions: '',
    toolsMaterials: '',
    stimulus: '',
    steps: '',
    questions: '',
    answerSpaceNote: 'Sediakan ruang jawaban yang cukup untuk tulisan murid kelas V.',
    reflection: '',
    rubricNote: '',
    contentSummary: '',
    fileUrlOrRef: '',
    status: 'Siap digunakan' as DocStatus,
  });

  // Journal form
  const [jrnForm, setJrnForm] = useState({
    id: '',
    date: new Date().toISOString().slice(0, 10),
    timeSlot: '07:30 - 09:15',
    subjectId: 'sub_mat',
    tpId: 'tp_mat_02',
    lessonPlanId: 'mod_mat_01',
    material: '',
    activitiesRealized: '',
    attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
    obstacles: '',
    followUp: '',
    teacherConfirmedRealized: false,
  });

  useEffect(() => {
    if (['pustaka', 'editor', 'bahan_ajar', 'lkpd', 'media', 'jurnal'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  useEffect(() => {
    if (!workspace || !navFilter) return;
    if (activeSubTab === 'editor') {
      const targetPlan = workspace.lessonPlans.find((lp) => lp.id === navFilter);
      if (targetPlan) {
        setForm(targetPlan);
      }
    } else if (activeSubTab === 'jurnal') {
      const [subId, slot] = navFilter.split('|');
      const matchedTp = workspace.learningObjectives.find((t) => t.subjectId === subId)?.id;
      const matchedPlan = workspace.lessonPlans.find((l) => l.subjectId === subId)?.id;
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const todayAtt = workspace.attendanceRecords.filter((a) => a.date === todayIso && a.sessionLabel === 'Harian');
      const attSummary =
        todayAtt.length > 0
          ? `${todayAtt.filter((a) => a.status === 'Hadir').length} Hadir, ${todayAtt.filter((a) => a.status === 'Sakit').length} Sakit, ${todayAtt.filter((a) => a.status === 'Izin').length} Izin, ${todayAtt.filter((a) => a.status === 'Tanpa Keterangan').length} Alpa`
          : undefined;
      setJrnForm((prev) => ({
        ...prev,
        date: todayIso,
        subjectId: workspace.subjects.some((s) => s.id === subId) ? subId : prev.subjectId,
        timeSlot: slot || prev.timeSlot,
        tpId: matchedTp || prev.tpId,
        lessonPlanId: matchedPlan || prev.lessonPlanId,
        attendanceSummary: attSummary || prev.attendanceSummary,
      }));
    }
  }, [workspace, activeSubTab, navFilter]);

  useEffect(() => {
    if (!workspace) return;
    const firstSub = workspace.subjects[0]?.id || '';
    const firstTp = workspace.learningObjectives[0]?.id || '';
    const firstPlan = workspace.lessonPlans[0]?.id || '';
    setForm((p) => ({
      ...p,
      schoolId: workspace.schools[0]?.id || p.schoolId,
      academicYearId: activeYearId,
      classroomId: workspace.classrooms[0]?.id || p.classroomId,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
    }));
    setResForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
    }));
    setJrnForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
      lessonPlanId: workspace.lessonPlans.some((l) => l.id === p.lessonPlanId) ? p.lessonPlanId : firstPlan,
    }));
  }, [workspace, activeYearId]);

  if (!workspace) return null;

  const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
  const tpMap = new Map(workspace.learningObjectives.map((t) => [t.id, t]));
  const activeYear = workspace.academicYears.find((y) => y.id === activeYearId);
  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';

  const handleEditPlan = (plan: LessonPlan) => {
    setForm(plan);
    setTab('editor');
  };

  const handleSavePlan = async (e: React.FormEvent, saveAsDraft = false) => {
    e.preventDefault();
    const tp = tpMap.get(form.tpId);
    const payload = {
      ...form,
      cpId: tp?.cpId || form.cpId,
      status: saveAsDraft ? 'Draf' : form.status,
    };
    const saved = await mutateAndRefresh(
      () => apiFetch<LessonPlan>('/api/lesson-plans', { method: 'POST', body: JSON.stringify(payload) }),
      saveAsDraft ? 'Modul ajar disimpan sebagai draf' : 'Modul ajar berhasil disimpan'
    );
    setForm(saved);
  };

  const handleAiFillDeepLearning = async () => {
    const tp = tpMap.get(form.tpId);
    const sub = subjectMap.get(form.subjectId);
    if (!tp) {
      setAiMessage('Pilih Tujuan Pembelajaran (TP) terlebih dahulu sebelum meminta draf AI.');
      return;
    }
    setAiBusy(true);
    setAiMessage('');
    try {
      const res = await apiFetch<{
        status: string;
        result: {
          berkesadaran: string;
          bermakna: string;
          menggembirakan: string;
          memahamiActivity: string;
          mengaplikasikanActivity: string;
          merefleksikanActivity: string;
          starterQuestions: string[];
        };
      }>('/api/ai/draft', {
        method: 'POST',
        body: JSON.stringify({
          action: 'draft_modul_lkpd',
          payload: {
            subjectName: sub?.name || '',
            tpStatement: tp.statement,
            topic: form.topic || tp.material,
          },
        }),
      });
      const r = res.result;
      setForm((prev) => ({
        ...prev,
        status: 'Draf',
        deepLearningPrinciples: {
          berkesadaran: r.berkesadaran || prev.deepLearningPrinciples.berkesadaran,
          bermakna: r.bermakna || prev.deepLearningPrinciples.bermakna,
          menggembirakan: r.menggembirakan || prev.deepLearningPrinciples.menggembirakan,
        },
        learningExperience: {
          ...prev.learningExperience,
          memahami: {
            ...prev.learningExperience.memahami,
            studentActivity: r.memahamiActivity || prev.learningExperience.memahami.studentActivity,
            starterQuestion: r.starterQuestions?.[0] || prev.learningExperience.memahami.starterQuestion,
          },
          mengaplikasikan: {
            ...prev.learningExperience.mengaplikasikan,
            studentActivity: r.mengaplikasikanActivity || prev.learningExperience.mengaplikasikan.studentActivity,
            starterQuestion: r.starterQuestions?.[1] || prev.learningExperience.mengaplikasikan.starterQuestion,
          },
          merefleksikan: {
            ...prev.learningExperience.merefleksikan,
            studentActivity: r.merefleksikanActivity || prev.learningExperience.merefleksikan.studentActivity,
            starterQuestion: r.starterQuestions?.[2] || prev.learningExperience.merefleksikan.starterQuestion,
          },
        },
      }));
      setAiMessage('Draf Pembelajaran Mendalam diisi sebagai DRAF. Silakan tinjau, sesuaikan dengan sarana kelas V, lalu simpan.');
    } catch (err) {
      setAiMessage(err instanceof Error ? err.message : 'Gagal menghubungi asisten AI.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleCheckChainConsistency = async () => {
    setAiBusy(true);
    setAiMessage('');
    try {
      const chainData = {
        cps: workspace.curriculumRefs.filter((c) => c.docType === 'CP').map((c) => ({ id: c.id, subject: c.subjectName, verified: c.isVerified })),
        tps: workspace.learningObjectives.map((t) => ({ id: t.id, code: t.code, cpId: t.cpId, status: t.status })),
        atps: workspace.learningSequences.map((a) => ({ tpId: a.tpId, order: a.orderIndex, hours: a.allocatedHours })),
        lessonPlans: workspace.lessonPlans.map((m) => ({ id: m.id, title: m.title, tpId: m.tpId, status: m.status })),
        assessments: workspace.assessments.map((a) => ({ id: a.id, name: a.name, tpIds: a.tpIds })),
      };
      const res = await apiFetch<{
        result: {
          overallNote: string;
          mismatches: Array<{ area: string; severity: string; finding: string; recommendation: string }>;
        };
      }>('/api/ai/draft', {
        method: 'POST',
        body: JSON.stringify({ action: 'check_consistency', payload: { chainData } }),
      });
      setConsistencyResult(res.result);
    } catch (err) {
      setAiMessage(err instanceof Error ? err.message : 'Gagal memeriksa konsistensi rantai kurikulum.');
    } finally {
      setAiBusy(false);
    }
  };

  const handlePreviewLessonPlan = (plan: LessonPlan) => {
    const sub = subjectMap.get(plan.subjectId)?.name || plan.subjectId;
    const tp = tpMap.get(plan.tpId);
    const activeClass = workspace.classrooms[0];
    const teacherName = workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.';
    const sem = plan.semester || activeSemester;
    openPreview({
      docKind: 'Modul_Ajar',
      bookLabel: 'Buku Kerja 4 · Modul Ajar',
      title: `Modul Ajar: ${plan.title}`,
      subtitle: `${sub} · Kelas V (Fase C) · ${plan.meetingNumber} (${plan.durationMinutes} Menit)`,
      subjectName: sub,
      schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
      teacherName,
      className: activeClass ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})` : 'Kelas V (V-A · Fase C)',
      semesterLabel: sem === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
      yearName: activeYear?.name || '2026/2027',
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'portrait',
      allowedFormats: ['PDF', 'DOCX'],
      sections: [
        {
          heading: '1. Landasan Kurikulum & Kesiapan Murid',
          paragraphs: [
            `Tujuan Pembelajaran: ${tp ? `${tp.code} — ${tp.statement}` : 'Belum ditautkan'}`,
            `Topik / Materi: ${plan.topic}`,
            `Kesiapan Murid: ${plan.studentReadiness || '-'}`,
          ],
        },
        {
          heading: '2. Prinsip Pembelajaran Mendalam',
          paragraphs: [
            `Berkesadaran: ${plan.deepLearningPrinciples.berkesadaran || '-'}`,
            `Bermakna: ${plan.deepLearningPrinciples.bermakna || '-'}`,
            `Menggembirakan: ${plan.deepLearningPrinciples.menggembirakan || '-'}`,
          ],
        },
        {
          heading: '3. Pengalaman Belajar (Memahami, Mengaplikasikan, Merefleksikan)',
          table: {
            columns: ['Tahap', 'Tujuan & Alokasi', 'Aktivitas Guru & Murid', 'Pertanyaan Pemantik & Bukti'],
            rows: [
              [
                'Memahami',
                `${plan.learningExperience.memahami.goal} (${plan.learningExperience.memahami.minutes} mnt)`,
                `Guru: ${plan.learningExperience.memahami.teacherActivity}\nMurid: ${plan.learningExperience.memahami.studentActivity}`,
                `Pemantik: ${plan.learningExperience.memahami.starterQuestion}\nBukti: ${plan.learningExperience.memahami.evidence}`,
              ],
              [
                'Mengaplikasikan',
                `${plan.learningExperience.mengaplikasikan.goal} (${plan.learningExperience.mengaplikasikan.minutes} mnt)`,
                `Guru: ${plan.learningExperience.mengaplikasikan.teacherActivity}\nMurid: ${plan.learningExperience.mengaplikasikan.studentActivity}`,
                `Pemantik: ${plan.learningExperience.mengaplikasikan.starterQuestion}\nBukti: ${plan.learningExperience.mengaplikasikan.evidence}`,
              ],
              [
                'Merefleksikan',
                `${plan.learningExperience.merefleksikan.goal} (${plan.learningExperience.merefleksikan.minutes} mnt)`,
                `Guru: ${plan.learningExperience.merefleksikan.teacherActivity}\nMurid: ${plan.learningExperience.merefleksikan.studentActivity}`,
                `Pemantik: ${plan.learningExperience.merefleksikan.starterQuestion}\nBukti: ${plan.learningExperience.merefleksikan.evidence}`,
              ],
            ],
          },
        },
        {
          heading: '4. Diferensiasi, Asesmen & Refleksi',
          paragraphs: [
            `Diferensiasi Konten/Proses/Produk: ${plan.differentiation.content} | ${plan.differentiation.process} | ${plan.differentiation.product}`,
            `Rencana Asesmen (${plan.assessmentPlan.type}): ${plan.assessmentPlan.technique} — ${plan.assessmentPlan.instrument}`,
            `Refleksi Guru: ${plan.reflection.teacherReflection || '-'}`,
          ],
        },
      ],
    });
  };

  const resetResForm = () => {
    setResForm({
      id: '',
      resourceType: 'lkpd',
      subjectId: 'sub_mat',
      tpId: 'tp_mat_02',
      lessonPlanId: '',
      title: '',
      topic: '',
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Penggunaan Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Kerja Cetak (Hemat Tinta)',
      deviceRequirement: 'Tidak memerlukan perangkat digital',
      offlineFallbackNote: 'Tersedia versi cetak luring',
      lkpdTaskType: 'Observasi',
      goal: '',
      instructions: '',
      toolsMaterials: '',
      stimulus: '',
      steps: '',
      questions: '',
      answerSpaceNote: 'Sediakan ruang jawaban yang cukup untuk tulisan murid kelas V.',
      reflection: '',
      rubricNote: '',
      contentSummary: '',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
    });
  };

  const handleEditResource = (r: LearningResource) => {
    setResForm({
      id: r.id,
      resourceType: r.resourceType,
      subjectId: r.subjectId,
      tpId: r.tpId || '',
      lessonPlanId: r.lessonPlanId || '',
      title: r.title,
      topic: r.topic || '',
      sourceOrigin: r.sourceOrigin || 'Disusun Guru Kelas V-A',
      licenseInfo: r.licenseInfo || 'Penggunaan Internal Sekolah',
      isSourceVerified: r.isSourceVerified,
      copyrightWarning: r.copyrightWarning,
      formatType: r.formatType || '',
      deviceRequirement: r.deviceRequirement || '',
      offlineFallbackNote: r.offlineFallbackNote || '',
      lkpdTaskType: r.lkpdTaskType || 'Observasi',
      goal: r.lkpdComponents?.goal || '',
      instructions: r.lkpdComponents?.instructions || '',
      toolsMaterials: r.lkpdComponents?.toolsMaterials || '',
      stimulus: r.lkpdComponents?.stimulus || '',
      steps: r.lkpdComponents?.steps || '',
      questions: r.lkpdComponents?.questions || '',
      answerSpaceNote: r.lkpdComponents?.answerSpaceNote || 'Sediakan ruang jawaban yang cukup untuk tulisan murid kelas V.',
      reflection: r.lkpdComponents?.reflection || '',
      rubricNote: r.lkpdComponents?.rubricNote || '',
      contentSummary: r.contentSummary || '',
      fileUrlOrRef: r.fileUrlOrRef || '',
      status: r.status || 'Siap digunakan',
    });
  };

  const handleSaveResource = async (e: React.FormEvent, resourceType: 'bahan_ajar' | 'lkpd' | 'media') => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/learning-resources', {
          method: 'POST',
          body: JSON.stringify({
            id: resForm.id || undefined,
            schoolId: workspace.schools[0]?.id || 'sch_contoh_01',
            academicYearId: activeYearId,
            resourceType,
            subjectId: resForm.subjectId,
            tpId: resForm.tpId,
            lessonPlanId: resForm.lessonPlanId,
            title: resForm.title,
            topic: resForm.topic,
            author: user?.fullName || 'Guru Kelas V',
            sourceOrigin: resForm.sourceOrigin,
            licenseInfo: resForm.licenseInfo,
            isSourceVerified: resForm.isSourceVerified,
            copyrightWarning: resForm.copyrightWarning,
            formatType: resForm.formatType,
            deviceRequirement: resForm.deviceRequirement,
            offlineFallbackNote: resForm.offlineFallbackNote,
            lkpdTaskType: resForm.lkpdTaskType,
            lkpdComponents: {
              goal: resForm.goal,
              instructions: resForm.instructions,
              toolsMaterials: resForm.toolsMaterials,
              stimulus: resForm.stimulus,
              steps: resForm.steps,
              questions: resForm.questions,
              answerSpaceNote: resForm.answerSpaceNote || 'Sediakan ruang jawaban yang cukup untuk tulisan murid kelas V.',
              reflection: resForm.reflection,
              rubricNote: resForm.rubricNote,
            },
            contentSummary: resForm.contentSummary,
            fileUrlOrRef: resForm.fileUrlOrRef,
            status: resForm.status,
          }),
        }),
      resForm.id ? 'Perubahan perangkat ajar tersimpan' : 'Perangkat ajar tersimpan'
    );
    resetResForm();
  };

  const handleCopyFromLessonPlan = () => {
    const plan = workspace.lessonPlans.find((l) => l.id === jrnForm.lessonPlanId);
    if (!plan) return;
    setJrnForm((prev) => ({
      ...prev,
      subjectId: plan.subjectId,
      tpId: plan.tpId,
      material: plan.topic,
      activitiesRealized: `[Ringkasan rencana modul "${plan.title}" — harap konfirmasi realisasi]: ${plan.activities.core}`,
      teacherConfirmedRealized: false,
    }));
  };

  const handleEditJournal = (j: TeachingJournal) => {
    setJrnForm({
      id: j.id,
      date: j.date,
      timeSlot: j.timeSlot,
      subjectId: j.subjectId,
      tpId: j.tpId || '',
      lessonPlanId: j.lessonPlanId || '',
      material: j.material,
      activitiesRealized: j.activitiesRealized,
      attendanceSummary: j.attendanceSummary,
      obstacles: j.obstacles || '',
      followUp: j.followUp || '',
      teacherConfirmedRealized: j.teacherConfirmedRealized,
    });
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jrnForm.teacherConfirmedRealized) {
      if (!window.confirm('Anda belum mencentang konfirmasi realisasi mengajar. Simpan sebagai Draf terlebih dahulu?')) {
        return;
      }
    }
    await mutateAndRefresh(
      () =>
        apiFetch('/api/teaching-journals', {
          method: 'POST',
          body: JSON.stringify({
            ...jrnForm,
            id: jrnForm.id || undefined,
            academicYearId: activeYearId,
            classroomId: workspace.classrooms[0]?.id || 'cls_5a_2026',
            status: jrnForm.teacherConfirmedRealized ? 'Siap digunakan' : 'Draf',
          }),
        }),
      jrnForm.id ? 'Perubahan jurnal mengajar tersimpan' : 'Jurnal mengajar tersimpan'
    );
    setJrnForm({
      id: '',
      date: new Date().toISOString().slice(0, 10),
      timeSlot: '07:30 - 09:15',
      subjectId: 'sub_mat',
      tpId: 'tp_mat_02',
      lessonPlanId: 'mod_mat_01',
      material: '',
      activitiesRealized: '',
      attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
      obstacles: '',
      followUp: '',
      teacherConfirmedRealized: false,
    });
  };

  const filteredPlans = workspace.lessonPlans.filter(
    (l) => subjectFilter === 'all' || l.subjectId === subjectFilter
  );

  return (
    <div>
      <PageHeader
        breadcrumbs={['Pembelajaran', 'Modul Ajar & Perangkat']}
        title="Perencanaan Pembelajaran Mendalam, Bahan Ajar, LKPD, Media & Jurnal"
        description="Modul ajar terhubung langsung ke TP dan CP Fase C. Mendukung prinsip Berkesadaran, Bermakna, dan Menggembirakan dengan pengalaman Memahami, Mengaplikasikan, dan Merefleksikan."
        obligation="alat_bantu_direkomendasikan"
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
          {[
            { k: 'pustaka', l: 'Pustaka Modul Ajar' },
            { k: 'editor', l: 'Editor Modul & PM' },
            { k: 'bahan_ajar', l: 'Bahan Ajar' },
            { k: 'lkpd', l: 'LKPD' },
            { k: 'media', l: 'Media Belajar' },
            { k: 'jurnal', l: 'Jurnal Mengajar' },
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

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">Semua Mata Pelajaran</option>
          {workspace.subjects.filter((s) => s.isActive).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* PUSTAKA MODUL AJAR */}
      {tab === 'pustaka' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Menampilkan {filteredPlans.length} modul ajar dengan keterhubungan rantai CP → TP → ATP → Modul → Asesmen.
            </div>
            <div className="flex flex-wrap gap-2">
              {canEdit && (
                <>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleCheckChainConsistency()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Periksa Konsistensi CP–TP–Modul (AI)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForm(emptyLessonPlan('sub_mat', workspace.learningObjectives[0]?.id || '', activeYearId, activeSemester));
                      setTab('editor');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Buat Modul Baru
                  </button>
                </>
              )}
            </div>
          </div>

          {consistencyResult && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900 dark:bg-blue-950/30">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-blue-950 dark:text-blue-100">
                  Hasil Pemeriksaan Konsistensi (Draf AI — Verifikasi Guru)
                </h3>
                <button type="button" onClick={() => setConsistencyResult(null)} className="text-xs text-slate-500">
                  Tutup
                </button>
              </div>
              <p className="mb-3 text-xs text-slate-800 dark:text-slate-200">{consistencyResult.overallNote}</p>
              <div className="space-y-2">
                {consistencyResult.mismatches.map((m, idx) => (
                  <div key={idx} className="rounded-lg border border-blue-200 bg-white p-3 text-xs dark:border-blue-800 dark:bg-slate-900">
                    <div className="font-semibold">
                      [{m.severity}] {m.area}
                    </div>
                    <div className="mt-0.5 text-slate-700 dark:text-slate-300">{m.finding}</div>
                    <div className="mt-1 text-blue-900 dark:text-blue-400">Saran: {m.recommendation}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            {filteredPlans.map((plan) => {
              const sub = subjectMap.get(plan.subjectId);
              const theme = getSubjectTheme(sub?.code || plan.subjectId, sub?.name);
              const tp = tpMap.get(plan.tpId);
              const hasAssessment = workspace.assessments.some((a) => a.tpIds.includes(plan.tpId));
              const hasAtp = workspace.learningSequences.some((a) => a.tpId === plan.tpId);
              return (
                <div key={plan.id} className={`overflow-hidden rounded-xl border bg-white dark:bg-slate-900 ${theme.cardClass}`}>
                  <div className={`flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800 ${theme.headerTintClass}`}>
                    <div className="flex items-start gap-3">
                      <SubjectRealisticSymbol subjectCode={sub?.code} subjectName={sub?.name} className="mt-0.5 h-8 w-8 shrink-0" />
                      <div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          <span className={`font-mono-tabular font-bold ${theme.codeTextClass}`}>{sub?.code || theme.shortCode}</span>
                          <span aria-hidden="true"> · </span>
                          {sub?.name} · Semester {plan.semester} · {plan.meetingNumber} · {plan.durationMinutes} menit
                        </div>
                        <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">{plan.title}</h3>
                      </div>
                    </div>
                    <DocStatusLabel status={plan.status} />
                  </div>
                  <div className="p-5">

                  {/* Indikator Keterhubungan CP -> TP -> ATP -> Modul -> Asesmen */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className={tp?.cpId ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                      CP {tp?.cpId ? '✓' : '!'}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span className={tp ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                      TP {tp ? `(${tp.code}) ✓` : '!'}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span className={hasAtp ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                      ATP {hasAtp ? '✓' : 'Belum dipetakan'}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span className="font-medium text-emerald-700">Modul ✓</span>
                    <span aria-hidden="true">→</span>
                    <span className={hasAssessment ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                      Asesmen {hasAssessment ? '✓' : 'Belum ada'}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handlePreviewLessonPlan(plan)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" /> Pratinjau & Ekspor
                    </button>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void mutateAndRefresh(
                              () => apiFetch(`/api/lesson-plans/${plan.id}/duplicate`, { method: 'POST' }),
                              'Salinan baru modul ajar dibuat'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                        >
                          <Copy className="h-3.5 w-3.5" /> Duplikasi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditPlan(plan)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Buka / Sunting
                        </button>
                      </>
                    )}
                  </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* EDITOR MODUL AJAR & RENCANA PEMBELAJARAN MENDALAM */}
      {tab === 'editor' && (
        <form onSubmit={(e) => void handleSavePlan(e, false)} className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold">Editor Modul Ajar & Rencana Pembelajaran Mendalam</h2>
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleAiFillDeepLearning()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> {aiBusy ? 'Menyusun...' : 'Saran Variasi Kegiatan (AI)'}
                  </button>
                )}
                {form.id && (
                  <button
                    type="button"
                    onClick={() => handlePreviewLessonPlan(form)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" /> Pratinjau
                  </button>
                )}
              </div>
            </div>

            {aiMessage && (
              <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">{aiMessage}</div>
            )}

            {!form.tpId && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                TP belum dipilih. Anda dapat menyimpan modul sebagai Draf atau pilih TP yang sudah tersedia.
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Mata Pelajaran *</label>
                <select
                  value={form.subjectId}
                  onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium">Tujuan Pembelajaran (TP) Terhubung *</label>
                <select
                  value={form.tpId}
                  onChange={(e) => setForm({ ...form, tpId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">-- Pilih TP (atau simpan sebagai draf) --</option>
                  {workspace.learningObjectives
                    .filter((t) => t.subjectId === form.subjectId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.statement}
                      </option>
                    ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium">Judul Modul Ajar *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="mis. Eksplorasi Pecahan Senilai dan Penjumlahan Pecahan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Pertemuan</label>
                  <input
                    type="text"
                    value={form.meetingNumber}
                    onChange={(e) => setForm({ ...form, meetingNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Alokasi (Menit)</label>
                  <input
                    type="number"
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-medium">Kesiapan Murid & Hasil Diagnostik (Tanpa Label Permanen)</label>
                <textarea
                  rows={2}
                  value={form.studentReadiness}
                  onChange={(e) => setForm({ ...form, studentReadiness: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            {/* 3 Prinsip Pembelajaran Mendalam */}
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="mb-3 text-sm font-bold">Prinsip Pembelajaran Mendalam</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Berkesadaran</label>
                  <textarea
                    rows={3}
                    value={form.deepLearningPrinciples.berkesadaran}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deepLearningPrinciples: { ...form.deepLearningPrinciples, berkesadaran: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Bermakna</label>
                  <textarea
                    rows={3}
                    value={form.deepLearningPrinciples.bermakna}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deepLearningPrinciples: { ...form.deepLearningPrinciples, bermakna: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Menggembirakan</label>
                  <textarea
                    rows={3}
                    value={form.deepLearningPrinciples.menggembirakan}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deepLearningPrinciples: { ...form.deepLearningPrinciples, menggembirakan: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>

            {/* 3 Pengalaman Belajar */}
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="mb-3 text-sm font-bold">Pengalaman Belajar (Memahami, Mengaplikasikan, Merefleksikan)</h3>
              <div className="space-y-4">
                {(['memahami', 'mengaplikasikan', 'merefleksikan'] as const).map((stage) => {
                  const stData = form.learningExperience[stage];
                  const stageLabel =
                    stage === 'memahami' ? 'Memahami' : stage === 'mengaplikasikan' ? 'Mengaplikasikan' : 'Merefleksikan';
                  return (
                    <div key={stage} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wide text-blue-900 dark:text-blue-400">
                          {stageLabel}
                        </span>
                        <input
                          type="number"
                          value={stData.minutes}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              learningExperience: {
                                ...form.learningExperience,
                                [stage]: { ...stData, minutes: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <input
                          type="text"
                          placeholder={`Tujuan tahap ${stageLabel}`}
                          value={stData.goal}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              learningExperience: {
                                ...form.learningExperience,
                                [stage]: { ...stData, goal: e.target.value },
                              },
                            })
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <input
                          type="text"
                          placeholder="Pertanyaan pemantik"
                          value={stData.starterQuestion}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              learningExperience: {
                                ...form.learningExperience,
                                [stage]: { ...stData, starterQuestion: e.target.value },
                              },
                            })
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <textarea
                          rows={2}
                          placeholder="Aktivitas guru"
                          value={stData.teacherActivity}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              learningExperience: {
                                ...form.learningExperience,
                                [stage]: { ...stData, teacherActivity: e.target.value },
                              },
                            })
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        <textarea
                          rows={2}
                          placeholder="Aktivitas murid & bukti belajar"
                          value={stData.studentActivity}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              learningExperience: {
                                ...form.learningExperience,
                                [stage]: { ...stData, studentActivity: e.target.value },
                              },
                            })
                          }
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Checklist Reflektif (Bukan Skor Otomatis) */}
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Checklist Reflektif Guru (Peninjauan Kontekstual)
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.reflectiveChecklist.ageAppropriate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        reflectiveChecklist: { ...form.reflectiveChecklist, ageAppropriate: e.target.checked },
                      })
                    }
                  />
                  Aktivitas sesuai tahap usia murid kelas V SD
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.reflectiveChecklist.schoolContextAligned}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        reflectiveChecklist: { ...form.reflectiveChecklist, schoolContextAligned: e.target.checked },
                      })
                    }
                  />
                  Selaras dengan konteks sekolah & budaya lokal
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.reflectiveChecklist.resourcesAvailable}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        reflectiveChecklist: { ...form.reflectiveChecklist, resourcesAvailable: e.target.checked },
                      })
                    }
                  />
                  Alat/media benar-benar tersedia di kelas
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.reflectiveChecklist.deepLearningApplied}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        reflectiveChecklist: { ...form.reflectiveChecklist, deepLearningApplied: e.target.checked },
                      })
                    }
                  />
                  Memberi ruang murid memahami, mengaplikasikan & merefleksikan
                </label>
              </div>
            </div>

            {canEdit && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as LessonPlan['status'] })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Draf">Status: Draf</option>
                  <option value="Siap digunakan">Status: Siap digunakan</option>
                </select>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={(e) => void handleSavePlan(e, true)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    Simpan Draf
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Simpan Modul Ajar
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      )}

      {/* BAHAN AJAR, LKPD, MEDIA */}
      {(tab === 'bahan_ajar' || tab === 'lkpd' || tab === 'media') && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold">
              {tab === 'bahan_ajar'
                ? 'Bahan Ajar dan Sumber Belajar'
                : tab === 'lkpd'
                  ? 'Lembar Kerja Peserta Didik (LKPD) Hemat Tinta'
                  : 'Pustaka Media Pembelajaran'}
            </h2>
            <div className="space-y-3">
              {workspace.learningResources
                .filter((r) => r.resourceType === tab && (subjectFilter === 'all' || r.subjectId === subjectFilter))
                .map((r) => {
                  const sub = subjectMap.get(r.subjectId);
                  const theme = getSubjectTheme(sub?.code || r.subjectId, sub?.name);
                  return (
                  <div key={r.id} className={`rounded-xl border p-4 ${theme.cardClass} bg-white dark:bg-slate-900`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <SubjectRealisticSymbol subjectCode={sub?.code} subjectName={sub?.name} className="mt-0.5 h-7 w-7 shrink-0" />
                        <div>
                          <div className="text-xs text-slate-500">
                            <span className={`font-mono-tabular font-bold ${theme.codeTextClass}`}>{sub?.code || theme.shortCode}</span>
                            <span aria-hidden="true"> · </span>
                            {sub?.name} · {r.formatType} · Lisensi: {r.licenseInfo}
                          </div>
                          <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">{r.title}</h3>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {(!r.isSourceVerified || r.copyrightWarning) && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <ShieldAlert className="h-3.5 w-3.5" /> Periksa Sumber/Hak Cipta
                          </span>
                        )}
                        <DocStatusLabel status={r.status} />
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{r.contentSummary}</p>
                    {r.topic && (
                      <p className="mt-1 text-xs text-slate-500">
                        Topik: {r.topic} {tpMap.get(r.tpId) ? `· TP: ${tpMap.get(r.tpId)?.code}` : ''}
                      </p>
                    )}
                    {r.offlineFallbackNote && (
                      <p className="mt-1 text-xs text-slate-500">Alternatif luring: {r.offlineFallbackNote}</p>
                    )}
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      {r.resourceType === 'lkpd' && (
                        <button
                          type="button"
                          onClick={() =>
                            openPreview({
                              docKind: 'LKPD',
                              bookLabel: 'Buku Kerja 4 · LKPD',
                              title: r.title,
                              subtitle: `${subjectMap.get(r.subjectId)?.name || 'Mata Pelajaran'} · Kelas V · Mode Cetak Hemat Tinta`,
                              subjectName: subjectMap.get(r.subjectId)?.name,
                              schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                              teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                              className: workspace.classrooms[0]
                                ? `Kelas ${workspace.classrooms[0].gradeLevel} (${workspace.classrooms[0].rombelName} · ${workspace.classrooms[0].phase})`
                                : 'Kelas V (V-A · Fase C)',
                              semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
                              yearName: activeYear?.name || '2026/2027',
                              version: 'v1',
                              createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                              preferredOrientation: 'portrait',
                              allowedFormats: ['PDF', 'DOCX'],
                              sections: [
                                {
                                  heading: 'Identitas Murid / Kelompok',
                                  paragraphs: ['Nama / Kelompok: ..........................................   Tanggal: ......................'],
                                },
                                {
                                  heading: 'Tujuan & Petunjuk',
                                  paragraphs: [
                                    `Tujuan: ${r.lkpdComponents.goal}`,
                                    `Petunjuk:\n${r.lkpdComponents.instructions}`,
                                    `Alat/Bahan: ${r.lkpdComponents.toolsMaterials}`,
                                  ],
                                },
                                {
                                  heading: 'Stimulus & Langkah Kerja',
                                  paragraphs: [r.lkpdComponents.stimulus, r.lkpdComponents.steps],
                                },
                                {
                                  heading: 'Pertanyaan / Tugas & Ruang Jawaban',
                                  paragraphs: [
                                    r.lkpdComponents.questions,
                                    `\n[${r.lkpdComponents.answerSpaceNote || 'Ruang Jawaban Murid'}]\n\n\n`,
                                  ],
                                },
                                {
                                  heading: 'Refleksi Singkat Murid & Catatan Rubrik',
                                  paragraphs: [
                                    r.lkpdComponents.reflection,
                                    r.lkpdComponents.rubricNote ? `Catatan Penilaian Guru: ${r.lkpdComponents.rubricNote}` : '',
                                  ].filter(Boolean),
                                },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                        >
                          <Printer className="h-3.5 w-3.5" /> Pratinjau Cetak Hemat Tinta
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleEditResource(r)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Sunting
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}
            </div>
          </div>

          {canEdit && (
            <form
              onSubmit={(e) => void handleSaveResource(e, tab)}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {resForm.id ? 'Sunting' : 'Tambah'}{' '}
                  {tab === 'bahan_ajar' ? 'Bahan Ajar' : tab === 'lkpd' ? 'LKPD' : 'Media Pembelajaran'}
                </h3>
                {resForm.id && (
                  <button
                    type="button"
                    onClick={resetResForm}
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Batal sunting
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <select
                  value={resForm.subjectId}
                  onChange={(e) => setResForm({ ...resForm, subjectId: e.target.value, tpId: '' })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={resForm.tpId}
                  onChange={(e) => setResForm({ ...resForm, tpId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">-- Tautkan TP (opsional) --</option>
                  {workspace.learningObjectives
                    .filter((t) => t.subjectId === resForm.subjectId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.material}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Judul perangkat ajar *"
                  value={resForm.title}
                  onChange={(e) => setResForm({ ...resForm, title: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Topik / pokok bahasan"
                  value={resForm.topic}
                  onChange={(e) => setResForm({ ...resForm, topic: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Format (mis. Lembar Kerja Cetak / Kit Konkret / Teks Kontekstual)"
                  value={resForm.formatType}
                  onChange={(e) => setResForm({ ...resForm, formatType: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Kebutuhan perangkat (mis. Tidak memerlukan gawai)"
                  value={resForm.deviceRequirement}
                  onChange={(e) => setResForm({ ...resForm, deviceRequirement: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Sumber asal materi"
                  value={resForm.sourceOrigin}
                  onChange={(e) => setResForm({ ...resForm, sourceOrigin: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Sumber & Lisensi / Hak Penggunaan"
                  value={resForm.licenseInfo}
                  onChange={(e) => setResForm({ ...resForm, licenseInfo: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Alternatif jika tanpa akses internet"
                  value={resForm.offlineFallbackNote}
                  onChange={(e) => setResForm({ ...resForm, offlineFallbackNote: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={resForm.status}
                  onChange={(e) => setResForm({ ...resForm, status: e.target.value as DocStatus })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Draf">Status: Draf</option>
                  <option value="Siap digunakan">Status: Siap digunakan</option>
                  <option value="Disahkan">Status: Disahkan</option>
                </select>
                <textarea
                  rows={3}
                  required
                  placeholder="Ringkasan isi / uraian materi atau panduan penggunaan *"
                  value={resForm.contentSummary}
                  onChange={(e) => setResForm({ ...resForm, contentSummary: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />

                {tab === 'lkpd' && (
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 md:col-span-2 md:grid-cols-2 dark:border-slate-800">
                    <div className="md:col-span-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                      Komponen Lengkap LKPD (9 Bagian — Siap Cetak Hemat Tinta)
                    </div>
                    <input
                      type="text"
                      placeholder="Jenis tugas LKPD (mis. Observasi / Eksperimen / Pemecahan Masalah)"
                      value={resForm.lkpdTaskType}
                      onChange={(e) => setResForm({ ...resForm, lkpdTaskType: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Alat dan bahan yang dibutuhkan"
                      value={resForm.toolsMaterials}
                      onChange={(e) => setResForm({ ...resForm, toolsMaterials: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={2}
                      placeholder="Tujuan kegiatan LKPD"
                      value={resForm.goal}
                      onChange={(e) => setResForm({ ...resForm, goal: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={2}
                      placeholder="Petunjuk pengerjaan bagi murid"
                      value={resForm.instructions}
                      onChange={(e) => setResForm({ ...resForm, instructions: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={3}
                      placeholder="Stimulus / konteks masalah awal"
                      value={resForm.stimulus}
                      onChange={(e) => setResForm({ ...resForm, stimulus: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={3}
                      placeholder="Langkah kerja bertahap"
                      value={resForm.steps}
                      onChange={(e) => setResForm({ ...resForm, steps: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <textarea
                      rows={3}
                      placeholder="Daftar pertanyaan / tugas utama murid"
                      value={resForm.questions}
                      onChange={(e) => setResForm({ ...resForm, questions: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Catatan ruang jawaban cetak"
                      value={resForm.answerSpaceNote}
                      onChange={(e) => setResForm({ ...resForm, answerSpaceNote: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Refleksi singkat murid"
                      value={resForm.reflection}
                      onChange={(e) => setResForm({ ...resForm, reflection: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      placeholder="Catatan rubrik / kunci penilaian guru"
                      value={resForm.rubricNote}
                      onChange={(e) => setResForm({ ...resForm, rubricNote: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-slate-700 md:col-span-2 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={resForm.isSourceVerified}
                    onChange={(e) => setResForm({ ...resForm, isSourceVerified: e.target.checked })}
                  />
                  Sumber materi dan hak cipta telah diperiksa/aman untuk penggunaan kelas
                </label>
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  <Plus className="h-4 w-4" /> {resForm.id ? 'Simpan Perubahan' : 'Simpan Perangkat'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* JURNAL MENGAJAR */}
      {tab === 'jurnal' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">Jurnal Mengajar Kelas V-A</h2>
                <p className="text-xs text-slate-500">
                  Realisasi belajar dicatat dan dikonfirmasi langsung oleh guru, tidak otomatis dianggap terlaksana dari modul ajar.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openPreview({
                    docKind: 'Jurnal_Mengajar',
                    bookLabel: 'Buku Kerja 4 · Jurnal Mengajar',
                    title: 'Rekap Jurnal Mengajar Kelas V-A',
                    subtitle: `${subjectFilter === 'all' ? 'Semua Mata Pelajaran' : subjectMap.get(subjectFilter)?.name || 'Mata Pelajaran'} · Semester ${activeSemester}`,
                    subjectName: subjectFilter === 'all' ? 'Semua Mata Pelajaran' : subjectMap.get(subjectFilter)?.name,
                    schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                    teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                    className: workspace.classrooms[0]
                      ? `Kelas ${workspace.classrooms[0].gradeLevel} (${workspace.classrooms[0].rombelName} · ${workspace.classrooms[0].phase})`
                      : 'Kelas V (V-A · Fase C)',
                    semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
                    yearName: activeYear?.name || '2026/2027',
                    version: 'v1',
                    createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                    preferredOrientation: 'landscape',
                    allowedFormats: ['PDF', 'DOCX', 'XLSX'],
                    sections: [
                      {
                        heading: 'Catatan Pelaksanaan Pembelajaran',
                        table: {
                          columns: ['Tanggal', 'Mapel', 'Materi', 'Kegiatan Terlaksana', 'Kendala & Tindak Lanjut'],
                          rows: workspace.teachingJournals
                            .filter((j) => subjectFilter === 'all' || j.subjectId === subjectFilter)
                            .map((j) => [
                              `${formatDateId(j.date)} (${j.timeSlot})`,
                              subjectMap.get(j.subjectId)?.name || j.subjectId,
                              j.material,
                              j.activitiesRealized,
                              `${j.obstacles} | Tindak lanjut: ${j.followUp}`,
                            ]),
                        },
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Ekspor Rekap Jurnal
              </button>
            </div>
            <div className="space-y-3">
              {workspace.teachingJournals
                .filter((j) => subjectFilter === 'all' || j.subjectId === subjectFilter)
                .map((j) => {
                  const sub = subjectMap.get(j.subjectId);
                  const theme = getSubjectTheme(sub?.code || j.subjectId, sub?.name);
                  return (
                  <div key={j.id} className={`rounded-xl border p-4 ${theme.cardClass} bg-white dark:bg-slate-900`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                        <SubjectRealisticSymbol subjectCode={sub?.code} subjectName={sub?.name} className="h-6 w-6 shrink-0" />
                        <span className="font-mono-tabular">{formatDateId(j.date)}</span> ({j.timeSlot}) ·{' '}
                        <span className={`font-mono-tabular ${theme.codeTextClass}`}>{sub?.code || theme.shortCode}</span>
                        <span>{sub?.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <DocStatusLabel status={j.teacherConfirmedRealized ? 'Siap digunakan' : 'Draf'} />
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleEditJournal(j)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50 dark:border-slate-700"
                          >
                            <Edit3 className="h-3 w-3" /> Sunting
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm font-medium">{j.material}</p>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{j.activitiesRealized}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Kehadiran: {j.attendanceSummary} · Kendala: {j.obstacles || '-'} · Tindak lanjut: {j.followUp || '-'}
                    </p>
                  </div>
                  );
                })}
            </div>
          </div>

          {canEdit && (
            <form onSubmit={handleSaveJournal} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">
                  {jrnForm.id ? 'Sunting Jurnal Mengajar' : 'Catat Jurnal Mengajar'}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {jrnForm.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setJrnForm({
                          id: '',
                          date: new Date().toISOString().slice(0, 10),
                          timeSlot: '07:30 - 09:15',
                          subjectId: 'sub_mat',
                          tpId: 'tp_mat_02',
                          lessonPlanId: 'mod_mat_01',
                          material: '',
                          activitiesRealized: '',
                          attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
                          obstacles: '',
                          followUp: '',
                          teacherConfirmedRealized: false,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700"
                    >
                      Batal sunting
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyFromLessonPlan}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Copy className="h-3.5 w-3.5" /> Salin Ringkasan dari Modul Ajar
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <input
                  type="date"
                  required
                  value={jrnForm.date}
                  onChange={(e) => setJrnForm({ ...jrnForm, date: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Jam pelajaran (mis. 07:30 - 09:15)"
                  value={jrnForm.timeSlot}
                  onChange={(e) => setJrnForm({ ...jrnForm, timeSlot: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={jrnForm.subjectId}
                  onChange={(e) => setJrnForm({ ...jrnForm, subjectId: e.target.value, tpId: '' })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={jrnForm.tpId}
                  onChange={(e) => setJrnForm({ ...jrnForm, tpId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">-- Tautkan TP (opsional) --</option>
                  {workspace.learningObjectives
                    .filter((t) => t.subjectId === jrnForm.subjectId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.material}
                      </option>
                    ))}
                </select>
                <select
                  value={jrnForm.lessonPlanId}
                  onChange={(e) => setJrnForm({ ...jrnForm, lessonPlanId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">-- Tanpa tautan modul --</option>
                  {workspace.lessonPlans.map((l) => (
                    <option key={l.id} value={l.id}>
                      Modul: {l.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Ringkasan kehadiran murid"
                  value={jrnForm.attendanceSummary}
                  onChange={(e) => setJrnForm({ ...jrnForm, attendanceSummary: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Materi yang diajarkan *"
                  value={jrnForm.material}
                  onChange={(e) => setJrnForm({ ...jrnForm, material: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Kegiatan yang benar-benar terlaksana di kelas *"
                  value={jrnForm.activitiesRealized}
                  onChange={(e) => setJrnForm({ ...jrnForm, activitiesRealized: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Kendala pembelajaran"
                  value={jrnForm.obstacles}
                  onChange={(e) => setJrnForm({ ...jrnForm, obstacles: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Tindak lanjut"
                  value={jrnForm.followUp}
                  onChange={(e) => setJrnForm({ ...jrnForm, followUp: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={jrnForm.teacherConfirmedRealized}
                  onChange={(e) => setJrnForm({ ...jrnForm, teacherConfirmedRealized: e.target.checked })}
                />
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                Saya mengonfirmasi kegiatan pembelajaran di atas benar-benar telah terlaksana.
              </label>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  <Plus className="h-4 w-4" /> {jrnForm.id ? 'Simpan Perubahan Jurnal' : 'Simpan Jurnal Mengajar'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
