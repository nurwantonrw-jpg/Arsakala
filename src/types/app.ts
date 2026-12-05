export type UserRole = 'guru_wali' | 'kepala_sekolah' | 'admin_sekolah' | 'pengawas';

export type DocStatus = 'Draf' | 'Perlu revisi' | 'Siap digunakan' | 'Disahkan' | 'Diarsipkan';

export type ObligationCategory =
  | 'regulasi_nasional'
  | 'kebijakan_daerah_sekolah'
  | 'alat_bantu_direkomendasikan';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  schoolId: string;
  assignedClassId: string | null;
  status: 'aktif' | 'nonaktif';
}

export interface School {
  id: string;
  name: string;
  npsn: string;
  address: string;
  village: string;
  district: string;
  regency: string;
  province: string;
  postalCode?: string;
  phone: string;
  email: string;
  principalName: string;
  principalNip: string;
  letterheadTitle: string;
  letterheadSubtitle: string;
  dateFormat: string;
  defaultPaperSize: 'A4' | 'F4';
  defaultMarginMm: number;
  retentionYears: number;
  requirePrincipalApproval: boolean;
  isDemoData: boolean;
  principalSignatureDataUrl?: string;
  schoolStampDataUrl?: string;
}

export interface TeacherProfile {
  id: string;
  schoolId: string;
  fullName: string;
  nipNuptk: string;
  position: string;
  workEmail: string;
  workPhone: string;
  signatureLabel: string;
  teacherSignatureDataUrl?: string;
}

export interface AcademicYear {
  id: string;
  schoolId: string;
  name: string;
  startDate: string;
  endDate: string;
  semester1Start: string;
  semester1End: string;
  semester2Start: string;
  semester2End: string;
  activeSemester: 1 | 2;
  isActive: boolean;
  allowOverlapOverride: boolean;
}

export interface Classroom {
  id: string;
  schoolId: string;
  academicYearId: string;
  gradeLevel: 'V';
  rombelName: string;
  phase: 'Fase C';
  homeroomTeacherId: string;
  homeroomTeacherName: string;
  roomName: string;
  learningDaysPerWeek: 5 | 6;
  passingPolicyLabel: string;
  passingThreshold: number;
}

export interface Subject {
  id: string;
  schoolId: string;
  academicYearId: string;
  name: string;
  code: string;
  phase: 'Fase C';
  weeklyHours: number;
  teacherName: string;
  category: 'Wajib' | 'Seni dan Budaya' | 'Bahasa Inggris' | 'Muatan Lokal' | 'Pilihan / Koding & KA';
  localContentNote: string;
  isActive: boolean;
}

export interface Student {
  id: string;
  schoolId: string;
  classroomId: string;
  academicYearId: string;
  internalCode: string;
  nis: string;
  nisn: string;
  fullName: string;
  gender: 'L' | 'P' | '';
  birthDate: string;
  entryYear: string;
  guardianName: string;
  guardianRelation: string;
  guardianContact: string;
  supportNeedNote: string;
  supportRestricted: boolean;
  status: 'aktif' | 'mutasi_keluar' | 'nonaktif';
}

export interface CalendarEvent {
  id: string;
  schoolId: string;
  academicYearId: string;
  semester: 1 | 2;
  date: string;
  endDate: string;
  title: string;
  dayType: 'efektif' | 'libur' | 'kegiatan_khusus' | 'belum_ditentukan';
  category: 'awal_akhir_semester' | 'libur_nasional' | 'libur_sekolah' | 'asesmen' | 'kegiatan_sekolah' | 'rapat' | 'agenda_kelas';
  sourceOrigin: string;
  notes: string;
  isConfirmed: boolean;
}

export interface ScheduleItem {
  id: string;
  classroomId: string;
  academicYearId: string;
  dayOfWeek: 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName: string;
  roomName: string;
  teacherName: string;
  exceptionNote: string;
  slotCategory?: 'mapel' | 'upacara_pembiasaan' | 'kokurikuler' | 'tahfidz' | 'ekstra_sekolah' | 'istirahat';
  jpCount?: number;
}

export interface ClassDuty {
  id: string;
  schoolId: string;
  academicYearId: string;
  classroomId: string;
  title: string;
  category: 'Wali Kelas' | 'Piket' | 'Kegiatan Rutin' | 'Tugas Sekolah';
  scheduleText: string;
  description: string;
  documentRef: string;
  isActive: boolean;
  obligationCategory: ObligationCategory;
}

