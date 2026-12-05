import crypto from 'node:crypto';
import type { Express, Response } from 'express';
import {
  authenticateLogin,
  bootstrapFirstAdmin,
  getAuthStatus,
  hashPassword,
  requireAuth,
  requireRoles,
  signSessionToken,
  type AuthedRequest,
  type ServerUserRole,
} from './auth.ts';
import { handleAiDraftRequest } from './ai.ts';
import { applyCurriculumReferencePack } from './curriculum_pack.ts';
import { addAuditLog, addDocumentVersion, db } from './db.ts';
import { buildPoncol3Schedules } from './poncol3_schedule.ts';
import { buildMagetanJatimCalendarTemplates } from '../src/utils/pekanEfektif.ts';

function isDemoStudentRow(id: string, nisn: string): boolean {
  return /^stu_0[1-8]$/.test(id) || nisn.includes('(Demo)');
}

function validateOptionalImageDataUrl(value: unknown, fieldLabel: string): string {
  const s = String(value ?? '').trim();
  if (!s) return '';
  if (!/^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    throw new Error(`Format gambar ${fieldLabel} harus berupa PNG atau JPG yang valid.`);
  }
  if (s.length > 1_200_000) {
    throw new Error(`Ukuran berkas ${fieldLabel} terlalu besar (maksimum 1 MB).`);
  }
  return s;
}

function clearDemoStudentsForYear(academicYearId: string): number {
  const rows = db
    .prepare(`SELECT id, nisn FROM students WHERE academic_year_id = ?`)
    .all(academicYearId) as Array<{ id: string; nisn: string | null }>;
  const demoIds = rows.filter((r) => isDemoStudentRow(r.id, String(r.nisn || ''))).map((r) => r.id);
  if (demoIds.length === 0) return 0;

  const relatedTables = [
    'assessment_results',
    'remedial_plans',
    'attendance_records',
    'student_notes',
    'portfolios',
    'parent_contacts',
    'report_descriptions',
    'student_mutations',
  ];
  for (const stuId of demoIds) {
    for (const table of relatedTables) {
      db.prepare(`DELETE FROM ${table} WHERE student_id = ?`).run(stuId);
    }
    db.prepare(`DELETE FROM students WHERE id = ?`).run(stuId);
  }

  const demoSet = new Set(demoIds);
  const seatingRows = db
    .prepare(`SELECT id, data_json FROM seating_layouts WHERE academic_year_id = ?`)
    .all(academicYearId) as Array<{ id: string; data_json: string }>;
  const now = new Date().toISOString();
  for (const sr of seatingRows) {
    const parsed = JSON.parse(sr.data_json) as { seats?: Array<{ studentId?: string; [k: string]: unknown }> };
    if (Array.isArray(parsed.seats)) {
      let changed = false;
      const nextSeats = parsed.seats.map((seat) => {
        if (seat.studentId && demoSet.has(seat.studentId)) {
          changed = true;
          return { ...seat, studentId: '' };
        }
        return seat;
      });
      if (changed) {
        db.prepare(`UPDATE seating_layouts SET data_json = ?, updated_at = ? WHERE id = ?`).run(
          JSON.stringify({ ...parsed, seats: nextSeats, updatedAt: now }),
          now,
          sr.id
        );
      }
    }
  }

  return demoIds.length;
}

function pickRowField(row: Record<string, unknown>, aliases: string[]): string {
  const normalizedMap = new Map<string, string>();
  for (const [key, val] of Object.entries(row)) {
    const norm = key
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (norm && !normalizedMap.has(norm)) {
      normalizedMap.set(norm, String(val ?? '').trim());
    }
  }
  for (const alias of aliases) {
    const normAlias = alias.toLowerCase().replace(/[^a-z0-9]/g, '');
    const found = normalizedMap.get(normAlias);
    if (found) return found;
  }
  return '';
}

function normalizeStudentGender(raw: string): 'L' | 'P' | '' {
  const s = raw.trim().toLowerCase();
  if (!s) return '';
  if (s === 'l' || s === 'lk' || s.startsWith('laki') || s === 'male' || s === 'pria') return 'L';
  if (s === 'p' || s === 'pr' || s.startsWith('peremp') || s.startsWith('wanita') || s === 'female') return 'P';
  return '';
}

function generateNextInternalCode(existingCodesLower: Set<string>, rombelPrefix: string, counterRef: { n: number }): string {
  while (counterRef.n < 999) {
    const candidate = `${rombelPrefix}${String(counterRef.n).padStart(2, '0')}`;
    counterRef.n += 1;
    if (!existingCodesLower.has(candidate.toLowerCase())) {
      existingCodesLower.add(candidate.toLowerCase());
      return candidate;
    }
  }
  return `${rombelPrefix}${Date.now()}`;
}

function parseRows<T>(rows: Record<string, unknown>[]): T[] {
  return rows.map((r) => JSON.parse(String(r.data_json)) as T);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function getClientIp(req: AuthedRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0]?.trim() || 'unknown';
  }
  return req.socket.remoteAddress || 'unknown';
}

