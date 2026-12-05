import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AcademicYear,
  AnnualPlanItem,
  Assessment,
  AssessmentResult,
  AttendanceCorrection,
  AttendanceRecord,
  AuditLog,
  AuthUser,
  CalendarEvent,
  ClassDuty,
  ClassHabit,
  Classroom,
  CoCurricularExecution,
  CoCurricularProgram,
  CpAnalysis,
  CurriculumReference,
  DocumentTemplate,
  DocumentVersion,
  LearningObjective,
  LearningResource,
  LearningSequenceItem,
  LessonPlan,
  ParentContact,
  PortfolioItem,
  QuestionItem,
  RemedialPlan,
  ReportDescription,
  Rubric,
  ScheduleItem,
  School,
  SeatingLayout,
  SemesterPlanItem,
  Student,
  StudentMutation,
  StudentNote,
  Subject,
  SupervisionRecord,
  TeacherProfile,
  TeacherReflection,
  TeachingJournal,
} from '../types/app';
import { apiFetch, setAuthToken } from '../utils/api';
import type { ExportPayload } from '../utils/exporters';

export type MainMenuKey =
  | 'beranda'
  | 'data_dasar'
  | 'administrasi_umum'
  | 'kurikulum'
  | 'pembelajaran'
  | 'asesmen'
  | 'wali_kelas'
  | 'kokurikuler'
  | 'pelaporan'
  | 'dokumen'
  | 'pengaturan';

export interface WorkspaceData {
  schools: School[];
  teachers: TeacherProfile[];
  academicYears: AcademicYear[];
  classrooms: Classroom[];
  subjects: Subject[];
  students: Student[];
  calendarEvents: CalendarEvent[];
  schedules: ScheduleItem[];
  classDuties: ClassDuty[];
  curriculumRefs: CurriculumReference[];
  cpAnalyses: CpAnalysis[];
  learningObjectives: LearningObjective[];
  learningSequences: LearningSequenceItem[];
  annualPlans: AnnualPlanItem[];
  semesterPlans: SemesterPlanItem[];
  lessonPlans: LessonPlan[];
  learningResources: LearningResource[];
  teachingJournals: TeachingJournal[];
  assessments: Assessment[];
  questionItems: QuestionItem[];
  rubrics: Rubric[];
  assessmentResults: AssessmentResult[];
  remedialPlans: RemedialPlan[];
  attendanceRecords: AttendanceRecord[];
  attendanceCorrections: AttendanceCorrection[];
  studentNotes: StudentNote[];
  portfolios: PortfolioItem[];
  parentContacts: ParentContact[];
  studentMutations: StudentMutation[];
  classHabits: ClassHabit[];
  cocurricularPrograms: CoCurricularProgram[];
  cocurricularExecutions: CoCurricularExecution[];
  reportDescriptions: ReportDescription[];
  teacherReflections: TeacherReflection[];
  documentTemplates: DocumentTemplate[];
  documentVersions: DocumentVersion[];
  supervisionRecords: SupervisionRecord[];
  seatingLayouts: SeatingLayout[];
  auditLogs: AuditLog[];
  users: AuthUser[];
}

export interface SaveFeedback {
  state: 'idle' | 'saving' | 'saved' | 'error';
  message: string;
}