export interface CurriculumReference {
  id: string;
  schoolId: string;
  academicYearId: string;
  docType: 'KSP' | 'CP';
  subjectId: string | null;
  subjectName: string;
  title: string;
  phase: 'Fase C';
  element: string;
  statementText: string;
  competencyScope: string;
  summaryVision: string;
  summaryMission: string;
  summaryOrganization: string;
  sourceDoc: string;
  sourceUrl: string;
  version: string;
  enactmentDate: string;
  verifiedDate: string;
  isVerified: boolean;
  status: DocStatus;
  revisionNote: string;
}

export interface CpAnalysis {
  id: string;
  cpId: string;
  subjectId: string;
  element: string;
  competency: string;
  contentConcept: string;
  prerequisite: string;
  learningContext: string;
  achievementEvidence: string;
  teacherNotes: string;
}

export interface LearningObjective {
  id: string;
  schoolId: string;
  academicYearId: string;
  subjectId: string;
  cpId: string;
  code: string;
  phase: 'Fase C';
  gradeTarget: 'Kelas V';
  semesterTarget: 1 | 2;
  element: string;
  statement: string;
  measurableVerb: string;
  singleFocus: string;
  competency: string;
  material: string;
  prerequisite: string;
  evidenceIndicator: string;
  estimatedHours: number;
  status: 'Draf' | 'Ditinjau' | 'Aktif' | 'Diarsipkan';
}

export interface LearningSequenceItem {
  id: string;
  academicYearId: string;
  subjectId: string;
  semester: 1 | 2;
  tpId: string;
  orderIndex: number;
  prerequisiteTpCode: string;
  allocatedHours: number;
  flowNotes: string;
  status: DocStatus;
}

export interface AnnualPlanItem {
  id: string;
  academicYearId: string;
  subjectId: string;
  semester: 1 | 2;
  orderIndex: number;
  tpId: string;
  tpSummary: string;
  estimatedWeeks: number;
  estimatedHours: number;
  sourceOrigin: 'ATP' | 'Pilihan Guru';
  adjustmentReason: string;
  notes: string;
  status: DocStatus;
}

export interface SemesterPlanItem {
  id: string;
  academicYearId: string;
  subjectId: string;
  semester: 1 | 2;
  tpId: string;
  tpSummary: string;
  weekRange: string;
  dateRange: string;
  hoursAllocated: number;
  markerType: 'Pembelajaran' | 'Asesmen' | 'Kegiatan Sekolah' | 'Kokurikuler' | 'Agenda Khusus';
  calendarImpactWarning: string;
  status: DocStatus;
}

export interface LessonPlan {
  id: string;
  schoolId: string;
  academicYearId: string;
  classroomId: string;
  subjectId: string;
  tpId: string;
  cpId: string;
  atpId: string;
  title: string;
  meetingNumber: string;
  semester: 1 | 2;
  durationMinutes: number;
  topic: string;
  studentReadiness: string;
  diagnosticLinkNote: string;
  deepLearningPrinciples: {
    berkesadaran: string;
    bermakna: string;
    menggembirakan: string;
  };
  learningExperience: {
    memahami: { goal: string; teacherActivity: string; studentActivity: string; starterQuestion: string; media: string; minutes: number; evidence: string };
    mengaplikasikan: { goal: string; teacherActivity: string; studentActivity: string; starterQuestion: string; media: string; minutes: number; evidence: string };
    merefleksikan: { goal: string; teacherActivity: string; studentActivity: string; starterQuestion: string; media: string; minutes: number; evidence: string };
  };
  meetingGoal: string;
  successCriteria: string;
  evidenceOfLearning: string;
  activities: {
    opening: string;
    core: string;
    closing: string;
  };
  differentiation: {
    content: string;
    process: string;
    product: string;
  };
  mediaAndSources: string;
  assessmentPlan: {
    type: 'Diagnostik' | 'Formatif' | 'Sumatif';
    technique: string;
    instrument: string;
    followUp: string;
  };
  reflection: {
    studentReflection: string;
    teacherReflection: string;
    improvementNote: string;
  };
  reflectiveChecklist: {
    ageAppropriate: boolean;
    schoolContextAligned: boolean;
    resourcesAvailable: boolean;
    deepLearningApplied: boolean;
  };
  status: DocStatus;
  obligationCategory: ObligationCategory;
  updatedAt: string;
}

export interface LearningResource {
  id: string;
  schoolId: string;
  academicYearId: string;
  resourceType: 'bahan_ajar' | 'lkpd' | 'media';
  subjectId: string;
  tpId: string;
  lessonPlanId: string;
  title: string;
  topic: string;
  author: string;
  sourceOrigin: string;
  licenseInfo: string;
  isSourceVerified: boolean;
  copyrightWarning: boolean;
  formatType: string;
  deviceRequirement: string;
  offlineFallbackNote: string;
  lkpdTaskType: string;
  lkpdComponents: {
    goal: string;
    instructions: string;
    toolsMaterials: string;
    stimulus: string;
    steps: string;
    questions: string;
    answerSpaceNote: string;
    reflection: string;
    rubricNote: string;
  };
  contentSummary: string;
  fileUrlOrRef: string;
  status: DocStatus;
  createdAt: string;
}

