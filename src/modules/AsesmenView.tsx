import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Download, Edit2, Plus, Printer, Search, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel } from '../components/StatusText';
import { SubjectRealisticSymbol } from '../components/RealisticIcons';
import type { Assessment, AssessmentResult, QuestionItem, Rubric, RubricCriterion } from '../types/app';
import { apiFetch } from '../utils/api';
import { parseSpreadsheetFile } from '../utils/exporters';
import { formatDateId } from '../utils/formatters';

type TabKey = 'pusat' | 'diagnostik' | 'bank_soal' | 'rubrik' | 'nilai' | 'analisis' | 'remedial';

const COGNITIVE_LEVELS = [
  'Mengingat (C1)',
  'Memahami (C2)',
  'Menerapkan (C3)',
  'Menganalisis (C4)',
  'Mengevaluasi (C5)',
  'Mencipta (C6)',
];

const emptyCriterion = (weight = 50): RubricCriterion => ({
  aspect: '',
  weightPercent: weight,
  levels: {
    perluBimbingan: 'Memerlukan pendampingan langsung pada setiap langkah.',
    cukup: 'Mampu memenuhi sebagian indikator dengan pengingat.',
    baik: 'Memenuhi indikator dengan tepat dan runtut.',
    sangatBaik: 'Memenuhi indikator secara mandiri, teliti, dan mampu memberi contoh/refleksi.',
  },
  evidenceExample: 'Lembar pengamatan / produk karya murid',
});

function stripOptionPrefix(opt: string): string {
  return String(opt || '').replace(/^[A-Da-d][.)]\s*/, '').trim();
}

function formatOptionLabel(idx: number, raw: string): string {
  const letters = ['A', 'B', 'C', 'D'];
  const cleaned = stripOptionPrefix(raw);
  return cleaned ? `${letters[idx]}. ${cleaned}` : '';
}

