import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ArsakalaBrandMark } from './RealisticIcons';
import { SCHOOL_ASSETS, SchoolAssetImage } from './SchoolAssetImage';

export function LoginScreen() {
  const { authStatus, login, bootstrapAdmin, refreshAuthStatus } = useWorkspace();
  const needsBootstrap = !authStatus.initialized && !authStatus.envPasscodeConfigured;
  const usesEnvPasscodeOnly = !authStatus.initialized && authStatus.envPasscodeConfigured;

  const [identifier, setIdentifier] = useState('guru.kelas5');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('Wali Kelas V SD Negeri Poncol 3, S.Pd.');
  const [email, setEmail] = useState('guru.kelas5@sdnponcol3.sch.id');
  const [role, setRole] = useState<'guru_wali' | 'admin_sekolah'>('guru_wali');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showRecoveryHelp, setShowRecoveryHelp] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (needsBootstrap) {
        await bootstrapAdmin({
          username: identifier,
          email,
          fullName,
          password,
          role,
        });
      } else {
        await login(identifier, password);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses permintaan.';
      if (needsBootstrap) {
        await refreshAuthStatus();
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F2EC] px-4 py-8 dark:bg-slate-950">
      <div className="ledger-card grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        {/* Panel Sekolah Realistis */}
        <div className="relative flex flex-col justify-between bg-slate-900 text-white md:col-span-5">
          <SchoolAssetImage
            src={SCHOOL_ASSETS.SCHOOL_COURTYARD}
            alt="Halaman sekolah SD Negeri Poncol 3"
            className="absolute inset-0 h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-900/30" />

          <div className="relative z-10 flex items-center gap-3 p-6">
            <div className="flex shrink-0 items-center -space-x-2">
              <div className="h-14 w-14 overflow-hidden rounded-xl border-2 border-amber-300/80 bg-white p-1 shadow-sm">
                <SchoolAssetImage
                  src={SCHOOL_ASSETS.EMBLEM_CREST}
                  alt="Lambang SD Negeri Poncol 3"
                  className="h-full w-full object-contain"
                />
              </div>
              <ArsakalaBrandMark className="h-9 w-9 rounded-lg shadow-md ring-2 ring-slate-900/80" />
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
                ARSAKALA · SD Negeri Poncol 3
              </p>
              <h2 className="font-display text-base font-bold tracking-tight text-white">
                Arsip Administrasi Kelas Lima &amp; Pembelajaran
              </h2>
            </div>
          </div>

          <div className="relative z-10 p-6">
            <div className="rounded-xl border border-white/15 bg-slate-950/65 p-4 backdrop-blur-xs">
              <p className="font-display text-sm font-semibold text-white">
                ARSAKALA — Ruang Kerja Guru &amp; Wali Kelas V
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                Pengelolaan tahunan terstruktur untuk Kalender Pendidikan, Kurikulum Fase C (8 Mapel Guru Kelas), Modul Ajar, Bahan Ajar, LKPD, Asesmen, Presensi, Kokurikuler, hingga Arsip SD Negeri Poncol 3.
              </p>
            </div>
          </div>
        </div>

        {/* Form Autentikasi */}
        <div className="p-7 sm:p-8 md:col-span-7">
          <div className="mb-6">
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Masuk ke ARSAKALA · Kelas V
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Arsip Administrasi Kelas Lima &amp; Pembelajaran · SD Negeri Poncol 3 · Buku Kerja 1–7
            </p>
          </div>

          {needsBootstrap ? (
            <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-blue-950 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-100">
              <p className="font-semibold">Aktivasi Awal Ruang Kerja SD Negeri Poncol 3</p>
              <p className="mt-1">
                Belum ada akun pengelola tersimpan. Tetapkan akun dan kata sandi awal Anda untuk mengaktifkan akses
                ruang kerja Guru / Wali Kelas V.
              </p>
            </div>
          ) : usesEnvPasscodeOnly ? (
            <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-blue-950 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-100">
              <p className="font-semibold">Mode Passcode Server Aktif</p>
              <p className="mt-1">
                Variabel <strong>ADMIN_PASSCODE</strong> sudah dikonfigurasi pada Secrets server. Masukkan nilai passcode
                tersebut di kolom kata sandi untuk masuk, lalu Anda dapat menambahkan akun guru di menu Pengaturan.
              </p>
            </div>
          ) : (
            <p className="mb-5 text-sm text-slate-600 dark:text-slate-400">
              Masuk dengan email atau nama pengguna sekolah untuk mengelola administrasi tahun ajaran aktif maupun arsip tahun sebelumnya.
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {needsBootstrap && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nama Lengkap Guru / Pengelola *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email Kerja *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Peran Awal *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'guru_wali' | 'admin_sekolah')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="guru_wali">Guru / Wali Kelas V</option>
                    <option value="admin_sekolah">Admin Sekolah</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {needsBootstrap ? 'Nama Pengguna (Username) *' : 'Email atau Username *'}
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="guru.kelas5 atau admin"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {usesEnvPasscodeOnly ? 'Passcode Server (ADMIN_PASSCODE) *' : 'Kata Sandi *'}{' '}
                {needsBootstrap && <span className="text-slate-400">(minimal 8 karakter)</span>}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={needsBootstrap ? 8 : 1}
                  autoComplete={needsBootstrap ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={usesEnvPasscodeOnly ? 'Masukkan ADMIN_PASSCODE dari Secrets' : 'Masukkan kata sandi'}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 focus:border-blue-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-brand inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting
                ? 'Memproses...'
                : needsBootstrap
                  ? 'Aktifkan Akun & Masuk'
                  : 'Masuk ke Ruang Kerja'}
            </button>
          </form>

          {!needsBootstrap && (
            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowRecoveryHelp((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-900 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <KeyRound className="h-3.5 w-3.5" /> Lupa kata sandi / pemulihan akses?
              </button>
              {showRecoveryHelp && (
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Untuk keamanan data peserta didik, pemulihan kata sandi dilakukan oleh Admin Sekolah melalui menu
                  Pengaturan Pengguna atau dengan memperbarui variabel ADMIN_PASSCODE pada panel Settings &gt; Secrets server.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