export interface TeachingJournal {
  id: string;
  academicYearId: string;
  classroomId: string;
  subjectId: string;
  tpId: string;
  lessonPlanId: string;
  date: string;
  timeSlot: string;
  material: string;
  activitiesRealized: string;
  attendanceSummary: string;
  obstacles: string;
  followUp: string;
  teacherConfirmedRealized: boolean;
  status: DocStatus;
}

export interface Assessment {
  id: string;
  schoolId: string;
  academicYearId: string;
  classroomId: string;
  subjectId: string;
  tpIds: string[];
  lessonPlanId: string;
  name: string;
  assessmentType: 'Diagnostik' | 'Formatif' | 'Sumatif';
  method: 'Tes Tertulis' | 'Lisan' | 'Praktik' | 'Observasi' | 'Proyek' | 'Portofolio' | 'Produk';
  date: string;
  technique: string;
  instrumentSummary: string;
  diagnosticAspect: string;
  diagnosticImplication: string;
  stageStatus: 'belum_dilaksanakan' | 'sedang_berlangsung' | 'perlu_dinilai' | 'selesai' | 'dianalisis';
  docStatus: DocStatus;
}

export interface QuestionItem {
  id: string;
  schoolId: string;
  subjectId: string;
  assessmentId: string;
  tpId: string;
  semester: 1 | 2;
  material: string;
  indicator: string;
  questionType: 'Pilihan Ganda' | 'Isian Singkat' | 'Uraian' | 'Unjuk Kerja';
  cognitiveLevel: string;
  stimulus: string;
  promptText: string;
  options: string[];
  answerKey: string;
  maxScore: number;
  scoringGuide: string;
  author: string;
  source: string;
  reviewStatus: 'Draf' | 'Ditelaah' | 'Siap';
  version: string;
  reuseWarningCount: number;
}

export interface RubricCriterion {
  aspect: string;
  weightPercent: number;
  levels: {
    perluBimbingan: string;
    cukup: string;
    baik: string;
    sangatBaik: string;
  };
  evidenceExample: string;
}

export interface Rubric {
  id: string;
  schoolId: string;
  subjectId: string;
  tpId: string;
  assessmentId: string;
  name: string;
  rubricType: 'Analitik' | 'Holistik' | 'Checklist' | 'Skala Observasi';
  performanceForm: string;
  useWeights: boolean;
  criteria: RubricCriterion[];
  status: DocStatus;
}

export interface AssessmentResult {
  id: string;
  assessmentId: string;
  studentId: string;
  tpId: string;
  numericScore: number | null;
  categoryGrade: 'Belum Dinilai' | 'Perlu Bimbingan' | 'Cukup' | 'Baik' | 'Sangat Baik';
  descriptionNote: string;
  evidenceNote: string;
  assessedDate: string;
  isValidated: boolean;
  status: 'Belum Dinilai' | 'Draf' | 'Divalidasi';
}

export interface RemedialPlan {
  id: string;
  assessmentId: string;
  tpId: string;
  studentId: string;
  studentName: string;
  planType: 'Remedial' | 'Pengayaan';
  strategy: 'Pembelajaran Ulang' | 'Pendampingan' | 'Latihan Tambahan' | 'Pengayaan' | 'Asesmen Ulang';
  planDate: string;
  material: string;
  method: string;
  mentor: string;
  initialScore: number | null;
  followUpScore: number | null;
  outcomeNote: string;
  status: 'Direncanakan' | 'Berlangsung' | 'Selesai';
}

export interface AttendanceRecord {
  id: string;
  classroomId: string;
  academicYearId: string;
  studentId: string;
  date: string;
  sessionLabel: string;
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Tanpa Keterangan';
  note: string;
  evidenceRef: string;
}

export interface AttendanceCorrection {
  id: string;
  attendanceId: string;
  studentName: string;
  date: string;
  oldStatus: string;
  newStatus: string;
  reason: string;
  correctedBy: string;
  correctedAt: string;
}

export interface StudentNote {
  id: string;
  studentId: string;
  classroomId: string;
  date: string;
  category: 'Akademik' | 'Sosial' | 'Kebiasaan Belajar' | 'Kehadiran' | 'Komunikasi';
  context: string;
  factualObservation: string;
  teacherInterpretation: string;
  teacherAction: string;
  followUp: string;
  isSensitive: boolean;
  approvedForReport: boolean;
  status: 'Aktif' | 'Ditindaklanjuti' | 'Selesai';
}

