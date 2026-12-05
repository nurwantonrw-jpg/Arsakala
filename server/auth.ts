import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { addAuditLog, db } from './db.ts';

export type ServerUserRole = 'guru_wali' | 'kepala_sekolah' | 'admin_sekolah' | 'pengawas';

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: ServerUserRole;
  schoolId: string;
  assignedClassId: string | null;
  status: 'aktif' | 'nonaktif';
}

export interface AuthedRequest extends Request {
  user?: SessionUser;
}

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 jam

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signSessionToken(user: SessionUser): string {
  const payload = {
    sub: user.id,
    role: user.role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): { sub: string; role: ServerUserRole; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!safeCompareStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub: string;
      role: ServerUserRole;
      exp: number;
    };
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAuthStatus(): { initialized: boolean; envPasscodeConfigured: boolean; usersCount: number } {
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  return {
    initialized: row.cnt > 0,
    envPasscodeConfigured: envPasscode.length > 0,
    usersCount: row.cnt,
  };
}

export function bootstrapFirstAdmin(params: {
  username: string;
  email: string;
  fullName: string;
  password: string;
  role?: ServerUserRole;
}): SessionUser {
  const existing = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  if (existing.cnt > 0) {
    throw new Error('Akun awal sudah diaktifkan sebelumnya.');
  }
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    throw new Error('Passcode server telah dikonfigurasi melalui environment.');
  }
  if (!params.password || params.password.length < 8) {
    throw new Error('Kata sandi minimal 8 karakter.');
  }

  const now = new Date().toISOString();
  const id = 'usr_primary_01';
  const role: ServerUserRole = params.role || 'guru_wali';
  const passwordHash = hashPassword(params.password);
  const username = params.username.trim().toLowerCase() || 'guru.kelas5';
  const email = params.email.trim().toLowerCase() || 'guru.kelas5@sdnponcol3.sch.id';
  const fullName = params.fullName.trim() || 'Guru / Wali Kelas V SD Negeri Poncol 3';

  db.prepare(
    `INSERT INTO users (id, username, email, full_name, password_hash, role, school_id, assigned_class_id, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, username, email, fullName, passwordHash, role, 'sch_contoh_01', 'cls_5a_2026', 'aktif', now);

  const user: SessionUser = {
    id,
    username,
    email,
    fullName,
    role,
    schoolId: 'sch_contoh_01',
    assignedClassId: 'cls_5a_2026',
    status: 'aktif',
  };

  addAuditLog({
    userId: user.id,
    userName: user.fullName,
    userRole: user.role,
    action: 'BOOTSTRAP_ADMIN',
    entityType: 'User',
    entityId: user.id,
    summary: `Aktivasi akun awal ${user.fullName} (${user.role})`,
  });

  return user;
}

export function authenticateLogin(ip: string, identifier: string, password: string): SessionUser {
  const nowMs = Date.now();
  const attempt = loginAttempts.get(ip);
  if (attempt && attempt.resetAt > nowMs && attempt.count >= 8) {
    throw new Error('Terlalu banyak percobaan masuk. Silakan tunggu beberapa menit sebelum mencoba lagi.');
  }

  const cleanId = identifier.trim().toLowerCase();
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const usersCountRow = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };

  if (
    envPasscode &&
    (safeCompareStrings(password, envPasscode) || safeCompareStrings(password.trim(), envPasscode)) &&
    (usersCountRow.cnt === 0 || cleanId === 'admin' || cleanId === 'guru.kelas5' || cleanId.includes('@'))
  ) {
    const existingAdmin = db
      .prepare(`SELECT id, username, email, full_name, role, school_id, assigned_class_id, status FROM users LIMIT 1`)
      .get() as Record<string, unknown> | undefined;
    loginAttempts.delete(ip);
    const sessionUser: SessionUser = existingAdmin
      ? {
          id: String(existingAdmin.id),
          username: String(existingAdmin.username),
          email: String(existingAdmin.email),
          fullName: String(existingAdmin.full_name),
          role: existingAdmin.role as ServerUserRole,
          schoolId: String(existingAdmin.school_id),
          assignedClassId: existingAdmin.assigned_class_id ? String(existingAdmin.assigned_class_id) : null,
          status: existingAdmin.status as 'aktif' | 'nonaktif',
        }
      : {
          id: 'usr_env_admin',
          username: 'admin',
          email: 'admin@sdnponcol3.sch.id',
          fullName: 'Wali Kelas V · SD Negeri Poncol 3',
          role: 'admin_sekolah',
          schoolId: 'sch_contoh_01',
          assignedClassId: 'cls_5a_2026',
          status: 'aktif',
        };

    addAuditLog({
      userId: sessionUser.id,
      userName: sessionUser.fullName,
      userRole: sessionUser.role,
      action: 'LOGIN_ENV_PASSCODE',
      entityType: 'Session',
      entityId: sessionUser.id,
      summary: `${sessionUser.fullName} masuk menggunakan ADMIN_PASSCODE server`,
    });

    return sessionUser;
  }

  if (envPasscode && usersCountRow.cnt === 0) {
    const prev = loginAttempts.get(ip);
    if (!prev || prev.resetAt <= nowMs) {
      loginAttempts.set(ip, { count: 1, resetAt: nowMs + 15 * 60 * 1000 });
    } else {
      loginAttempts.set(ip, { count: prev.count + 1, resetAt: prev.resetAt });
    }
    throw new Error(
      'Kata sandi tidak cocok dengan ADMIN_PASSCODE yang dikonfigurasi pada Secrets/Environment server.'
    );
  }

  const row = db
    .prepare(
      `SELECT id, username, email, full_name, password_hash, role, school_id, assigned_class_id, status
       FROM users WHERE lower(username) = ? OR lower(email) = ? LIMIT 1`
    )
    .get(cleanId, cleanId) as Record<string, unknown> | undefined;

  if (!row || row.status !== 'aktif' || !verifyPassword(password, String(row.password_hash))) {
    const prev = loginAttempts.get(ip);
    if (!prev || prev.resetAt <= nowMs) {
      loginAttempts.set(ip, { count: 1, resetAt: nowMs + 15 * 60 * 1000 });
    } else {
      loginAttempts.set(ip, { count: prev.count + 1, resetAt: prev.resetAt });
    }
    throw new Error('Email/username atau kata sandi tidak sesuai.');
  }

  loginAttempts.delete(ip);
  const user: SessionUser = {
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    fullName: String(row.full_name),
    role: row.role as ServerUserRole,
    schoolId: String(row.school_id),
    assignedClassId: row.assigned_class_id ? String(row.assigned_class_id) : null,
    status: row.status as 'aktif' | 'nonaktif',
  };

  addAuditLog({
    userId: user.id,
    userName: user.fullName,
    userRole: user.role,
    action: 'LOGIN',
    entityType: 'Session',
    entityId: user.id,
    summary: `${user.fullName} berhasil masuk ke aplikasi`,
  });

  return user;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan atau sudah berakhir. Silakan masuk kembali.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Token sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.' });
    return;
  }

  if (verified.sub === 'usr_env_admin') {
    req.user = {
      id: 'usr_env_admin',
      username: 'admin',
      email: 'admin@sdnponcol3.sch.id',
      fullName: 'Wali Kelas V · SD Negeri Poncol 3',
      role: 'admin_sekolah',
      schoolId: 'sch_contoh_01',
      assignedClassId: 'cls_5a_2026',
      status: 'aktif',
    };
    next();
    return;
  }

  const row = db
    .prepare(
      `SELECT id, username, email, full_name, role, school_id, assigned_class_id, status
       FROM users WHERE id = ? LIMIT 1`
    )
    .get(verified.sub) as Record<string, unknown> | undefined;

  if (!row || row.status !== 'aktif') {
    res.status(401).json({ error: 'Akun pengguna tidak aktif atau tidak ditemukan.' });
    return;
  }

  req.user = {
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    fullName: String(row.full_name),
    role: row.role as ServerUserRole,
    schoolId: String(row.school_id),
    assignedClassId: row.assigned_class_id ? String(row.assigned_class_id) : null,
    status: row.status as 'aktif' | 'nonaktif',
  };
  next();
}

export function requireRoles(allowedRoles: ServerUserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Akses ditolak untuk peran ${req.user.role}. Tindakan ini memerlukan kewenangan yang sesuai.`,
      });
      return;
    }
    next();
  };
}