export function AsesmenView() {
  const { workspace, activeSubTab, activeSemester, activeYearId, mutateAndRefresh, notifySave, user, openPreview } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('pusat');
  const [stageFilter, setStageFilter] = useState('all');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>('asm_form_01');
  const [draftScores, setDraftScores] = useState<Record<string, { score: string; category: AssessmentResult['categoryGrade']; desc: string }>>({});
  const [aiSummary, setAiSummary] = useState<{
    strengthSummary: string;
    needsReinforcementSummary: string;
    suggestedFollowUpGroups: string[];
    teacherCautionNote: string;
  } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  // Filters & inline edit/delete state for Bank Soal & Rubrik
  const [queSubjectFilter, setQueSubjectFilter] = useState<string>('all');
  const [queSemesterFilter, setQueSemesterFilter] = useState<'all' | '1' | '2'>('all');
  const [queTypeFilter, setQueTypeFilter] = useState<string>('all');
  const [queSearch, setQueSearch] = useState<string>('');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [confirmDeleteQueId, setConfirmDeleteQueId] = useState<string | null>(null);

  const [rubSubjectFilter, setRubSubjectFilter] = useState<string>('all');
  const [editingRubricId, setEditingRubricId] = useState<string | null>(null);
  const [confirmDeleteRubId, setConfirmDeleteRubId] = useState<string | null>(null);

  const queFormRef = useRef<HTMLFormElement | null>(null);
  const rubFormRef = useRef<HTMLFormElement | null>(null);

  // Forms
  const [asmForm, setAsmForm] = useState({
    name: '',
    subjectId: 'sub_mat',
    tpId: 'tp_mat_02',
    assessmentType: 'Formatif' as Assessment['assessmentType'],
    method: 'Tes Tertulis' as Assessment['method'],
    date: new Date().toISOString().slice(0, 10),
    technique: '',
    instrumentSummary: '',
    diagnosticAspect: '',
    diagnosticImplication: '',
  });

  const [queForm, setQueForm] = useState({
    subjectId: 'sub_mat',
    assessmentId: 'asm_form_01',
    tpId: 'tp_mat_02',
    semester: 1 as 1 | 2,
    material: '',
    indicator: '',
    questionType: 'Pilihan Ganda' as QuestionItem['questionType'],
    cognitiveLevel: 'Menerapkan (C3)',
    stimulus: '',
    promptText: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    answerKey: '',
    maxScore: 2,
    scoringGuide: 'Benar = 2, Salah = 0.',
  });

  const [rubForm, setRubForm] = useState({
    name: '',
    subjectId: 'sub_ipas',
    tpId: 'tp_ipas_01',
    assessmentId: 'asm_sum_01',
    rubricType: 'Analitik' as Rubric['rubricType'],
    performanceForm: 'Praktik / Produk',
    useWeights: true,
    criteria: [emptyCriterion(40), emptyCriterion(30), emptyCriterion(30)] as RubricCriterion[],
  });

  const [remForm, setRemForm] = useState({
    assessmentId: 'asm_sum_01',
    tpId: 'tp_ipas_01',
    studentId: 'stu_02',
    planType: 'Remedial',
    strategy: 'Pendampingan',
    planDate: new Date().toISOString().slice(0, 10),
    material: '',
    method: '',
    initialScore: 72,
    followUpScore: '',
    outcomeNote: '',
  });

  useEffect(() => {
    if (['pusat', 'diagnostik', 'bank_soal', 'rubrik', 'nilai', 'analisis', 'remedial'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  useEffect(() => {
    if (!workspace) return;
    const firstSub = workspace.subjects[0]?.id || '';
    const firstTp = workspace.learningObjectives[0]?.id || '';
    const firstAsm = workspace.assessments[0]?.id || '';
    const firstStu = workspace.students[0]?.id || '';
    setAsmForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
    }));
    setQueForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
      assessmentId: workspace.assessments.some((a) => a.id === p.assessmentId) ? p.assessmentId : firstAsm,
    }));
    setRubForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
      assessmentId: workspace.assessments.some((a) => a.id === p.assessmentId) ? p.assessmentId : firstAsm,
    }));
    setRemForm((p) => ({
      ...p,
      assessmentId: workspace.assessments.some((a) => a.id === p.assessmentId) ? p.assessmentId : firstAsm,
      tpId: workspace.learningObjectives.some((t) => t.id === p.tpId) ? p.tpId : firstTp,
      studentId: workspace.students.some((s) => s.id === p.studentId) ? p.studentId : firstStu,
    }));
  }, [workspace, activeYearId]);

  const activeStudents = useMemo(
    () => (workspace?.students || []).filter((s) => s.status === 'aktif'),
    [workspace]
  );

  const selectedAsm = useMemo(
    () => workspace?.assessments.find((a) => a.id === selectedAssessmentId) || workspace?.assessments[0],
    [workspace, selectedAssessmentId]
  );

  useEffect(() => {
    if (!workspace || !selectedAsm) return;
    const next: Record<string, { score: string; category: AssessmentResult['categoryGrade']; desc: string }> = {};
    for (const st of activeStudents) {
      const existing = workspace.assessmentResults.find(
        (r) => r.assessmentId === selectedAsm.id && r.studentId === st.id
      );
      next[st.id] = {
        score: existing?.numericScore !== null && existing?.numericScore !== undefined ? String(existing.numericScore) : '',
        category: existing?.categoryGrade || 'Belum Dinilai',
        desc: existing?.descriptionNote || '',
      };
    }
    setDraftScores(next);
  }, [workspace, selectedAsm, activeStudents]);

  if (!workspace) return null;

  const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
  const tpMap = new Map(workspace.learningObjectives.map((t) => [t.id, t]));
  const studentMap = new Map(workspace.students.map((s) => [s.id, s]));
  const activeClass = workspace.classrooms[0];
  const activeYear = workspace.academicYears.find((y) => y.id === activeYearId);
  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';

  const handleSaveAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/assessments', {
          method: 'POST',
          body: JSON.stringify({
            ...asmForm,
            tpIds: [asmForm.tpId],
            academicYearId: activeYearId,
            classroomId: activeClass?.id,
            stageStatus: 'belum_dilaksanakan',
            docStatus: 'Siap digunakan',
          }),
        }),
      'Asesmen baru ditambahkan'
    );
    setAsmForm({ ...asmForm, name: '', technique: '', instrumentSummary: '' });
  };

  const resetQueForm = (subjectId?: string) => {
    const targetSub = subjectId || workspace.subjects[0]?.id || 'sub_mat';
    const matchingTp = workspace.learningObjectives.find((t) => t.subjectId === targetSub) || workspace.learningObjectives[0];
    setEditingQuestionId(null);
    setQueForm({
      subjectId: targetSub,
      assessmentId: workspace.assessments[0]?.id || '',
      tpId: matchingTp?.id || '',
      semester: matchingTp?.semesterTarget || 1,
      material: '',
      indicator: '',
      questionType: 'Pilihan Ganda',
      cognitiveLevel: 'Menerapkan (C3)',
      stimulus: '',
      promptText: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      answerKey: '',
      maxScore: 2,
      scoringGuide: 'Benar = 2, Salah = 0.',
    });
  };

  const resetRubForm = (subjectId?: string) => {
    const targetSub = subjectId || workspace.subjects[0]?.id || 'sub_ipas';
    const matchingTp = workspace.learningObjectives.find((t) => t.subjectId === targetSub) || workspace.learningObjectives[0];
    setEditingRubricId(null);
    setRubForm({
      name: '',
      subjectId: targetSub,
      tpId: matchingTp?.id || '',
      assessmentId: workspace.assessments.find((a) => a.subjectId === targetSub)?.id || '',
      rubricType: 'Analitik',
      performanceForm: 'Praktik / Produk',
      useWeights: true,
      criteria: [emptyCriterion(40), emptyCriterion(30), emptyCriterion(30)],
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const compiledOptions =
      queForm.questionType === 'Pilihan Ganda'
        ? [queForm.optionA, queForm.optionB, queForm.optionC, queForm.optionD]
            .map((raw, idx) => formatOptionLabel(idx, raw))
            .filter(Boolean)
        : [];
    if (queForm.questionType === 'Pilihan Ganda' && compiledOptions.length < 2) {
      notifySave('error', 'Soal Pilihan Ganda minimal membutuhkan 2 pilihan jawaban (A dan B).');
      return;
    }

    const existingQue = editingQuestionId
      ? workspace.questionItems.find((item) => item.id === editingQuestionId)
      : undefined;

    await mutateAndRefresh(
      () =>
        apiFetch('/api/question-items', {
          method: 'POST',
          body: JSON.stringify({
            id: editingQuestionId || undefined,
            schoolId: activeClass?.schoolId,
            subjectId: queForm.subjectId,
            assessmentId: queForm.assessmentId,
            tpId: queForm.tpId,
            semester: queForm.semester,
            material: queForm.material,
            indicator: queForm.indicator,
            questionType: queForm.questionType,
            cognitiveLevel: queForm.cognitiveLevel,
            stimulus: queForm.stimulus,
            promptText: queForm.promptText,
            options: compiledOptions,
            answerKey: queForm.answerKey,
            maxScore: Number(queForm.maxScore) || 10,
            scoringGuide: queForm.scoringGuide,
            author: existingQue?.author || user?.fullName || 'Guru Kelas V-A',
            source: existingQue?.source || 'Bank Soal Guru Kelas V',
            reviewStatus: existingQue?.reviewStatus || 'Siap',
            version: existingQue?.version || '1.0',
            reuseWarningCount: existingQue?.reuseWarningCount || 0,
          }),
        }),
      editingQuestionId ? 'Perubahan butir soal tersimpan' : 'Butir soal & kisi-kisi tersimpan'
    );
    resetQueForm(queForm.subjectId);
  };

  const handleStartEditQuestion = (q: QuestionItem) => {
    setEditingQuestionId(q.id);
    setQueForm({
      subjectId: q.subjectId,
      assessmentId: q.assessmentId || '',
      tpId: q.tpId,
      semester: q.semester === 2 ? 2 : 1,
      material: q.material || '',
      indicator: q.indicator || '',
      questionType: q.questionType || 'Uraian',
      cognitiveLevel: q.cognitiveLevel || 'Menerapkan (C3)',
      stimulus: q.stimulus || '',
      promptText: q.promptText || '',
      optionA: stripOptionPrefix(q.options?.[0] || ''),
      optionB: stripOptionPrefix(q.options?.[1] || ''),
      optionC: stripOptionPrefix(q.options?.[2] || ''),
      optionD: stripOptionPrefix(q.options?.[3] || ''),
      answerKey: q.answerKey || '',
      maxScore: q.maxScore || 10,
      scoringGuide: q.scoringGuide || '',
    });
    setTimeout(() => {
      queFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleDeleteQuestion = async (id: string) => {
    await mutateAndRefresh(
      () => apiFetch(`/api/question-items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      'Butir soal dihapus'
    );
    setConfirmDeleteQueId(null);
    if (editingQuestionId === id) {
      resetQueForm();
    }
  };

  const handleReuseQuestion = async (q: QuestionItem) => {
    await mutateAndRefresh(
      () =>
        apiFetch('/api/question-items', {
          method: 'POST',
          body: JSON.stringify({
            ...q,
            id: undefined,
            assessmentId: selectedAssessmentId,
            version: `${q.version}-salinan`,
            reuseWarningCount: (q.reuseWarningCount || 0) + 1,
          }),
        }),
      'Salinan soal ditambahkan (peringatan pemakaian berulang dicatat)'
    );
  };

  const rubWeightTotal = rubForm.criteria.reduce((sum, item) => sum + Number(item.weightPercent || 0), 0);

  const handleSaveRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    const validCriteria = rubForm.criteria.filter((c) => c.aspect.trim());
    if (validCriteria.length === 0) {
      notifySave('error', 'Isi minimal satu aspek kriteria penilaian.');
      return;
    }
    if (rubForm.useWeights) {
      const total = validCriteria.reduce((acc, c) => acc + Number(c.weightPercent || 0), 0);
      if (Math.abs(total - 100) > 0.01) {
        notifySave('error', `Total bobot semua aspek harus tepat 100% (saat ini ${total}%).`);
        return;
      }
    }

    await mutateAndRefresh(
      () =>
        apiFetch('/api/rubrics', {
          method: 'POST',
          body: JSON.stringify({
            id: editingRubricId || undefined,
            schoolId: activeClass?.schoolId,
            name: rubForm.name,
            subjectId: rubForm.subjectId,
            tpId: rubForm.tpId,
            assessmentId: rubForm.assessmentId,
            rubricType: rubForm.rubricType,
            performanceForm: rubForm.performanceForm,
            useWeights: rubForm.useWeights,
            criteria: validCriteria.map((c) => ({
              ...c,
              weightPercent: Number(c.weightPercent || 0),
            })),
            status: 'Siap digunakan',
          }),
        }),
      editingRubricId ? 'Perubahan rubrik penilaian tersimpan' : 'Rubrik penilaian tersimpan'
    );
    resetRubForm(rubForm.subjectId);
  };

  const handleStartEditRubric = (r: Rubric) => {
    setEditingRubricId(r.id);
    setRubForm({
      name: r.name,
      subjectId: r.subjectId,
      tpId: r.tpId || '',
      assessmentId: r.assessmentId || '',
      rubricType: r.rubricType,
      performanceForm: r.performanceForm,
      useWeights: r.useWeights,
      criteria: r.criteria.length > 0 ? r.criteria.map((c) => ({ ...c, levels: { ...c.levels } })) : [emptyCriterion(100)],
    });
    setTimeout(() => {
      rubFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleDeleteRubric = async (id: string) => {
    await mutateAndRefresh(
      () => apiFetch(`/api/rubrics/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      'Rubrik penilaian dihapus'
    );
    setConfirmDeleteRubId(null);
    if (editingRubricId === id) {
      resetRubForm();
    }
  };

  const handleSaveBatchGrades = async (validateFinal: boolean) => {
    if (!selectedAsm) return;
    const tpId = selectedAsm.tpIds[0] || '';
    const results = activeStudents.map((st) => {
      const entry = draftScores[st.id] || { score: '', category: 'Belum Dinilai', desc: '' };
      const num = entry.score.trim() === '' ? null : Number(entry.score);
      return {
        assessmentId: selectedAsm.id,
        studentId: st.id,
        tpId,
        numericScore: num,
        categoryGrade: entry.category,
        descriptionNote: entry.desc,
        evidenceNote: selectedAsm.name,
        assessedDate: selectedAsm.date,
        isValidated: validateFinal && (num !== null || entry.category !== 'Belum Dinilai'),
        status: validateFinal && (num !== null || entry.category !== 'Belum Dinilai') ? 'Divalidasi' : 'Draf',
      };
    });

    await mutateAndRefresh(
      () =>
        apiFetch('/api/assessment-results/batch', {
          method: 'POST',
          body: JSON.stringify({ results }),
        }),
      validateFinal ? 'Nilai divalidasi & disimpan' : 'Draf nilai tersimpan'
    );
  };

  const handleImportGrades = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const rows = await parseSpreadsheetFile(file);
    const updated = { ...draftScores };
    let matched = 0;
    for (const r of rows) {
      const stu = activeStudents.find(
        (s) =>
          s.internalCode.toLowerCase() === (r.internalCode || r.ID_Internal || '').toLowerCase() ||
          s.fullName.toLowerCase() === (r.fullName || r.Nama_Lengkap || '').toLowerCase()
      );
      if (stu) {
        matched++;
        updated[stu.id] = {
          score: r.score || r.Nilai || '',
          category: (r.category as AssessmentResult['categoryGrade']) || 'Baik',
          desc: r.descriptionNote || r.Keterangan || '',
        };
      }
    }
    setDraftScores(updated);
    notifySave('saved', `Berhasil mencocokkan ${matched} dari ${rows.length} baris ke murid aktif kelas V-A. Klik Simpan untuk merekam.`);
    e.target.value = '';
  };

  const selectedAsmResults = useMemo(() => {
    if (!selectedAsm) return [];
    return workspace.assessmentResults.filter((r) => r.assessmentId === selectedAsm.id);
  }, [workspace.assessmentResults, selectedAsm]);

  const threshold = activeClass?.passingThreshold ?? 75;
  const analyzedStats = useMemo(() => {
    const scored = selectedAsmResults.filter((r) => r.numericScore !== null);
    const strong = scored.filter((r) => (r.numericScore ?? 0) >= threshold);
    const needSupport = scored.filter((r) => (r.numericScore ?? 0) < threshold);
    const avg = scored.length > 0 ? Math.round(scored.reduce((a, b) => a + (b.numericScore ?? 0), 0) / scored.length) : 0;
    return { scoredCount: scored.length, strong, needSupport, avg };
  }, [selectedAsmResults, threshold]);

  const handleAiSummarize = async () => {
    if (!selectedAsm) return;
    const tp = tpMap.get(selectedAsm.tpIds[0] || '');
    setAiBusy(true);
    try {
      // Privacy rule: send ONLY anonymized aggregate statistics, never student names/PII!
      const res = await apiFetch<{ result: typeof aiSummary }>('/api/ai/draft', {
        method: 'POST',
        body: JSON.stringify({
          action: 'summarize_assessment',
          payload: {
            tpStatement: tp?.statement || selectedAsm.name,
            summaryStats: {
              totalStudents: activeStudents.length,
              gradedCount: analyzedStats.scoredCount,
              averageScore: analyzedStats.avg,
              schoolReferenceThreshold: threshold,
              aboveReferenceCount: analyzedStats.strong.length,
              belowReferenceCount: analyzedStats.needSupport.length,
            },
          },
        }),
      });
      setAiSummary(res.result);
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveRemedial = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = studentMap.get(remForm.studentId);
    await mutateAndRefresh(
      () =>
        apiFetch('/api/remedial-plans', {
          method: 'POST',
          body: JSON.stringify({
            ...remForm,
            studentName: stu?.fullName || remForm.studentId,
            followUpScore: remForm.followUpScore === '' ? null : Number(remForm.followUpScore),
            status: remForm.followUpScore ? 'Selesai' : 'Direncanakan',
          }),
        }),
      'Rencana tindak lanjut tersimpan tanpa menghapus nilai awal'
    );
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={['Asesmen', 'Instrumen, Nilai & Analisis']}
        title="Pusat Asesmen: Diagnostik, Kisi-kisi, Bank Soal, Rubrik, Nilai & Tindak Lanjut"
        description="Setiap asesmen terhubung ke TP kelas V. Kriteria ketercapaian mengikuti konfigurasi kebijakan satuan pendidikan, tidak mengunci satu ambang universal."
        obligation="alat_bantu_direkomendasikan"
      />

      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'pusat', l: 'Pusat Asesmen' },
          { k: 'diagnostik', l: 'Asesmen Diagnostik' },
          { k: 'bank_soal', l: 'Kisi-kisi & Bank Soal' },
          { k: 'rubrik', l: 'Rubrik Penilaian' },
          { k: 'nilai', l: 'Input Nilai' },
          { k: 'analisis', l: 'Analisis Hasil' },
          { k: 'remedial', l: 'Remedial & Pengayaan' },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k as TabKey)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.k
                ? 'btn-brand'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {t.l}
          </button>
        ))}
      </div>

      {/* PUSAT ASESMEN */}
      {tab === 'pusat' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold">Daftar Asesmen Kelas V-A</h2>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">Semua Tahap</option>
                <option value="belum_dilaksanakan">Belum Dilaksanakan</option>
                <option value="sedang_berlangsung">Sedang Berlangsung</option>
                <option value="perlu_dinilai">Perlu Dinilai</option>
                <option value="selesai">Selesai</option>
                <option value="dianalisis">Dianalisis</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-3 font-semibold">Nama Asesmen</th>
                    <th className="py-2.5 pr-3 font-semibold">Mapel & TP</th>
                    <th className="py-2.5 pr-3 font-semibold">Jenis / Metode</th>
                    <th className="py-2.5 pr-3 font-semibold">Tanggal</th>
                    <th className="py-2.5 pr-3 font-semibold">Dinilai</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    <th className="py-2.5 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspace.assessments
                    .filter((a) => stageFilter === 'all' || a.stageStatus === stageFilter)
                    .map((a) => {
                      const gradedCount = workspace.assessmentResults.filter(
                        (r) => r.assessmentId === a.id && r.numericScore !== null
                      ).length;
                      return (
                        <tr key={a.id}>
                          <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-slate-100">{a.name}</td>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2">
                              <SubjectRealisticSymbol
                                subjectCode={subjectMap.get(a.subjectId)?.code}
                                subjectName={subjectMap.get(a.subjectId)?.name}
                                className="h-6 w-6 shrink-0"
                              />
                              <div>
                                <div>{subjectMap.get(a.subjectId)?.name}</div>
                                <div className="font-mono-tabular text-slate-500">
                                  {a.tpIds.map((id) => tpMap.get(id)?.code || id).join(', ')}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            {a.assessmentType} · {a.method}
                          </td>
                          <td className="py-3 pr-3 font-mono-tabular">{formatDateId(a.date)}</td>
                          <td className="py-3 pr-3 font-mono-tabular">
                            {gradedCount} / {activeStudents.length}
                          </td>
                          <td className="py-3 pr-3">
                            <DocStatusLabel status={a.stageStatus} />
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAssessmentId(a.id);
                                setTab('nilai');
                              }}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 dark:border-slate-700"
                            >
                              Buka Nilai
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <form onSubmit={handleSaveAssessment} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-sm font-bold">Buat Rencana Asesmen Baru</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Nama asesmen *"
                  value={asmForm.name}
                  onChange={(e) => setAsmForm({ ...asmForm, name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="date"
                  required
                  value={asmForm.date}
                  onChange={(e) => setAsmForm({ ...asmForm, date: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={asmForm.subjectId}
                  onChange={(e) => setAsmForm({ ...asmForm, subjectId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={asmForm.tpId}
                  onChange={(e) => setAsmForm({ ...asmForm, tpId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.learningObjectives.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.statement}
                    </option>
                  ))}
                </select>
                <select
                  value={asmForm.assessmentType}
                  onChange={(e) => setAsmForm({ ...asmForm, assessmentType: e.target.value as Assessment['assessmentType'] })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Diagnostik">Diagnostik</option>
                  <option value="Formatif">Formatif</option>
                  <option value="Sumatif">Sumatif</option>
                </select>
                <select
                  value={asmForm.method}
                  onChange={(e) => setAsmForm({ ...asmForm, method: e.target.value as Assessment['method'] })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {['Tes Tertulis', 'Lisan', 'Praktik', 'Observasi', 'Proyek', 'Portofolio', 'Produk'].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Teknik / Instrumen ringkas"
                  value={asmForm.technique}
                  onChange={(e) => setAsmForm({ ...asmForm, technique: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">
                  <Plus className="h-4 w-4" /> Simpan Asesmen
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* DIAGNOSTIK */}
      {tab === 'diagnostik' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-1 text-base font-bold">Asesmen Diagnostik (Kognitif & Nonkognitif Awal)</h2>
          <p className="mb-4 text-xs text-slate-500">
            Digunakan sebagai informasi awal kebutuhan dukungan belajar yang dapat berubah seiring proses pembelajaran; hindari diagnosis klinis atau pelabelan permanen terhadap murid.
          </p>
          <div className="space-y-4">
            {workspace.assessments
              .filter((a) => a.assessmentType === 'Diagnostik')
              .map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">{d.name}</h3>
                    <span className="font-mono-tabular text-xs text-slate-500">{formatDateId(d.date)}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Aspek Dipetakan:</span>{' '}
                      {d.diagnosticAspect || d.technique}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Implikasi Pembelajaran:</span>{' '}
                      {d.diagnosticImplication || d.instrumentSummary}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* KISI-KISI & BANK SOAL */}
      {tab === 'bank_soal' && (() => {
        const filteredQuestions = workspace.questionItems.filter((q) => {
          if (queSubjectFilter !== 'all' && q.subjectId !== queSubjectFilter) return false;
          if (queSemesterFilter !== 'all' && String(q.semester || 1) !== queSemesterFilter) return false;
          if (queTypeFilter !== 'all' && q.questionType !== queTypeFilter) return false;
          if (queSearch.trim()) {
            const needle = queSearch.trim().toLowerCase();
            const haystack = `${q.material || ''} ${q.indicator || ''} ${q.promptText || ''} ${q.stimulus || ''}`.toLowerCase();
            if (!haystack.includes(needle)) return false;
          }
          return true;
        });

        const selectedQueSubjectTps = workspace.learningObjectives.filter((t) => t.subjectId === queForm.subjectId);
        const queTpOptions = selectedQueSubjectTps.length > 0 ? selectedQueSubjectTps : workspace.learningObjectives;
        const activeFilterSubjectName =
          queSubjectFilter === 'all' ? 'Semua Mata Pelajaran (Kelas V)' : subjectMap.get(queSubjectFilter)?.name || 'Mata Pelajaran';
        const activeSemLabel = queSemesterFilter === 'all' ? 'Semester 1 & 2' : `Semester ${queSemesterFilter}`;

        return (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Kisi-kisi dan Bank Soal Kelas V</h2>
                  <p className="text-xs text-slate-500">
                    Menampilkan <span className="font-mono-tabular font-semibold">{filteredQuestions.length}</span> dari{' '}
                    <span className="font-mono-tabular">{workspace.questionItems.length}</span> butir soal · {activeFilterSubjectName} · {activeSemLabel}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={filteredQuestions.length === 0}
                    onClick={() =>
                      openPreview({
                        docKind: 'Naskah_Soal_Murid',
                        bookLabel: 'Buku Kerja 5 · Naskah Soal Murid',
                        title: `Lembar Soal ${activeFilterSubjectName}`,
                        subtitle: `${activeSemLabel} · Naskah Siap Dibagikan ke Murid`,
                        subjectName: activeFilterSubjectName,
                        schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                        teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        className: workspace.classrooms[0]
                          ? `Kelas ${workspace.classrooms[0].gradeLevel} (${workspace.classrooms[0].rombelName} · ${workspace.classrooms[0].phase})`
                          : 'Kelas V (V-A · Fase C)',
                        semesterLabel: activeSemLabel,
                        yearName: activeYear?.name || '2026/2027',
                        version: 'Murid',
                        createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        preferredOrientation: 'portrait',
                        allowedFormats: ['PDF', 'DOCX'],
                        sections: [
                          {
                            heading: 'Identitas Peserta Didik & Petunjuk Pengerjaan',
                            paragraphs: [
                              'Nama Murid: ............................................................   |   No. Absen: ...........   |   Hari/Tanggal: ..............................',
                              'Petunjuk: Berdoalah sebelum mengerjakan. Bacalah setiap stimulus dan pertanyaan dengan cermat, lalu tuliskan jawaban Anda pada lembar yang tersedia.',
                            ],
                            table: {
                              columns: ['No', 'Bentuk', 'Butir Soal'],
                              rows: filteredQuestions.map((q, idx) => {
                                const optsText =
                                  q.options && q.options.length > 0
                                    ? `\n${q.options.join('\n')}`
                                    : '\nJawab: ....................................................................................';
                                const stimText = q.stimulus ? `${q.stimulus}\n\n` : '';
                                return [
                                  String(idx + 1),
                                  q.questionType,
                                  `${stimText}${q.promptText}${optsText}`,
                                ];
                              }),
                            },
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" /> Naskah Soal (Murid)
                  </button>
                  <button
                    type="button"
                    disabled={filteredQuestions.length === 0}
                    onClick={() => {
                      const totalMaxScore = filteredQuestions.reduce((sum, q) => sum + (Number(q.maxScore) || 0), 0);
                      const typeBreakdown = Array.from(
                        filteredQuestions.reduce((acc, q) => {
                          acc.set(q.questionType, (acc.get(q.questionType) || 0) + 1);
                          return acc;
                        }, new Map<string, number>())
                      )
                        .map(([k, v]) => `${k}: ${v} soal`)
                        .join(' · ');

                      openPreview({
                        docKind: 'Kunci_Jawaban_Penskoran',
                        bookLabel: 'Buku Kerja 5 · Pegangan Guru',
                        title: `Kunci Jawaban & Pedoman Penskoran · ${activeFilterSubjectName}`,
                        subtitle: `${activeSemLabel} · Total ${filteredQuestions.length} Soal · Skor Maksimal ${totalMaxScore}`,
                        subjectName: activeFilterSubjectName,
                        schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                        teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        className: workspace.classrooms[0]
                          ? `Kelas ${workspace.classrooms[0].gradeLevel} (${workspace.classrooms[0].rombelName} · ${workspace.classrooms[0].phase})`
                          : 'Kelas V (V-A · Fase C)',
                        semesterLabel: activeSemLabel,
                        yearName: activeYear?.name || '2026/2027',
                        version: 'Kunci_Guru',
                        createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        preferredOrientation: 'portrait',
                        allowedFormats: ['PDF', 'DOCX', 'XLSX'],
                        sections: [
                          {
                            heading: 'Rumus Konversi Nilai & Sebaran Bentuk Soal',
                            paragraphs: [
                              `Komposisi Paket: ${typeBreakdown || '-'} (Total ${filteredQuestions.length} butir soal · Skor Maksimal = ${totalMaxScore}).`,
                              `Rumus Nilai Akhir = (Jumlah Skor Perolehan ÷ ${totalMaxScore || 1}) × 100.`,
                            ],
                            table: {
                              columns: ['No', 'Mapel & Bentuk', 'Ringkasan Pertanyaan', 'Kunci Jawaban', 'Pedoman Penskoran', 'Skor Maks'],
                              rows: filteredQuestions.map((q, idx) => [
                                String(idx + 1),
                                `${subjectMap.get(q.subjectId)?.name || '-'}\n${q.questionType}`,
                                q.promptText.length > 90 ? `${q.promptText.slice(0, 87)}...` : q.promptText,
                                q.answerKey || '-',
                                q.scoringGuide || `Benar penuh = ${q.maxScore}`,
                                String(q.maxScore),
                              ]),
                            },
                          },
                        ],
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Kunci &amp; Penskoran (Guru)
                  </button>
                  <button
                    type="button"
                    disabled={filteredQuestions.length === 0}
                    onClick={() =>
                      openPreview({
                        docKind: 'Kisi_kisi_Bank_Soal',
                        bookLabel: 'Buku Kerja 5 · Kisi-kisi & Bank Soal',
                        title: `Kisi-kisi, Soal & Kunci Jawaban · ${activeFilterSubjectName}`,
                        subtitle: `${activeSemLabel} · Dokumen Pegangan Guru`,
                        subjectName: activeFilterSubjectName,
                        schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                        teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        className: workspace.classrooms[0]
                          ? `Kelas ${workspace.classrooms[0].gradeLevel} (${workspace.classrooms[0].rombelName} · ${workspace.classrooms[0].phase})`
                          : 'Kelas V (V-A · Fase C)',
                        semesterLabel: activeSemLabel,
                        yearName: activeYear?.name || '2026/2027',
                        version: 'v1',
                        createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        preferredOrientation: 'landscape',
                        allowedFormats: ['PDF', 'DOCX', 'XLSX'],
                        sections: [
                          {
                            heading: 'Daftar Kisi-kisi, Stimulus, Butir Soal & Kunci Jawaban',
                            table: {
                              columns: ['No', 'Mapel / Sem', 'TP & Materi', 'Indikator & Level', 'Soal & Pilihan', 'Kunci & Pedoman'],
                              rows: filteredQuestions.map((q, idx) => [
                                String(idx + 1),
                                `${subjectMap.get(q.subjectId)?.name || '-'}\nSem ${q.semester || 1}`,
                                `${tpMap.get(q.tpId)?.code || q.tpId}\n${q.material || '-'}`,
                                `${q.indicator}\n(${q.cognitiveLevel} · ${q.questionType})`,
                                `${q.stimulus ? `${q.stimulus}\n` : ''}${q.promptText}${
                                  q.options && q.options.length > 0 ? `\n${q.options.join(' | ')}` : ''
                                }`,
                                `${q.answerKey}\nSkor Maks ${q.maxScore} · ${q.scoringGuide || '-'}`,
                              ]),
                            },
                          },
                        ],
                      })
                    }
                    className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" /> Kisi-kisi Lengkap
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="mb-4 grid grid-cols-1 gap-2.5 border-b border-slate-200 pb-4 md:grid-cols-4 dark:border-slate-800">
                <select
                  value={queSubjectFilter}
                  onChange={(e) => setQueSubjectFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">Semua Mapel (8 Mapel)</option>
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  {[
                    { k: 'all', l: 'Semua Sem' },
                    { k: '1', l: 'Sem 1' },
                    { k: '2', l: 'Sem 2' },
                  ].map((opt) => (
                    <button
                      key={opt.k}
                      type="button"
                      onClick={() => setQueSemesterFilter(opt.k as 'all' | '1' | '2')}
                      className={`flex-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        queSemesterFilter === opt.k
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
                <select
                  value={queTypeFilter}
                  onChange={(e) => setQueTypeFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">Semua Bentuk Soal</option>
                  <option value="Pilihan Ganda">Pilihan Ganda</option>
                  <option value="Isian Singkat">Isian Singkat</option>
                  <option value="Uraian">Uraian</option>
                  <option value="Unjuk Kerja">Unjuk Kerja</option>
                </select>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={queSearch}
                    onChange={(e) => setQueSearch(e.target.value)}
                    placeholder="Cari materi atau isi soal..."
                    className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-8 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              {filteredQuestions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                  Belum ada butir soal untuk filter yang dipilih. Ubah filter atau tambahkan soal baru di bawah.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredQuestions.map((q, idx) => (
                    <div key={q.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <SubjectRealisticSymbol
                            subjectCode={subjectMap.get(q.subjectId)?.code}
                            subjectName={subjectMap.get(q.subjectId)?.name}
                            className="h-5 w-5 shrink-0"
                          />
                          <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span>·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {subjectMap.get(q.subjectId)?.name}
                          </span>
                          <span>·</span>
                          <span>Sem {q.semester || 1}</span>
                          <span>·</span>
                          <span className="font-mono-tabular">{tpMap.get(q.tpId)?.code || q.tpId}</span>
                          <span>·</span>
                          <span>{q.questionType}</span>
                          <span>·</span>
                          <span>{q.cognitiveLevel}</span>
                          <span>·</span>
                          <span className="font-mono-tabular">Skor Maks {q.maxScore}</span>
                        </div>
                        {canEdit && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEditQuestion(q)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              <Edit2 className="h-3 w-3" /> Sunting
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReuseQuestion(q)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              <Copy className="h-3 w-3" /> Salin
                            </button>
                            {confirmDeleteQueId === q.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteQuestion(q.id)}
                                  className="rounded bg-rose-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-800"
                                >
                                  Yakin Hapus?
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteQueId(null)}
                                  className="rounded border border-slate-300 px-2 py-1 text-[11px] dark:border-slate-700"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteQueId(q.id)}
                                className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                              >
                                <Trash2 className="h-3 w-3" /> Hapus
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      {q.reuseWarningCount > 0 && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          Peringatan: Soal ini sudah disalin/dipakai ulang {q.reuseWarningCount} kali; periksa variasi konteks sebelum digunakan berdekatan.
                        </div>
                      )}
                      {q.material && (
                        <div className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Materi: {q.material}
                        </div>
                      )}
                      <div className="mt-1 text-xs text-slate-500">Indikator: {q.indicator}</div>
                      {q.stimulus && (
                        <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                          {q.stimulus}
                        </div>
                      )}
                      <div className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">{q.promptText}</div>
                      {q.options && q.options.length > 0 && (
                        <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-slate-700 sm:grid-cols-2 dark:text-slate-300">
                          {q.options.map((opt, optIdx) => (
                            <div key={optIdx} className="rounded-md bg-slate-50 px-2.5 py-1.5 dark:bg-slate-950">
                              {opt}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="mt-2.5 text-xs text-emerald-700 dark:text-emerald-400">
                        <strong>Kunci / Pedoman:</strong> {q.answerKey}
                        {q.scoringGuide ? ` — ${q.scoringGuide}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {canEdit && (
              <form
                ref={queFormRef}
                onSubmit={handleSaveQuestion}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">
                    {editingQuestionId ? 'Sunting Kisi-kisi & Butir Soal' : 'Tambah Kisi-kisi & Butir Soal'}
                  </h3>
                  {editingQuestionId && (
                    <button
                      type="button"
                      onClick={() => resetQueForm()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                    >
                      <X className="h-3.5 w-3.5" /> Batal Sunting
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Mata Pelajaran</label>
                    <select
                      value={queForm.subjectId}
                      onChange={(e) => {
                        const nextSub = e.target.value;
                        const firstSubTp = workspace.learningObjectives.find((t) => t.subjectId === nextSub);
                        setQueForm({
                          ...queForm,
                          subjectId: nextSub,
                          tpId: firstSubTp?.id || queForm.tpId,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      {workspace.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Semester</label>
                    <select
                      value={queForm.semester}
                      onChange={(e) => setQueForm({ ...queForm, semester: Number(e.target.value) === 2 ? 2 : 1 })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value={1}>Semester 1 (Ganjil)</option>
                      <option value={2}>Semester 2 (Genap)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Bentuk Soal</label>
                    <select
                      value={queForm.questionType}
                      onChange={(e) => {
                        const nextType = e.target.value as QuestionItem['questionType'];
                        setQueForm({
                          ...queForm,
                          questionType: nextType,
                          maxScore: nextType === 'Pilihan Ganda' ? 2 : nextType === 'Isian Singkat' ? 4 : 10,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="Pilihan Ganda">Pilihan Ganda</option>
                      <option value="Isian Singkat">Isian Singkat</option>
                      <option value="Uraian">Uraian</option>
                      <option value="Unjuk Kerja">Unjuk Kerja</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Tujuan Pembelajaran (TP)</label>
                    <select
                      value={queForm.tpId}
                      onChange={(e) => setQueForm({ ...queForm, tpId: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      {queTpOptions.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.code} (Sem {t.semesterTarget}) — {t.singleFocus || t.material}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Level Kognitif</label>
                    <select
                      value={queForm.cognitiveLevel}
                      onChange={(e) => setQueForm({ ...queForm, cognitiveLevel: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      {COGNITIVE_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Materi Pokok</label>
                    <input
                      type="text"
                      placeholder="Mis. Sifat Cahaya / Pecahan"
                      value={queForm.material}
                      onChange={(e) => setQueForm({ ...queForm, material: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Indikator Soal *</label>
                    <input
                      type="text"
                      required
                      placeholder="Disajikan konteks..., murid dapat..."
                      value={queForm.indicator}
                      onChange={(e) => setQueForm({ ...queForm, indicator: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Skor Maksimal</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={queForm.maxScore}
                      onChange={(e) => setQueForm({ ...queForm, maxScore: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Stimulus / Konteks Bacaan (Opsional)</label>
                    <textarea
                      rows={2}
                      placeholder="Teks singkat, situasi kontekstual sekolah, atau data pengamatan sebelum pertanyaan..."
                      value={queForm.stimulus}
                      onChange={(e) => setQueForm({ ...queForm, stimulus: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Pertanyaan / Perintah Soal *</label>
                    <textarea
                      rows={2}
                      required
                      placeholder="Tuliskan pokok pertanyaan atau instruksi kerja..."
                      value={queForm.promptText}
                      onChange={(e) => setQueForm({ ...queForm, promptText: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  {queForm.questionType === 'Pilihan Ganda' && (
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 md:col-span-3 md:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
                      <input
                        type="text"
                        placeholder="Pilihan A *"
                        value={queForm.optionA}
                        onChange={(e) => setQueForm({ ...queForm, optionA: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        placeholder="Pilihan B *"
                        value={queForm.optionB}
                        onChange={(e) => setQueForm({ ...queForm, optionB: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        placeholder="Pilihan C"
                        value={queForm.optionC}
                        onChange={(e) => setQueForm({ ...queForm, optionC: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        placeholder="Pilihan D"
                        value={queForm.optionD}
                        onChange={(e) => setQueForm({ ...queForm, optionD: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Kunci Jawaban *</label>
                    <input
                      type="text"
                      required
                      placeholder="Tuliskan kunci jawaban lengkap"
                      value={queForm.answerKey}
                      onChange={(e) => setQueForm({ ...queForm, answerKey: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Pedoman Penskoran</label>
                    <input
                      type="text"
                      placeholder="Mis. Benar = 2, Salah = 0"
                      value={queForm.scoringGuide}
                      onChange={(e) => setQueForm({ ...queForm, scoringGuide: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="mt-4 flex justify-end">
                  <button type="submit" className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">
                    <Plus className="h-4 w-4" /> {editingQuestionId ? 'Simpan Perubahan Soal' : 'Simpan Butir Soal'}
                  </button>
                </div>
              </form>
            )}
          </div>
        );
      })()}

      {/* RUBRIK PENILAIAN */}
      {tab === 'rubrik' && (() => {
        const filteredRubrics = workspace.rubrics.filter(
          (r) => rubSubjectFilter === 'all' || r.subjectId === rubSubjectFilter
        );
        const selectedRubSubjectTps = workspace.learningObjectives.filter((t) => t.subjectId === rubForm.subjectId);
        const rubTpOptions = selectedRubSubjectTps.length > 0 ? selectedRubSubjectTps : workspace.learningObjectives;

        return (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Rubrik Penilaian Kinerja & Produk Kelas V</h2>
                  <p className="text-xs text-slate-500">
                    Menampilkan <span className="font-mono-tabular font-semibold">{filteredRubrics.length}</span> rubrik dengan 4 jenjang capaian dan contoh bukti nyata.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={rubSubjectFilter}
                    onChange={(e) => setRubSubjectFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="all">Semua Mapel (8 Mapel)</option>
                    {workspace.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={filteredRubrics.length === 0}
                    onClick={() =>
                      openPreview({
                        docKind: 'Rekap_Rubrik_Penilaian',
                        bookLabel: 'Buku Kerja 5 · Rubrik Penilaian',
                        title: 'Kompilasi Rubrik Penilaian Kinerja & Produk Kelas V',
                        subtitle:
                          rubSubjectFilter === 'all'
                            ? '8 Mata Pelajaran Guru Kelas SD Negeri Poncol 3'
                            : subjectMap.get(rubSubjectFilter)?.name || 'Mata Pelajaran',
                        subjectName:
                          rubSubjectFilter === 'all'
                            ? 'Semua Mata Pelajaran (8 Mapel)'
                            : subjectMap.get(rubSubjectFilter)?.name || 'Mata Pelajaran',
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
                        sections: filteredRubrics.map((r) => ({
                          heading: `${r.name} — ${subjectMap.get(r.subjectId)?.name || '-'} (${r.performanceForm})`,
                          table: {
                            columns: ['Aspek & Bobot', 'Perlu Bimbingan', 'Cukup', 'Baik', 'Sangat Baik', 'Contoh Bukti'],
                            rows: r.criteria.map((c) => [
                              `${c.aspect}${r.useWeights ? ` (${c.weightPercent}%)` : ''}`,
                              c.levels.perluBimbingan,
                              c.levels.cukup,
                              c.levels.baik,
                              c.levels.sangatBaik,
                              c.evidenceExample || '-',
                            ]),
                          },
                        })),
                      })
                    }
                    className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" /> Ekspor Rubrik
                  </button>
                </div>
              </div>

              {filteredRubrics.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                  Belum ada rubrik untuk mata pelajaran ini.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredRubrics.map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <SubjectRealisticSymbol
                            subjectCode={subjectMap.get(r.subjectId)?.code}
                            subjectName={subjectMap.get(r.subjectId)?.name}
                            className="mt-0.5 h-6 w-6 shrink-0"
                          />
                          <div>
                            <h3 className="text-sm font-bold">{r.name}</h3>
                            <p className="text-xs text-slate-500">
                              {subjectMap.get(r.subjectId)?.name} · {tpMap.get(r.tpId)?.code || 'Umum'} · {r.rubricType} · {r.performanceForm}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <DocStatusLabel status={r.status} />
                          <button
                            type="button"
                            onClick={() =>
                              openPreview({
                                docKind: 'Rubrik_Penilaian',
                                bookLabel: 'Buku Kerja 5 · Rubrik Penilaian',
                                title: r.name,
                                subtitle: `${subjectMap.get(r.subjectId)?.name || '-'} · ${r.rubricType} · ${r.performanceForm}`,
                                subjectName: subjectMap.get(r.subjectId)?.name || '-',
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
                                allowedFormats: ['PDF', 'DOCX'],
                                sections: [
                                  {
                                    heading: `Kriteria Penilaian (${r.useWeights ? 'Dengan Bobot 100%' : 'Tanpa Bobot'})`,
                                    table: {
                                      columns: ['Aspek & Bobot', 'Perlu Bimbingan', 'Cukup', 'Baik', 'Sangat Baik', 'Contoh Bukti Nyata'],
                                      rows: r.criteria.map((c) => [
                                        `${c.aspect}${r.useWeights ? ` (${c.weightPercent}%)` : ''}`,
                                        c.levels.perluBimbingan,
                                        c.levels.cukup,
                                        c.levels.baik,
                                        c.levels.sangatBaik,
                                        c.evidenceExample || '-',
                                      ]),
                                    },
                                  },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <Printer className="h-3 w-3" /> Cetak Rubrik
                          </button>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEditRubric(r)}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                              >
                                <Edit2 className="h-3 w-3" /> Sunting
                              </button>
                              {confirmDeleteRubId === r.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteRubric(r.id)}
                                    className="rounded bg-rose-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-800"
                                  >
                                    Yakin Hapus?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteRubId(null)}
                                    className="rounded border border-slate-300 px-2 py-1 text-[11px] dark:border-slate-700"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteRubId(r.id)}
                                  className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                                >
                                  <Trash2 className="h-3 w-3" /> Hapus
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                              <th className="py-2 pr-3">Aspek ({r.useWeights ? 'Bobot %' : 'Tanpa Bobot'})</th>
                              <th className="py-2 pr-3">Perlu Bimbingan</th>
                              <th className="py-2 pr-3">Cukup</th>
                              <th className="py-2 pr-3">Baik</th>
                              <th className="py-2">Sangat Baik</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {r.criteria.map((c, idx) => (
                              <tr key={idx}>
                                <td className="py-2.5 pr-3 align-top">
                                  <div className="font-semibold">
                                    {c.aspect} {r.useWeights ? `(${c.weightPercent}%)` : ''}
                                  </div>
                                  {c.evidenceExample && (
                                    <div className="mt-1 text-[11px] text-slate-500">Bukti: {c.evidenceExample}</div>
                                  )}
                                </td>
                                <td className="py-2.5 pr-3 align-top">{c.levels.perluBimbingan}</td>
                                <td className="py-2.5 pr-3 align-top">{c.levels.cukup}</td>
                                <td className="py-2.5 pr-3 align-top">{c.levels.baik}</td>
                                <td className="py-2.5 align-top">{c.levels.sangatBaik}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {canEdit && (
              <form
                ref={rubFormRef}
                onSubmit={handleSaveRubric}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">
                    {editingRubricId
                      ? 'Sunting Rubrik Penilaian'
                      : 'Buat Rubrik Penilaian Baru (Validasi Total Bobot 100%)'}
                  </h3>
                  {editingRubricId && (
                    <button
                      type="button"
                      onClick={() => resetRubForm()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                    >
                      <X className="h-3.5 w-3.5" /> Batal Sunting
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Nama Rubrik *</label>
                    <input
                      type="text"
                      required
                      placeholder="Mis. Rubrik Proyek Percobaan / Presentasi"
                      value={rubForm.name}
                      onChange={(e) => setRubForm({ ...rubForm, name: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Jenis Rubrik</label>
                    <select
                      value={rubForm.rubricType}
                      onChange={(e) => setRubForm({ ...rubForm, rubricType: e.target.value as Rubric['rubricType'] })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="Analitik">Analitik</option>
                      <option value="Holistik">Holistik</option>
                      <option value="Checklist">Checklist</option>
                      <option value="Skala Observasi">Skala Observasi</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Mata Pelajaran</label>
                    <select
                      value={rubForm.subjectId}
                      onChange={(e) => {
                        const nextSub = e.target.value;
                        const firstSubTp = workspace.learningObjectives.find((t) => t.subjectId === nextSub);
                        setRubForm({
                          ...rubForm,
                          subjectId: nextSub,
                          tpId: firstSubTp?.id || rubForm.tpId,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      {workspace.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Tujuan Pembelajaran (TP)</label>
                    <select
                      value={rubForm.tpId}
                      onChange={(e) => setRubForm({ ...rubForm, tpId: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      {rubTpOptions.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.code} — {t.singleFocus || t.material}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Bentuk Unjuk Kerja / Produk</label>
                    <input
                      type="text"
                      placeholder="Mis. Praktik, Poster, Pidato"
                      value={rubForm.performanceForm}
                      onChange={(e) => setRubForm({ ...rubForm, performanceForm: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Daftar Aspek Penilaian ({rubForm.criteria.length} aspek)
                    </span>
                    {rubForm.criteria.length < 5 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRubForm({
                            ...rubForm,
                            criteria: [...rubForm.criteria, emptyCriterion(0)],
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                      >
                        <Plus className="h-3.5 w-3.5" /> Tambah Aspek
                      </button>
                    )}
                  </div>

                  {rubForm.criteria.map((c, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Aspek {idx + 1}</span>
                        {rubForm.criteria.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRubForm({
                                ...rubForm,
                                criteria: rubForm.criteria.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-[11px] font-medium text-rose-700 hover:underline dark:text-rose-400"
                          >
                            Hapus Aspek
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                        <input
                          type="text"
                          required
                          placeholder="Nama aspek *"
                          value={c.aspect}
                          onChange={(e) => {
                            const next = [...rubForm.criteria];
                            next[idx] = { ...c, aspect: e.target.value };
                            setRubForm({ ...rubForm, criteria: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-900"
                        />
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!rubForm.useWeights}
                          placeholder="Bobot (%)"
                          value={c.weightPercent}
                          onChange={(e) => {
                            const next = [...rubForm.criteria];
                            next[idx] = { ...c, weightPercent: Number(e.target.value) };
                            setRubForm({ ...rubForm, criteria: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono-tabular text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                        />
                        <input
                          type="text"
                          placeholder="Contoh bukti nyata"
                          value={c.evidenceExample}
                          onChange={(e) => {
                            const next = [...rubForm.criteria];
                            next[idx] = { ...c, evidenceExample: e.target.value };
                            setRubForm({ ...rubForm, criteria: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                        <input
                          type="text"
                          placeholder="Perlu Bimbingan"
                          value={c.levels.perluBimbingan}
                          onChange={(e) => {
                            const next = [...rubForm.criteria];
                            next[idx] = { ...c, levels: { ...c.levels, perluBimbingan: e.target.value } };
                            setRubForm({ ...rubForm, criteria: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                        <input
                          type="text"
                          placeholder="Cukup"
                          value={c.levels.cukup}
                          onChange={(e) => {
                            const next = [...rubForm.criteria];
                            next[idx] = { ...c, levels: { ...c.levels, cukup: e.target.value } };
                            setRubForm({ ...rubForm, criteria: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                        <input
                          type="text"
                          placeholder="Baik"
                          value={c.levels.baik}
                          onChange={(e) => {
                            const next = [...rubForm.criteria];
                            next[idx] = { ...c, levels: { ...c.levels, baik: e.target.value } };
                            setRubForm({ ...rubForm, criteria: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                        <input
                          type="text"
                          placeholder="Sangat Baik"
                          value={c.levels.sangatBaik}
                          onChange={(e) => {
                            const next = [...rubForm.criteria];
                            next[idx] = { ...c, levels: { ...c.levels, sangatBaik: e.target.value } };
                            setRubForm({ ...rubForm, criteria: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={rubForm.useWeights}
                      onChange={(e) => setRubForm({ ...rubForm, useWeights: e.target.checked })}
                    />
                    Gunakan bobot persentase
                    {rubForm.useWeights && (
                      <span>
                        (Total saat ini:{' '}
                        <span
                          className={`font-mono-tabular font-bold ${
                            Math.abs(rubWeightTotal - 100) < 0.01
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {rubWeightTotal}%
                        </span>
                        )
                      </span>
                    )}
                  </label>
                  <button
                    type="submit"
                    disabled={rubForm.useWeights && Math.abs(rubWeightTotal - 100) > 0.01}
                    className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" /> {editingRubricId ? 'Simpan Perubahan Rubrik' : 'Simpan Rubrik'}
                  </button>
                </div>
              </form>
            )}
          </div>
        );
      })()}

      {/* INPUT NILAI */}
      {tab === 'nilai' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Input Nilai Asesmen (Murid Aktif Kelas V-A)</h2>
              <p className="text-xs text-slate-500">
                Nilai hanya dapat dimasukkan untuk murid berstatus aktif. Murid yang belum dinilai tetap ditandai jelas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedAsm?.id || ''}
                onChange={(e) => setSelectedAssessmentId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
              >
                {workspace.assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.assessmentType})
                  </option>
                ))}
              </select>
              {canEdit && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700">
                  <Upload className="h-3.5 w-3.5" /> Impor XLSX
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportGrades} className="hidden" />
                </label>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-3">ID</th>
                  <th className="py-2.5 pr-3">Nama Murid Aktif</th>
                  <th className="py-2.5 pr-3 w-24">Nilai (0–100)</th>
                  <th className="py-2.5 pr-3 w-40">Kategori Capaian</th>
                  <th className="py-2.5">Catatan / Bukti Ketercapaian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeStudents.map((st) => {
                  const row = draftScores[st.id] || { score: '', category: 'Belum Dinilai', desc: '' };
                  return (
                    <tr key={st.id}>
                      <td className="py-2.5 pr-3 font-mono-tabular">{st.internalCode}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">{st.fullName}</td>
                      <td className="py-2.5 pr-3">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!canEdit}
                          value={row.score}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [st.id]: { ...row, score: e.target.value },
                            }))
                          }
                          placeholder="-"
                          className="w-20 rounded border border-slate-300 px-2 py-1 font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <select
                          disabled={!canEdit}
                          value={row.category}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [st.id]: { ...row, category: e.target.value as AssessmentResult['categoryGrade'] },
                            }))
                          }
                          className="w-full rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value="Belum Dinilai">Belum Dinilai</option>
                          <option value="Perlu Bimbingan">Perlu Bimbingan</option>
                          <option value="Cukup">Cukup</option>
                          <option value="Baik">Baik</option>
                          <option value="Sangat Baik">Sangat Baik</option>
                        </select>
                      </td>
                      <td className="py-2.5">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={row.desc}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [st.id]: { ...row, desc: e.target.value },
                            }))
                          }
                          placeholder="Catatan bukti atau observasi spesifik..."
                          className="w-full rounded border border-slate-300 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-950"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {canEdit && (
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleSaveBatchGrades(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                Simpan sebagai Draf
              </button>
              <button
                type="button"
                onClick={() => void handleSaveBatchGrades(true)}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <CheckCircle2 className="h-4 w-4" /> Validasi & Simpan Nilai
              </button>
            </div>
          )}
        </div>
      )}

      {/* ANALISIS HASIL */}
      {tab === 'analisis' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Analisis Hasil Asesmen Berbasis Bukti</h2>
                <p className="text-xs text-slate-500">
                  Acuan sekolah: {activeClass?.passingPolicyLabel} (Referensi: {threshold})
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={selectedAsm?.id || ''}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.assessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                {canEdit && (
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleAiSummarize()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> {aiBusy ? 'Menganalisis...' : 'Ringkasan Tindak Lanjut (AI)'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="text-xs text-slate-500">Murid Sudah Dinilai</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold">
                  {analyzedStats.scoredCount} / {activeStudents.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="text-xs text-slate-500">Rata-rata Kelas</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold">{analyzedStats.avg}</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="text-xs text-slate-500">Sudah Kuat (≥ {threshold})</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700">
                  {analyzedStats.strong.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="text-xs text-slate-500">Perlu Penguatan (&lt; {threshold})</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-700">
                  {analyzedStats.needSupport.length}
                </div>
              </div>
            </div>

            {aiSummary && (
              <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs dark:border-blue-900 dark:bg-blue-950/30">
                <div className="font-bold text-blue-950 dark:text-blue-100">
                  Saran Tindak Lanjut (Draf AI Tanpa PII Murid — Verifikasi Guru)
                </div>
                <p className="mt-1.5">
                  <strong>Kekuatan:</strong> {aiSummary.strengthSummary}
                </p>
                <p className="mt-1">
                  <strong>Perlu Penguatan:</strong> {aiSummary.needsReinforcementSummary}
                </p>
                <ul className="mt-2 list-disc pl-5">
                  {aiSummary.suggestedFollowUpGroups.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
                <p className="mt-2 text-slate-500">{aiSummary.teacherCautionNote}</p>
              </div>
            )}

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3">Murid</th>
                    <th className="py-2 pr-3 text-right">Nilai</th>
                    <th className="py-2 pr-3">Kategori</th>
                    <th className="py-2">Bukti & Interpretasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedAsmResults.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-medium">{studentMap.get(r.studentId)?.fullName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular font-semibold">
                        {r.numericScore ?? '-'}
                      </td>
                      <td className="py-2.5 pr-3">{r.categoryGrade}</td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-400">
                        {r.descriptionNote || r.evidenceNote || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REMEDIAL & PENGAYAAN */}
      {tab === 'remedial' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold">Riwayat Remedial & Pengayaan</h2>
            <p className="mb-4 text-xs text-slate-500">
              Menyimpan skor awal dan skor tindak lanjut secara berdampingan tanpa menghapus hasil asesmen awal.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-3">Murid</th>
                    <th className="py-2.5 pr-3">Jenis / Strategi</th>
                    <th className="py-2.5 pr-3">Materi & Metode</th>
                    <th className="py-2.5 pr-3 text-right">Skor Awal</th>
                    <th className="py-2.5 pr-3 text-right">Setelah Tindak Lanjut</th>
                    <th className="py-2.5">Hasil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspace.remedialPlans.map((rm) => (
                    <tr key={rm.id}>
                      <td className="py-3 pr-3 font-medium">{rm.studentName}</td>
                      <td className="py-3 pr-3">
                        {rm.planType} · {rm.strategy}
                      </td>
                      <td className="py-3 pr-3">
                        {rm.material} ({rm.method})
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular">{rm.initialScore ?? '-'}</td>
                      <td className="py-3 pr-3 text-right font-mono-tabular font-semibold text-emerald-700">
                        {rm.followUpScore ?? '-'}
                      </td>
                      <td className="py-3 text-slate-600 dark:text-slate-400">{rm.outcomeNote || rm.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <form onSubmit={handleSaveRemedial} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-4 text-sm font-bold">Catat Rencana Remedial / Pengayaan</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <select
                  value={remForm.studentId}
                  onChange={(e) => setRemForm({ ...remForm, studentId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
                <select
                  value={remForm.planType}
                  onChange={(e) => setRemForm({ ...remForm, planType: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Remedial">Remedial</option>
                  <option value="Pengayaan">Pengayaan</option>
                </select>
                <select
                  value={remForm.strategy}
                  onChange={(e) => setRemForm({ ...remForm, strategy: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Pembelajaran Ulang">Pembelajaran Ulang</option>
                  <option value="Pendampingan">Pendampingan</option>
                  <option value="Latihan Tambahan">Latihan Tambahan</option>
                  <option value="Pengayaan">Pengayaan</option>
                  <option value="Asesmen Ulang">Asesmen Ulang</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Materi tindak lanjut *"
                  value={remForm.material}
                  onChange={(e) => setRemForm({ ...remForm, material: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  placeholder="Skor sesudah tindak lanjut (opsional)"
                  value={remForm.followUpScore}
                  onChange={(e) => setRemForm({ ...remForm, followUpScore: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Hasil / catatan tindak lanjut"
                  value={remForm.outcomeNote}
                  onChange={(e) => setRemForm({ ...remForm, outcomeNote: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">
                  <Plus className="h-4 w-4" /> Simpan Tindak Lanjut
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
