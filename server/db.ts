import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'master_guru.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      school_id TEXT NOT NULL,
      assigned_class_id TEXT,
      status TEXT NOT NULL DEFAULT 'aktif',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schools (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS academic_years (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      active_semester INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classrooms (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      rombel_name TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      classroom_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      internal_code TEXT NOT NULL,
      nis TEXT,
      nisn TEXT,
      full_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'aktif',
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      date TEXT NOT NULL,
      day_type TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id TEXT PRIMARY KEY,
      classroom_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      day_of_week TEXT NOT NULL,
      start_time TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS class_duties (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      classroom_id TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS curriculum_refs (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      doc_type TEXT NOT NULL,
      subject_id TEXT,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cp_analyses (
      id TEXT PRIMARY KEY,
      cp_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS learning_objectives (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      cp_id TEXT NOT NULL,
      code TEXT NOT NULL,
      semester_target INTEGER NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS learning_sequences (
      id TEXT PRIMARY KEY,
      academic_year_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      tp_id TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS annual_plans (
      id TEXT PRIMARY KEY,
      academic_year_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      tp_id TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS semester_plans (
      id TEXT PRIMARY KEY,
      academic_year_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      tp_id TEXT NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lesson_plans (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      classroom_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      tp_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS learning_resources (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      tp_id TEXT,
      lesson_plan_id TEXT,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teaching_journals (
      id TEXT PRIMARY KEY,
      academic_year_id TEXT NOT NULL,
      classroom_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      tp_id TEXT,
      lesson_plan_id TEXT,
      date TEXT NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      classroom_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      assessment_type TEXT NOT NULL,
      stage_status TEXT NOT NULL,
      doc_status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS question_items (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      assessment_id TEXT,
      tp_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rubrics (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      tp_id TEXT,
      assessment_id TEXT,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessment_results (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      tp_id TEXT NOT NULL,
      is_validated INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(assessment_id, student_id, tp_id)
    );

    CREATE TABLE IF NOT EXISTS remedial_plans (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL,
      tp_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      plan_type TEXT NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id TEXT PRIMARY KEY,
      classroom_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      date TEXT NOT NULL,
      session_label TEXT NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(classroom_id, student_id, date, session_label)
    );

    CREATE TABLE IF NOT EXISTS attendance_corrections (
      id TEXT PRIMARY KEY,
      attendance_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS student_notes (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      classroom_id TEXT NOT NULL,
      is_sensitive INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS portfolios (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      tp_id TEXT,
      semester INTEGER NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parent_contacts (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS student_mutations (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS class_habits (
      id TEXT PRIMARY KEY,
      classroom_id TEXT NOT NULL,
      date TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cocurricular_programs (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cocurricular_executions (
      id TEXT PRIMARY KEY,
      program_id TEXT NOT NULL,
      date TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS report_descriptions (
      id TEXT PRIMARY KEY,
      academic_year_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      student_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      teacher_approved INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(academic_year_id, semester, student_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS teacher_reflections (
      id TEXT PRIMARY KEY,
      academic_year_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      subject_id TEXT,
      scope_type TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_templates (
      id TEXT PRIMARY KEY,
      doc_kind TEXT NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_versions (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      feature_name TEXT NOT NULL,
      prompt_summary TEXT NOT NULL,
      response_summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS supervision_records (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      semester INTEGER NOT NULL,
      book_number INTEGER NOT NULL,
      status TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seating_layouts (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      academic_year_id TEXT NOT NULL,
      classroom_id TEXT NOT NULL,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

export function addAuditLog(params: {
  userId: string;
  userName: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}): void {
  const id = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO audit_logs (id, user_id, user_name, user_role, action, entity_type, entity_id, summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.userId,
    params.userName,
    params.userRole,
    params.action,
    params.entityType,
    params.entityId,
    params.summary,
    now
  );
}

export function addDocumentVersion(params: {
  entityType: string;
  entityId: string;
  title: string;
  changedBy: string;
  changeSummary: string;
  snapshot: unknown;
}): void {
  const existing = db
    .prepare(
      `SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM document_versions WHERE entity_type = ? AND entity_id = ?`
    )
    .get(params.entityType, params.entityId) as { max_ver: number } | undefined;
  const nextVer = (existing?.max_ver ?? 0) + 1;
  const id = `ver_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const payload = {
    id,
    entityType: params.entityType,
    entityId: params.entityId,
    title: params.title,
    versionNumber: nextVer,
    changedBy: params.changedBy,
    changeSummary: params.changeSummary,
    snapshotJson: JSON.stringify(params.snapshot),
    createdAt: now,
  };
  db.prepare(
    `INSERT INTO document_versions (id, entity_type, entity_id, version_number, data_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, params.entityType, params.entityId, nextVer, JSON.stringify(payload), now);
}