export interface PortfolioItem {
  id: string;
  studentId: string;
  subjectId: string;
  tpId: string;
  semester: 1 | 2;
  date: string;
  title: string;
  workType: 'Karya Tulis' | 'Foto Kegiatan' | 'Proyek' | 'Rekaman' | 'Produk Belajar';
  fileOrLink: string;
  studentReflection: string;
  teacherComment: string;
  shareWithParent: boolean;
  includeInReport: boolean;
}

export interface ParentContact {
  id: string;
  studentId: string;
  date: string;
  topic: string;
  factualSummary: string;
  channel: 'Tatap Muka' | 'Pesan Resmi Sekolah' | 'Telepon' | 'Surat';
  contactedParty: string;
  followUp: string;
  status: 'perlu_dihubungi' | 'sudah_dihubungi' | 'menunggu_tanggapan' | 'selesai';
}

export interface StudentMutation {
  id: string;
  studentId: string;
  studentName: string;
  changeDate: string;
  initialStatus: string;
  newStatus: 'aktif' | 'mutasi_keluar' | 'nonaktif';
  originOrDestinationSchool: string;
  documentNumber: string;
  notes: string;
}

export interface ClassHabit {
  id: string;
  classroomId: string;
  date: string;
  category: 'Literasi' | 'Numerasi' | 'Kebersihan' | 'Disiplin Positif' | 'Budaya Sekolah' | 'Lainnya';
  activity: string;
  goal: string;
  participants: string;
  executionNote: string;
  documentationRef: string;
  reflection: string;
}

export interface CoCurricularProgram {
  id: string;
  schoolId: string;
  academicYearId: string;
  name: string;
  schoolPolicyBasis: string;
  theme: string;
  goal: string;
  targetDimensions: string;
  scheduleText: string;
  picName: string;
  crossSubjects: string;
  activityPlan: string;
  studentInvolvement: string;
  resourcesAndPartners: string;
  successIndicators: string;
  status: DocStatus;
}

export interface CoCurricularExecution {
  id: string;
  programId: string;
  date: string;
  stage: string;
  activity: string;
  attendanceSummary: string;
  evidenceRef: string;
  mediaConsentVerified: boolean;
  isPrivateGallery: boolean;
  studentReflection: string;
  teacherReflection: string;
  followUp: string;
}

export interface ReportDescription {
  id: string;
  academicYearId: string;
  semester: 1 | 2;
  studentId: string;
  subjectId: string;
  finalScoreDisplay: string;
  formulaExplanation: string;
  evidenceSummary: string;
  descriptionText: string;
  aiDraftUsed: boolean;
  teacherApproved: boolean;
  status: DocStatus;
  updatedAt: string;
}

export interface TeacherReflection {
  id: string;
  academicYearId: string;
  semester: 1 | 2;
  subjectId: string;
  tpId: string;
  lessonPlanId: string;
  scopeType: 'Pertemuan' | 'TP' | 'Mapel' | 'Semester';
  date: string;
  whatWorked: string;
  visibleEvidence: string;
  studentsNeedingSupport: string;
  obstacles: string;
  nextChanges: string;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  docKind: string;
  version: string;
  owner: string;
  updatedAt: string;
  supportedFormats: string[];
  isBuiltIn: boolean;
  status: 'Aktif' | 'Diarsipkan';
  obligationCategory: ObligationCategory;
}

export interface DocumentVersion {
  id: string;
  entityType: string;
  entityId: string;
  title: string;
  versionNumber: number;
  changedBy: string;
  changeSummary: string;
  snapshotJson: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface SupervisionChecklistItem {
  label: string;
  checked: boolean;
}

export interface SupervisionRecord {
  id: string;
  schoolId: string;
  academicYearId: string;
  semester: 1 | 2;
  bookNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  bookTitle: string;
  supervisorName: string;
  supervisorNip: string;
  supervisionDate: string;
  status: 'Belum Diperiksa' | 'Perlu Perbaikan' | 'Layak / Disahkan';
  checklistItems: SupervisionChecklistItem[];
  notes: string;
  followUp: string;
  updatedAt: string;
}

export interface SeatingSeat {
  seatIndex: number;
  row: number;
  deskCol: number;
  side: 'Kiri' | 'Kanan';
  studentId: string | null;
}

export interface SeatingLayout {
  id: string;
  schoolId: string;
  academicYearId: string;
  classroomId: string;
  title: string;
  deskColumns: number;
  deskRows: number;
  teacherDeskPosition: 'depan_kanan' | 'depan_kiri' | 'depan_tengah';
  seats: SeatingSeat[];
  notes: string;
  updatedAt: string;
}