export function registerRoutes(app: Express): void {
  // === AUTHENTICATION ===
  app.get('/api/auth/status', (_req, res: Response) => {
    res.json(getAuthStatus());
  });

  app.post('/api/auth/bootstrap', (req: AuthedRequest, res: Response) => {
    try {
      const { username, email, fullName, password, role } = req.body as {
        username?: string;
        email?: string;
        fullName?: string;
        password?: string;
        role?: ServerUserRole;
      };
      const user = bootstrapFirstAdmin({
        username: username || 'guru.kelas5',
        email: email || 'nurwanto95@guru.sd.belajar.id',
        fullName: fullName || 'Nurwanto, S.Pd.',
        password: password || '',
        role: role || 'guru_wali',
      });
      const token = signSessionToken(user);
      res.status(201).json({ user, token });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Aktivasi akun gagal.' });
    }
  });

  app.post('/api/auth/login', (req: AuthedRequest, res: Response) => {
    try {
      const { identifier, password } = req.body as { identifier?: string; password?: string };
      if (!identifier?.trim() || !password) {
        res.status(400).json({ error: 'Email/username dan kata sandi wajib diisi.' });
        return;
      }
      const user = authenticateLogin(getClientIp(req), identifier, password);
      const token = signSessionToken(user);
      res.json({ user, token });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal masuk.';
      const status = message.includes('Terlalu banyak') ? 429 : 401;
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.user) {
      addAuditLog({
        userId: req.user.id,
        userName: req.user.fullName,
        userRole: req.user.role,
        action: 'LOGOUT',
        entityType: 'Session',
        entityId: req.user.id,
        summary: `${req.user.fullName} keluar dari aplikasi`,
      });
    }
    res.json({ ok: true });
  });

  // === WORKSPACE SNAPSHOT (ROLE-FILTERED) ===
  app.get('/api/workspace', requireAuth, (req: AuthedRequest, res: Response) => {
    const role = req.user!.role;
    const isPengawas = role === 'pengawas';
    const isKepsek = role === 'kepala_sekolah';

    const schools = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM schools`).all());
    const teachers = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM teachers`).all());
    const academicYears = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM academic_years ORDER BY name DESC`).all()
    );
    const requestedYearId = String(req.query.yearId || '').trim();
    const activeAyObj = academicYears.find((a) => Boolean(a.isActive)) || academicYears[0];
    const targetYearId =
      requestedYearId && academicYears.some((a) => String(a.id) === requestedYearId)
        ? requestedYearId
        : String(activeAyObj?.id || 'ay_2026_2027');

    const classrooms = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM classrooms WHERE academic_year_id = ?`).all(targetYearId)
    );
    const subjects = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM subjects WHERE academic_year_id = ?`).all(targetYearId)
    );
    const subjectIdSet = new Set(subjects.map((s) => String(s.id)));
    const classroomIdSet = new Set(classrooms.map((c) => String(c.id)));

    let students = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM students WHERE academic_year_id = ? ORDER BY internal_code ASC`).all(targetYearId)
    );
    const studentIdSet = new Set(students.map((s) => String(s.id)));
    // Data minimization & role-based masking for Pengawas
    if (isPengawas) {
      students = students.map((s) => ({
        ...s,
        nis: '***',
        nisn: '***',
        birthDate: '',
        guardianName: 'Terlindungi',
        guardianContact: 'Terlindungi',
        supportNeedNote: '',
      }));
    }

    const calendarEvents = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM calendar_events WHERE academic_year_id = ? ORDER BY date ASC`).all(targetYearId)
    );
    const schedules = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM schedules WHERE academic_year_id = ?`).all(targetYearId)
    );
    const classDuties = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM class_duties WHERE academic_year_id = ?`).all(targetYearId)
    );
    const curriculumRefs = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM curriculum_refs WHERE academic_year_id = ?`).all(targetYearId)
    );
    const cpIdSet = new Set(curriculumRefs.map((c) => String(c.id)));
    const cpAnalyses = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM cp_analyses`).all()).filter(
      (a) => cpIdSet.has(String(a.cpId)) || subjectIdSet.has(String(a.subjectId))
    );
    const learningObjectives = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM learning_objectives WHERE academic_year_id = ? ORDER BY code ASC`).all(targetYearId)
    );
    const learningSequences = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM learning_sequences WHERE academic_year_id = ? ORDER BY order_index ASC`).all(targetYearId)
    );
    const annualPlans = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM annual_plans WHERE academic_year_id = ? ORDER BY semester ASC, order_index ASC`).all(targetYearId)
    );
    const semesterPlans = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM semester_plans WHERE academic_year_id = ?`).all(targetYearId)
    );
    const lessonPlans = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM lesson_plans WHERE academic_year_id = ?`).all(targetYearId)
    );
    const learningResources = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM learning_resources WHERE academic_year_id = ?`).all(targetYearId)
    );
    const teachingJournals = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM teaching_journals WHERE academic_year_id = ? ORDER BY date DESC`).all(targetYearId)
    );
    const assessments = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM assessments WHERE academic_year_id = ?`).all(targetYearId)
    );
    const assessmentIdSet = new Set(assessments.map((a) => String(a.id)));
    const questionItems = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM question_items`).all()).filter(
      (q) => subjectIdSet.has(String(q.subjectId)) || assessmentIdSet.has(String(q.assessmentId))
    );
    const rubrics = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM rubrics`).all()).filter(
      (r) => subjectIdSet.has(String(r.subjectId)) || assessmentIdSet.has(String(r.assessmentId))
    );
    const assessmentResults = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM assessment_results`).all()
    ).filter((r) => assessmentIdSet.has(String(r.assessmentId)));
    const remedialPlans = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM remedial_plans`).all()
    ).filter((r) => assessmentIdSet.has(String(r.assessmentId)));
    const attendanceRecords = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM attendance_records WHERE academic_year_id = ? ORDER BY date DESC`).all(targetYearId)
    );
    const attendanceIdSet = new Set(attendanceRecords.map((a) => String(a.id)));
    const attendanceCorrections = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM attendance_corrections ORDER BY created_at DESC`).all()
    ).filter((c) => attendanceIdSet.has(String(c.attendanceId)));

    let studentNotes = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM student_notes ORDER BY updated_at DESC`).all()
    ).filter((n) => studentIdSet.has(String(n.studentId)) || classroomIdSet.has(String(n.classroomId)));
    if (isPengawas || isKepsek) {
      // Catatan sensitif dibatasi aksesnya
      studentNotes = studentNotes.filter((n) => !n.isSensitive);
    }

    const portfolios = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM portfolios`).all()).filter(
      (p) => studentIdSet.has(String(p.studentId))
    );
    const parentContacts = isPengawas
      ? []
      : parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM parent_contacts`).all()).filter((c) =>
          studentIdSet.has(String(c.studentId))
        );
    const studentMutations = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM student_mutations ORDER BY created_at DESC`).all()
    ).filter((m) => studentIdSet.has(String(m.studentId)));
    const classHabits = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM class_habits ORDER BY date DESC`).all()
    ).filter((h) => classroomIdSet.has(String(h.classroomId)));
    const cocurricularPrograms = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM cocurricular_programs WHERE academic_year_id = ?`).all(targetYearId)
    );
    const cocProgramIdSet = new Set(cocurricularPrograms.map((p) => String(p.id)));
    const cocurricularExecutions = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM cocurricular_executions ORDER BY date DESC`).all()
    ).filter((e) => cocProgramIdSet.has(String(e.programId)));
    const reportDescriptions = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM report_descriptions WHERE academic_year_id = ?`).all(targetYearId)
    );
    const teacherReflections = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM teacher_reflections WHERE academic_year_id = ? ORDER BY updated_at DESC`).all(targetYearId)
    );
    const documentTemplates = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM document_templates`).all()
    );
    const documentVersions = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM document_versions ORDER BY created_at DESC LIMIT 200`).all()
    );
    const supervisionRecords = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM supervision_records WHERE academic_year_id = ? ORDER BY semester ASC, book_number ASC`).all(targetYearId)
    );
    const seatingLayouts = parseRows<Record<string, unknown>>(
      db.prepare(`SELECT data_json FROM seating_layouts WHERE academic_year_id = ?`).all(targetYearId)
    );
    const auditLogs = db
      .prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200`)
      .all()
      .map((r) => ({
        id: r.id,
        userId: r.user_id,
        userName: r.user_name,
        userRole: r.user_role,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        summary: r.summary,
        createdAt: r.created_at,
      }));

    const users =
      role === 'admin_sekolah' || role === 'guru_wali'
        ? db
            .prepare(`SELECT id, username, email, full_name, role, school_id, assigned_class_id, status FROM users`)
            .all()
            .map((u) => ({
              id: u.id,
              username: u.username,
              email: u.email,
              fullName: u.full_name,
              role: u.role,
              schoolId: u.school_id,
              assignedClassId: u.assigned_class_id,
              status: u.status,
            }))
        : [];

    res.json({
      schools,
      teachers,
      academicYears,
      classrooms,
      subjects,
      students,
      calendarEvents,
      schedules,
      classDuties,
      curriculumRefs,
      cpAnalyses,
      learningObjectives,
      learningSequences,
      annualPlans,
      semesterPlans,
      lessonPlans,
      learningResources,
      teachingJournals,
      assessments,
      questionItems,
      rubrics,
      assessmentResults,
      remedialPlans,
      attendanceRecords,
      attendanceCorrections,
      studentNotes,
      portfolios,
      parentContacts,
      studentMutations,
      classHabits,
      cocurricularPrograms,
      cocurricularExecutions,
      reportDescriptions,
      teacherReflections,
      documentTemplates,
      documentVersions,
      supervisionRecords,
      seatingLayouts,
      auditLogs,
      users,
    });
  });

  // === DATA DASAR ===
  app.put(
    '/api/schools/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id);
      const body = req.body as Record<string, unknown>;
      let principalSig = '';
      let schoolStamp = '';
      try {
        principalSig = validateOptionalImageDataUrl(body.principalSignatureDataUrl, 'Tanda Tangan Kepala Sekolah');
        schoolStamp = validateOptionalImageDataUrl(body.schoolStampDataUrl, 'Stempel Sekolah');
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gambar aset sekolah tidak valid.' });
        return;
      }
      const data: Record<string, unknown> = {
        ...body,
        id,
        principalSignatureDataUrl: principalSig,
        schoolStampDataUrl: schoolStamp,
      };
      const now = new Date().toISOString();
      db.prepare(`INSERT OR REPLACE INTO schools (id, data_json, updated_at) VALUES (?, ?, ?)`).run(
        id,
        JSON.stringify(data),
        now
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'UPDATE_SCHOOL',
        entityType: 'School',
        entityId: id,
        summary: `Memperbarui profil sekolah ${data.name || id}`,
      });
      res.json(data);
    }
  );

  app.put(
    '/api/teachers/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id);
      const body = req.body as Record<string, unknown>;
      const fullName = String(body.fullName || '').trim();
      if (!fullName) {
        res.status(400).json({ error: 'Nama lengkap guru wajib diisi.' });
        return;
      }
      let teacherSig = '';
      try {
        teacherSig = validateOptionalImageDataUrl(body.teacherSignatureDataUrl, 'Tanda Tangan Guru');
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gambar tanda tangan tidak valid.' });
        return;
      }
      const data: Record<string, unknown> = {
        ...body,
        id,
        fullName,
        teacherSignatureDataUrl: teacherSig,
      };
      const now = new Date().toISOString();

      const prevRow = db.prepare(`SELECT data_json FROM teachers WHERE id = ?`).get(id) as
        | { data_json: string }
        | undefined;
      const prevName = prevRow ? String((JSON.parse(prevRow.data_json) as Record<string, unknown>).fullName || '') : '';
      const shouldReplaceTeacherRef = (val: unknown): boolean => {
        const s = String(val || '').trim();
        return (
          !s ||
          (prevName && s === prevName) ||
          s.includes('Contoh') ||
          s === 'Guru / Wali Kelas V-A, S.Pd.' ||
          s === 'Guru / Wali Kelas V-A SD Negeri Poncol 3' ||
          s === 'Wali Kelas V SD Negeri Poncol 3, S.Pd.'
        );
      };

      db.exec('BEGIN;');
      try {
        db.prepare(`INSERT OR REPLACE INTO teachers (id, school_id, data_json, updated_at) VALUES (?, ?, ?, ?)`).run(
          id,
          String(data.schoolId || 'sch_contoh_01'),
          JSON.stringify(data),
          now
        );

        const clsRows = db.prepare(`SELECT id, data_json FROM classrooms`).all() as Array<{ id: string; data_json: string }>;
        for (const r of clsRows) {
          const parsed = JSON.parse(r.data_json) as Record<string, unknown>;
          if (parsed.homeroomTeacherId === id || shouldReplaceTeacherRef(parsed.homeroomTeacherName)) {
            db.prepare(`UPDATE classrooms SET data_json = ?, updated_at = ? WHERE id = ?`).run(
              JSON.stringify({ ...parsed, homeroomTeacherId: id, homeroomTeacherName: fullName }),
              now,
              r.id
            );
          }
        }

        const cascadeField = (table: string, field: string) => {
          const rows = db.prepare(`SELECT id, data_json FROM ${table}`).all() as Array<{ id: string; data_json: string }>;
          for (const r of rows) {
            const parsed = JSON.parse(r.data_json) as Record<string, unknown>;
            if (shouldReplaceTeacherRef(parsed[field])) {
              db.prepare(`UPDATE ${table} SET data_json = ?, updated_at = ? WHERE id = ?`).run(
                JSON.stringify({ ...parsed, [field]: fullName }),
                now,
                r.id
              );
            }
          }
        };

        cascadeField('subjects', 'teacherName');
        cascadeField('schedules', 'teacherName');
        cascadeField('learning_resources', 'author');
        cascadeField('remedial_plans', 'mentor');
        cascadeField('question_items', 'author');
        cascadeField('cocurricular_programs', 'picName');

        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui profil guru.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'UPDATE_TEACHER',
        entityType: 'Teacher',
        entityId: id,
        summary: `Memperbarui & menyinkronkan profil guru ${fullName}`,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/academic-years',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const startDate = String(body.startDate || '');
      const endDate = String(body.endDate || '');
      if (!body.name || !startDate || !endDate || startDate >= endDate) {
        res.status(400).json({ error: 'Nama tahun ajaran serta rentang tanggal mulai dan akhir harus valid.' });
        return;
      }

      const isActive = Boolean(body.isActive);
      const allowOverlapOverride = Boolean(body.allowOverlapOverride);
      const id = String(body.id || makeId('ay'));

      if (isActive && !allowOverlapOverride) {
        const activeRows = parseRows<Record<string, unknown>>(
          db.prepare(`SELECT data_json FROM academic_years WHERE is_active = 1 AND id != ?`).all(id)
        );
        const overlapping = activeRows.find(
          (ay) => String(ay.startDate) <= endDate && String(ay.endDate) >= startDate
        );
        if (overlapping) {
          res.status(409).json({
            error: `Bentrok tahun ajaran aktif dengan ${overlapping.name}. Nonaktifkan tahun ajaran lain atau aktifkan izin pengecualian admin.`,
          });
          return;
        }
      }

      const data: Record<string, unknown> = { ...body, id };
      const now = new Date().toISOString();
      db.prepare(
        `INSERT OR REPLACE INTO academic_years (id, school_id, name, is_active, active_semester, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(body.schoolId || 'sch_contoh_01'),
        String(body.name),
        isActive ? 1 : 0,
        Number(body.activeSemester || 1),
        JSON.stringify(data),
        now
      );

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_ACADEMIC_YEAR',
        entityType: 'AcademicYear',
        entityId: id,
        summary: `Menyimpan tahun ajaran ${body.name} (Semester aktif ${body.activeSemester || 1})`,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/academic-years/:id/activate',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const targetId = String(req.params.id);
      const rows = db.prepare(`SELECT id, data_json FROM academic_years`).all() as Array<{ id: string; data_json: string }>;
      const exists = rows.find((r) => r.id === targetId);
      if (!exists) {
        res.status(404).json({ error: 'Tahun ajaran tidak ditemukan.' });
        return;
      }
      const now = new Date().toISOString();
      let activatedName = targetId;
      db.exec('BEGIN;');
      try {
        for (const r of rows) {
          const parsed = JSON.parse(r.data_json) as Record<string, unknown>;
          const active = r.id === targetId;
          if (active) activatedName = String(parsed.name || targetId);
          db.prepare(`UPDATE academic_years SET is_active = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
            active ? 1 : 0,
            JSON.stringify({ ...parsed, isActive: active }),
            now,
            r.id
          );
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengaktifkan tahun ajaran.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'ACTIVATE_ACADEMIC_YEAR',
        entityType: 'AcademicYear',
        entityId: targetId,
        summary: `Menetapkan Tahun Ajaran ${activatedName} sebagai tahun ajaran aktif`,
      });
      res.json({ ok: true, id: targetId });
    }
  );

  app.post(
    '/api/academic-years/:sourceId/copy-structure',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const sourceId = String(req.params.sourceId);
      const {
        newName,
        startDate,
        endDate,
        semester1End,
        semester2Start,
        includeStudents = false,
        copyCurriculumAndModules = true,
        copySchedulesAndDuties = true,
        activateNewYear = true,
      } = req.body as {
        newName: string;
        startDate: string;
        endDate: string;
        semester1End?: string;
        semester2Start?: string;
        includeStudents?: boolean;
        copyCurriculumAndModules?: boolean;
        copySchedulesAndDuties?: boolean;
        activateNewYear?: boolean;
      };
      if (!newName || !startDate || !endDate || startDate >= endDate) {
        res.status(400).json({ error: 'Nama tahun ajaran baru serta rentang tanggal mulai dan akhir harus valid.' });
        return;
      }

      const schoolRow = db.prepare(`SELECT id FROM schools LIMIT 1`).get() as { id: string } | undefined;
      const defaultSchoolId = schoolRow?.id || 'sch_contoh_01';
      const newYearId = makeId('ay');
      const now = new Date().toISOString();
      const newAy = {
        id: newYearId,
        schoolId: defaultSchoolId,
        name: newName,
        startDate,
        endDate,
        semester1Start: startDate,
        semester1End: semester1End || `${startDate.slice(0, 4)}-12-23`,
        semester2Start: semester2Start || `${endDate.slice(0, 4)}-01-04`,
        semester2End: endDate,
        activeSemester: 1 as const,
        isActive: Boolean(activateNewYear),
        allowOverlapOverride: false,
      };

      const copiedSummary = {
        classrooms: 0,
        subjects: 0,
        curriculumRefs: 0,
        tps: 0,
        atps: 0,
        protas: 0,
        promes: 0,
        lessonPlans: 0,
        resources: 0,
        cocurricularPrograms: 0,
        questionItems: 0,
        rubrics: 0,
        schedules: 0,
        duties: 0,
        students: 0,
      };

      db.exec('BEGIN;');
      try {
        if (activateNewYear) {
          const allYears = db.prepare(`SELECT id, data_json FROM academic_years`).all() as Array<{
            id: string;
            data_json: string;
          }>;
          for (const yr of allYears) {
            const parsed = JSON.parse(yr.data_json) as Record<string, unknown>;
            db.prepare(`UPDATE academic_years SET is_active = 0, data_json = ?, updated_at = ? WHERE id = ?`).run(
              JSON.stringify({ ...parsed, isActive: false }),
              now,
              yr.id
            );
          }
        }

        db.prepare(
          `INSERT INTO academic_years (id, school_id, name, is_active, active_semester, data_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(newYearId, defaultSchoolId, newName, activateNewYear ? 1 : 0, 1, JSON.stringify(newAy), now);

        // 1. Copy Classrooms
        const classMap = new Map<string, string>();
        const srcClasses = parseRows<Record<string, unknown>>(
          db.prepare(`SELECT data_json FROM classrooms WHERE academic_year_id = ?`).all(sourceId)
        );
        if (srcClasses.length > 0) {
          for (const cls of srcClasses) {
            const oldCid = String(cls.id);
            const newCid = makeId('cls');
            classMap.set(oldCid, newCid);
            const clsObj: Record<string, unknown> = { ...cls, id: newCid, schoolId: defaultSchoolId, academicYearId: newYearId };
            db.prepare(
              `INSERT INTO classrooms (id, school_id, academic_year_id, rombel_name, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?)`
            ).run(newCid, defaultSchoolId, newYearId, String(clsObj.rombelName || 'V-A'), JSON.stringify(clsObj), now);
            copiedSummary.classrooms++;
          }
        } else {
          const fallbackCid = makeId('cls');
          classMap.set('default', fallbackCid);
          const teacherRow = db.prepare(`SELECT data_json FROM teachers LIMIT 1`).get() as { data_json: string } | undefined;
          const teacherObj = teacherRow ? (JSON.parse(teacherRow.data_json) as { id?: string; fullName?: string }) : undefined;
          const fallbackCls = {
            id: fallbackCid,
            schoolId: defaultSchoolId,
            academicYearId: newYearId,
            gradeLevel: 'V',
            rombelName: 'V-A',
            phase: 'Fase C',
            homeroomTeacherId: teacherObj?.id || 'tch_wali_5a',
            homeroomTeacherName: teacherObj?.fullName || 'Nurwanto, S.Pd.',
            roomName: 'Ruang 5A',
            learningDaysPerWeek: 5,
            passingPolicyLabel: 'Kriteria Ketercapaian Tujuan Pembelajaran (KKTP) Satuan Pendidikan',
            passingThreshold: 75,
          };
          db.prepare(
            `INSERT INTO classrooms (id, school_id, academic_year_id, rombel_name, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).run(fallbackCid, defaultSchoolId, newYearId, 'V-A', JSON.stringify(fallbackCls), now);
          copiedSummary.classrooms++;
        }
        const defaultNewClassId = Array.from(classMap.values())[0] || '';

        // 2. Copy Subjects
        const subjectMap = new Map<string, string>();
        const srcSubjects = parseRows<Record<string, unknown>>(
          db.prepare(`SELECT data_json FROM subjects WHERE academic_year_id = ?`).all(sourceId)
        );
        for (const s of srcSubjects) {
          const oldSubId = String(s.id);
          const newSubId = makeId('sub');
          subjectMap.set(oldSubId, newSubId);
          const subObj: Record<string, unknown> = {
            ...s,
            id: newSubId,
            schoolId: defaultSchoolId,
            academicYearId: newYearId,
          };
          db.prepare(
            `INSERT INTO subjects (id, school_id, academic_year_id, code, name, is_active, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            newSubId,
            defaultSchoolId,
            newYearId,
            String(subObj.code),
            String(subObj.name),
            subObj.isActive ? 1 : 0,
            JSON.stringify(subObj),
            now
          );
          copiedSummary.subjects++;
        }

        // 3. Copy Schedules & Duties (structure templates)
        if (copySchedulesAndDuties) {
          const srcSchedules = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM schedules WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const sc of srcSchedules) {
            const newScId = makeId('sch');
            const mappedSubId = subjectMap.get(String(sc.subjectId)) || String(sc.subjectId);
            const mappedClsId = classMap.get(String(sc.classroomId)) || defaultNewClassId;
            const scObj: Record<string, unknown> = { ...sc, id: newScId, academicYearId: newYearId, classroomId: mappedClsId, subjectId: mappedSubId };
            db.prepare(
              `INSERT INTO schedules (id, classroom_id, academic_year_id, day_of_week, start_time, subject_id, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newScId,
              mappedClsId,
              newYearId,
              String(scObj.dayOfWeek || 'Senin'),
              String(scObj.startTime || '07:00'),
              mappedSubId,
              JSON.stringify(scObj),
              now
            );
            copiedSummary.schedules++;
          }

          const srcDuties = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM class_duties WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const du of srcDuties) {
            const newDuId = makeId('dut');
            const mappedClsId = classMap.get(String(du.classroomId)) || defaultNewClassId;
            const duObj: Record<string, unknown> = {
              ...du,
              id: newDuId,
              schoolId: defaultSchoolId,
              academicYearId: newYearId,
              classroomId: mappedClsId,
            };
            db.prepare(
              `INSERT INTO class_duties (id, school_id, academic_year_id, classroom_id, is_active, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            ).run(newDuId, defaultSchoolId, newYearId, mappedClsId, duObj.isActive === false ? 0 : 1, JSON.stringify(duObj), now);
            copiedSummary.duties++;
          }
        }

        // 4. Copy Curriculum, Lesson Plans, Resources & Co-curricular Programs cleanly as templates for the new year
        if (copyCurriculumAndModules) {
          const cpMap = new Map<string, string>();
          const srcCurRefs = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM curriculum_refs WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const cur of srcCurRefs) {
            const oldCurId = String(cur.id);
            const newCurId = makeId('cur');
            cpMap.set(oldCurId, newCurId);
            const mappedSubId = cur.subjectId ? subjectMap.get(String(cur.subjectId)) || String(cur.subjectId) : null;
            const isKsp = cur.docType === 'KSP';
            const curObj: Record<string, unknown> = {
              ...cur,
              id: newCurId,
              schoolId: defaultSchoolId,
              academicYearId: newYearId,
              subjectId: mappedSubId,
              title: isKsp ? `Kurikulum Satuan Pendidikan (KSP) · Tahun Ajaran ${newName}` : cur.title,
              enactmentDate: startDate,
              status: 'Draf',
            };
            db.prepare(
              `INSERT INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(newCurId, defaultSchoolId, newYearId, String(curObj.docType || 'CP'), mappedSubId, 'Draf', JSON.stringify(curObj), now);
            copiedSummary.curriculumRefs++;
          }

          // CP Analyses
          const srcAnalyses = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM cp_analyses`).all());
          for (const ana of srcAnalyses) {
            const mappedCpId = cpMap.get(String(ana.cpId));
            if (!mappedCpId) continue;
            const newAnaId = makeId('ana');
            const mappedSubId = subjectMap.get(String(ana.subjectId)) || String(ana.subjectId);
            const anaObj = { ...ana, id: newAnaId, cpId: mappedCpId, subjectId: mappedSubId };
            db.prepare(`INSERT INTO cp_analyses (id, cp_id, subject_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
              newAnaId,
              mappedCpId,
              mappedSubId,
              JSON.stringify(anaObj),
              now
            );
          }

          // Learning Objectives (TP)
          const tpMap = new Map<string, string>();
          const srcTps = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM learning_objectives WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const tp of srcTps) {
            const oldTpId = String(tp.id);
            const newTpId = makeId('tp');
            tpMap.set(oldTpId, newTpId);
            const mappedSubId = subjectMap.get(String(tp.subjectId)) || String(tp.subjectId);
            const mappedCpId = cpMap.get(String(tp.cpId)) || String(tp.cpId);
            const tpObj: Record<string, unknown> = {
              ...tp,
              id: newTpId,
              schoolId: defaultSchoolId,
              academicYearId: newYearId,
              subjectId: mappedSubId,
              cpId: mappedCpId,
            };
            db.prepare(
              `INSERT INTO learning_objectives (id, school_id, academic_year_id, subject_id, cp_id, code, semester_target, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newTpId,
              defaultSchoolId,
              newYearId,
              mappedSubId,
              mappedCpId,
              String(tpObj.code),
              Number(tpObj.semesterTarget || 1),
              String(tpObj.status || 'Aktif'),
              JSON.stringify(tpObj),
              now
            );
            copiedSummary.tps++;
          }

          // ATP
          const atpMap = new Map<string, string>();
          const srcAtps = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM learning_sequences WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const atp of srcAtps) {
            const oldAtpId = String(atp.id);
            const newAtpId = makeId('atp');
            atpMap.set(oldAtpId, newAtpId);
            const mappedSubId = subjectMap.get(String(atp.subjectId)) || String(atp.subjectId);
            const mappedTpId = tpMap.get(String(atp.tpId)) || String(atp.tpId);
            const atpObj: Record<string, unknown> = { ...atp, id: newAtpId, academicYearId: newYearId, subjectId: mappedSubId, tpId: mappedTpId, status: 'Draf' };
            db.prepare(
              `INSERT INTO learning_sequences (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newAtpId,
              newYearId,
              mappedSubId,
              Number(atpObj.semester || 1),
              mappedTpId,
              Number(atpObj.orderIndex || 1),
              'Draf',
              JSON.stringify(atpObj),
              now
            );
            copiedSummary.atps++;
          }

          // Prota
          const srcProtas = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM annual_plans WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const pr of srcProtas) {
            const newPrId = makeId('prota');
            const mappedSubId = subjectMap.get(String(pr.subjectId)) || String(pr.subjectId);
            const mappedTpId = tpMap.get(String(pr.tpId)) || String(pr.tpId);
            const prObj: Record<string, unknown> = { ...pr, id: newPrId, academicYearId: newYearId, subjectId: mappedSubId, tpId: mappedTpId, status: 'Draf' };
            db.prepare(
              `INSERT INTO annual_plans (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newPrId,
              newYearId,
              mappedSubId,
              Number(prObj.semester || 1),
              mappedTpId,
              Number(prObj.orderIndex || 1),
              'Draf',
              JSON.stringify(prObj),
              now
            );
            copiedSummary.protas++;
          }

          // Promes
          const srcPromes = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM semester_plans WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const pm of srcPromes) {
            const newPmId = makeId('prom');
            const mappedSubId = subjectMap.get(String(pm.subjectId)) || String(pm.subjectId);
            const mappedTpId = tpMap.get(String(pm.tpId)) || String(pm.tpId);
            const pmObj: Record<string, unknown> = {
              ...pm,
              id: newPmId,
              academicYearId: newYearId,
              subjectId: mappedSubId,
              tpId: mappedTpId,
              calendarImpactWarning: '',
              status: 'Draf',
            };
            db.prepare(
              `INSERT INTO semester_plans (id, academic_year_id, subject_id, semester, tp_id, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(newPmId, newYearId, mappedSubId, Number(pmObj.semester || 1), mappedTpId, 'Draf', JSON.stringify(pmObj), now);
            copiedSummary.promes++;
          }

          // Lesson Plans
          const modMap = new Map<string, string>();
          const srcMods = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM lesson_plans WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const lp of srcMods) {
            const oldModId = String(lp.id);
            const newModId = makeId('mod');
            modMap.set(oldModId, newModId);
            const mappedSubId = subjectMap.get(String(lp.subjectId)) || String(lp.subjectId);
            const mappedTpId = tpMap.get(String(lp.tpId)) || String(lp.tpId);
            const mappedCpId = cpMap.get(String(lp.cpId)) || String(lp.cpId);
            const mappedAtpId = atpMap.get(String(lp.atpId)) || String(lp.atpId);
            const mappedClsId = classMap.get(String(lp.classroomId)) || defaultNewClassId;
            const lpObj: Record<string, unknown> = {
              ...lp,
              id: newModId,
              schoolId: defaultSchoolId,
              academicYearId: newYearId,
              classroomId: mappedClsId,
              subjectId: mappedSubId,
              tpId: mappedTpId,
              cpId: mappedCpId,
              atpId: mappedAtpId,
              status: 'Draf',
              updatedAt: now,
            };
            db.prepare(
              `INSERT INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newModId,
              defaultSchoolId,
              newYearId,
              mappedClsId,
              mappedSubId,
              mappedTpId,
              Number(lpObj.semester || 1),
              'Draf',
              JSON.stringify(lpObj),
              now
            );
            copiedSummary.lessonPlans++;
          }

          // Learning Resources
          const srcRes = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM learning_resources WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const r of srcRes) {
            const newResId = makeId('res');
            const mappedSubId = subjectMap.get(String(r.subjectId)) || String(r.subjectId);
            const mappedTpId = r.tpId ? tpMap.get(String(r.tpId)) || String(r.tpId) : '';
            const mappedModId = r.lessonPlanId ? modMap.get(String(r.lessonPlanId)) || String(r.lessonPlanId) : '';
            const rObj: Record<string, unknown> = {
              ...r,
              id: newResId,
              schoolId: defaultSchoolId,
              academicYearId: newYearId,
              subjectId: mappedSubId,
              tpId: mappedTpId,
              lessonPlanId: mappedModId,
              createdAt: now,
            };
            db.prepare(
              `INSERT INTO learning_resources (id, school_id, academic_year_id, resource_type, subject_id, tp_id, lesson_plan_id, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newResId,
              defaultSchoolId,
              newYearId,
              String(rObj.resourceType || 'bahan_ajar'),
              mappedSubId,
              mappedTpId,
              mappedModId,
              String(rObj.status || 'Siap digunakan'),
              JSON.stringify(rObj),
              now
            );
            copiedSummary.resources++;
          }

          // Cocurricular Programs (without copying old executions)
          const srcCoc = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM cocurricular_programs WHERE academic_year_id = ?`).all(sourceId)
          );
          for (const coc of srcCoc) {
            const newCocId = makeId('coc');
            const cocObj = {
              ...coc,
              id: newCocId,
              schoolId: defaultSchoolId,
              academicYearId: newYearId,
              status: 'Draf',
            };
            db.prepare(
              `INSERT INTO cocurricular_programs (id, school_id, academic_year_id, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?)`
            ).run(newCocId, defaultSchoolId, newYearId, 'Draf', JSON.stringify(cocObj), now);
            copiedSummary.cocurricularPrograms++;
          }

          // Bank Soal (remapped to new subject & TP IDs)
          const srcQuestions = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM question_items`).all());
          for (const q of srcQuestions) {
            const oldSubId = String(q.subjectId || '');
            if (!subjectMap.has(oldSubId)) continue;
            const newQueId = makeId('que');
            const mappedSubId = subjectMap.get(oldSubId) || oldSubId;
            const mappedTpId = tpMap.get(String(q.tpId || '')) || String(q.tpId || '');
            const qObj: Record<string, unknown> = {
              ...q,
              id: newQueId,
              schoolId: defaultSchoolId,
              subjectId: mappedSubId,
              tpId: mappedTpId,
              assessmentId: '',
              reuseWarningCount: 0,
            };
            db.prepare(
              `INSERT INTO question_items (id, school_id, subject_id, assessment_id, tp_id, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            ).run(newQueId, defaultSchoolId, mappedSubId, '', mappedTpId, JSON.stringify(qObj), now);
            copiedSummary.questionItems++;
          }

          // Rubrik Penilaian (remapped to new subject & TP IDs)
          const srcRubrics = parseRows<Record<string, unknown>>(db.prepare(`SELECT data_json FROM rubrics`).all());
          for (const rub of srcRubrics) {
            const oldSubId = String(rub.subjectId || '');
            if (!subjectMap.has(oldSubId)) continue;
            const newRubId = makeId('rub');
            const mappedSubId = subjectMap.get(oldSubId) || oldSubId;
            const mappedTpId = tpMap.get(String(rub.tpId || '')) || String(rub.tpId || '');
            const rubObj: Record<string, unknown> = {
              ...rub,
              id: newRubId,
              schoolId: defaultSchoolId,
              subjectId: mappedSubId,
              tpId: mappedTpId,
              assessmentId: '',
            };
            db.prepare(
              `INSERT INTO rubrics (id, school_id, subject_id, tp_id, assessment_id, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(newRubId, defaultSchoolId, mappedSubId, mappedTpId, '', String(rubObj.status || 'Siap digunakan'), JSON.stringify(rubObj), now);
            copiedSummary.rubrics++;
          }
        }

        // 5. Optional: Copy active students into new year
        if (includeStudents) {
          const srcStudents = parseRows<Record<string, unknown>>(
            db.prepare(`SELECT data_json FROM students WHERE academic_year_id = ? AND status = 'aktif'`).all(sourceId)
          );
          for (const st of srcStudents) {
            const newStuId = makeId('stu');
            const mappedClsId = classMap.get(String(st.classroomId)) || defaultNewClassId;
            const stuObj: Record<string, unknown> = {
              ...st,
              id: newStuId,
              schoolId: defaultSchoolId,
              classroomId: mappedClsId,
              academicYearId: newYearId,
            };
            db.prepare(
              `INSERT INTO students (id, school_id, classroom_id, academic_year_id, internal_code, nis, nisn, full_name, status, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newStuId,
              defaultSchoolId,
              mappedClsId,
              newYearId,
              String(stuObj.internalCode),
              String(stuObj.nis || ''),
              String(stuObj.nisn || ''),
              String(stuObj.fullName),
              'aktif',
              JSON.stringify(stuObj),
              now
            );
            copiedSummary.students++;
          }
        }

        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal membuat tahun ajaran baru.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'COPY_YEAR_STRUCTURE',
        entityType: 'AcademicYear',
        entityId: newYearId,
        summary: `Membuka Tahun Ajaran ${newName}: ${copiedSummary.subjects} mapel, ${copiedSummary.tps} TP, ${copiedSummary.lessonPlans} modul disiapkan (presensi & nilai dimulai bersih)`,
      });

      res.status(201).json({ ...newAy, copiedSummary });
    }
  );

  app.put(
    '/api/classrooms/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id);
      const data: Record<string, unknown> = { ...req.body, id };
      db.prepare(
        `INSERT OR REPLACE INTO classrooms (id, school_id, academic_year_id, rombel_name, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.rombelName || 'V-A'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'UPDATE_CLASSROOM',
        entityType: 'Classroom',
        entityId: id,
        summary: `Memperbarui konfigurasi kelas ${data.rombelName}`,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/subjects',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('sub'));
      if (!body.name || !body.code) {
        res.status(400).json({ error: 'Nama mata pelajaran dan kode wajib diisi.' });
        return;
      }
      const data: Record<string, unknown> = { ...body, id, phase: 'Fase C' };
      db.prepare(
        `INSERT OR REPLACE INTO subjects (id, school_id, academic_year_id, code, name, is_active, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.code),
        String(data.name),
        data.isActive === false ? 0 : 1,
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/students',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('stu'));
      const fullName = String(body.fullName || '').trim();
      const internalCode = String(body.internalCode || '').trim();
      if (!fullName || !internalCode) {
        res.status(400).json({ error: 'ID internal dan nama lengkap murid wajib diisi.' });
        return;
      }
      const targetYearId = String(body.academicYearId || 'ay_2026_2027');
      const dup = db
        .prepare(`SELECT id FROM students WHERE lower(internal_code) = ? AND academic_year_id = ? AND id != ?`)
        .get(internalCode.toLowerCase(), targetYearId, id);
      if (dup) {
        res.status(409).json({ error: `ID internal ${internalCode} sudah digunakan murid lain di tahun ajaran ini.` });
        return;
      }
      const data: Record<string, unknown> = { ...body, id, fullName, internalCode, academicYearId: targetYearId };
      db.prepare(
        `INSERT OR REPLACE INTO students (id, school_id, classroom_id, academic_year_id, internal_code, nis, nisn, full_name, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.classroomId || 'cls_5a_2026'),
        targetYearId,
        internalCode,
        String(data.nis || ''),
        String(data.nisn || ''),
        fullName,
        String(data.status || 'aktif'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_STUDENT',
        entityType: 'Student',
        entityId: id,
        summary: `Menyimpan data murid ${fullName} (${internalCode})`,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/students/clear-demo',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = (req.body || {}) as { academicYearId?: string };
      const targetYearId = String(body.academicYearId || 'ay_2026_2027');
      let removedCount = 0;
      db.exec('BEGIN;');
      try {
        removedCount = clearDemoStudentsForYear(targetYearId);
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal membersihkan data murid contoh.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'CLEAR_DEMO_STUDENTS',
        entityType: 'Student',
        entityId: targetYearId,
        summary: `Membersihkan ${removedCount} data murid contoh (demo) pada tahun ajaran terkait`,
      });
      res.json({ ok: true, removedCount });
    }
  );

  app.delete(
    '/api/students/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const studentId = String(req.params.id);
      const stuRow = db
        .prepare(`SELECT id, full_name, nisn, academic_year_id FROM students WHERE id = ?`)
        .get(studentId) as { id: string; full_name: string; nisn: string | null; academic_year_id: string } | undefined;
      if (!stuRow) {
        res.status(404).json({ error: 'Data murid tidak ditemukan.' });
        return;
      }

      const isDemo = isDemoStudentRow(stuRow.id, String(stuRow.nisn || ''));
      const relatedTables = [
        'assessment_results',
        'remedial_plans',
        'attendance_records',
        'student_notes',
        'portfolios',
        'parent_contacts',
        'report_descriptions',
        'student_mutations',
      ];

      if (!isDemo) {
        let linkedCount = 0;
        for (const tbl of relatedTables) {
          const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl} WHERE student_id = ?`).get(studentId) as { cnt: number };
          linkedCount += Number(row?.cnt || 0);
        }
        if (linkedCount > 0) {
          res.status(409).json({
            error:
              'Murid sudah memiliki riwayat nilai, presensi, catatan, atau rapor sehingga tidak dapat dihapus permanen. Gunakan fitur Mutasi / Nonaktifkan pada menu Wali Kelas.',
          });
          return;
        }
      }

      db.exec('BEGIN;');
      try {
        if (isDemo) {
          for (const tbl of relatedTables) {
            db.prepare(`DELETE FROM ${tbl} WHERE student_id = ?`).run(studentId);
          }
        }
        db.prepare(`DELETE FROM students WHERE id = ?`).run(studentId);

        const seatingRows = db
          .prepare(`SELECT id, data_json FROM seating_layouts WHERE academic_year_id = ?`)
          .all(stuRow.academic_year_id) as Array<{ id: string; data_json: string }>;
        const now = new Date().toISOString();
        for (const sr of seatingRows) {
          const parsed = JSON.parse(sr.data_json) as { seats?: Array<{ studentId?: string; [k: string]: unknown }> };
          if (Array.isArray(parsed.seats)) {
            let changed = false;
            const nextSeats = parsed.seats.map((seat) => {
              if (seat.studentId === studentId) {
                changed = true;
                return { ...seat, studentId: '' };
              }
              return seat;
            });
            if (changed) {
              db.prepare(`UPDATE seating_layouts SET data_json = ?, updated_at = ? WHERE id = ?`).run(
                JSON.stringify({ ...parsed, seats: nextSeats, updatedAt: now }),
                now,
                sr.id
              );
            }
          }
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menghapus murid.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'DELETE_STUDENT',
        entityType: 'Student',
        entityId: studentId,
        summary: `Menghapus data murid ${stuRow.full_name}`,
      });
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/students/import',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { rows, academicYearId, classroomId, schoolId, replaceDemoStudents } = req.body as {
        rows: Array<Record<string, unknown>>;
        academicYearId?: string;
        classroomId?: string;
        schoolId?: string;
        replaceDemoStudents?: boolean;
      };
      const targetYearId = String(academicYearId || 'ay_2026_2027');
      const targetClassId = String(classroomId || 'cls_5a_2026');
      const targetSchoolId = String(schoolId || 'sch_contoh_01');
      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: 'Tidak ada baris murid untuk diimpor.' });
        return;
      }

      const clsRow = db.prepare(`SELECT rombel_name FROM classrooms WHERE id = ?`).get(targetClassId) as
        | { rombel_name: string }
        | undefined;
      const rombelPrefix = `${String(clsRow?.rombel_name || 'V-A').trim()}-`;

      const inserted: unknown[] = [];
      const errors: Array<{ row: number; reason: string }> = [];
      let clearedDemoCount = 0;

      db.exec('BEGIN;');
      try {
        if (replaceDemoStudents) {
          clearedDemoCount = clearDemoStudentsForYear(targetYearId);
        }

        const existingCodeRows = db
          .prepare(`SELECT internal_code FROM students WHERE academic_year_id = ?`)
          .all(targetYearId) as Array<{ internal_code: string }>;
        const existingCodesLower = new Set(existingCodeRows.map((r) => String(r.internal_code || '').toLowerCase()));
        const autoCounter = { n: existingCodeRows.length + 1 };
        const now = new Date().toISOString();

        rows.forEach((r, idx) => {
          const fullName = pickRowField(r, [
            'fullName',
            'nama',
            'nama lengkap',
            'nama peserta didik',
            'nama murid',
            'nama siswa',
            'peserta didik',
            'student name',
          ]);
          if (!fullName) {
            errors.push({ row: idx + 1, reason: 'Nama lengkap murid kosong.' });
            return;
          }

          let internalCode = pickRowField(r, [
            'internalCode',
            'id internal',
            'kode murid',
            'kode',
            'no absen',
            'absen',
            'no urut',
            'urut',
            'no',
          ]);

          if (internalCode && /^\d{1,3}$/.test(internalCode)) {
            internalCode = `${rombelPrefix}${internalCode.padStart(2, '0')}`;
          }
          if (!internalCode) {
            internalCode = generateNextInternalCode(existingCodesLower, rombelPrefix, autoCounter);
          } else if (existingCodesLower.has(internalCode.toLowerCase())) {
            errors.push({ row: idx + 1, reason: `Duplikasi ID internal pada tahun ajaran ini: ${internalCode}` });
            return;
          } else {
            existingCodesLower.add(internalCode.toLowerCase());
          }

          const gender = normalizeStudentGender(pickRowField(r, ['gender', 'jk', 'l/p', 'jenis kelamin']));
          const nis = pickRowField(r, ['nis', 'nipd', 'no induk', 'nomor induk']);
          const nisn = pickRowField(r, ['nisn']);
          const birthDate = pickRowField(r, ['birthDate', 'tanggal lahir', 'tgl lahir']);
          const entryYear = pickRowField(r, ['entryYear', 'tahun masuk', 'angkatan']) || '2022';
          const guardianName = pickRowField(r, [
            'guardianName',
            'nama wali',
            'nama orang tua/wali',
            'nama orang tua',
            'nama ibu',
            'nama ayah',
            'orang tua',
            'wali',
          ]);
          const guardianRelation = pickRowField(r, ['guardianRelation', 'hubungan', 'relasi wali']) || (guardianName ? 'Wali/Orang Tua' : '');
          const guardianContact = pickRowField(r, [
            'guardianContact',
            'kontak wali',
            'no hp',
            'no telepon',
            'telepon',
            'hp',
            'wa',
            'no wa',
          ]);
          const supportNeedNote = pickRowField(r, ['supportNeedNote', 'catatan dukungan', 'catatan', 'keterangan']);

          const id = makeId('stu');
          const data = {
            id,
            schoolId: targetSchoolId,
            classroomId: targetClassId,
            academicYearId: targetYearId,
            internalCode,
            nis,
            nisn,
            fullName,
            gender,
            birthDate,
            entryYear,
            guardianName,
            guardianRelation,
            guardianContact,
            supportNeedNote,
            supportRestricted: Boolean(supportNeedNote),
            status: 'aktif',
          };
          db.prepare(
            `INSERT INTO students (id, school_id, classroom_id, academic_year_id, internal_code, nis, nisn, full_name, status, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            id,
            data.schoolId,
            data.classroomId,
            data.academicYearId,
            internalCode,
            nis,
            nisn,
            fullName,
            'aktif',
            JSON.stringify(data),
            now
          );
          inserted.push(data);
        });

        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengimpor daftar murid.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'IMPORT_STUDENTS',
        entityType: 'Student',
        entityId: 'batch',
        summary: `Impor ${inserted.length} murid${clearedDemoCount > 0 ? ` (mengganti ${clearedDemoCount} data contoh)` : ''} (${errors.length} dilewati)`,
      });

      res.json({ insertedCount: inserted.length, clearedDemoCount, errors, inserted });
    }
  );

  // === ADMINISTRASI UMUM ===
  app.post(
    '/api/calendar-events',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.date || !body.title) {
        res.status(400).json({ error: 'Tanggal dan judul agenda kalender wajib diisi.' });
        return;
      }
      const id = String(body.id || makeId('cal'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO calendar_events (id, school_id, academic_year_id, semester, date, day_type, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        Number(data.semester || 1),
        String(data.date),
        String(data.dayType || 'kegiatan_khusus'),
        JSON.stringify(data),
        new Date().toISOString()
      );

      // Flag Promes items if libur/kegiatan_khusus added (Rule 9)
      if (data.dayType === 'libur' || data.dayType === 'kegiatan_khusus') {
        const promesRows = parseRows<Record<string, unknown>>(
          db.prepare(`SELECT data_json FROM semester_plans WHERE semester = ?`).all(Number(data.semester || 1))
        );
        for (const pm of promesRows) {
          const updatedPm = {
            ...pm,
            calendarImpactWarning: `Kalender berubah (${data.title} pada ${data.date}). Tinjau kesesuaian minggu belajar sebelum menggeser jadwal.`,
          };
          db.prepare(`UPDATE semester_plans SET data_json = ?, updated_at = ? WHERE id = ?`).run(
            JSON.stringify(updatedPm),
            new Date().toISOString(),
            String(pm.id)
          );
        }
      }

      res.json(data);
    }
  );

  app.post(
    '/api/calendar-events/sync-magetan',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = (req.body || {}) as { academicYearId?: string; replaceDemoEvents?: boolean };
      const targetYearId = String(body.academicYearId || 'ay_2026_2027');
      const replaceDemoEvents = Boolean(body.replaceDemoEvents);
      const ayRow = db.prepare(`SELECT data_json FROM academic_years WHERE id = ?`).get(targetYearId) as
        | { data_json: string }
        | undefined;
      const ayObj = ayRow
        ? (JSON.parse(ayRow.data_json) as Parameters<typeof buildMagetanJatimCalendarTemplates>[0])
        : undefined;
      const schoolRow = db.prepare(`SELECT id FROM schools LIMIT 1`).get() as { id: string } | undefined;
      const schoolId = schoolRow?.id || 'sch_contoh_01';

      const allTemplates = [
        ...buildMagetanJatimCalendarTemplates(ayObj, 1),
        ...buildMagetanJatimCalendarTemplates(ayObj, 2),
      ];

      let removedDemoCount = 0;
      let addedCount = 0;
      const now = new Date().toISOString();

      db.exec('BEGIN;');
      try {
        if (replaceDemoEvents) {
          const existingRows = db
            .prepare(`SELECT id, data_json FROM calendar_events WHERE academic_year_id = ?`)
            .all(targetYearId) as Array<{ id: string; data_json: string }>;
          for (const er of existingRows) {
            const p = JSON.parse(er.data_json) as { sourceOrigin?: string };
            if (
              /^cal_0[1-6]$/.test(er.id) ||
              String(p.sourceOrigin || '').includes('Contoh') ||
              String(p.sourceOrigin || '').includes('Perlu Verifikasi SKB Resmi')
            ) {
              db.prepare(`DELETE FROM calendar_events WHERE id = ?`).run(er.id);
              removedDemoCount++;
            }
          }
        }

        const remainingRows = parseRows<{ semester: number; date: string; title: string }>(
          db.prepare(`SELECT data_json FROM calendar_events WHERE academic_year_id = ?`).all(targetYearId)
        );
        const existingKeys = new Set(remainingRows.map((r) => `${r.semester}|${r.date}|${r.title}`));

        allTemplates.forEach((tpl, idx) => {
          const key = `${tpl.semester}|${tpl.date}|${tpl.title}`;
          if (existingKeys.has(key)) return;
          const id = makeId(`cal_jtm_s${tpl.semester}_${idx + 1}`);
          const payload = { id, schoolId, academicYearId: targetYearId, ...tpl };
          db.prepare(
            `INSERT INTO calendar_events (id, school_id, academic_year_id, semester, date, day_type, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(id, schoolId, targetYearId, tpl.semester, tpl.date, tpl.dayType, JSON.stringify(payload), now);
          existingKeys.add(key);
          addedCount++;
        });

        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyinkronkan Kaldik Jatim & Magetan.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SYNC_MAGETAN_CALENDAR',
        entityType: 'CalendarEvent',
        entityId: targetYearId,
        summary: `Sinkronisasi Kaldik Jatim & Magetan: +${addedCount} agenda resmi${removedDemoCount > 0 ? `, -${removedDemoCount} agenda contoh` : ''}`,
      });
      res.json({ ok: true, addedCount, removedDemoCount });
    }
  );

  app.delete(
    '/api/calendar-events/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      db.prepare(`DELETE FROM calendar_events WHERE id = ?`).run(String(req.params.id));
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/schedules',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.dayOfWeek || !body.startTime || !body.endTime || !body.subjectId) {
        res.status(400).json({ error: 'Hari, jam mulai/selesai, dan mata pelajaran wajib diisi.' });
        return;
      }
      const id = String(body.id || makeId('sch'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO schedules (id, classroom_id, academic_year_id, day_of_week, start_time, subject_id, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.classroomId || 'cls_5a_2026'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.dayOfWeek),
        String(data.startTime),
        String(data.subjectId),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/schedules/apply-poncol3',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as { academicYearId?: string; classroomId?: string };
      const yearId = String(body.academicYearId || 'ay_2026_2027');
      const classroomId = String(body.classroomId || 'cls_5a_2026');
      const now = new Date().toISOString();

      const teacherRow = db.prepare(`SELECT data_json FROM teachers LIMIT 1`).get() as { data_json: string } | undefined;
      const teacherParsed = teacherRow ? (JSON.parse(teacherRow.data_json) as { fullName?: string }) : {};
      const classRow = db.prepare(`SELECT data_json FROM classrooms WHERE id = ?`).get(classroomId) as
        | { data_json: string }
        | undefined;
      const classParsed = classRow ? (JSON.parse(classRow.data_json) as { roomName?: string }) : {};

      // Map subject codes in current year so copied years also link cleanly
      const yearSubjects = parseRows<{ id: string; code: string; name: string }>(
        db.prepare(`SELECT data_json FROM subjects WHERE academic_year_id = ?`).all(yearId)
      );
      const findSubId = (defaultId: string, codePrefix: string) =>
        yearSubjects.find((s) => s.id === defaultId || s.code === codePrefix)?.id || defaultId;

      const slots = buildPoncol3Schedules({
        classroomId,
        academicYearId: yearId,
        homeroomTeacherName: teacherParsed.fullName || 'Nurwanto, S.Pd.',
        roomName: classParsed.roomName || 'Ruang 5A',
      }).map((sl, idx) => {
        const codeMap: Record<string, string> = {
          sub_pkn: 'PP-V',
          sub_bind: 'BIN-V',
          sub_ipas: 'IPAS-V',
          sub_bing: 'BING-V',
          sub_mat: 'MAT-V',
          sub_kka: 'KKA-V',
          sub_mulok: 'ML-V',
          sub_seni: 'SR-V',
        };
        const resolvedSubId = codeMap[sl.subjectId] ? findSubId(sl.subjectId, codeMap[sl.subjectId]!) : sl.subjectId;
        return {
          ...sl,
          id: `${sl.id}_${yearId}_${idx}`,
          subjectId: resolvedSubId,
        };
      });

      db.exec('BEGIN;');
      try {
        db.prepare(`DELETE FROM schedules WHERE academic_year_id = ? AND classroom_id = ?`).run(yearId, classroomId);
        for (const sc of slots) {
          db.prepare(
            `INSERT INTO schedules (id, classroom_id, academic_year_id, day_of_week, start_time, subject_id, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(sc.id, classroomId, yearId, sc.dayOfWeek, sc.startTime, sc.subjectId, JSON.stringify(sc), now);
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat jadwal resmi.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'APPLY_PONCOL3_SCHEDULE',
        entityType: 'Schedule',
        entityId: classroomId,
        summary: `Memuat ${slots.length} slot jadwal resmi Kelas V SDN Poncol 3`,
      });

      res.json({ ok: true, count: slots.length });
    }
  );

  app.delete(
    '/api/schedules/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      db.prepare(`DELETE FROM schedules WHERE id = ?`).run(String(req.params.id));
      res.json({ ok: true });
    }
  );

  // === SUPERVISI KEPALA SEKOLAH (BUKU KERJA 1-7) ===
  app.post(
    '/api/supervisions',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali', 'kepala_sekolah']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.bookNumber || !body.academicYearId) {
        res.status(400).json({ error: 'Nomor Buku Kerja dan Tahun Ajaran wajib diisi.' });
        return;
      }
      const now = new Date().toISOString();
      const id = String(
        body.id || `sup_${String(body.academicYearId)}_s${Number(body.semester || 1)}_b${Number(body.bookNumber)}`
      );
      const data: Record<string, unknown> = {
        ...body,
        id,
        updatedAt: now,
      };
      db.prepare(
        `INSERT OR REPLACE INTO supervision_records (id, school_id, academic_year_id, semester, book_number, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId),
        Number(data.semester || 1),
        Number(data.bookNumber),
        String(data.status || 'Belum Diperiksa'),
        JSON.stringify(data),
        now
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_SUPERVISION',
        entityType: 'SupervisionRecord',
        entityId: id,
        summary: `Memperbarui supervisi ${String(data.bookTitle || `Buku Kerja ${data.bookNumber}`)} (${String(data.status)})`,
      });
      res.json(data);
    }
  );

  // === DENAH TEMPAT DUDUK KELAS ===
  app.post(
    '/api/seating-layouts',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.classroomId || !body.academicYearId) {
        res.status(400).json({ error: 'Rombel dan Tahun Ajaran wajib diisi.' });
        return;
      }
      const now = new Date().toISOString();
      const id = String(body.id || `seat_${String(body.academicYearId)}_${String(body.classroomId)}`);
      const data: Record<string, unknown> = {
        ...body,
        id,
        updatedAt: now,
      };
      db.prepare(
        `INSERT OR REPLACE INTO seating_layouts (id, school_id, academic_year_id, classroom_id, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId),
        String(data.classroomId),
        JSON.stringify(data),
        now
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_SEATING_LAYOUT',
        entityType: 'SeatingLayout',
        entityId: id,
        summary: `Menyimpan denah tempat duduk ${String(data.title || 'Kelas V')}`,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/class-duties',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('dut'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO class_duties (id, school_id, academic_year_id, classroom_id, is_active, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.classroomId || 'cls_5a_2026'),
        data.isActive === false ? 0 : 1,
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  // === KURIKULUM (KSP, CP, ANALISIS CP, TP, ATP, PROTA, PROMES) ===
  app.post(
    '/api/curriculum-refs',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali', 'kepala_sekolah']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('cur'));

      // Check lock rule (Rule 10)
      const existingRow = db.prepare(`SELECT status, data_json FROM curriculum_refs WHERE id = ?`).get(id) as
        | { status: string; data_json: string }
        | undefined;

      if (req.user!.role === 'kepala_sekolah') {
        if (!existingRow) {
          res.status(403).json({ error: 'Kepala sekolah hanya meninjau atau mengesahkan dokumen yang ada.' });
          return;
        }
        const existingData = JSON.parse(existingRow.data_json) as Record<string, unknown>;
        const updated: Record<string, unknown> = {
          ...existingData,
          status: body.status || existingData.status,
          revisionNote: body.revisionNote ?? existingData.revisionNote,
        };
        db.prepare(`UPDATE curriculum_refs SET status = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
          String(updated.status),
          JSON.stringify(updated),
          new Date().toISOString(),
          id
        );
        addDocumentVersion({
          entityType: 'CurriculumReference',
          entityId: id,
          title: String(updated.title || id),
          changedBy: req.user!.fullName,
          changeSummary: `Status diubah menjadi ${updated.status} oleh Kepala Sekolah`,
          snapshot: updated,
        });
        res.json(updated);
        return;
      }

      if (existingRow && existingRow.status === 'Disahkan' && !body.unlockReason) {
        res.status(409).json({
          error: 'Dokumen telah disahkan/dikunci. Sertakan alasan revisi untuk membuka dan mencatat versi baru.',
        });
        return;
      }

      const data: Record<string, unknown> = { ...body, id, phase: 'Fase C' };
      db.prepare(
        `INSERT OR REPLACE INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.docType || 'CP'),
        data.subjectId ? String(data.subjectId) : null,
        String(data.status || 'Draf'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      addDocumentVersion({
        entityType: 'CurriculumReference',
        entityId: id,
        title: String(data.title || id),
        changedBy: req.user!.fullName,
        changeSummary: String(body.unlockReason || 'Pembaruan dokumen kurikulum'),
        snapshot: data,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/cp-analyses',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.cpId || !body.competency || !body.contentConcept) {
        res.status(400).json({ error: 'CP sumber, kompetensi, dan konten materi wajib diisi.' });
        return;
      }
      const id = String(body.id || makeId('ana'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(`INSERT OR REPLACE INTO cp_analyses (id, cp_id, subject_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
        id,
        String(data.cpId),
        String(data.subjectId || ''),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/learning-objectives',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.subjectId || !body.cpId || !body.statement || !body.code) {
        res.status(400).json({ error: 'Mata pelajaran, CP sumber, kode TP, dan rumusan TP wajib diisi.' });
        return;
      }
      const id = String(body.id || makeId('tp'));
      const data: Record<string, unknown> = { ...body, id, phase: 'Fase C', gradeTarget: 'Kelas V' };
      db.prepare(
        `INSERT OR REPLACE INTO learning_objectives (id, school_id, academic_year_id, subject_id, cp_id, code, semester_target, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.subjectId),
        String(data.cpId),
        String(data.code),
        Number(data.semesterTarget || 1),
        String(data.status || 'Aktif'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_TP',
        entityType: 'LearningObjective',
        entityId: id,
        summary: `Menyimpan TP ${data.code} (${data.status})`,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/learning-sequences',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.subjectId || !body.tpId) {
        res.status(400).json({ error: 'Mata pelajaran dan TP wajib dipilih.' });
        return;
      }
      // Rule 3: ATP hanya dapat menggunakan TP yang aktif pada mapel/fase sesuai
      const tpRow = db.prepare(`SELECT subject_id, status FROM learning_objectives WHERE id = ?`).get(String(body.tpId)) as
        | { subject_id: string; status: string }
        | undefined;
      if (!tpRow || tpRow.subject_id !== String(body.subjectId) || tpRow.status !== 'Aktif') {
        res.status(400).json({ error: 'ATP hanya dapat menggunakan TP berstatus Aktif pada mata pelajaran yang sama.' });
        return;
      }

      const id = String(body.id || makeId('atp'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO learning_sequences (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.subjectId),
        Number(data.semester || 1),
        String(data.tpId),
        Number(data.orderIndex || 1),
        String(data.status || 'Siap digunakan'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/learning-sequences/reorder',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { orderedIds } = req.body as { orderedIds: string[] };
      if (!Array.isArray(orderedIds)) {
        res.status(400).json({ error: 'Daftar urutan ATP tidak valid.' });
        return;
      }
      const now = new Date().toISOString();
      orderedIds.forEach((id, idx) => {
        const row = db.prepare(`SELECT data_json FROM learning_sequences WHERE id = ?`).get(id) as
          | { data_json: string }
          | undefined;
        if (row) {
          const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
          parsed.orderIndex = idx + 1;
          db.prepare(`UPDATE learning_sequences SET order_index = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
            idx + 1,
            JSON.stringify(parsed),
            now,
            id
          );
        }
      });
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/annual-plans',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('prota'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO annual_plans (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.subjectId),
        Number(data.semester || 1),
        String(data.tpId || ''),
        Number(data.orderIndex || 1),
        String(data.status || 'Siap digunakan'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/semester-plans',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('prom'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO semester_plans (id, academic_year_id, subject_id, semester, tp_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.subjectId),
        Number(data.semester || 1),
        String(data.tpId || ''),
        String(data.status || 'Siap digunakan'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  // === PEMBELAJARAN ===
  app.post(
    '/api/lesson-plans',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali', 'kepala_sekolah']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('mod'));
      const existing = db.prepare(`SELECT status, data_json FROM lesson_plans WHERE id = ?`).get(id) as
        | { status: string; data_json: string }
        | undefined;

      if (req.user!.role === 'kepala_sekolah') {
        if (!existing) {
          res.status(403).json({ error: 'Kepala sekolah hanya dapat memberi persetujuan atau catatan revisi.' });
          return;
        }
        const prev = JSON.parse(existing.data_json) as Record<string, unknown>;
        const updated: Record<string, unknown> = { ...prev, status: body.status || prev.status, updatedAt: new Date().toISOString() };
        db.prepare(`UPDATE lesson_plans SET status = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
          String(updated.status),
          JSON.stringify(updated),
          new Date().toISOString(),
          id
        );
        addDocumentVersion({
          entityType: 'LessonPlan',
          entityId: id,
          title: String(updated.title),
          changedBy: req.user!.fullName,
          changeSummary: `Status modul diubah menjadi ${updated.status}`,
          snapshot: updated,
        });
        res.json(updated);
        return;
      }

      if (existing && existing.status === 'Disahkan' && !body.unlockReason) {
        res.status(409).json({
          error: 'Modul ajar telah disahkan/dikunci. Masukkan alasan revisi untuk membuat versi revisi.',
        });
        return;
      }

      const now = new Date().toISOString();
      const data: Record<string, unknown> = { ...body, id, updatedAt: now };
      db.prepare(
        `INSERT OR REPLACE INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.classroomId || 'cls_5a_2026'),
        String(data.subjectId || ''),
        String(data.tpId || ''),
        Number(data.semester || 1),
        String(data.status || 'Draf'),
        JSON.stringify(data),
        now
      );

      addDocumentVersion({
        entityType: 'LessonPlan',
        entityId: id,
        title: String(data.title || id),
        changedBy: req.user!.fullName,
        changeSummary: String(body.unlockReason || 'Simpan perubahan modul ajar'),
        snapshot: data,
      });

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_LESSON_PLAN',
        entityType: 'LessonPlan',
        entityId: id,
        summary: `Menyimpan modul ajar "${data.title}" (${data.status})`,
      });

      res.json(data);
    }
  );

  app.post(
    '/api/lesson-plans/:id/duplicate',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const sourceId = String(req.params.id);
      const row = db.prepare(`SELECT data_json FROM lesson_plans WHERE id = ?`).get(sourceId) as
        | { data_json: string }
        | undefined;
      if (!row) {
        res.status(404).json({ error: 'Modul sumber tidak ditemukan.' });
        return;
      }
      const source = JSON.parse(row.data_json) as Record<string, unknown>;
      const newId = makeId('mod');
      const now = new Date().toISOString();
      const copy: Record<string, unknown> = {
        ...source,
        id: newId,
        title: `${source.title} (Salinan)`,
        status: 'Draf',
        updatedAt: now,
      };
      db.prepare(
        `INSERT INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newId,
        String(copy.schoolId),
        String(copy.academicYearId),
        String(copy.classroomId),
        String(copy.subjectId),
        String(copy.tpId),
        Number(copy.semester || 1),
        'Draf',
        JSON.stringify(copy),
        now
      );
      res.status(201).json(copy);
    }
  );

  app.post(
    '/api/curriculum/generate-module-lkpd',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { atpId, academicYearId, classroomId, schoolId } = req.body as {
        atpId: string;
        academicYearId?: string;
        classroomId?: string;
        schoolId?: string;
      };
      if (!atpId) {
        res.status(400).json({ error: 'ID alur ATP wajib disertakan.' });
        return;
      }
      const atpRow = db.prepare(`SELECT data_json FROM learning_sequences WHERE id = ?`).get(atpId) as
        | { data_json: string }
        | undefined;
      if (!atpRow) {
        res.status(404).json({ error: 'Item ATP tidak ditemukan.' });
        return;
      }
      const atp = JSON.parse(atpRow.data_json) as Record<string, unknown>;
      const tpRow = db.prepare(`SELECT data_json FROM learning_objectives WHERE id = ?`).get(String(atp.tpId)) as
        | { data_json: string }
        | undefined;
      if (!tpRow) {
        res.status(404).json({ error: 'TP sumber pada ATP tidak ditemukan.' });
        return;
      }
      const tp = JSON.parse(tpRow.data_json) as Record<string, unknown>;
      const subRow = db.prepare(`SELECT data_json FROM subjects WHERE id = ?`).get(String(atp.subjectId)) as
        | { data_json: string }
        | undefined;
      const subject = subRow ? (JSON.parse(subRow.data_json) as Record<string, unknown>) : null;

      const targetYearId = String(academicYearId || atp.academicYearId || 'ay_2026_2027');
      const targetSchoolId = String(schoolId || tp.schoolId || 'sch_contoh_01');
      const targetClassId = String(classroomId || 'cls_5a_2026');
      const subjectName = String(subject?.name || 'Mata Pelajaran Kelas V');
      const tpCode = String(tp.code || 'TP.V');
      const material = String(tp.material || tp.singleFocus || tp.statement || 'Topik Pembelajaran Kelas V');
      const statement = String(tp.statement || '');
      const evidence = String(tp.evidenceIndicator || 'Lembar kerja murid dan cek pemahaman singkat');
      const prerequisite = String(tp.prerequisite || 'Pengetahuan awal peserta didik Kelas V');
      const hours = Number(atp.allocatedHours || tp.estimatedHours || 4);
      const durationMinutes = Math.max(70, Math.min(140, hours * 35));
      const semester = Number(atp.semester || tp.semesterTarget || 1) === 2 ? 2 : 1;

      const now = new Date().toISOString();
      const newModId = makeId('mod');
      const newLkpdId = makeId('res');

      const lessonPlan = {
        id: newModId,
        schoolId: targetSchoolId,
        academicYearId: targetYearId,
        classroomId: targetClassId,
        subjectId: String(atp.subjectId),
        tpId: String(tp.id),
        cpId: String(tp.cpId || ''),
        atpId,
        title: `Modul Ajar ${subjectName}: ${material} (${tpCode})`,
        meetingNumber: `Tahap ATP #${atp.orderIndex || 1}`,
        semester,
        durationMinutes,
        topic: material,
        studentReadiness: `Prasyarat awal yang perlu dicek: ${prerequisite}. Sebagian murid mungkin membutuhkan penguatan bertahap sebelum latihan mandiri.`,
        diagnosticLinkNote: `Mengacu pada ATP Tahap ${atp.orderIndex || 1} (${tpCode}).`,
        deepLearningPrinciples: {
          berkesadaran: `Murid diajak menyadari keterkaitan materi ${material} dengan keseharian di lingkungan SD Negeri Poncol 3 / Kec. Poncol.`,
          bermakna: `Menghubungkan konsep inti ${material} dengan persoalan nyata yang relevan bagi murid kelas V agar tidak sekadar hafalan.`,
          menggembirakan: `Eksplorasi aktif berpasangan atau kelompok kecil dengan aktivitas konkret, diskusi, dan tanya jawab terbuka.`,
        },
        learningExperience: {
          memahami: {
            goal: `Murid memahami konsep dasar ${material} sesuai target ${tpCode}.`,
            teacherActivity: `Memantik rasa ingin tahu tentang ${material}, mengaitkan dengan ${prerequisite}, dan memberi contoh konkret.`,
            studentActivity: `Mengamati stimulus/contoh nyata dan berdiskusi mengidentifikasi poin kunci ${material}.`,
            starterQuestion: `Apa yang kamu ketahui tentang ${material} di sekitar kita sehari-hari?`,
            media: `Buku siswa, papan tulis, alat bantu visual kelas V`,
            minutes: Math.round(durationMinutes * 0.3),
            evidence: 'Tanggapan lisan atau catatan pemahaman awal murid.',
          },
          mengaplikasikan: {
            goal: `Murid menerapkan pemahaman ${material} untuk mencapai kompetensi: ${statement}`,
            teacherActivity: `Membagikan LKPD terstruktur dan membimbing kelompok/individu yang masih memerlukan pendampingan.`,
            studentActivity: `Mengerjakan aktivitas pada LKPD "${material}" secara runtut dan berkolaborasi dengan teman.`,
            starterQuestion: `Bagaimana langkah paling tepat untuk menyelesaikan tantangan pada LKPD ini?`,
            media: `LKPD ${tpCode}: ${material}`,
            minutes: Math.round(durationMinutes * 0.5),
            evidence,
          },
          merefleksikan: {
            goal: `Murid merefleksikan proses belajar dan ketercapaian tujuan ${tpCode}.`,
            teacherActivity: `Memandu rangkuman bersama dan memberi umpan balik positif atas proses belajar murid.`,
            studentActivity: `Menuliskan hal yang sudah dikuasai dan hal yang masih perlu diperdalam.`,
            starterQuestion: `Bagian mana dari ${material} yang paling mudah dipahami dan mana yang masih membingungkan?`,
            media: 'Lembar refleksi akhir pertemuan',
            minutes: Math.max(10, durationMinutes - Math.round(durationMinutes * 0.8)),
            evidence: 'Catatan refleksi singkat murid di bagian akhir LKPD.',
          },
        },
        meetingGoal: statement || `Peserta didik mampu menguasai materi ${material}.`,
        successCriteria: evidence,
        evidenceOfLearning: `${evidence} dan hasil kerja LKPD ${tpCode}.`,
        activities: {
          opening: `Salam, doa, presensi kelas, apersepsi mengaitkan prasyarat (${prerequisite}), serta penyampaian tujuan belajar ${tpCode}.`,
          core: `Tahap Memahami konsep ${material}, dilanjutkan Mengaplikasikan melalui LKPD berpasangan/kelompok, serta presentasi singkat hasil kerja.`,
          closing: `Tahap Merefleksikan bersama, penguatan konsep utama, apresiasi usaha murid, dan informasi pertemuan berikutnya.`,
        },
        differentiation: {
          content: `Menyediakan contoh bertahap atau kartu bantu visual bagi murid yang masih menguatkan ${prerequisite}.`,
          process: 'Pendampingan kelompok kecil terfokus bagi murid yang memerlukan bimbingan langkah demi langkah.',
          product: 'Murid dapat menyajikan jawaban dalam bentuk uraian singkat, bagan, atau penjelasan lisan.',
        },
        mediaAndSources: `LKPD Cetak ${tpCode}, Buku Siswa ${subjectName} Kelas V, media konkret sekitar kelas.`,
        assessmentPlan: {
          type: 'Formatif',
          technique: 'Observasi proses & penilaian hasil kerja LKPD',
          instrument: `LKPD ${material} & cek pemahaman akhir`,
          followUp: 'Pendampingan 10–15 menit bagi murid yang belum memenuhi indikator ketercapaian.',
        },
        reflection: {
          studentReflection: '',
          teacherReflection: '',
          improvementNote: 'Lengkapi catatan refleksi setelah pembelajaran berlangsung.',
        },
        reflectiveChecklist: {
          ageAppropriate: true,
          schoolContextAligned: true,
          resourcesAvailable: true,
          deepLearningApplied: true,
        },
        status: 'Draf',
        obligationCategory: 'alat_bantu_direkomendasikan',
        updatedAt: now,
      };

      const lkpd = {
        id: newLkpdId,
        schoolId: targetSchoolId,
        academicYearId: targetYearId,
        resourceType: 'lkpd',
        subjectId: String(atp.subjectId),
        tpId: String(tp.id),
        lessonPlanId: newModId,
        title: `LKPD ${subjectName} (${tpCode}): ${material}`,
        topic: material,
        author: req.user!.fullName,
        sourceOrigin: `Dibuat otomatis dari ATP ${tpCode} — SD Negeri Poncol 3`,
        licenseInfo: 'Penggunaan Internal Sekolah',
        isSourceVerified: true,
        copyrightWarning: false,
        formatType: 'Lembar Kerja Cetak (Hemat Tinta)',
        deviceRequirement: 'Tidak memerlukan perangkat digital',
        offlineFallbackNote: 'Siap cetak hitam-putih / fotokopi untuk seluruh murid Kelas V.',
        lkpdTaskType: 'Pemecahan Masalah & Praktik',
        lkpdComponents: {
          goal: statement || `Menguasai materi ${material}`,
          instructions: `1. Tulis nama dan nomor absenmu dengan rapi.\n2. Baca masalah pemantik bersama teman atau kelompok.\n3. Kerjakan setiap langkah dengan teliti.`,
          toolsMaterials: `Buku tulis, pensil/pulpen, penggaris, dan alat bantu belajar ${subjectName}.`,
          stimulus: `Konteks nyata: Pernahkah kamu menemukan persoalan berkaitan dengan "${material}" di lingkungan sekitar SD Negeri Poncol 3 atau rumahmu? Amati contoh kasus berikut bersama kelompokmu.`,
          steps: `Langkah 1 (Memahami): Identifikasi informasi penting dari stimulus di atas.\nLangkah 2 (Mengaplikasikan): Selesaikan latihan terstruktur sesuai petunjuk guru.\nLangkah 3 (Menyimpulkan): Tuliskan jawaban dan alasanmu di kotak yang tersedia.`,
          questions: `1. Jelaskan dengan bahasamu sendiri konsep utama pada ${material}!\n2. Selesaikan persoalan penerapan berikut sesuai indikator: ${evidence}.\n3. Diskusikan hasilnya dengan teman sebangkumu.`,
          answerSpaceNote: 'Sediakan ruang bergaris dan kotak sketsa cukup lebar untuk tulisan murid Kelas V.',
          reflection: `Hal baru apa yang kamu pelajari dari ${material} hari ini? Bagian mana yang masih ingin kamu tanyakan?`,
          rubricNote: `Dinilai berdasarkan ketepatan langkah kerja dan pencapaian indikator: ${evidence}.`,
        },
        contentSummary: `LKPD siap cetak untuk ${subjectName} (${tpCode}) — ${material}.`,
        fileUrlOrRef: '',
        status: 'Draf',
        createdAt: now,
      };

      db.prepare(
        `INSERT INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newModId,
        targetSchoolId,
        targetYearId,
        targetClassId,
        String(atp.subjectId),
        String(tp.id),
        semester,
        'Draf',
        JSON.stringify(lessonPlan),
        now
      );

      db.prepare(
        `INSERT INTO learning_resources (id, school_id, academic_year_id, resource_type, subject_id, tp_id, lesson_plan_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newLkpdId,
        targetSchoolId,
        targetYearId,
        'lkpd',
        String(atp.subjectId),
        String(tp.id),
        newModId,
        'Draf',
        JSON.stringify(lkpd),
        now
      );

      addDocumentVersion({
        entityType: 'LessonPlan',
        entityId: newModId,
        title: lessonPlan.title,
        changedBy: req.user!.fullName,
        changeSummary: `Dihasilkan otomatis 1-klik dari ATP ${tpCode} beserta LKPD pasangan`,
        snapshot: lessonPlan,
      });

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'GENERATE_MODULE_LKPD_FROM_ATP',
        entityType: 'LessonPlan',
        entityId: newModId,
        summary: `Membuat Modul Ajar & LKPD 1-klik dari ATP ${tpCode} (${subjectName})`,
      });

      res.status(201).json({ lessonPlan, lkpd });
    }
  );

  app.post(
    '/api/learning-resources',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('res'));
      const now = new Date().toISOString();
      const data: Record<string, unknown> = { ...body, id, createdAt: body.createdAt || now };
      db.prepare(
        `INSERT OR REPLACE INTO learning_resources (id, school_id, academic_year_id, resource_type, subject_id, tp_id, lesson_plan_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.resourceType || 'bahan_ajar'),
        String(data.subjectId || ''),
        String(data.tpId || ''),
        String(data.lessonPlanId || ''),
        String(data.status || 'Draf'),
        JSON.stringify(data),
        now
      );
      res.json(data);
    }
  );

  app.post(
    '/api/teaching-journals',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.date || !body.subjectId || !body.activitiesRealized) {
        res.status(400).json({ error: 'Tanggal, mata pelajaran, dan kegiatan terlaksana wajib diisi.' });
        return;
      }
      const id = String(body.id || makeId('jrn'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO teaching_journals (id, academic_year_id, classroom_id, subject_id, tp_id, lesson_plan_id, date, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.classroomId || 'cls_5a_2026'),
        String(data.subjectId),
        String(data.tpId || ''),
        String(data.lessonPlanId || ''),
        String(data.date),
        String(data.status || 'Siap digunakan'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  // === ASESMEN ===
  app.post(
    '/api/assessments',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const tpIds = Array.isArray(body.tpIds) ? body.tpIds : [];
      if (!body.name || !body.subjectId || tpIds.length === 0) {
        res.status(400).json({ error: 'Nama asesmen, mata pelajaran, dan minimal satu TP wajib diisi.' });
        return;
      }
      const id = String(body.id || makeId('asm'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO assessments (id, school_id, academic_year_id, classroom_id, subject_id, assessment_type, stage_status, doc_status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.classroomId || 'cls_5a_2026'),
        String(data.subjectId),
        String(data.assessmentType || 'Formatif'),
        String(data.stageStatus || 'belum_dilaksanakan'),
        String(data.docStatus || 'Siap digunakan'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/question-items',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const promptText = String(body.promptText || '').trim();
      const tpId = String(body.tpId || '').trim();
      const subjectId = String(body.subjectId || '').trim();
      if (!promptText || !tpId || !subjectId) {
        res.status(400).json({ error: 'Mata pelajaran, TP, dan butir pertanyaan wajib diisi.' });
        return;
      }
      const id = String(body.id || '').trim() || makeId('que');
      const allowedTypes = new Set(['Pilihan Ganda', 'Isian Singkat', 'Uraian', 'Unjuk Kerja']);
      const questionType = allowedTypes.has(String(body.questionType)) ? String(body.questionType) : 'Uraian';
      const options = Array.isArray(body.options)
        ? body.options.map((opt) => String(opt || '').trim()).filter(Boolean).slice(0, 6)
        : [];
      const semester = Number(body.semester) === 2 ? 2 : 1;
      const maxScoreRaw = Number(body.maxScore);
      const maxScore = Number.isFinite(maxScoreRaw) && maxScoreRaw > 0 ? Math.min(100, Math.round(maxScoreRaw)) : 10;
      const schoolRow = db.prepare(`SELECT id FROM schools LIMIT 1`).get() as { id: string } | undefined;
      const schoolId = String(body.schoolId || schoolRow?.id || 'sch_contoh_01');
      const data: Record<string, unknown> = {
        ...body,
        id,
        schoolId,
        subjectId,
        tpId,
        assessmentId: String(body.assessmentId || ''),
        semester,
        material: String(body.material || '').trim(),
        indicator: String(body.indicator || '').trim(),
        questionType,
        cognitiveLevel: String(body.cognitiveLevel || 'Menerapkan (C3)').trim(),
        stimulus: String(body.stimulus || '').trim(),
        promptText,
        options,
        answerKey: String(body.answerKey || '').trim(),
        maxScore,
        scoringGuide: String(body.scoringGuide || '').trim(),
        author: String(body.author || req.user?.fullName || 'Guru Kelas V-A').trim(),
        source: String(body.source || 'Bank Soal Guru Kelas V').trim(),
        reviewStatus: ['Draf', 'Ditelaah', 'Siap'].includes(String(body.reviewStatus)) ? String(body.reviewStatus) : 'Siap',
        version: String(body.version || '1.0').trim(),
        reuseWarningCount: Math.max(0, Math.floor(Number(body.reuseWarningCount || 0))),
      };
      db.prepare(
        `INSERT OR REPLACE INTO question_items (id, school_id, subject_id, assessment_id, tp_id, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        schoolId,
        subjectId,
        String(data.assessmentId),
        tpId,
        JSON.stringify(data),
        new Date().toISOString()
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: body.id ? 'UPDATE_QUESTION_ITEM' : 'CREATE_QUESTION_ITEM',
        entityType: 'QuestionItem',
        entityId: id,
        summary: `Menyimpan butir soal (${questionType}) Sem ${semester}`,
      });
      res.json(data);
    }
  );

  app.delete(
    '/api/question-items/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const existing = db.prepare(`SELECT id FROM question_items WHERE id = ?`).get(id) as { id: string } | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Butir soal tidak ditemukan.' });
        return;
      }
      db.prepare(`DELETE FROM question_items WHERE id = ?`).run(id);
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'DELETE_QUESTION_ITEM',
        entityType: 'QuestionItem',
        entityId: id,
        summary: `Menghapus butir soal ${id}`,
      });
      res.json({ ok: true, id });
    }
  );

  app.post(
    '/api/rubrics',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const name = String(body.name || '').trim();
      const subjectId = String(body.subjectId || '').trim();
      if (!name || !subjectId) {
        res.status(400).json({ error: 'Nama rubrik dan mata pelajaran wajib diisi.' });
        return;
      }
      const criteria = Array.isArray(body.criteria)
        ? (body.criteria as Array<Record<string, unknown>>).filter((c) => String(c.aspect || '').trim())
        : [];
      if (criteria.length === 0) {
        res.status(400).json({ error: 'Minimal 1 aspek kriteria penilaian wajib diisi.' });
        return;
      }
      if (Boolean(body.useWeights)) {
        const total = criteria.reduce((acc, c) => acc + Number(c.weightPercent || 0), 0);
        if (Math.abs(total - 100) > 0.01) {
          res.status(400).json({ error: `Total bobot aspek rubrik harus 100% (saat ini ${total}%).` });
          return;
        }
      }
      const id = String(body.id || '').trim() || makeId('rub');
      const schoolRow = db.prepare(`SELECT id FROM schools LIMIT 1`).get() as { id: string } | undefined;
      const schoolId = String(body.schoolId || schoolRow?.id || 'sch_contoh_01');
      const data: Record<string, unknown> = {
        ...body,
        id,
        schoolId,
        subjectId,
        tpId: String(body.tpId || ''),
        assessmentId: String(body.assessmentId || ''),
        name,
        criteria,
        status: String(body.status || 'Siap digunakan'),
      };
      db.prepare(
        `INSERT OR REPLACE INTO rubrics (id, school_id, subject_id, tp_id, assessment_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        schoolId,
        subjectId,
        String(data.tpId),
        String(data.assessmentId),
        String(data.status),
        JSON.stringify(data),
        new Date().toISOString()
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: body.id ? 'UPDATE_RUBRIC' : 'CREATE_RUBRIC',
        entityType: 'Rubric',
        entityId: id,
        summary: `Menyimpan rubrik penilaian: ${name}`,
      });
      res.json(data);
    }
  );

  app.delete(
    '/api/rubrics/:id',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const existing = db.prepare(`SELECT id FROM rubrics WHERE id = ?`).get(id) as { id: string } | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Rubrik tidak ditemukan.' });
        return;
      }
      db.prepare(`DELETE FROM rubrics WHERE id = ?`).run(id);
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'DELETE_RUBRIC',
        entityType: 'Rubric',
        entityId: id,
        summary: `Menghapus rubrik penilaian ${id}`,
      });
      res.json({ ok: true, id });
    }
  );

  app.post(
    '/api/assessment-results/batch',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { results } = req.body as { results: Array<Record<string, unknown>> };
      if (!Array.isArray(results)) {
        res.status(400).json({ error: 'Format nilai tidak valid.' });
        return;
      }
      const now = new Date().toISOString();
      const saved: unknown[] = [];
      for (const r of results) {
        const stuRow = db.prepare(`SELECT status, full_name FROM students WHERE id = ?`).get(String(r.studentId)) as
          | { status: string; full_name: string }
          | undefined;
        // Rule 7: Nilai hanya dapat dimasukkan untuk murid aktif
        if (!stuRow || stuRow.status !== 'aktif') {
          res.status(400).json({
            error: `Murid ${stuRow?.full_name || r.studentId} tidak berstatus aktif pada kelas ini.`,
          });
          return;
        }
        const id = String(r.id || `res_${r.assessmentId}_${r.studentId}_${r.tpId}`);
        const obj = { ...r, id };
        db.prepare(
          `INSERT OR REPLACE INTO assessment_results (id, assessment_id, student_id, tp_id, is_validated, status, data_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          String(r.assessmentId),
          String(r.studentId),
          String(r.tpId),
          r.isValidated ? 1 : 0,
          String(r.status || 'Draf'),
          JSON.stringify(obj),
          now
        );
        saved.push(obj);
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_SCORES',
        entityType: 'AssessmentResult',
        entityId: String(results[0]?.assessmentId || 'batch'),
        summary: `Menyimpan/memperbarui ${saved.length} entri nilai asesmen`,
      });
      res.json({ savedCount: saved.length, saved });
    }
  );

  app.post(
    '/api/remedial-plans',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('rem'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO remedial_plans (id, assessment_id, tp_id, student_id, plan_type, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.assessmentId || ''),
        String(data.tpId || ''),
        String(data.studentId || ''),
        String(data.planType || 'Remedial'),
        String(data.status || 'Direncanakan'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  // === WALI KELAS ===
  app.post(
    '/api/attendance/batch',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { records } = req.body as { records: Array<Record<string, unknown>> };
      if (!Array.isArray(records) || records.length === 0) {
        res.status(400).json({ error: 'Data presensi kosong.' });
        return;
      }
      const now = new Date().toISOString();
      const saved: unknown[] = [];

      for (const r of records) {
        const classroomId = String(r.classroomId || 'cls_5a_2026');
        const studentId = String(r.studentId);
        const date = String(r.date);
        const sessionLabel = String(r.sessionLabel || 'Harian');

        const existing = db
          .prepare(
            `SELECT id, status FROM attendance_records WHERE classroom_id = ? AND student_id = ? AND date = ? AND session_label = ?`
          )
          .get(classroomId, studentId, date, sessionLabel) as { id: string; status: string } | undefined;

        if (existing) {
          res.status(409).json({
            error: `Presensi tanggal ${date} (${sessionLabel}) untuk salah satu murid sudah tercatat (${existing.status}). Gunakan fitur Koreksi Presensi agar riwayat perubahan tercatat.`,
          });
          return;
        }

        const id = makeId('att');
        const obj = { ...r, id, classroomId, sessionLabel };
        db.prepare(
          `INSERT INTO attendance_records (id, classroom_id, academic_year_id, student_id, date, session_label, status, data_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          classroomId,
          String(r.academicYearId || 'ay_2026_2027'),
          studentId,
          date,
          sessionLabel,
          String(r.status),
          JSON.stringify(obj),
          now
        );
        saved.push(obj);
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'CREATE_ATTENDANCE',
        entityType: 'Attendance',
        entityId: String(records[0]?.date || 'batch'),
        summary: `Mencatat presensi ${saved.length} murid pada ${records[0]?.date}`,
      });

      res.json({ savedCount: saved.length, saved });
    }
  );

  app.post(
    '/api/attendance/correct',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { attendanceId, newStatus, reason, note } = req.body as {
        attendanceId: string;
        newStatus: string;
        reason: string;
        note?: string;
      };
      if (!attendanceId || !newStatus || !reason?.trim()) {
        res.status(400).json({ error: 'ID presensi, status baru, dan alasan koreksi wajib diisi.' });
        return;
      }
      const row = db.prepare(`SELECT data_json FROM attendance_records WHERE id = ?`).get(attendanceId) as
        | { data_json: string }
        | undefined;
      if (!row) {
        res.status(404).json({ error: 'Data presensi tidak ditemukan.' });
        return;
      }
      const prev = JSON.parse(row.data_json) as Record<string, unknown>;
      const stu = db.prepare(`SELECT full_name FROM students WHERE id = ?`).get(String(prev.studentId)) as
        | { full_name: string }
        | undefined;
      const oldStatus = String(prev.status);
      const updated = { ...prev, status: newStatus, note: note ?? prev.note };
      const now = new Date().toISOString();

      db.prepare(`UPDATE attendance_records SET status = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
        newStatus,
        JSON.stringify(updated),
        now,
        attendanceId
      );

      const corrId = makeId('cor');
      const corrObj = {
        id: corrId,
        attendanceId,
        studentName: stu?.full_name || String(prev.studentId),
        date: String(prev.date),
        oldStatus,
        newStatus,
        reason: reason.trim(),
        correctedBy: req.user!.fullName,
        correctedAt: now,
      };
      db.prepare(`INSERT INTO attendance_corrections (id, attendance_id, data_json, created_at) VALUES (?, ?, ?, ?)`).run(
        corrId,
        attendanceId,
        JSON.stringify(corrObj),
        now
      );

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'CORRECT_ATTENDANCE',
        entityType: 'Attendance',
        entityId: attendanceId,
        summary: `Koreksi presensi ${corrObj.studentName} (${prev.date}): ${oldStatus} -> ${newStatus}`,
      });

      res.json({ updated, correction: corrObj });
    }
  );

  app.post(
    '/api/student-notes',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body.studentId || !body.factualObservation) {
        res.status(400).json({ error: 'Murid dan pengamatan faktual wajib diisi.' });
        return;
      }
      const id = String(body.id || makeId('note'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO student_notes (id, student_id, classroom_id, is_sensitive, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.studentId),
        String(data.classroomId || 'cls_5a_2026'),
        data.isSensitive ? 1 : 0,
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/portfolios',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('port'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO portfolios (id, student_id, subject_id, tp_id, semester, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.studentId),
        String(data.subjectId || ''),
        String(data.tpId || ''),
        Number(data.semester || 1),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/parent-contacts',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('con'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(`INSERT OR REPLACE INTO parent_contacts (id, student_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
        id,
        String(data.studentId),
        String(data.status || 'perlu_dihubungi'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/student-mutations',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const studentId = String(body.studentId || '');
      const newStatus = String(body.newStatus || 'mutasi_keluar');
      if (!studentId || !body.changeDate) {
        res.status(400).json({ error: 'Murid dan tanggal perubahan status wajib diisi.' });
        return;
      }
      const stuRow = db.prepare(`SELECT data_json, status, full_name FROM students WHERE id = ?`).get(studentId) as
        | { data_json: string; status: string; full_name: string }
        | undefined;
      if (!stuRow) {
        res.status(404).json({ error: 'Murid tidak ditemukan.' });
        return;
      }
      const stuData = JSON.parse(stuRow.data_json) as Record<string, unknown>;
      const updatedStu = { ...stuData, status: newStatus };
      const now = new Date().toISOString();

      // Mutasi menonaktifkan murid tanpa menghapus riwayat nilai/presensi/portofolio
      db.prepare(`UPDATE students SET status = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
        newStatus,
        JSON.stringify(updatedStu),
        now,
        studentId
      );

      const mutId = makeId('mut');
      const mutObj = {
        ...body,
        id: mutId,
        studentId,
        studentName: stuRow.full_name,
        initialStatus: stuRow.status,
        newStatus,
      };
      db.prepare(`INSERT INTO student_mutations (id, student_id, data_json, created_at) VALUES (?, ?, ?, ?)`).run(
        mutId,
        studentId,
        JSON.stringify(mutObj),
        now
      );

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'MUTATE_STUDENT',
        entityType: 'Student',
        entityId: studentId,
        summary: `Status murid ${stuRow.full_name} diubah dari ${stuRow.status} ke ${newStatus} (riwayat tetap tersimpan)`,
      });

      res.json({ student: updatedStu, mutation: mutObj });
    }
  );

  app.post(
    '/api/class-habits',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('hab'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(`INSERT OR REPLACE INTO class_habits (id, classroom_id, date, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
        id,
        String(data.classroomId || 'cls_5a_2026'),
        String(data.date || new Date().toISOString().slice(0, 10)),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  // === KOKURIKULER ===
  app.post(
    '/api/cocurricular-programs',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('coc'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO cocurricular_programs (id, school_id, academic_year_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.schoolId || 'sch_contoh_01'),
        String(data.academicYearId || 'ay_2026_2027'),
        String(data.status || 'Draf'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  app.post(
    '/api/cocurricular-executions',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('cocex'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO cocurricular_executions (id, program_id, date, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      ).run(id, String(data.programId), String(data.date), JSON.stringify(data), new Date().toISOString());
      res.json(data);
    }
  );

  // === PELAPORAN & REFLEKSI ===
  app.post(
    '/api/report-descriptions',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali', 'kepala_sekolah']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || `rep_${body.studentId}_${body.subjectId}_s${body.semester || 1}`);
      const now = new Date().toISOString();
      const data: Record<string, unknown> = { ...body, id, updatedAt: now };
      db.prepare(
        `INSERT OR REPLACE INTO report_descriptions (id, academic_year_id, semester, student_id, subject_id, teacher_approved, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.academicYearId || 'ay_2026_2027'),
        Number(data.semester || 1),
        String(data.studentId),
        String(data.subjectId),
        data.teacherApproved ? 1 : 0,
        String(data.status || 'Draf'),
        JSON.stringify(data),
        now
      );
      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'SAVE_REPORT_DESC',
        entityType: 'ReportDescription',
        entityId: id,
        summary: `Menyimpan deskripsi rapor (${data.status}, persetujuan guru: ${data.teacherApproved ? 'Ya' : 'Belum'})`,
      });
      res.json(data);
    }
  );

  app.post(
    '/api/teacher-reflections',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const id = String(body.id || makeId('refl'));
      const data: Record<string, unknown> = { ...body, id };
      db.prepare(
        `INSERT OR REPLACE INTO teacher_reflections (id, academic_year_id, semester, subject_id, scope_type, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        String(data.academicYearId || 'ay_2026_2027'),
        Number(data.semester || 1),
        String(data.subjectId || ''),
        String(data.scopeType || 'Pertemuan'),
        JSON.stringify(data),
        new Date().toISOString()
      );
      res.json(data);
    }
  );

  // === DOKUMEN, VERSI, PENGGUNA & BACKUP ===
  app.post(
    '/api/document-versions/:id/restore',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const verId = String(req.params.id);
      const row = db.prepare(`SELECT entity_type, entity_id, data_json FROM document_versions WHERE id = ?`).get(verId) as
        | { entity_type: string; entity_id: string; data_json: string }
        | undefined;
      if (!row) {
        res.status(404).json({ error: 'Versi dokumen tidak ditemukan.' });
        return;
      }
      const verData = JSON.parse(row.data_json) as { title: string; versionNumber: number; snapshotJson: string };
      const snapshot = JSON.parse(verData.snapshotJson) as Record<string, unknown>;
      const now = new Date().toISOString();

      if (row.entity_type === 'LessonPlan') {
        db.prepare(
          `INSERT OR REPLACE INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          row.entity_id,
          String(snapshot.schoolId || 'sch_contoh_01'),
          String(snapshot.academicYearId || 'ay_2026_2027'),
          String(snapshot.classroomId || 'cls_5a_2026'),
          String(snapshot.subjectId || ''),
          String(snapshot.tpId || ''),
          Number(snapshot.semester || 1),
          'Draf',
          JSON.stringify({ ...snapshot, status: 'Draf', updatedAt: now }),
          now
        );
      } else if (row.entity_type === 'CurriculumReference') {
        db.prepare(
          `INSERT OR REPLACE INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          row.entity_id,
          String(snapshot.schoolId || 'sch_contoh_01'),
          String(snapshot.academicYearId || 'ay_2026_2027'),
          String(snapshot.docType || 'CP'),
          snapshot.subjectId ? String(snapshot.subjectId) : null,
          'Draf',
          JSON.stringify({ ...snapshot, status: 'Draf' }),
          now
        );
      }

      addDocumentVersion({
        entityType: row.entity_type,
        entityId: row.entity_id,
        title: verData.title,
        changedBy: req.user!.fullName,
        changeSummary: `Dipulihkan dari versi ${verData.versionNumber}`,
        snapshot,
      });

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'RESTORE_VERSION',
        entityType: row.entity_type,
        entityId: row.entity_id,
        summary: `Memulihkan ${verData.title} ke versi ${verData.versionNumber}`,
      });

      res.json({ ok: true, restored: snapshot });
    }
  );

  app.post(
    '/api/users',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { username, email, fullName, password, role } = req.body as {
        username: string;
        email: string;
        fullName: string;
        password: string;
        role: ServerUserRole;
      };
      if (!username?.trim() || !email?.trim() || !fullName?.trim() || !password || password.length < 8) {
        res.status(400).json({ error: 'Username, email, nama lengkap, dan kata sandi (min. 8 karakter) wajib diisi.' });
        return;
      }
      const id = makeId('usr');
      const now = new Date().toISOString();
      const passwordHash = hashPassword(password);
      try {
        db.prepare(
          `INSERT INTO users (id, username, email, full_name, password_hash, role, school_id, assigned_class_id, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          username.trim().toLowerCase(),
          email.trim().toLowerCase(),
          fullName.trim(),
          passwordHash,
          role || 'guru_wali',
          'sch_contoh_01',
          'cls_5a_2026',
          'aktif',
          now
        );
      } catch {
        res.status(409).json({ error: 'Username atau email sudah terdaftar.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'CREATE_USER',
        entityType: 'User',
        entityId: id,
        summary: `Menambahkan akun ${fullName} dengan peran ${role}`,
      });

      res.status(201).json({
        id,
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        role,
        schoolId: 'sch_contoh_01',
        assignedClassId: 'cls_5a_2026',
        status: 'aktif',
      });
    }
  );

  app.get(
    '/api/backup/export',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const tables = [
        'schools',
        'teachers',
        'academic_years',
        'classrooms',
        'subjects',
        'students',
        'calendar_events',
        'schedules',
        'class_duties',
        'curriculum_refs',
        'cp_analyses',
        'learning_objectives',
        'learning_sequences',
        'annual_plans',
        'semester_plans',
        'lesson_plans',
        'learning_resources',
        'teaching_journals',
        'assessments',
        'question_items',
        'rubrics',
        'assessment_results',
        'remedial_plans',
        'attendance_records',
        'attendance_corrections',
        'student_notes',
        'portfolios',
        'parent_contacts',
        'student_mutations',
        'class_habits',
        'cocurricular_programs',
        'cocurricular_executions',
        'report_descriptions',
        'teacher_reflections',
        'supervision_records',
        'seating_layouts',
      ];

      const dump: Record<string, unknown[]> = {};
      for (const tbl of tables) {
        dump[tbl] = parseRows(db.prepare(`SELECT data_json FROM ${tbl}`).all());
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'EXPORT_BACKUP',
        entityType: 'System',
        entityId: 'backup',
        summary: `Mengunduh cadangan basis data lengkap`,
      });

      res.json({
        exportedAt: new Date().toISOString(),
        exportedBy: req.user!.fullName,
        schemaVersion: '1.0',
        data: dump,
      });
    }
  );

  app.post(
    '/api/backup/restore',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const { data } = req.body as { data?: Record<string, Array<Record<string, unknown>>> };
      if (!data || typeof data !== 'object' || !Array.isArray(data.schools)) {
        res.status(400).json({ error: 'Berkas cadangan JSON tidak valid atau tidak memiliki struktur data sekolah.' });
        return;
      }
      const now = new Date().toISOString();
      let restoredCount = 0;

      const upsertJson = (
        items: Array<Record<string, unknown>> | undefined,
        fn: (item: Record<string, unknown>) => void
      ) => {
        if (!Array.isArray(items)) return;
        for (const item of items) {
          if (item && typeof item === 'object' && item.id) {
            fn(item);
            restoredCount++;
          }
        }
      };

      db.exec('BEGIN TRANSACTION;');
      try {
        upsertJson(data.schools, (x) =>
          db
            .prepare(`INSERT OR REPLACE INTO schools (id, data_json, updated_at) VALUES (?, ?, ?)`)
            .run(String(x.id), JSON.stringify(x), now)
        );
        upsertJson(data.teachers, (x) =>
          db
            .prepare(`INSERT OR REPLACE INTO teachers (id, school_id, data_json, updated_at) VALUES (?, ?, ?, ?)`)
            .run(String(x.id), String(x.schoolId || 'sch_contoh_01'), JSON.stringify(x), now)
        );
        upsertJson(data.academic_years, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO academic_years (id, school_id, name, is_active, active_semester, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.name || ''),
              x.isActive ? 1 : 0,
              Number(x.activeSemester || 1),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.classrooms, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO classrooms (id, school_id, academic_year_id, rombel_name, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.rombelName || 'V-A'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.subjects, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO subjects (id, school_id, academic_year_id, code, name, is_active, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.code || ''),
              String(x.name || ''),
              x.isActive === false ? 0 : 1,
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.students, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO students (id, school_id, classroom_id, academic_year_id, internal_code, nis, nisn, full_name, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.classroomId || 'cls_5a_2026'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.internalCode || ''),
              String(x.nis || ''),
              String(x.nisn || ''),
              String(x.fullName || ''),
              String(x.status || 'aktif'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.calendar_events, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO calendar_events (id, school_id, academic_year_id, semester, date, day_type, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              Number(x.semester || 1),
              String(x.date || ''),
              String(x.dayType || 'efektif'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.schedules, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO schedules (id, classroom_id, academic_year_id, day_of_week, start_time, subject_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.classroomId || 'cls_5a_2026'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.dayOfWeek || 'Senin'),
              String(x.startTime || '07:00'),
              String(x.subjectId || ''),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.class_duties, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO class_duties (id, school_id, academic_year_id, classroom_id, is_active, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.classroomId || 'cls_5a_2026'),
              x.isActive === false ? 0 : 1,
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.curriculum_refs, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.docType || 'CP'),
              x.subjectId ? String(x.subjectId) : null,
              String(x.status || 'Draf'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.cp_analyses, (x) =>
          db
            .prepare(`INSERT OR REPLACE INTO cp_analyses (id, cp_id, subject_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`)
            .run(String(x.id), String(x.cpId || ''), String(x.subjectId || ''), JSON.stringify(x), now)
        );
        upsertJson(data.learning_objectives, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO learning_objectives (id, school_id, academic_year_id, subject_id, cp_id, code, semester_target, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.subjectId || ''),
              String(x.cpId || ''),
              String(x.code || ''),
              Number(x.semesterTarget || 1),
              String(x.status || 'Aktif'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.learning_sequences, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO learning_sequences (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.subjectId || ''),
              Number(x.semester || 1),
              String(x.tpId || ''),
              Number(x.orderIndex || 1),
              String(x.status || 'Siap digunakan'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.annual_plans, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO annual_plans (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.subjectId || ''),
              Number(x.semester || 1),
              String(x.tpId || ''),
              Number(x.orderIndex || 1),
              String(x.status || 'Siap digunakan'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.semester_plans, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO semester_plans (id, academic_year_id, subject_id, semester, tp_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.subjectId || ''),
              Number(x.semester || 1),
              String(x.tpId || ''),
              String(x.status || 'Siap digunakan'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.lesson_plans, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.classroomId || 'cls_5a_2026'),
              String(x.subjectId || ''),
              String(x.tpId || ''),
              Number(x.semester || 1),
              String(x.status || 'Draf'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.learning_resources, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO learning_resources (id, school_id, academic_year_id, resource_type, subject_id, tp_id, lesson_plan_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.resourceType || 'bahan_ajar'),
              String(x.subjectId || ''),
              String(x.tpId || ''),
              String(x.lessonPlanId || ''),
              String(x.status || 'Draf'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.teaching_journals, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO teaching_journals (id, academic_year_id, classroom_id, subject_id, tp_id, lesson_plan_id, date, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.classroomId || 'cls_5a_2026'),
              String(x.subjectId || ''),
              String(x.tpId || ''),
              String(x.lessonPlanId || ''),
              String(x.date || ''),
              String(x.status || 'Siap digunakan'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.assessments, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO assessments (id, school_id, academic_year_id, classroom_id, subject_id, assessment_type, stage_status, doc_status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.classroomId || 'cls_5a_2026'),
              String(x.subjectId || ''),
              String(x.assessmentType || 'Formatif'),
              String(x.stageStatus || 'belum_dilaksanakan'),
              String(x.docStatus || 'Draf'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.question_items, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO question_items (id, school_id, subject_id, assessment_id, tp_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.subjectId || ''),
              String(x.assessmentId || ''),
              String(x.tpId || ''),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.rubrics, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO rubrics (id, school_id, subject_id, tp_id, assessment_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.subjectId || ''),
              String(x.tpId || ''),
              String(x.assessmentId || ''),
              String(x.status || 'Siap digunakan'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.assessment_results, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO assessment_results (id, assessment_id, student_id, tp_id, is_validated, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.assessmentId || ''),
              String(x.studentId || ''),
              String(x.tpId || ''),
              x.isValidated ? 1 : 0,
              String(x.status || 'Draf'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.remedial_plans, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO remedial_plans (id, assessment_id, tp_id, student_id, plan_type, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.assessmentId || ''),
              String(x.tpId || ''),
              String(x.studentId || ''),
              String(x.planType || 'Remedial'),
              String(x.status || 'Direncanakan'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.attendance_records, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO attendance_records (id, classroom_id, academic_year_id, student_id, date, session_label, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.classroomId || 'cls_5a_2026'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.studentId || ''),
              String(x.date || ''),
              String(x.sessionLabel || 'Harian'),
              String(x.status || 'Hadir'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.student_notes, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO student_notes (id, student_id, classroom_id, is_sensitive, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.studentId || ''),
              String(x.classroomId || 'cls_5a_2026'),
              x.isSensitive ? 1 : 0,
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.portfolios, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO portfolios (id, student_id, subject_id, tp_id, semester, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.studentId || ''),
              String(x.subjectId || ''),
              String(x.tpId || ''),
              Number(x.semester || 1),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.parent_contacts, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO parent_contacts (id, student_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`
            )
            .run(String(x.id), String(x.studentId || ''), String(x.status || 'perlu_dihubungi'), JSON.stringify(x), now)
        );
        upsertJson(data.class_habits, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO class_habits (id, classroom_id, date, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.classroomId || 'cls_5a_2026'),
              String(x.date || ''),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.cocurricular_programs, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO cocurricular_programs (id, school_id, academic_year_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.status || 'Draf'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.cocurricular_executions, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO cocurricular_executions (id, program_id, date, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`
            )
            .run(String(x.id), String(x.programId || ''), String(x.date || ''), JSON.stringify(x), now)
        );
        upsertJson(data.report_descriptions, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO report_descriptions (id, academic_year_id, semester, student_id, subject_id, teacher_approved, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.academicYearId || 'ay_2026_2027'),
              Number(x.semester || 1),
              String(x.studentId || ''),
              String(x.subjectId || ''),
              x.teacherApproved ? 1 : 0,
              String(x.status || 'Draf'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.teacher_reflections, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO teacher_reflections (id, academic_year_id, semester, subject_id, scope_type, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.academicYearId || 'ay_2026_2027'),
              Number(x.semester || 1),
              String(x.subjectId || ''),
              String(x.scopeType || 'Pertemuan'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.supervision_records, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO supervision_records (id, school_id, academic_year_id, semester, book_number, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              Number(x.semester || 1),
              Number(x.bookNumber || 1),
              String(x.status || 'Belum Diperiksa'),
              JSON.stringify(x),
              now
            )
        );
        upsertJson(data.seating_layouts, (x) =>
          db
            .prepare(
              `INSERT OR REPLACE INTO seating_layouts (id, school_id, academic_year_id, classroom_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(
              String(x.id),
              String(x.schoolId || 'sch_contoh_01'),
              String(x.academicYearId || 'ay_2026_2027'),
              String(x.classroomId || 'cls_5a_2026'),
              JSON.stringify(x),
              now
            )
        );
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memulihkan cadangan data.' });
        return;
      }

      addAuditLog({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
        action: 'RESTORE_BACKUP',
        entityType: 'System',
        entityId: 'backup',
        summary: `Memulihkan ${restoredCount} entri data dari berkas cadangan JSON`,
      });

      res.json({ ok: true, restoredCount });
    }
  );

  // === PAKET REFERENSI KURIKULUM & PERANGKAT AJAR ===
  app.post(
    '/api/workspace/apply-reference-pack',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    (req: AuthedRequest, res: Response) => {
      const summary = applyCurriculumReferencePack({
        userId: req.user!.id,
        userName: req.user!.fullName,
        userRole: req.user!.role,
      });
      res.json({ ok: true, summary });
    }
  );

  // === AI ASSISTANT ===
  app.post(
    '/api/ai/draft',
    requireAuth,
    requireRoles(['admin_sekolah', 'guru_wali']),
    handleAiDraftRequest
  );
}
