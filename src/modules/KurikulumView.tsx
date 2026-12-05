import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  GripVertical,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel } from '../components/StatusText';
import { SubjectRealisticSymbol } from '../components/RealisticIcons';
import type {
  AnnualPlanItem,
  CpAnalysis,
  CurriculumReference,
  DocStatus,
  LearningObjective,
  SemesterPlanItem,
} from '../types/app';
import { apiFetch } from '../utils/api';
import { evaluateTpQuality, formatDateId } from '../utils/formatters';
import { calculateEffectiveWeekAnalysis } from '../utils/pekanEfektif';
import { buildAtpPrintPayload, buildPromesPrintPayload, buildProtaPrintPayload } from '../utils/printBuilders';
import { getSubjectTheme } from '../utils/subjectTheme';

type TabKey = 'ksp' | 'cp' | 'analisis' | 'tp' | 'atp' | 'prota' | 'promes';

export function KurikulumView() {
  const { workspace, activeSubTab, activeSemester, activeYearId, mutateAndRefresh, user, openPreview, setNavigation } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('cp');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [atpViewMode, setAtpViewMode] = useState<'list' | 'flow'>('list');
  const [generatingAtpId, setGeneratingAtpId] = useState<string>('');

  // AI Draft states
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiTpDrafts, setAiTpDrafts] = useState<{
    verificationWarning: string;
    drafts: Array<{
      codeSuggestion: string;
      statement: string;
      measurableVerb: string;
      singleFocus: string;
      competency: string;
      material: string;
      prerequisite: string;
      evidenceIndicator: string;
      estimatedHours: number;
      semesterSuggestion: number;
    }>;
  } | null>(null);
  const [aiAtpNote, setAiAtpNote] = useState('');

  const [packBusy, setPackBusy] = useState(false);
  const [packNotice, setPackNotice] = useState('');

  // Form states
  const [kspForm, setKspForm] = useState({
    id: '',
    title: '',
    version: 'v2.0',
    enactmentDate: '2026-07-01',
    summaryVision: '',
    summaryMission: '',
    summaryOrganization: '',
    sourceDoc: '',
    revisionNote: '',
    status: 'Draf' as DocStatus,
    unlockReason: '',
  });

  const [cpForm, setCpForm] = useState({
    id: '',
    subjectId: 'sub_mat',
    title: '',
    element: '',
    statementText: '',
    competencyScope: '',
    sourceDoc: '',
    sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    version: 'v2.0',
    isVerified: false,
    status: 'Draf' as DocStatus,
    unlockReason: '',
  });

  const [anaForm, setAnaForm] = useState({
    id: '',
    cpId: 'cp_mat_01',
    subjectId: 'sub_mat',
    element: 'Bilangan',
    competency: '',
    contentConcept: '',
    prerequisite: '',
    learningContext: '',
    achievementEvidence: '',
    teacherNotes: '',
  });

  const [tpForm, setTpForm] = useState({
    id: '',
    subjectId: 'sub_mat',
    cpId: 'cp_mat_01',
    code: '',
    semesterTarget: 1 as 1 | 2,
    element: 'Bilangan',
    statement: '',
    measurableVerb: '',
    singleFocus: '',
    competency: '',
    material: '',
    prerequisite: '',
    evidenceIndicator: '',
    estimatedHours: 10,
    status: 'Aktif' as LearningObjective['status'],
  });

  const [protaForm, setProtaForm] = useState({
    id: '',
    subjectId: 'sub_mat',
    semester: 1 as 1 | 2,
    orderIndex: 1,
    tpId: '',
    tpSummary: '',
    estimatedWeeks: 3,
    estimatedHours: 12,
    sourceOrigin: 'ATP' as AnnualPlanItem['sourceOrigin'],
    adjustmentReason: '',
    notes: '',
    status: 'Siap digunakan' as DocStatus,
  });

  const [promesForm, setPromesForm] = useState({
    id: '',
    subjectId: 'sub_mat',
    semester: 1 as 1 | 2,
    tpId: '',
    tpSummary: '',
    weekRange: '',
    dateRange: '',
    hoursAllocated: 12,
    markerType: 'Pembelajaran' as SemesterPlanItem['markerType'],
    calendarImpactWarning: '',
    status: 'Siap digunakan' as DocStatus,
  });

  const [dragAtpId, setDragAtpId] = useState<string | null>(null);

  useEffect(() => {
    if (['ksp', 'cp', 'analisis', 'tp', 'atp', 'prota', 'promes'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  const activeYear = workspace?.academicYears.find((y) => y.id === activeYearId);
  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';
  const isKepsek = user?.role === 'kepala_sekolah';

  const kspDocs = useMemo(
    () => workspace?.curriculumRefs.filter((r) => r.docType === 'KSP') || [],
    [workspace]
  );

  const cpDocs = useMemo(
    () =>
      (workspace?.curriculumRefs.filter((r) => r.docType === 'CP') || []).filter(
        (c) => subjectFilter === 'all' || c.subjectId === subjectFilter
      ),
    [workspace, subjectFilter]
  );

  const filteredTps = useMemo(
    () =>
      (workspace?.learningObjectives || []).filter(
        (t) => subjectFilter === 'all' || t.subjectId === subjectFilter
      ),
    [workspace, subjectFilter]
  );

  const defaultMatSubjectId = useMemo(
    () => workspace?.subjects.find((s) => s.code.startsWith('MAT'))?.id || workspace?.subjects[0]?.id || 'sub_mat',
    [workspace]
  );

  useEffect(() => {
    if (!workspace) return;
    const firstSub = workspace.subjects[0]?.id || '';
    const firstCp = workspace.curriculumRefs.find((c) => c.docType === 'CP')?.id || '';
    setCpForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
    }));
    setAnaForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      cpId: workspace.curriculumRefs.some((c) => c.id === p.cpId) ? p.cpId : firstCp,
    }));
    setTpForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
      cpId: workspace.curriculumRefs.some((c) => c.id === p.cpId) ? p.cpId : firstCp,
    }));
    setProtaForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
    }));
    setPromesForm((p) => ({
      ...p,
      subjectId: workspace.subjects.some((s) => s.id === p.subjectId) ? p.subjectId : firstSub,
    }));
  }, [workspace, activeYearId]);

  const filteredAtp = useMemo(() => {
    if (!workspace) return [];
    const targetSub = subjectFilter === 'all' ? defaultMatSubjectId : subjectFilter;
    return workspace.learningSequences
      .filter((a) => a.subjectId === targetSub && a.semester === activeSemester)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [workspace, subjectFilter, activeSemester, defaultMatSubjectId]);

  const unsequencedTps = useMemo(() => {
    if (!workspace) return [];
    const targetSub = subjectFilter === 'all' ? defaultMatSubjectId : subjectFilter;
    const seqTpIds = new Set(filteredAtp.map((a) => a.tpId));
    return workspace.learningObjectives.filter(
      (t) => t.subjectId === targetSub && t.semesterTarget === activeSemester && t.status === 'Aktif' && !seqTpIds.has(t.id)
    );
  }, [workspace, subjectFilter, activeSemester, filteredAtp, defaultMatSubjectId]);

  if (!workspace) return null;

  const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
  const cpMap = new Map(workspace.curriculumRefs.map((c) => [c.id, c]));
  const tpMap = new Map(workspace.learningObjectives.map((t) => [t.id, t]));

  const currentCpForTp = cpMap.get(tpForm.cpId);
  const tpQuality = evaluateTpQuality(tpForm.statement, currentCpForTp?.statementText);

  const handleApplyReferencePack = async () => {
    setPackBusy(true);
    setPackNotice('');
    try {
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{
            ok: boolean;
            summary: { totalAdded: number };
          }>('/api/workspace/apply-reference-pack', { method: 'POST' }),
        'Paket data referensi Kelas V (2025/2026) diperiksa & dilengkapi'
      );
      setPackNotice(
        res.summary.totalAdded > 0
          ? `${res.summary.totalAdded} data referensi baru berhasil ditambahkan tanpa mengubah data yang sudah Anda sunting.`
          : 'Seluruh paket referensi Kelas V (CP, Analisis, TP, ATP, Prota, Promes, Modul, LKPD, Media, Jurnal & Kokurikuler) sudah tersedia lengkap dan siap Anda sesuaikan.'
      );
    } catch (err) {
      setPackNotice(err instanceof Error ? err.message : 'Gagal memuat paket referensi.');
    } finally {
      setPackBusy(false);
    }
  };

  const handleSaveKsp = async (e: React.FormEvent) => {
    e.preventDefault();
    const orig = kspDocs.find((k) => k.id === kspForm.id);
    await mutateAndRefresh(
      () =>
        apiFetch('/api/curriculum-refs', {
          method: 'POST',
          body: JSON.stringify({
            ...(orig || {}),
            ...kspForm,
            id: kspForm.id || undefined,
            docType: 'KSP',
            subjectId: null,
            subjectName: 'Dokumen Induk Satuan Pendidikan',
            academicYearId: activeYearId,
          }),
        }),
      'Dokumen KSP berhasil diperbarui'
    );
    setKspForm({
      id: '',
      title: '',
      version: 'v2.0',
      enactmentDate: '2026-07-01',
      summaryVision: '',
      summaryMission: '',
      summaryOrganization: '',
      sourceDoc: '',
      revisionNote: '',
      status: 'Draf',
      unlockReason: '',
    });
  };

  const handleEditCp = (cp: CurriculumReference) => {
    setCpForm({
      id: cp.id,
      subjectId: cp.subjectId || 'sub_mat',
      title: cp.title,
      element: cp.element,
      statementText: cp.statementText,
      competencyScope: cp.competencyScope,
      sourceDoc: cp.sourceDoc,
      sourceUrl: cp.sourceUrl || 'https://kurikulum.kemendikdasmen.go.id/',
      version: cp.version || 'v2.0',
      isVerified: cp.isVerified,
      status: cp.status,
      unlockReason: cp.status === 'Disahkan' ? 'Penyesuaian redaksi CP oleh guru' : '',
    });
  };

  const handleSaveCp = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subjectMap.get(cpForm.subjectId);
    await mutateAndRefresh(
      () =>
        apiFetch('/api/curriculum-refs', {
          method: 'POST',
          body: JSON.stringify({
            ...cpForm,
            id: cpForm.id || undefined,
            docType: 'CP',
            subjectName: sub?.name || '',
            academicYearId: activeYearId,
            verifiedDate: cpForm.isVerified ? new Date().toISOString().slice(0, 10) : '',
          }),
        }),
      'Capaian Pembelajaran (CP) tersimpan dengan riwayat versi'
    );
    setCpForm({
      ...cpForm,
      id: '',
      title: '',
      element: '',
      statementText: '',
      competencyScope: '',
      sourceDoc: '',
      unlockReason: '',
    });
  };

  const handleKepsekApprove = async (doc: CurriculumReference, status: 'Disahkan' | 'Perlu revisi') => {
    const note = window.prompt(
      status === 'Disahkan' ? 'Catatan pengesahan Kepala Sekolah (opsional):' : 'Tuliskan catatan revisi:',
      doc.revisionNote || ''
    );
    if (note === null) return;
    await mutateAndRefresh(
      () =>
        apiFetch('/api/curriculum-refs', {
          method: 'POST',
          body: JSON.stringify({ id: doc.id, status, revisionNote: note }),
        }),
      `Status dokumen diperbarui ke ${status}`
    );
  };

  const handleEditAnalysis = (a: CpAnalysis) => {
    setAnaForm({
      id: a.id,
      cpId: a.cpId,
      subjectId: a.subjectId,
      element: a.element,
      competency: a.competency,
      contentConcept: a.contentConcept,
      prerequisite: a.prerequisite,
      learningContext: a.learningContext,
      achievementEvidence: a.achievementEvidence,
      teacherNotes: a.teacherNotes,
    });
  };

  const handleSaveAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/cp-analyses', {
          method: 'POST',
          body: JSON.stringify({ ...anaForm, id: anaForm.id || undefined }),
        }),
      'Analisis CP tersimpan'
    );
    setAnaForm({
      ...anaForm,
      id: '',
      competency: '',
      contentConcept: '',
      prerequisite: '',
      learningContext: '',
      achievementEvidence: '',
      teacherNotes: '',
    });
  };

  const handleEditTp = (tp: LearningObjective) => {
    setTpForm({
      id: tp.id,
      subjectId: tp.subjectId,
      cpId: tp.cpId,
      code: tp.code,
      semesterTarget: tp.semesterTarget,
      element: tp.element,
      statement: tp.statement,
      measurableVerb: tp.measurableVerb,
      singleFocus: tp.singleFocus,
      competency: tp.competency,
      material: tp.material,
      prerequisite: tp.prerequisite,
      evidenceIndicator: tp.evidenceIndicator,
      estimatedHours: tp.estimatedHours,
      status: tp.status,
    });
  };

  const handleSaveTp = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/learning-objectives', {
          method: 'POST',
          body: JSON.stringify({
            ...tpForm,
            id: tpForm.id || undefined,
            academicYearId: activeYearId,
            measurableVerb: tpForm.measurableVerb || tpQuality.foundVerb || 'menjelaskan',
          }),
        }),
      'Tujuan Pembelajaran (TP) Kelas V tersimpan'
    );
    setTpForm({
      ...tpForm,
      id: '',
      code: '',
      statement: '',
      singleFocus: '',
      competency: '',
      material: '',
      prerequisite: '',
      evidenceIndicator: '',
    });
  };

  const handleSaveProta = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/annual-plans', {
          method: 'POST',
          body: JSON.stringify({
            ...protaForm,
            id: protaForm.id || undefined,
            academicYearId: activeYearId,
          }),
        }),
      'Program Tahunan (Prota) tersimpan'
    );
    setProtaForm({
      ...protaForm,
      id: '',
      tpSummary: '',
      notes: '',
      adjustmentReason: '',
    });
  };

  const handleSavePromes = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/semester-plans', {
          method: 'POST',
          body: JSON.stringify({
            ...promesForm,
            id: promesForm.id || undefined,
            academicYearId: activeYearId,
          }),
        }),
      'Program Semester (Promes) tersimpan'
    );
    setPromesForm({
      ...promesForm,
      id: '',
      tpSummary: '',
      weekRange: '',
      dateRange: '',
      calendarImpactWarning: '',
    });
  };

  const handleAiDraftTp = async () => {
    const cp = cpMap.get(tpForm.cpId);
    if (!cp) return;
    setAiBusy(true);
    setAiError('');
    try {
      const res = await apiFetch<{
        status: string;
        result: typeof aiTpDrafts;
      }>('/api/ai/draft', {
        method: 'POST',
        body: JSON.stringify({
          action: 'draft_tp',
          payload: {
            subjectName: cp.subjectName,
            element: cp.element,
            cpText: cp.statementText,
            isVerified: cp.isVerified,
          },
        }),
      });
      setAiTpDrafts(res.result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyusun draf TP.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleMoveAtp = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= filteredAtp.length) return;
    const copy = [...filteredAtp];
    const [moved] = copy.splice(idx, 1);
    if (!moved) return;
    copy.splice(targetIdx, 0, moved);
    await mutateAndRefresh(
      () =>
        apiFetch('/api/learning-sequences/reorder', {
          method: 'POST',
          body: JSON.stringify({ orderedIds: copy.map((c) => c.id) }),
        }),
      'Urutan ATP diperbarui'
    );
  };

  const handleDropAtp = async (targetId: string) => {
    if (!dragAtpId || dragAtpId === targetId) return;
    const fromIdx = filteredAtp.findIndex((x) => x.id === dragAtpId);
    const toIdx = filteredAtp.findIndex((x) => x.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const copy = [...filteredAtp];
    const [moved] = copy.splice(fromIdx, 1);
    if (!moved) return;
    copy.splice(toIdx, 0, moved);
    setDragAtpId(null);
    await mutateAndRefresh(
      () =>
        apiFetch('/api/learning-sequences/reorder', {
          method: 'POST',
          body: JSON.stringify({ orderedIds: copy.map((c) => c.id) }),
        }),
      'Urutan ATP diperbarui'
    );
  };

  const handleAiSuggestAtp = async () => {
    const targetSub = subjectFilter === 'all' ? 'sub_mat' : subjectFilter;
    const subName = subjectMap.get(targetSub)?.name || targetSub;
    const tps = filteredAtp.map((a) => ({
      tpId: a.tpId,
      code: tpMap.get(a.tpId)?.code,
      statement: tpMap.get(a.tpId)?.statement,
      prerequisite: tpMap.get(a.tpId)?.prerequisite,
      hours: a.allocatedHours,
    }));
    setAiBusy(true);
    setAiError('');
    try {
      const res = await apiFetch<{ result: { rationale: string } }>('/api/ai/draft', {
        method: 'POST',
        body: JSON.stringify({ action: 'suggest_atp', payload: { subjectName: subName, tps } }),
      });
      setAiAtpNote(res.result.rationale || '');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal meminta saran urutan ATP.');
    } finally {
      setAiBusy(false);
    }
  };

  const handlePullTpToProta = async (tp: LearningObjective) => {
    await mutateAndRefresh(
      () =>
        apiFetch('/api/annual-plans', {
          method: 'POST',
          body: JSON.stringify({
            academicYearId: activeYearId,
            subjectId: tp.subjectId,
            semester: tp.semesterTarget,
            orderIndex: workspace.annualPlans.length + 1,
            tpId: tp.id,
            tpSummary: `${tp.code} — ${tp.singleFocus || tp.material}`,
            estimatedWeeks: Math.max(1, Math.ceil(tp.estimatedHours / 5)),
            estimatedHours: tp.estimatedHours,
            sourceOrigin: 'ATP',
            adjustmentReason: '',
            notes: '',
            status: 'Siap digunakan',
          }),
        }),
      `TP ${tp.code} ditambahkan ke Prota`
    );
  };

  const handleGenerateModuleFromAtp = async (atpId: string) => {
    setGeneratingAtpId(atpId);
    try {
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{ lessonPlan: { id: string; title: string }; lkpd: { id: string } }>(
            '/api/curriculum/generate-module-lkpd',
            {
              method: 'POST',
              body: JSON.stringify({
                atpId,
                academicYearId: activeYearId,
                classroomId: workspace.classrooms[0]?.id,
                schoolId: workspace.schools[0]?.id,
              }),
            }
          ),
        'Modul Ajar & LKPD siap sunting berhasil dibuat dari ATP'
      );
      if (res?.lessonPlan?.id) {
        setNavigation('pembelajaran', 'editor', res.lessonPlan.id);
      }
    } finally {
      setGeneratingAtpId('');
    }
  };

  const handlePullProtaToPromes = async (protaId: string) => {
    const prota = workspace.annualPlans.find((p) => p.id === protaId);
    if (!prota) return;
    await mutateAndRefresh(
      () =>
        apiFetch('/api/semester-plans', {
          method: 'POST',
          body: JSON.stringify({
            academicYearId: activeYearId,
            subjectId: prota.subjectId,
            semester: prota.semester,
            tpId: prota.tpId,
            tpSummary: prota.tpSummary,
            weekRange: 'Minggu Efektif Terjadwal',
            dateRange: 'Sesuai Kalender Semester',
            hoursAllocated: prota.estimatedHours,
            markerType: 'Pembelajaran',
            calendarImpactWarning: '',
            status: 'Draf',
          }),
        }),
      'Baris Promes dibuat dari Prota'
    );
  };

  const exportAtp = () => {
    openPreview(
      buildAtpPrintPayload({
        workspace,
        activeYearId,
        activeSemester,
        subjectId: subjectFilter,
        userName: user?.fullName,
      })
    );
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={['Kurikulum', 'Perencanaan Fase C']}
        title="Pusat Kurikulum: KSP, CP Fase C, Analisis CP, TP, ATP, Prota & Promes"
        description="Kelas V berada pada Fase C bersama Kelas VI. CP Fase C dianalisis terlebih dahulu sebelum dipecah menjadi TP terukur khusus target Kelas V."
        obligation="regulasi_nasional"
        actions={
          canEdit ? (
            <button
              type="button"
              disabled={packBusy}
              onClick={() => void handleApplyReferencePack()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-60 dark:border-blue-400 dark:bg-slate-900 dark:text-blue-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${packBusy ? 'animate-spin' : ''}`} />
              {packBusy ? 'Menyelaraskan...' : 'Lengkapi Konten Referensi 2025/2026'}
            </button>
          ) : undefined
        }
      />

      <div className="mb-5 rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-900 dark:text-blue-400" />
            <div>
              <div className="font-bold text-slate-900 dark:text-slate-100">
                Referensi Terkini Kurikulum Kelas V SD (Siap Sunting & Verifikasi Sekolah)
              </div>
              <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                Isian awal disusun merujuk pada{' '}
                <strong>Kepka BSKAP No. 046/H/KR/2025</strong> (CP Fase C semua mapel termasuk Koding & KA serta Bahasa Inggris),{' '}
                <strong>Permendikdasmen No. 10 Tahun 2025</strong> (SKL & 8 Dimensi Profil Lulusan), dan{' '}
                <strong>Permendikdasmen No. 13 Tahun 2025</strong> (Pembelajaran Mendalam & Kokurikuler). Sumber resmi:{' '}
                <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                  kurikulum.kemendikdasmen.go.id
                </span>{' '}
                ·{' '}
                <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                  jdih.kemendikdasmen.go.id
                </span>
                . Klik tombol <strong>Sunting</strong> pada setiap bagian untuk menyesuaikan dengan kebutuhan kelas Anda.
              </p>
            </div>
          </div>
        </div>
        {packNotice && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-950 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
            {packNotice}
          </div>
        )}
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
          {[
            { k: 'ksp', l: 'KSP / KOSP' },
            { k: 'cp', l: 'Capaian Pembelajaran' },
            { k: 'analisis', l: 'Analisis CP' },
            { k: 'tp', l: 'Tujuan Pembelajaran' },
            { k: 'atp', l: 'Alur TP (ATP)' },
            { k: 'prota', l: 'Program Tahunan' },
            { k: 'promes', l: 'Program Semester' },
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
          aria-label="Filter Mata Pelajaran"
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

      {/* TAB KSP */}
      {tab === 'ksp' && (
        <div className="space-y-4">
          {kspDocs.map((ksp) => (
            <div key={ksp.id} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">{ksp.title}</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Versi {ksp.version} · Penetapan {formatDateId(ksp.enactmentDate)} · Sumber: {ksp.sourceDoc}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <DocStatusLabel status={ksp.status} />
                  <button
                    type="button"
                    onClick={() =>
                      openPreview({
                        docKind: 'KSP_Ringkasan',
                        bookLabel: 'Buku Kerja 2 · Kurikulum Satuan Pendidikan',
                        title: ksp.title,
                        subtitle: `Versi ${ksp.version} · Penetapan ${formatDateId(ksp.enactmentDate)}`,
                        schoolName: workspace.schools[0]?.name || 'SD Negeri Poncol 3',
                        teacherName: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        className: workspace.classrooms[0]
                          ? `Kelas ${workspace.classrooms[0].gradeLevel} (${workspace.classrooms[0].rombelName} · ${workspace.classrooms[0].phase})`
                          : 'Kelas V (V-A · Fase C)',
                        semesterLabel: activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)',
                        yearName: activeYear?.name || '2026/2027',
                        version: ksp.version || 'v1',
                        createdBy: workspace.teachers[0]?.fullName || user?.fullName || 'Nurwanto, S.Pd.',
                        allowedFormats: ['PDF', 'DOCX'],
                        sections: [
                          { heading: '1. Visi Sekolah', paragraphs: [ksp.summaryVision] },
                          { heading: '2. Misi Sekolah', paragraphs: [ksp.summaryMission] },
                          {
                            heading: '3. Pengorganisasian Pembelajaran & Acuan',
                            paragraphs: [ksp.summaryOrganization, `Dokumen Sumber: ${ksp.sourceDoc}`, `Catatan: ${ksp.revisionNote || '-'}`],
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Cetak KSP
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        setKspForm({
                          id: ksp.id,
                          title: ksp.title,
                          version: ksp.version,
                          enactmentDate: ksp.enactmentDate || '2026-07-01',
                          summaryVision: ksp.summaryVision,
                          summaryMission: ksp.summaryMission,
                          summaryOrganization: ksp.summaryOrganization,
                          sourceDoc: ksp.sourceDoc,
                          revisionNote: ksp.revisionNote,
                          status: ksp.status,
                          unlockReason: ksp.status === 'Disahkan' ? 'Penyesuaian KSP oleh wali kelas/admin' : '',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Sunting KSP
                    </button>
                  )}
                  {isKepsek && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleKepsekApprove(ksp, 'Disahkan')}
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        Sahkan KSP
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleKepsekApprove(ksp, 'Perlu revisi')}
                        className="rounded-lg border border-amber-400 px-3 py-1.5 text-xs font-semibold text-amber-800"
                      >
                        Minta Revisi
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-500">Ringkasan Visi</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">{ksp.summaryVision}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-500">Ringkasan Misi</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">{ksp.summaryMission}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-500">Pengorganisasian Pembelajaran</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    {ksp.summaryOrganization}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-slate-500">Catatan: {ksp.revisionNote}</p>
            </div>
          ))}

          {canEdit && kspForm.id && (
            <form
              onSubmit={handleSaveKsp}
              className="rounded-xl border border-blue-200 bg-white p-6 dark:border-blue-900 dark:bg-slate-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">Sunting Dokumen KSP / KOSP Sekolah</h3>
                <button
                  type="button"
                  onClick={() => setKspForm({ ...kspForm, id: '' })}
                  className="text-xs text-slate-500 hover:underline"
                >
                  Tutup editor
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Judul dokumen KSP *"
                  value={kspForm.title}
                  onChange={(e) => setKspForm({ ...kspForm, title: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={kspForm.status}
                  onChange={(e) => setKspForm({ ...kspForm, status: e.target.value as DocStatus })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Draf">Draf</option>
                  <option value="Siap digunakan">Siap digunakan</option>
                  <option value="Perlu revisi">Perlu revisi</option>
                </select>
                <textarea
                  rows={3}
                  placeholder="Ringkasan Visi Sekolah"
                  value={kspForm.summaryVision}
                  onChange={(e) => setKspForm({ ...kspForm, summaryVision: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={3}
                  placeholder="Ringkasan Misi Sekolah"
                  value={kspForm.summaryMission}
                  onChange={(e) => setKspForm({ ...kspForm, summaryMission: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={3}
                  placeholder="Pengorganisasian Pembelajaran"
                  value={kspForm.summaryOrganization}
                  onChange={(e) => setKspForm({ ...kspForm, summaryOrganization: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Sumber dokumen / regulasi acuan"
                  value={kspForm.sourceDoc}
                  onChange={(e) => setKspForm({ ...kspForm, sourceDoc: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Catatan revisi / alasan perubahan"
                  value={kspForm.revisionNote}
                  onChange={(e) => setKspForm({ ...kspForm, revisionNote: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Simpan Perubahan KSP
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB CP */}
      {tab === 'cp' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>Catatan Fase C:</strong> Kelas V dan Kelas VI berada bersama dalam Fase C. Sistem tidak
            menganggap keseluruhan CP Fase C sebagai target Kelas V saja. Periksa sumber CP resmi pada portal Kurikulum
            Kemendikdasmen / JDIH sebelum menandai status terverifikasi.
          </div>

          <div className="space-y-4">
            {cpDocs.map((cp) => {
              const sub = cp.subjectId ? subjectMap.get(cp.subjectId) : undefined;
              const theme = getSubjectTheme(sub?.code || cp.subjectId || '', cp.subjectName);
              return (
              <div key={cp.id} className={`overflow-hidden rounded-xl border bg-white dark:bg-slate-900 ${theme.cardClass}`}>
                <div className={`flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800 ${theme.headerTintClass}`}>
                  <div className="flex items-start gap-3">
                    <SubjectRealisticSymbol
                      subjectCode={sub?.code || ''}
                      subjectName={cp.subjectName}
                      className="mt-0.5 h-8 w-8 shrink-0"
                    />
                    <div>
                      <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        <span className={`font-mono-tabular font-bold ${theme.codeTextClass}`}>{sub?.code || theme.shortCode}</span>
                        <span aria-hidden="true"> · </span>
                        {cp.subjectName} · {cp.phase} (Kelas V & VI) · Elemen {cp.element} · Versi {cp.version}
                      </div>
                      <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-50">{cp.title}</h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {!cp.isVerified && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" /> Sumber Belum Diverifikasi
                      </span>
                    )}
                    <DocStatusLabel status={cp.status} />
                  </div>
                </div>
                <div className="p-5">
                <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{cp.statementText}</p>
                <p className="mt-2 text-xs text-slate-500">
                  <strong>Pemetaan Lingkup Kelas V:</strong> {cp.competencyScope}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
                  <span>Sumber: {cp.sourceDoc}</span>
                  {canEdit && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditCp(cp)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Sunting
                      </button>
                      {!cp.isVerified && (
                        <button
                          type="button"
                          onClick={() =>
                            void mutateAndRefresh(
                              () =>
                                apiFetch('/api/curriculum-refs', {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    ...cp,
                                    isVerified: true,
                                    verifiedDate: new Date().toISOString().slice(0, 10),
                                    status: 'Siap digunakan',
                                    unlockReason: 'Verifikasi sumber CP resmi oleh guru',
                                  }),
                                }),
                              'Sumber CP ditandai terverifikasi'
                            )
                          }
                          className="rounded-lg border border-emerald-600 px-3 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                        >
                          Tandai Terverifikasi
                        </button>
                      )}
                    </div>
                  )}
                </div>
                </div>
              </div>
              );
            })}
          </div>

          {canEdit && (
            <form onSubmit={handleSaveCp} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {cpForm.id ? 'Sunting Referensi CP Fase C' : 'Tambah Referensi CP Fase C'}
                </h3>
                {cpForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setCpForm({
                        ...cpForm,
                        id: '',
                        title: '',
                        element: '',
                        statementText: '',
                        competencyScope: '',
                        sourceDoc: '',
                        unlockReason: '',
                      })
                    }
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Batal sunting
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <select
                  value={cpForm.subjectId}
                  onChange={(e) => setCpForm({ ...cpForm, subjectId: e.target.value })}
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
                  placeholder="Elemen CP (mis. Aljabar / Menulis) *"
                  value={cpForm.element}
                  onChange={(e) => setCpForm({ ...cpForm, element: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Judul Referensi CP *"
                  value={cpForm.title}
                  onChange={(e) => setCpForm({ ...cpForm, title: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Salin atau sesuaikan rumusan CP resmi *"
                  value={cpForm.statementText}
                  onChange={(e) => setCpForm({ ...cpForm, statementText: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Sumber dokumen / nomor regulasi yang diperiksa *"
                  value={cpForm.sourceDoc}
                  onChange={(e) => setCpForm({ ...cpForm, sourceDoc: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Lingkup pembagian Kelas V vs Kelas VI"
                  value={cpForm.competencyScope}
                  onChange={(e) => setCpForm({ ...cpForm, competencyScope: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={cpForm.isVerified}
                  onChange={(e) => setCpForm({ ...cpForm, isVerified: e.target.checked })}
                />
                Saya telah memeriksa redaksi CP ini pada dokumen resmi pemerintah (JDIH / Kemendikdasmen).
              </label>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  <Plus className="h-4 w-4" /> Simpan CP & Catat Versi
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB ANALISIS CP */}
      {tab === 'analisis' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold">Tabel Analisis CP (Kompetensi & Lingkup Materi Kelas V)</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-3 font-semibold">Mapel / Elemen</th>
                    <th className="py-2.5 pr-3 font-semibold">Kompetensi</th>
                    <th className="py-2.5 pr-3 font-semibold">Konten / Konsep</th>
                    <th className="py-2.5 pr-3 font-semibold">Prasyarat</th>
                    <th className="py-2.5 pr-3 font-semibold">Bukti Ketercapaian</th>
                    <th className="py-2.5 pr-3 font-semibold">Catatan Guru</th>
                    {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspace.cpAnalyses
                    .filter((a) => subjectFilter === 'all' || a.subjectId === subjectFilter)
                    .map((a) => (
                      <tr key={a.id}>
                        <td className="py-3 pr-3 align-top font-semibold">
                          {subjectMap.get(a.subjectId)?.name}
                          <div className="font-normal text-slate-500">{a.element}</div>
                        </td>
                        <td className="py-3 pr-3 align-top">{a.competency}</td>
                        <td className="py-3 pr-3 align-top">{a.contentConcept}</td>
                        <td className="py-3 pr-3 align-top text-slate-600 dark:text-slate-400">{a.prerequisite}</td>
                        <td className="py-3 pr-3 align-top text-slate-600 dark:text-slate-400">{a.achievementEvidence}</td>
                        <td className="py-3 pr-3 align-top text-slate-600 dark:text-slate-400">{a.teacherNotes}</td>
                        {canEdit && (
                          <td className="py-3 align-top text-right">
                            <button
                              type="button"
                              onClick={() => handleEditAnalysis(a)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700"
                            >
                              <Edit3 className="h-3 w-3" /> Sunting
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
            <form onSubmit={handleSaveAnalysis} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {anaForm.id ? 'Sunting Analisis CP' : 'Tambah Analisis CP'}
                </h3>
                {anaForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setAnaForm({
                        ...anaForm,
                        id: '',
                        competency: '',
                        contentConcept: '',
                        prerequisite: '',
                        learningContext: '',
                        achievementEvidence: '',
                        teacherNotes: '',
                      })
                    }
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Batal sunting
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <select
                  value={anaForm.cpId}
                  onChange={(e) => {
                    const cp = cpMap.get(e.target.value);
                    setAnaForm({
                      ...anaForm,
                      cpId: e.target.value,
                      subjectId: cp?.subjectId || anaForm.subjectId,
                      element: cp?.element || anaForm.element,
                    });
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.curriculumRefs
                    .filter((c) => c.docType === 'CP')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.subjectName} — {c.element}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Kompetensi / Kemampuan *"
                  value={anaForm.competency}
                  onChange={(e) => setAnaForm({ ...anaForm, competency: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Konten / Lingkup Materi *"
                  value={anaForm.contentConcept}
                  onChange={(e) => setAnaForm({ ...anaForm, contentConcept: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Prasyarat Belajar"
                  value={anaForm.prerequisite}
                  onChange={(e) => setAnaForm({ ...anaForm, prerequisite: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Konteks Pembelajaran Kelas V"
                  value={anaForm.learningContext}
                  onChange={(e) => setAnaForm({ ...anaForm, learningContext: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Bukti Ketercapaian"
                  value={anaForm.achievementEvidence}
                  onChange={(e) => setAnaForm({ ...anaForm, achievementEvidence: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={2}
                  placeholder="Catatan Analisis Guru (Pembagian Kelas V vs Kelas VI)"
                  value={anaForm.teacherNotes}
                  onChange={(e) => setAnaForm({ ...anaForm, teacherNotes: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  <Plus className="h-4 w-4" /> Simpan Analisis CP
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB TP */}
      {tab === 'tp' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold">Tujuan Pembelajaran (TP) Target Kelas V</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-3 font-semibold">Kode TP</th>
                    <th className="py-2.5 pr-3 font-semibold">Mapel / Sem</th>
                    <th className="py-2.5 pr-3 font-semibold">Rumusan TP (Target Kelas V dalam Fase C)</th>
                    <th className="py-2.5 pr-3 font-semibold text-right">Estimasi</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTps.map((tp) => {
                    const sub = subjectMap.get(tp.subjectId);
                    const theme = getSubjectTheme(sub?.code || tp.subjectId, sub?.name);
                    return (
                    <tr key={tp.id}>
                      <td className={`py-3 pr-3 font-mono-tabular font-bold ${theme.codeTextClass}`}>{tp.code}</td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{sub?.name}</div>
                        <div className="text-slate-500">Semester {tp.semesterTarget}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-sm text-slate-900 dark:text-slate-100">{tp.statement}</div>
                        <div className="mt-1 text-slate-500">
                          Bukti: {tp.evidenceIndicator} · Prasyarat: {tp.prerequisite || '-'}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular">{tp.estimatedHours} JP</td>
                      <td className="py-3 pr-3">
                        <DocStatusLabel status={tp.status} />
                      </td>
                      {canEdit && (
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEditTp(tp)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700"
                            >
                              <Edit3 className="h-3 w-3" /> Sunting
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePullTpToProta(tp)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700"
                            >
                              + Prota
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">
                    {tpForm.id ? `Sunting Tujuan Pembelajaran (${tpForm.code})` : 'Susun Tujuan Pembelajaran (TP) Baru'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Dilengkapi pemeriksa kualitas kata kerja terukur & asisten penyusun draf AI berbasis CP guru.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {tpForm.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setTpForm({
                          ...tpForm,
                          id: '',
                          code: '',
                          statement: '',
                          singleFocus: '',
                          competency: '',
                          material: '',
                          prerequisite: '',
                          evidenceIndicator: '',
                        })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700"
                    >
                      Batal sunting
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleAiDraftTp()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-60 dark:border-blue-400 dark:text-blue-300"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> {aiBusy ? 'Menyusun Draf...' : 'Buat Draf TP dari CP (AI)'}
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{aiError}</div>
              )}

              {aiTpDrafts && (
                <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/40">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-950 dark:text-blue-100">
                      Draf AI — Perlu Pemeriksaan & Persetujuan Guru
                    </span>
                    <button
                      type="button"
                      onClick={() => setAiTpDrafts(null)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Tutup
                    </button>
                  </div>
                  {aiTpDrafts.verificationWarning && (
                    <p className="mb-3 text-xs text-amber-800 dark:text-amber-300">
                      {aiTpDrafts.verificationWarning}
                    </p>
                  )}
                  <div className="space-y-2.5">
                    {aiTpDrafts.drafts.map((d, i) => (
                      <div key={i} className="flex flex-col justify-between gap-2 rounded-lg border border-blue-200 bg-white p-3 sm:flex-row sm:items-center dark:border-blue-800 dark:bg-slate-900">
                        <div className="text-xs">
                          <div className="font-semibold">
                            {d.codeSuggestion} · {d.measurableVerb} ({d.estimatedHours} JP)
                          </div>
                          <div className="mt-0.5 text-slate-700 dark:text-slate-300">{d.statement}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setTpForm({
                              ...tpForm,
                              code: d.codeSuggestion,
                              statement: d.statement,
                              measurableVerb: d.measurableVerb,
                              singleFocus: d.singleFocus,
                              competency: d.competency,
                              material: d.material,
                              prerequisite: d.prerequisite,
                              evidenceIndicator: d.evidenceIndicator,
                              estimatedHours: d.estimatedHours || 10,
                              semesterTarget: (d.semesterSuggestion === 2 ? 2 : 1) as 1 | 2,
                              status: 'Draf',
                            })
                          }
                          className="shrink-0 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                        >
                          Pakai ke Formulir
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveTp} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">CP Sumber *</label>
                    <select
                      value={tpForm.cpId}
                      onChange={(e) => {
                        const cp = cpMap.get(e.target.value);
                        setTpForm({
                          ...tpForm,
                          cpId: e.target.value,
                          subjectId: cp?.subjectId || tpForm.subjectId,
                          element: cp?.element || tpForm.element,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      {workspace.curriculumRefs
                        .filter((c) => c.docType === 'CP')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.subjectName} — {c.element}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Kode TP Unik *</label>
                    <input
                      type="text"
                      required
                      placeholder="mis. TP.MAT.5.3"
                      value={tpForm.code}
                      onChange={(e) => setTpForm({ ...tpForm, code: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Semester</label>
                      <select
                        value={tpForm.semesterTarget}
                        onChange={(e) => setTpForm({ ...tpForm, semesterTarget: Number(e.target.value) as 1 | 2 })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value={1}>Semester 1</option>
                        <option value={2}>Semester 2</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Estimasi JP</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={tpForm.estimatedHours}
                        onChange={(e) => setTpForm({ ...tpForm, estimatedHours: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Rumusan Tujuan Pembelajaran (Target Kelas V) *</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Peserta didik dapat ..."
                    value={tpForm.statement}
                    onChange={(e) => setTpForm({ ...tpForm, statement: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  {/* Quality Validator */}
                  <div className="mt-2 flex flex-wrap gap-4 text-xs">
                    <span className={tpQuality.hasMeasurableVerb ? 'text-emerald-700' : 'text-amber-700'}>
                      {tpQuality.hasMeasurableVerb
                        ? `✓ Kata kerja terukur: "${tpQuality.foundVerb}"`
                        : '• Perlu kata kerja operasional terukur'}
                    </span>
                    <span className={tpQuality.singleFocusOk ? 'text-emerald-700' : 'text-amber-700'}>
                      {tpQuality.singleFocusOk ? '✓ Satu fokus utama terjaga' : '• Terlalu banyak gabungan fokus ("dan")'}
                    </span>
                    <span className={tpQuality.cpConnected ? 'text-emerald-700' : 'text-amber-700'}>
                      {tpQuality.cpConnected ? '✓ Terhubung ke CP Fase C' : '• Belum terkait CP'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Materi / Topik Inti"
                    value={tpForm.material}
                    onChange={(e) => setTpForm({ ...tpForm, material: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    placeholder="Prasyarat Belajar"
                    value={tpForm.prerequisite}
                    onChange={(e) => setTpForm({ ...tpForm, prerequisite: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    placeholder="Indikator / Bukti Ketercapaian"
                    value={tpForm.evidenceIndicator}
                    onChange={(e) => setTpForm({ ...tpForm, evidenceIndicator: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <select
                    value={tpForm.status}
                    onChange={(e) => setTpForm({ ...tpForm, status: e.target.value as LearningObjective['status'] })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="Draf">Draf</option>
                    <option value="Ditinjau">Ditinjau</option>
                    <option value="Aktif">Aktif</option>
                  </select>
                  <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                    <Plus className="h-4 w-4" /> Simpan TP Kelas V
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB ATP */}
      {tab === 'atp' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">
                  Alur Tujuan Pembelajaran (ATP) —{' '}
                  {subjectMap.get(subjectFilter === 'all' ? 'sub_mat' : subjectFilter)?.name} · Semester {activeSemester}
                </h2>
                <p className="text-xs text-slate-500">
                  Seret dan lepas (drag-and-drop) atau gunakan tombol panah untuk mengurutkan TP aktif.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setAtpViewMode('list')}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      atpViewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Tampilan Daftar
                  </button>
                  <button
                    type="button"
                    onClick={() => setAtpViewMode('flow')}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      atpViewMode === 'flow' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Diagram Alur
                  </button>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleAiSuggestAtp()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-900 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Saran Urutan AI
                  </button>
                )}
                <button
                  type="button"
                  onClick={exportAtp}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                >
                  <Download className="h-3.5 w-3.5" /> Ekspor ATP
                </button>
              </div>
            </div>

            {aiAtpNote && (
              <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
                <strong>Saran Alur (Draf AI — Perlu Penilaian Guru):</strong> {aiAtpNote}
              </div>
            )}

            {unsequencedTps.length > 0 && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <strong>Deteksi Kelengkapan:</strong> Terdapat {unsequencedTps.length} TP aktif semester ini yang belum
                memiliki urutan di ATP ({unsequencedTps.map((t) => t.code).join(', ')}).
                {canEdit && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {unsequencedTps.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          void mutateAndRefresh(
                            () =>
                              apiFetch('/api/learning-sequences', {
                                method: 'POST',
                                body: JSON.stringify({
                                  academicYearId: activeYearId,
                                  subjectId: t.subjectId,
                                  semester: activeSemester,
                                  tpId: t.id,
                                  orderIndex: filteredAtp.length + 1,
                                  prerequisiteTpCode: t.prerequisite || '-',
                                  allocatedHours: t.estimatedHours || 8,
                                  flowNotes: 'Ditambahkan dari TP aktif',
                                  status: 'Draf',
                                }),
                              }),
                            `${t.code} masuk ke ATP`
                          )
                        }
                        className="rounded border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100"
                      >
                        + Masukkan {t.code}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {atpViewMode === 'list' ? (
              <div className="space-y-2.5">
                {filteredAtp.map((item, idx) => {
                  const tp = tpMap.get(item.tpId);
                  const linkedPlan = workspace.lessonPlans.find((lp) => lp.tpId === item.tpId);
                  const linkedLkpdCount = workspace.learningResources.filter(
                    (r) => r.tpId === item.tpId && r.resourceType === 'lkpd'
                  ).length;
                  return (
                    <div
                      key={item.id}
                      draggable={canEdit}
                      onDragStart={() => setDragAtpId(item.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => void handleDropAtp(item.id)}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-start gap-3">
                        {canEdit && <GripVertical className="mt-1 h-4 w-4 cursor-grab text-slate-400" />}
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-900 font-mono-tabular text-xs font-bold text-white">
                          {item.orderIndex}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {tp?.code} · {tp?.statement}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            Prasyarat: {item.prerequisiteTpCode || '-'} · Alokasi: {item.allocatedHours} JP · {item.flowNotes}
                          </div>
                          {linkedPlan && (
                            <div className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              ✓ Terhubung ke Modul "{linkedPlan.title}" ({linkedLkpdCount} LKPD)
                            </div>
                          )}
                          {(!item.allocatedHours || item.allocatedHours <= 0) && (
                            <div className="mt-1 text-xs font-medium text-amber-700">
                              Peringatan: Alokasi waktu masih kosong.
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <DocStatusLabel status={item.status} />
                        {linkedPlan ? (
                          <button
                            type="button"
                            onClick={() => setNavigation('pembelajaran', 'editor', linkedPlan.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-900/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-900 hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-300"
                          >
                            <BookOpen className="h-3 w-3" /> Buka Modul
                          </button>
                        ) : null}
                        {canEdit && (
                          <button
                            type="button"
                            disabled={generatingAtpId === item.id}
                            onClick={() => void handleGenerateModuleFromAtp(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                          >
                            <Plus className="h-3 w-3" />{' '}
                            {generatingAtpId === item.id
                              ? 'Membuat...'
                              : linkedPlan
                                ? '+ Modul & LKPD Baru'
                                : 'Buat Modul + LKPD'}
                          </button>
                        )}
                        {canEdit && (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => void handleMoveAtp(idx, -1)}
                              disabled={idx === 0}
                              className="rounded border border-slate-300 p-1 text-slate-600 disabled:opacity-40"
                              aria-label="Naikkan urutan"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleMoveAtp(idx, 1)}
                              disabled={idx === filteredAtp.length - 1}
                              className="rounded border border-slate-300 p-1 text-slate-600 disabled:opacity-40"
                              aria-label="Turunkan urutan"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 py-4">
                {filteredAtp.map((item, idx) => {
                  const tp = tpMap.get(item.tpId);
                  return (
                    <React.Fragment key={item.id}>
                      <div className="w-64 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                        <div className="font-mono-tabular text-xs font-bold text-blue-900 dark:text-blue-400">
                          Tahap {item.orderIndex} · {tp?.code}
                        </div>
                        <div className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-100">
                          {tp?.singleFocus || tp?.statement}
                        </div>
                        <div className="mt-2 text-[11px] text-slate-500">
                          Prasyarat: {item.prerequisiteTpCode || '-'} · {item.allocatedHours} JP
                        </div>
                      </div>
                      {idx < filteredAtp.length - 1 && <ArrowRight className="h-5 w-5 text-slate-400" />}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB PROTA */}
      {tab === 'prota' && (() => {
        const jpeSem1 = calculateEffectiveWeekAnalysis({
          academicYear: activeYear,
          classroom: workspace.classrooms[0],
          semester: 1,
          calendarEvents: workspace.calendarEvents,
          subjects: workspace.subjects,
          annualPlans: workspace.annualPlans,
          semesterPlans: workspace.semesterPlans,
        });
        const jpeSem2 = calculateEffectiveWeekAnalysis({
          academicYear: activeYear,
          classroom: workspace.classrooms[0],
          semester: 2,
          calendarEvents: workspace.calendarEvents,
          subjects: workspace.subjects,
          annualPlans: workspace.annualPlans,
          semesterPlans: workspace.semesterPlans,
        });
        return (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Program Tahunan (Prota) Kelas V</h2>
                <p className="text-xs text-slate-500">
                  Menarik TP/ATP dan membandingkan total alokasi jam dengan Pekan Efektif kalender nyata:
                  <strong className="ml-1 font-mono-tabular text-slate-700 dark:text-slate-300">
                    Sem 1 = {jpeSem1.effectiveWeeks} pekan · Sem 2 = {jpeSem2.effectiveWeeks} pekan
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openPreview(
                    buildProtaPrintPayload({
                      workspace,
                      activeYearId,
                      activeSemester,
                      subjectId: subjectFilter,
                      userName: user?.fullName,
                    })
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Ekspor Prota
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pr-3 font-semibold">Sem</th>
                    <th className="py-2.5 pr-3 font-semibold">Mapel</th>
                    <th className="py-2.5 pr-3 font-semibold">TP / Kelompok TP</th>
                    <th className="py-2.5 pr-3 font-semibold text-right">Minggu</th>
                    <th className="py-2.5 pr-3 font-semibold text-right">Alokasi JP</th>
                    <th className="py-2.5 pr-3 font-semibold">Catatan</th>
                    {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspace.annualPlans
                    .filter((p) => subjectFilter === 'all' || p.subjectId === subjectFilter)
                    .map((p) => {
                      const sub = subjectMap.get(p.subjectId);
                      const theme = getSubjectTheme(sub?.code || p.subjectId, sub?.name);
                      const effWeeks = p.semester === 2 ? jpeSem2.effectiveWeeks : jpeSem1.effectiveWeeks;
                      const availableHours = (sub?.weeklyHours || 4) * effWeeks;
                      const totalSubjectProta = workspace.annualPlans
                        .filter((x) => x.subjectId === p.subjectId && x.semester === p.semester)
                        .reduce((acc, x) => acc + (x.estimatedHours || 0), 0);
                      const overBudget = totalSubjectProta > availableHours;
                      return (
                        <tr key={p.id}>
                          <td className="py-3 pr-3 font-mono-tabular">{p.semester}</td>
                          <td className="py-3 pr-3 font-medium">
                            <span className={`mr-1.5 font-mono-tabular text-[11px] font-bold ${theme.codeTextClass}`}>
                              {sub?.code || theme.shortCode}
                            </span>
                            {sub?.name}
                          </td>
                          <td className="py-3 pr-3">
                            {p.tpSummary}
                            {overBudget && (
                              <div className="mt-0.5 text-amber-700">
                                Peringatan: Total Prota mapel ({totalSubjectProta} JP) melebihi kapasitas JPE semester ({availableHours} JP).
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono-tabular">{p.estimatedWeeks}</td>
                          <td className="py-3 pr-3 text-right font-mono-tabular">{p.estimatedHours} JP</td>
                          <td className="py-3 pr-3 text-slate-500">{p.notes || p.sourceOrigin}</td>
                          {canEdit && (
                            <td className="py-3 text-right whitespace-nowrap">
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setProtaForm({
                                      id: p.id,
                                      subjectId: p.subjectId,
                                      semester: p.semester,
                                      orderIndex: p.orderIndex,
                                      tpId: p.tpId,
                                      tpSummary: p.tpSummary,
                                      estimatedWeeks: p.estimatedWeeks,
                                      estimatedHours: p.estimatedHours,
                                      sourceOrigin: p.sourceOrigin,
                                      adjustmentReason: p.adjustmentReason || '',
                                      notes: p.notes || '',
                                      status: p.status,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700"
                                >
                                  <Edit3 className="h-3 w-3" /> Sunting
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handlePullProtaToPromes(p.id)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700"
                                >
                                  + Promes
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <form onSubmit={handleSaveProta} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">{protaForm.id ? 'Sunting Baris Prota' : 'Tambah Baris Program Tahunan (Prota)'}</h3>
                {protaForm.id && (
                  <button
                    type="button"
                    onClick={() => setProtaForm({ ...protaForm, id: '', tpSummary: '', notes: '', adjustmentReason: '' })}
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Batal sunting
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <select
                  value={protaForm.subjectId}
                  onChange={(e) => setProtaForm({ ...protaForm, subjectId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={protaForm.semester}
                  onChange={(e) => setProtaForm({ ...protaForm, semester: Number(e.target.value) as 1 | 2 })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Minggu"
                  value={protaForm.estimatedWeeks}
                  onChange={(e) => setProtaForm({ ...protaForm, estimatedWeeks: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Alokasi JP"
                  value={protaForm.estimatedHours}
                  onChange={(e) => setProtaForm({ ...protaForm, estimatedHours: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Ringkasan TP / Materi Prota *"
                  value={protaForm.tpSummary}
                  onChange={(e) => setProtaForm({ ...protaForm, tpSummary: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Bulan / Catatan Pelaksanaan"
                  value={protaForm.notes}
                  onChange={(e) => setProtaForm({ ...protaForm, notes: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  <Plus className="h-4 w-4" /> Simpan Prota
                </button>
              </div>
            </form>
          )}
        </div>
        );
      })()}

      {/* TAB PROMES */}
      {tab === 'promes' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Program Semester (Promes) — Semester {activeSemester}</h2>
                <p className="text-xs text-slate-500">
                  Pemetaan TP dari Prota ke{' '}
                  <strong className="font-mono-tabular">
                    {
                      calculateEffectiveWeekAnalysis({
                        academicYear: activeYear,
                        classroom: workspace.classrooms[0],
                        semester: activeSemester,
                        calendarEvents: workspace.calendarEvents,
                        subjects: workspace.subjects,
                        annualPlans: workspace.annualPlans,
                        semesterPlans: workspace.semesterPlans,
                      }).effectiveWeeks
                    }{' '}
                    Pekan Efektif
                  </strong>
                  . Perubahan kalender menampilkan peringatan sebelum menggeser jadwal.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openPreview(
                    buildPromesPrintPayload({
                      workspace,
                      activeYearId,
                      activeSemester,
                      subjectId: subjectFilter,
                      userName: user?.fullName,
                    })
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> Ekspor Promes
              </button>
            </div>
            <div className="space-y-3">
              {workspace.semesterPlans
                .filter((pm) => pm.semester === activeSemester && (subjectFilter === 'all' || pm.subjectId === subjectFilter))
                .map((pm) => {
                  const sub = subjectMap.get(pm.subjectId);
                  const theme = getSubjectTheme(sub?.code || pm.subjectId, sub?.name);
                  return (
                  <div key={pm.id} className={`rounded-xl border p-4 ${theme.cardClass} bg-white dark:bg-slate-900`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <SubjectRealisticSymbol subjectCode={sub?.code} subjectName={sub?.name} className="mt-0.5 h-7 w-7 shrink-0" />
                        <div>
                          <div className="text-xs font-medium text-slate-500">
                            <span className={`font-mono-tabular font-bold ${theme.codeTextClass}`}>{sub?.code || theme.shortCode}</span>
                            <span aria-hidden="true"> · </span>
                            {sub?.name} · {pm.markerType} · {pm.weekRange} ({pm.dateRange})
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{pm.tpSummary}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-xs font-semibold">{pm.hoursAllocated} JP</span>
                        <DocStatusLabel status={pm.status} />
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              setPromesForm({
                                id: pm.id,
                                subjectId: pm.subjectId,
                                semester: pm.semester,
                                tpId: pm.tpId,
                                tpSummary: pm.tpSummary,
                                weekRange: pm.weekRange,
                                dateRange: pm.dateRange,
                                hoursAllocated: pm.hoursAllocated,
                                markerType: pm.markerType,
                                calendarImpactWarning: pm.calendarImpactWarning,
                                status: pm.status,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700"
                          >
                            <Edit3 className="h-3 w-3" /> Sunting
                          </button>
                        )}
                      </div>
                    </div>
                    {pm.calendarImpactWarning && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                          {pm.calendarImpactWarning}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              void mutateAndRefresh(
                                () =>
                                  apiFetch('/api/semester-plans', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      ...pm,
                                      calendarImpactWarning: '',
                                      status: 'Siap digunakan',
                                    }),
                                  }),
                                'Dampak kalender pada Promes telah dikonfirmasi guru'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded bg-amber-700 px-2.5 py-1 font-medium text-white hover:bg-amber-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Konfirmasi Penyesuaian
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })}
            </div>
          </div>

          {canEdit && (
            <form onSubmit={handleSavePromes} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold">{promesForm.id ? 'Sunting Jadwal Promes' : 'Tambah Jadwal Program Semester (Promes)'}</h3>
                {promesForm.id && (
                  <button
                    type="button"
                    onClick={() => setPromesForm({ ...promesForm, id: '', tpSummary: '', weekRange: '', dateRange: '', calendarImpactWarning: '' })}
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Batal sunting
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <select
                  value={promesForm.subjectId}
                  onChange={(e) => setPromesForm({ ...promesForm, subjectId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={promesForm.semester}
                  onChange={(e) => setPromesForm({ ...promesForm, semester: Number(e.target.value) as 1 | 2 })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                </select>
                <select
                  value={promesForm.markerType}
                  onChange={(e) => setPromesForm({ ...promesForm, markerType: e.target.value as SemesterPlanItem['markerType'] })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Pembelajaran">Pembelajaran</option>
                  <option value="Asesmen">Asesmen</option>
                  <option value="Kokurikuler">Kokurikuler</option>
                  <option value="Kegiatan Sekolah">Kegiatan Sekolah</option>
                  <option value="Agenda Khusus">Agenda Khusus</option>
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Alokasi JP"
                  value={promesForm.hoursAllocated}
                  onChange={(e) => setPromesForm({ ...promesForm, hoursAllocated: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Ringkasan TP / Agenda *"
                  value={promesForm.tpSummary}
                  onChange={(e) => setPromesForm({ ...promesForm, tpSummary: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Pekan efektif (mis. Minggu 1–3 Agustus) *"
                  value={promesForm.weekRange}
                  onChange={(e) => setPromesForm({ ...promesForm, weekRange: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Rentang tanggal (dd-mm-yyyy s.d. dd-mm-yyyy)"
                  value={promesForm.dateRange}
                  onChange={(e) => setPromesForm({ ...promesForm, dateRange: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  <Plus className="h-4 w-4" /> Simpan Jadwal Promes
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