interface WorkspaceContextValue {
  user: AuthUser | null;
  authChecked: boolean;
  authStatus: { initialized: boolean; envPasscodeConfigured: boolean; usersCount: number };
  workspace: WorkspaceData | null;
  loadingWorkspace: boolean;
  activeMenu: MainMenuKey;
  activeSubTab: string;
  setNavigation: (menu: MainMenuKey, subTab?: string, filter?: string) => void;
  navFilter: string;
  activeYearId: string;
  setActiveYearId: (id: string) => void;
  activeSemester: 1 | 2;
  setActiveSemester: (s: 1 | 2) => void;
  activeSubjectId: string;
  setActiveSubjectId: (id: string) => void;
  saveFeedback: SaveFeedback;
  notifySave: (state: SaveFeedback['state'], message: string) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  brandTheme: 'marun' | 'biru';
  setBrandTheme: (theme: 'marun' | 'biru') => void;
  previewPayload: ExportPayload | null;
  openPreview: (payload: ExportPayload) => void;
  closePreview: () => void;
  refreshAuthStatus: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  bootstrapAdmin: (params: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    role: 'guru_wali' | 'admin_sekolah';
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  mutateAndRefresh: <T>(fn: () => Promise<T>, successMessage?: string) => Promise<T>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authStatus, setAuthStatus] = useState({
    initialized: true,
    envPasscodeConfigured: false,
    usersCount: 0,
  });
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [activeMenu, setActiveMenu] = useState<MainMenuKey>('beranda');
  const [activeSubTab, setActiveSubTab] = useState<string>('dashboard');
  const [navFilter, setNavFilter] = useState<string>('');
  const [activeYearId, setActiveYearIdState] = useState<string>('ay_2026_2027');
  const [activeSemester, setActiveSemester] = useState<1 | 2>(1);
  const [activeSubjectId, setActiveSubjectId] = useState<string>('all');
  const [saveFeedback, setSaveFeedback] = useState<SaveFeedback>({ state: 'idle', message: '' });
  const [darkMode, setDarkMode] = useState(false);
  const [brandTheme, setBrandThemeState] = useState<'marun' | 'biru'>(() => {
    try {
      const saved = window.localStorage.getItem('arsakala_brand_theme');
      return saved === 'biru' ? 'biru' : 'marun';
    } catch {
      return 'marun';
    }
  });
  const [previewPayload, setPreviewPayload] = useState<ExportPayload | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-brand-theme', brandTheme);
  }, [brandTheme]);

  const setBrandTheme = useCallback((theme: 'marun' | 'biru') => {
    setBrandThemeState(theme);
    try {
      window.localStorage.setItem('arsakala_brand_theme', theme);
    } catch {
      // Ignore storage failure
    }
  }, []);

  const notifySave = useCallback((state: SaveFeedback['state'], message: string) => {
    setSaveFeedback({ state, message });
    if (state === 'saved') {
      setTimeout(() => {
        setSaveFeedback((prev) => (prev.state === 'saved' ? { state: 'idle', message: '' } : prev));
      }, 3000);
    }
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await apiFetch<{ initialized: boolean; envPasscodeConfigured: boolean; usersCount: number }>(
        '/api/auth/status'
      );
      setAuthStatus(status);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  const refreshWorkspace = useCallback(
    async (explicitYearId?: string) => {
      setLoadingWorkspace(true);
      try {
        const yearParam = explicitYearId ?? activeYearId;
        const url = yearParam ? `/api/workspace?yearId=${encodeURIComponent(yearParam)}` : '/api/workspace';
        const data = await apiFetch<WorkspaceData>(url);
        setWorkspace(data);
        const activeAy = data.academicYears.find((a) => a.isActive) || data.academicYears[0];
        if (activeAy && !data.academicYears.some((a) => a.id === yearParam)) {
          setActiveYearIdState(activeAy.id);
        }
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [activeYearId]
  );

  const setActiveYearId = useCallback(
    (nextYearId: string) => {
      setActiveYearIdState(nextYearId);
      if (user) {
        void refreshWorkspace(nextYearId);
      }
    },
    [user, refreshWorkspace]
  );

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshWorkspace('');
    },
    [refreshWorkspace]
  );

  const bootstrapAdmin = useCallback(
    async (params: {
      username: string;
      email: string;
      fullName: string;
      password: string;
      role: 'guru_wali' | 'admin_sekolah';
    }) => {
      const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setAuthStatus({ initialized: true, envPasscodeConfigured: false, usersCount: 1 });
      await refreshWorkspace();
    },
    [refreshWorkspace]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore error on logout
    }
    setAuthToken(null);
    setUser(null);
    setWorkspace(null);
    setActiveMenu('beranda');
  }, []);

  const mutateAndRefresh = useCallback(
    async <T,>(fn: () => Promise<T>, successMessage = 'Perubahan tersimpan'): Promise<T> => {
      notifySave('saving', 'Menyimpan...');
      try {
        const result = await fn();
        const maybeObj = result as { id?: string; isActive?: boolean; ok?: boolean; newName?: string } | null;
        const shouldSwitchYear =
          maybeObj &&
          typeof maybeObj === 'object' &&
          maybeObj.id &&
          String(maybeObj.id).startsWith('ay_') &&
          maybeObj.newName === undefined &&
          (maybeObj.isActive === true || maybeObj.ok === true);
        const switchYearId = shouldSwitchYear ? String(maybeObj.id) : undefined;
        if (switchYearId) {
          setActiveYearIdState(switchYearId);
        }
        await refreshWorkspace(switchYearId);
        notifySave('saved', successMessage);
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menyimpan perubahan';
        notifySave('error', msg);
        throw err;
      }
    },
    [notifySave, refreshWorkspace]
  );

  const setNavigation = useCallback((menu: MainMenuKey, subTab = '', filter = '') => {
    setActiveMenu(menu);
    setActiveSubTab(subTab);
    setNavFilter(filter);
  }, []);

  const openPreview = useCallback((payload: ExportPayload) => setPreviewPayload(payload), []);
  const closePreview = useCallback(() => setPreviewPayload(null), []);

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        authChecked,
        authStatus,
        workspace,
        loadingWorkspace,
        activeMenu,
        activeSubTab,
        setNavigation,
        navFilter,
        activeYearId,
        setActiveYearId,
        activeSemester,
        setActiveSemester,
        activeSubjectId,
        setActiveSubjectId,
        saveFeedback,
        notifySave,
        darkMode,
        toggleDarkMode,
        brandTheme,
        setBrandTheme,
        previewPayload,
        openPreview,
        closePreview,
        refreshAuthStatus,
        login,
        bootstrapAdmin,
        logout,
        refreshWorkspace,
        mutateAndRefresh,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace harus dipakai di dalam WorkspaceProvider');
  return ctx;
}
