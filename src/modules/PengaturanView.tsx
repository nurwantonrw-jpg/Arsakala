import React, { useEffect, useState } from 'react';
import { CheckSquare, Download, ExternalLink, Lock, Plus, ShieldCheck, Upload } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { PWAInstallButton } from '../components/PWAInstallButton';
import type { UserRole } from '../types/app';
import { apiFetch } from '../utils/api';
import { formatDateTimeId, roleLabel } from '../utils/formatters';

type TabKey = 'pengguna' | 'audit' | 'kesiapan';

const CHECKLIST_ITEMS = [
  'Semua menu utama dan submenu dapat dibuka tanpa halaman kosong atau tombol mati.',
  'Data fiktif demo dapat diedit, disimpan, atau diganti oleh guru/sekolah.',
  'Data murid tetap aman dari penghapusan permanen apabila sudah memiliki riwayat nilai/presensi (gunakan mutasi/nonaktif).',
  'Identitas sekolah dan tahun ajaran aktif tampil konsisten di seluruh dokumen ekspor.',
  'Capaian Pembelajaran (CP) diberi label Fase C (Kelas V & VI), bukan eksklusif Kelas V saja.',
  'Sumber CP/KSP yang belum diverifikasi resmi ditandai Perlu Verifikasi Sumber Resmi.',
  'ATP hanya dapat disusun dari Tujuan Pembelajaran (TP) yang berstatus Aktif.',
  'Modul Ajar memuat prinsip dan pengalaman Pembelajaran Mendalam beserta checklist reflektif.',
  'Perubahan kalender pendidikan memberi peringatan peninjauan pada Program Semester (Promes).',
  'Input nilai hanya mengizinkan murid aktif dan membedakan status Draf dengan Divalidasi.',
  'Rekap hasil belajar dan rapor hanya menghitung nilai yang sudah Divalidasi guru.',
  'Presensi harian mencegah duplikasi dan mencatat setiap perubahan lewat jejak koreksi.',
  'Catatan perkembangan murid memisahkan pengamatan faktual dengan interpretasi guru.',
  'Asisten AI hanya menyusun draf/saran berlabel Perlu Verifikasi Guru dan tidak mengirim PII murid keluar.',
  'Ekspor PDF, DOCX, XLSX, dan CSV berfungsi dengan format nama berkas standar dan kop sekolah.',
  'Backup JSON dan pemulihan cadangan berjalan untuk melindungi arsip administrasi guru.',
];

const OFFICIAL_REFERENCES = [
  {
    name: 'Pusat Kurikulum & Pembelajaran (Kemendikdasmen)',
    url: 'https://kurikulum.kemendikdasmen.go.id',
    note: 'Rujukan verifikasi CP resmi terbaru, struktur kurikulum SD Fase C, dan panduan pembelajaran/asesmen.',
  },
  {
    name: 'JDIH Kemendikdasmen',
    url: 'https://jdih.kemendikdasmen.go.id',
    note: 'Periksa nomor dan naskah asli peraturan menteri pendidikan yang berlaku.',
  },
  {
    name: 'JDIH BPK RI',
    url: 'https://peraturan.bpk.go.id',
    note: 'Verifikasi regulasi pendidikan nasional lintas instansi.',
  },
  {
    name: 'Portal Guru Kemendikdasmen / Ruang GTK',
    url: 'https://guru.kemendikdasmen.go.id',
    note: 'Perangkat ajar resmi, pelatihan mandiri, dan referensi praktik baik guru SD.',
  },
  {
    name: 'Dapodik Kemendikdasmen',
    url: 'https://dapo.kemendikdasmen.go.id',
    note: 'Sinkronisasi rujukan NPSN, rombel, dan data pokok sekolah.',
  },
  {
    name: 'Rapor Pendidikan',
    url: 'https://raporpendidikan.kemendikdasmen.go.id',
    note: 'Referensi perencanaan berbasis data tingkat satuan pendidikan.',
  },
];

export function PengaturanView() {
  const { workspace, activeSubTab, mutateAndRefresh, user, brandTheme, setBrandTheme } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('pengguna');
  const [auditSearch, setAuditSearch] = useState('');
  const [backupMessage, setBackupMessage] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    CHECKLIST_ITEMS.forEach((_, i) => {
      initial[i] = true;
    });
    return initial;
  });

  const [newUser, setNewUser] = useState({
    username: '',
    email: '',
    fullName: '',
    password: '',
    role: 'kepala_sekolah' as UserRole,
  });

  useEffect(() => {
    if (['pengguna', 'audit', 'kesiapan'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  if (!workspace) return null;

  const canManageAdmin = user?.role === 'admin_sekolah' || user?.role === 'guru_wali';
  const activeSchool = workspace.schools[0];

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/users', {
          method: 'POST',
          body: JSON.stringify(newUser),
        }),
      `Akun ${newUser.fullName} ditambahkan`
    );
    setNewUser({ username: '', email: '', fullName: '', password: '', role: 'kepala_sekolah' });
  };

  const handleDownloadBackup = async () => {
    setBackupMessage('');
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Backup_Master_Guru_KelasV_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackupMessage('Cadangan JSON lengkap berhasil diunduh.');
    } catch (err) {
      setBackupMessage(err instanceof Error ? err.message : 'Gagal mengunduh cadangan.');
    }
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { data?: Record<string, unknown> };
      if (!parsed.data) {
        setBackupMessage('Format berkas JSON tidak valid (bagian "data" tidak ditemukan).');
        return;
      }
      if (!window.confirm('Pulihkan data dari berkas cadangan JSON ini? Data dengan ID sama akan diperbarui.')) {
        return;
      }
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{ restoredCount: number }>('/api/backup/restore', {
            method: 'POST',
            body: JSON.stringify({ data: parsed.data }),
          }),
        'Pemulihan cadangan JSON selesai'
      );
      setBackupMessage(`Berhasil memulihkan ${res.restoredCount} entri data dari cadangan JSON.`);
    } catch (err) {
      setBackupMessage(err instanceof Error ? err.message : 'Gagal membaca berkas cadangan JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const filteredLogs = workspace.auditLogs.filter(
    (l) =>
      l.summary.toLowerCase().includes(auditSearch.toLowerCase()) ||
      l.userName.toLowerCase().includes(auditSearch.toLowerCase()) ||
      l.action.toLowerCase().includes(auditSearch.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        breadcrumbs={['Pengaturan', 'Peran, Keamanan & Rujukan']}
        title="Pengaturan Peran (RBAC), Audit Log, Backup & Rujukan Resmi"
        description="Kelola hak akses pengguna sekolah, unduh atau pulihkan cadangan JSON, periksa log audit keamanan, dan tinjau checklist kesiapan serta tautan rujukan resmi."
        obligation="alat_bantu_direkomendasikan"
      />

      <div className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'pengguna', l: 'Pengguna & Peran (RBAC)' },
          { k: 'audit', l: 'Audit Log & Backup Data' },
          { k: 'kesiapan', l: 'Checklist Kesiapan & Rujukan' },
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

      {/* PENGGUNA & RBAC */}
      {tab === 'pengguna' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold">Pembatasan Hak Akses (Role-Based Access Control)</h2>
            <p className="mb-4 text-xs text-slate-500">
              Prinsip minimalisasi data: Guru Wali Kelas mengelola seluruh kelas binaannya; Kepala Sekolah meninjau dan mengesahkan dokumen resmi; Pengawas hanya melihat ringkasan akademik tanpa PII sensitif murid.
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  role: 'Guru / Wali Kelas V',
                  desc: 'Mengelola data kelas V, TP, ATP, Prota/Promes, Modul Ajar, nilai, presensi, catatan, portofolio, rapor, dan kokurikuler.',
                },
                {
                  role: 'Kepala Sekolah',
                  desc: 'Meninjau laporan kelas, memberi catatan revisi, serta mengesahkan KSP/CP, Modul Ajar, dan Deskripsi Rapor. Tidak melihat catatan sensitif guru.',
                },
                {
                  role: 'Admin Sekolah',
                  desc: 'Mengelola profil sekolah, tahun ajaran, akun pengguna, struktur kelas, backup penuh, dan konfigurasi retensi arsip.',
                },
                {
                  role: 'Pengawas / Penilik',
                  desc: 'Akses baca ringkasan kurikulum dan pelaporan kelas; NIS, NISN, kontak wali murid, dan catatan sensitif otomatis tersamarkan.',
                },
              ].map((r) => (
                <div key={r.role} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <ShieldCheck className="h-3.5 w-3.5 text-blue-800 dark:text-blue-400" />
                    {r.role}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{r.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold">Daftar Akun Pengguna Terdaftar</h3>
            {!canManageAdmin ? (
              <p className="text-xs text-slate-500">
                Akun aktif Anda: <strong>{user?.fullName}</strong> ({roleLabel(user?.role || 'guru_wali')}). Daftar seluruh akun hanya ditampilkan bagi Guru Wali / Admin Sekolah.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">Username</th>
                      <th className="py-2 pr-3">Nama Lengkap</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Peran</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {workspace.users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3 font-mono-tabular font-semibold">{u.username}</td>
                        <td className="py-2.5 pr-3">{u.fullName}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{u.email}</td>
                        <td className="py-2.5 pr-3">{roleLabel(u.role)}</td>
                        <td className="py-2.5 text-emerald-700 dark:text-emerald-400">{u.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {canManageAdmin && (
            <form
              onSubmit={handleCreateUser}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-4 text-sm font-bold">Tambah Akun Sekolah / Kepala Sekolah / Pengawas</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Username *"
                  value={newUser.username}
                  onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="email"
                  required
                  placeholder="Email *"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  placeholder="Nama lengkap & gelar *"
                  value={newUser.fullName}
                  onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Kata sandi (min. 8 karakter) *"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="guru_wali">Guru / Wali Kelas V</option>
                  <option value="kepala_sekolah">Kepala Sekolah</option>
                  <option value="admin_sekolah">Admin Sekolah</option>
                  <option value="pengawas">Pengawas / Penilik</option>
                </select>
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" /> Buat Akun Pengguna
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* AUDIT LOG & BACKUP */}
      {tab === 'audit' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold">Cadangan Basis Data (Backup & Pemulihan JSON)</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Kebijakan retensi arsip sekolah saat ini: <strong>{activeSchool?.retentionYears || 5} tahun</strong>. Unduh cadangan berkala sebelum pergantian semester/tahun ajaran.
                </p>
              </div>
              {canManageAdmin && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadBackup()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Download className="h-3.5 w-3.5" /> Unduh Backup JSON
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <Upload className="h-3.5 w-3.5" /> Pulihkan dari JSON
                    <input type="file" accept=".json,application/json" onChange={handleRestoreBackupFile} className="hidden" />
                  </label>
                </div>
              )}
            </div>
            {backupMessage && (
              <p className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300">
                {backupMessage}
              </p>
            )}
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <Lock className="h-3.5 w-3.5" /> Catatan Pemulihan Data Singkat
              </div>
              <p className="mt-1">
                Basis data tersimpan permanen di peladen sekolah (SQLite WAL). Jika memulihkan dari cadangan JSON, sistem menjalankan transaksi aman dan mencatat riwayat pemulihan pada log audit tanpa menghapus akun masuk aktif.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold">Audit Log Aktivitas Penting ({filteredLogs.length})</h3>
              <input
                type="text"
                placeholder="Filter aksi / pengguna..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3">Waktu</th>
                    <th className="py-2 pr-3">Pengguna</th>
                    <th className="py-2 pr-3">Peran</th>
                    <th className="py-2 pr-3">Aksi</th>
                    <th className="py-2">Ringkasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLogs.slice(0, 50).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-3 font-mono-tabular whitespace-nowrap">{formatDateTimeId(log.createdAt)}</td>
                      <td className="py-2 pr-3 font-medium">{log.userName}</td>
                      <td className="py-2 pr-3">{roleLabel(log.userRole as UserRole)}</td>
                      <td className="py-2 pr-3 font-mono-tabular">{log.action}</td>
                      <td className="py-2 text-slate-600 dark:text-slate-400">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CHECKLIST KESIAPAN & RUJUKAN */}
      {tab === 'kesiapan' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Tema Warna Aksen Antarmuka ARSAKALA
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pilih aksen warna tombol utama, bilah aktif, dan tabel cetak yang paling nyaman bagi Anda.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setBrandTheme('marun')}
                className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                  brandTheme === 'marun'
                    ? 'border-[#881320] bg-rose-50/60 dark:border-rose-500 dark:bg-rose-950/30'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="h-8 w-8 shrink-0 rounded-lg bg-[#881320] ring-2 ring-amber-400/80" />
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      Merah Marun &amp; Emas · SDN Poncol 3
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Selaras dengan lambang perisai resmi sekolah
                    </div>
                  </div>
                </div>
                {brandTheme === 'marun' && (
                  <span className="text-xs font-semibold text-[#881320] dark:text-rose-300">Aktif</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setBrandTheme('biru')}
                className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                  brandTheme === 'biru'
                    ? 'border-blue-800 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="h-8 w-8 shrink-0 rounded-lg bg-[#1E3A8A] ring-2 ring-amber-400/70" />
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      Biru Klasik · Tata Usaha
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Nuansa dinas pendidikan &amp; buku ledger klasik
                    </div>
                  </div>
                </div>
                {brandTheme === 'biru' && (
                  <span className="text-xs font-semibold text-blue-900 dark:text-blue-300">Aktif</span>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Aplikasi Berdiri Sendiri (Desktop &amp; HP · PWA)
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Pasang ARSAKALA ke Desktop (Windows/Mac/Chromebook) atau Layar Utama HP (Android/iOS) agar terbuka di jendela terpisah layaknya aplikasi mandiri.
                </p>
              </div>
              <PWAInstallButton variant="panel" />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-brand" />
              <h2 className="text-base font-bold">Checklist Kesiapan Aplikasi ARSAKALA Kelas V (16 Kriteria)</h2>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {CHECKLIST_ITEMS.map((item, idx) => (
                <label
                  key={idx}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checkedItems[idx])}
                    onChange={(e) => setCheckedItems({ ...checkedItems, [idx]: e.target.checked })}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="font-mono-tabular mr-1">{idx + 1}.</strong> {item}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold">Portal Rujukan Resmi Verifikasi Kurikulum & Regulasi</h2>
            <p className="mb-4 text-xs text-slate-500">
              Aplikasi tidak mengarang bunyi CP resmi atau nomor peraturan. Gunakan tautan resmi berikut untuk memverifikasi naskah terbaru sebelum mengesahkan dokumen sekolah.
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {OFFICIAL_REFERENCES.map((ref) => (
                <a
                  key={ref.url}
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4 hover:border-blue-400 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{ref.name}</div>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">{ref.note}</div>
                    <div className="mt-1.5 font-mono text-[11px] text-blue-800 dark:text-blue-400">{ref.url}</div>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                </a>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-2 text-sm font-bold">Daftar Asumsi & Keputusan Konfigurasi Sekolah</h3>
            <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-600 dark:text-slate-400">
              <li>
                Profil satuan pendidikan dikonfigurasi untuk <strong>SD Negeri Poncol 3</strong> (Kelas V-A), beserta paket referensi Kurikulum Fase C, Prota/Promes, Modul Ajar, LKPD, Kokurikuler, serta isolasi arsip multi-tahun ajaran yang dapat disesuaikan sepenuhnya pada Data Dasar.
              </li>
              <li>
                Capaian Pembelajaran (CP) dikategorikan sebagai <strong>Fase C (Kelas V &amp; VI)</strong> dan ditandai memerlukan verifikasi berkala terhadap rilis terbaru Pusat Kurikulum &amp; Pembelajaran.
              </li>
              <li>
                Kriteria ketercapaian pembelajaran mengikuti kebijakan sekolah (saat ini diatur pada{' '}
                <strong>{workspace.classrooms[0]?.passingThreshold || 75}</strong> /{' '}
                {workspace.classrooms[0]?.passingPolicyLabel || 'KKTP Sekolah'}), bukan angka tunggal nasional.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
