import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Edit3,
  FolderOpen,
  PenTool,
  Plus,
  Save,
  Search,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { PageHeader } from '../components/PageHeader';
import { DocStatusLabel } from '../components/StatusText';
import { SubjectRealisticSymbol } from '../components/RealisticIcons';
import { SCHOOL_ASSETS, SchoolAssetImage } from '../components/SchoolAssetImage';
import { SignaturePadModal, generateOfficialStampPngDataUrl } from '../components/SignaturePadTool';
import type { AcademicYear, Classroom, School, Student, Subject, TeacherProfile } from '../types/app';
import { apiFetch } from '../utils/api';
import { downloadStudentImportTemplate, parseSpreadsheetFile } from '../utils/exporters';
import { formatDateId } from '../utils/formatters';

type TabKey = 'sekolah' | 'guru' | 'tahun' | 'kelas' | 'mapel' | 'murid';

async function resizeSignatureToPngDataUrl(file: File, maxWidth = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar PNG/JPG yang valid.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Kanvas gambar tidak tersedia.'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const pngDataUrl = canvas.toDataURL('image/png');
        if (pngDataUrl.length > 900_000) {
          reject(new Error('Ukuran gambar terlalu besar setelah dikompresi. Gunakan file di bawah 1 MB.'));
          return;
        }
        resolve(pngDataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function DataDasarView() {
  const { workspace, activeSubTab, mutateAndRefresh, user, openPreview, activeYearId, setActiveYearId } = useWorkspace();
  const [tab, setTab] = useState<TabKey>('sekolah');

  useEffect(() => {
    if (['sekolah', 'guru', 'tahun', 'kelas', 'mapel', 'murid'].includes(activeSubTab)) {
      setTab(activeSubTab as TabKey);
    }
  }, [activeSubTab]);

  if (!workspace) return null;

  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';

  return (
    <div>
      <PageHeader
        breadcrumbs={['Data Dasar', 'Identitas & Induk Kelas V']}
        title="Data Dasar Sekolah, Guru, Tahun Ajaran, Mapel & Murid"
        description="Sumber identitas tunggal untuk seluruh dokumen administrasi. Perubahan di sini otomatis merujuk ke dokumen baru tanpa mengubah dokumen final yang dikunci."
        obligation="kebijakan_daerah_sekolah"
      />

      <div className="mb-6 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { k: 'sekolah', l: 'Profil Sekolah & Kop' },
          { k: 'guru', l: 'Profil Guru' },
          { k: 'tahun', l: 'Tahun Ajaran & Semester' },
          { k: 'kelas', l: 'Kelas V' },
          { k: 'mapel', l: 'Mata Pelajaran' },
          { k: 'murid', l: 'Data Peserta Didik' },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k as TabKey)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.k
                ? 'btn-brand'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {t.l}
          </button>
        ))}
      </div>

      {tab === 'sekolah' && (
        <SchoolSection school={workspace.schools[0]} canEdit={canEdit} mutateAndRefresh={mutateAndRefresh} />
      )}
      {tab === 'guru' && (
        <TeacherSection teacher={workspace.teachers[0]} canEdit={canEdit} mutateAndRefresh={mutateAndRefresh} />
      )}
      {tab === 'tahun' && (
        <AcademicYearSection
          years={workspace.academicYears}
          activeYearId={activeYearId}
          setActiveYearId={setActiveYearId}
          canEdit={canEdit}
          mutateAndRefresh={mutateAndRefresh}
        />
      )}
      {tab === 'kelas' && workspace.classrooms[0] && (
        <ClassroomSection classroom={workspace.classrooms[0]} canEdit={canEdit} mutateAndRefresh={mutateAndRefresh} />
      )}
      {tab === 'mapel' && (
        <SubjectSection
          subjects={workspace.subjects}
          activeYearId={activeYearId}
          defaultTeacherName={workspace.teachers[0]?.fullName || 'Nurwanto, S.Pd.'}
          canEdit={canEdit}
          mutateAndRefresh={mutateAndRefresh}
        />
      )}
      {tab === 'murid' && (
        <StudentSection
          students={workspace.students}
          school={workspace.schools[0]}
          activeYearId={activeYearId}
          classroomId={workspace.classrooms[0]?.id}
          rombelName={workspace.classrooms[0]?.rombelName || 'V-A'}
          yearName={workspace.academicYears.find((y) => y.id === activeYearId)?.name || '2026/2027'}
          canEdit={canEdit}
          userRole={user?.role || 'guru_wali'}
          createdBy={user?.fullName || 'Guru'}
          mutateAndRefresh={mutateAndRefresh}
          openPreview={openPreview}
        />
      )}
    </div>
  );
}

function SchoolSection({
  school,
  canEdit,
  mutateAndRefresh,
}: {
  school: School;
  canEdit: boolean;
  mutateAndRefresh: <T>(fn: () => Promise<T>, msg?: string) => Promise<T>;
}) {
  const [form, setForm] = useState<School>(school);
  const [confirmedUnlock, setConfirmedUnlock] = useState(false);
  const [assetError, setAssetError] = useState('');
  const [principalPadOpen, setPrincipalPadOpen] = useState(false);

  useEffect(() => {
    setForm(school);
  }, [school]);

  const handleUploadAsset = async (field: 'principalSignatureDataUrl' | 'schoolStampDataUrl', file?: File) => {
    if (!file) return;
    setAssetError('');
    try {
      const pngUrl = await resizeSignatureToPngDataUrl(file, field === 'schoolStampDataUrl' ? 320 : 420);
      setForm((prev) => ({ ...prev, [field]: pngUrl }));
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmedUnlock) {
      if (!window.confirm('Perubahan profil sekolah tidak akan mengubah dokumen yang sudah dikunci tanpa konfirmasi. Lanjutkan menyimpan profil sekolah?')) {
        return;
      }
      setConfirmedUnlock(true);
    }
    await mutateAndRefresh(
      () => apiFetch(`/api/schools/${form.id}`, { method: 'PUT', body: JSON.stringify(form) }),
      'Profil sekolah tersimpan'
    );
  };

  return (
    <form onSubmit={handleSave} className="ledger-card rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-5 flex flex-wrap items-center gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-amber-300/80 bg-white p-1 shadow-xs">
          <SchoolAssetImage
            src={SCHOOL_ASSETS.EMBLEM_CREST}
            alt={`Logo resmi ${form.name}`}
            className="h-full w-full object-contain"
          />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Identitas Sekolah & Pengaturan Dokumen</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Kop Surat resmi memakai Logo Pemda Magetan (kiri) dan Logo SD Negeri Poncol 3 (kanan) pada pratinjau cetak, PDF, serta DOCX.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Nama Sekolah *</label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">NPSN (Opsional)</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.npsn}
            onChange={(e) => setForm({ ...form, npsn: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Alamat Jalan *</label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Desa / Kelurahan</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.village}
            onChange={(e) => setForm({ ...form, village: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Kecamatan</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.district}
            onChange={(e) => setForm({ ...form, district: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Kabupaten / Kota</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.regency}
            onChange={(e) => setForm({ ...form, regency: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Provinsi</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.province}
            onChange={(e) => setForm({ ...form, province: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Nama Kepala Sekolah *</label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.principalName}
            onChange={(e) => setForm({ ...form, principalName: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">NIP Kepala Sekolah</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.principalNip}
            onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Kode Pos</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.postalCode || ''}
            onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
            placeholder="mis. 633632"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Telepon Sekolah</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="mis. (0351) ... atau -"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Email Resmi Sekolah</label>
          <input
            type="email"
            disabled={!canEdit}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Baris Atas Kop Surat</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.letterheadTitle}
            onChange={(e) => setForm({ ...form, letterheadTitle: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Subjudul Kop Surat / Identitas Rombel</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.letterheadSubtitle}
            onChange={(e) => setForm({ ...form, letterheadSubtitle: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Ukuran Kertas Bawaan</label>
          <select
            disabled={!canEdit}
            value={form.defaultPaperSize}
            onChange={(e) => setForm({ ...form, defaultPaperSize: e.target.value as 'A4' | 'F4' })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="A4">A4</option>
            <option value="F4">F4</option>
          </select>
        </div>
        <div className="flex items-center gap-2 pt-5">
          <input
            id="demo-flag"
            type="checkbox"
            disabled={!canEdit}
            checked={form.isDemoData}
            onChange={(e) => setForm({ ...form, isDemoData: e.target.checked })}
            className="h-4 w-4 rounded"
          />
          <label htmlFor="demo-flag" className="text-xs text-slate-700 dark:text-slate-300">
            Tandai sebagai data contoh / demo pengujian
          </label>
        </div>
      </div>

      {/* Tanda Tangan Kepala Sekolah & Stempel Sekolah */}
      <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Berkas Tanda Tangan Kepala Sekolah & Stempel Sekolah (Opsional untuk PDF/DOCX)
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Unggah gambar PNG transparan atau JPG bersih agar tampil rapi pada pratinjau cetak, PDF, dan DOCX resmi sekolah.
        </p>
        {assetError && <p className="mt-2 text-xs text-red-600">{assetError}</p>}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Tanda Tangan Kepala Sekolah
              </span>
              {canEdit && form.principalSignatureDataUrl && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, principalSignatureDataUrl: '' }))}
                  className="text-[11px] font-medium text-red-600 hover:underline"
                >
                  Hapus Gambar
                </button>
              )}
            </div>
            <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-950">
              {form.principalSignatureDataUrl ? (
                <img
                  src={form.principalSignatureDataUrl}
                  alt="Tanda tangan Kepala Sekolah"
                  className="max-h-20 max-w-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-400">Belum ada gambar tanda tangan</span>
              )}
            </div>
            {canEdit && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPrincipalPadOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <PenTool className="h-3.5 w-3.5" /> Gambar TTD Langsung
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" /> Unggah TTD (PNG/JPG)
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => void handleUploadAsset('principalSignatureDataUrl', e.target.files?.[0])}
                  />
                </label>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Stempel Sekolah Resmi</span>
              {canEdit && form.schoolStampDataUrl && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, schoolStampDataUrl: '' }))}
                  className="text-[11px] font-medium text-red-600 hover:underline"
                >
                  Hapus Gambar
                </button>
              )}
            </div>
            <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-950">
              {form.schoolStampDataUrl ? (
                <img
                  src={form.schoolStampDataUrl}
                  alt="Stempel resmi sekolah"
                  className="max-h-20 max-w-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-400">Menggunakan segel pratinjau standar jika kosong</span>
              )}
            </div>
            {canEdit && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const stampPng = generateOfficialStampPngDataUrl(form.name || 'SD NEGERI PONCOL 3', form.regency || 'MAGETAN');
                    if (stampPng) setForm((p) => ({ ...p, schoolStampDataUrl: stampPng }));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Stamp className="h-3.5 w-3.5" /> Buat Stempel Resmi
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" /> Unggah Stempel (PNG/JPG)
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => void handleUploadAsset('schoolStampDataUrl', e.target.files?.[0])}
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            <Save className="h-4 w-4" /> Simpan Profil Sekolah
          </button>
        </div>
      )}

      <SignaturePadModal
        open={principalPadOpen}
        title="Pad Tanda Tangan Kepala Sekolah"
        subtitle={`Penandatangan: ${form.principalName || 'Kepala Sekolah'} · Hasil tersimpan otomatis sebagai PNG transparan.`}
        onClose={() => setPrincipalPadOpen(false)}
        onApply={(pngDataUrl) => setForm((p) => ({ ...p, principalSignatureDataUrl: pngDataUrl }))}
      />
    </form>
  );
}

function TeacherSection({
  teacher,
  canEdit,
  mutateAndRefresh,
}: {
  teacher: TeacherProfile;
  canEdit: boolean;
  mutateAndRefresh: <T>(fn: () => Promise<T>, msg?: string) => Promise<T>;
}) {
  const [form, setForm] = useState<TeacherProfile>(teacher);
  const [sigError, setSigError] = useState('');
  const [teacherPadOpen, setTeacherPadOpen] = useState(false);

  useEffect(() => {
    setForm(teacher);
  }, [teacher]);

  const handleUploadTeacherSig = async (file?: File) => {
    if (!file) return;
    setSigError('');
    try {
      const pngUrl = await resizeSignatureToPngDataUrl(file, 420);
      setForm((prev) => ({ ...prev, teacherSignatureDataUrl: pngUrl }));
    } catch (err) {
      setSigError(err instanceof Error ? err.message : 'Gagal memproses gambar tanda tangan.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () => apiFetch(`/api/teachers/${form.id}`, { method: 'PUT', body: JSON.stringify(form) }),
      'Profil guru tersimpan'
    );
  };

  return (
    <form onSubmit={handleSave} className="ledger-card rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-5 flex flex-wrap items-center gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs dark:border-slate-700">
          <SchoolAssetImage
            src={SCHOOL_ASSETS.TEACHER_PORTRAIT}
            alt={form.fullName || 'Foto Profil Guru Kelas V'}
            className="h-full w-full object-cover object-top"
          />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Profil Guru / Wali Kelas V</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Foto resmi guru telah dipasang pada profil ruang kerja dan kartu wali kelas.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Nama Lengkap & Gelar *</label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">NIP / NUPTK (Opsional)</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.nipNuptk}
            onChange={(e) => setForm({ ...form, nipNuptk: e.target.value })}
            placeholder="mis. 19920519 202321 1 005 / 3851770671130272"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Menyimpan perubahan otomatis menyinkronkan nama guru pada rombel, mata pelajaran, dan jadwal ajar.
          </p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Jabatan *</label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Email Kerja (Belajar.id)</label>
          <input
            type="email"
            disabled={!canEdit}
            value={form.workEmail}
            onChange={(e) => setForm({ ...form, workEmail: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Nomor Kontak Kerja</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.workPhone}
            onChange={(e) => setForm({ ...form, workPhone: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Keterangan Blok Tanda Tangan</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.signatureLabel || ''}
            onChange={(e) => setForm({ ...form, signatureLabel: e.target.value })}
            placeholder="mis. Guru Kelas V-A"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>

      {/* Tanda Tangan Guru / Wali Kelas */}
      <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tanda Tangan Digital Guru / Wali Kelas
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Disematkan otomatis di kolom kanan blok pengesahan dokumen saat opsi tanda tangan diaktifkan.
            </p>
          </div>
          {canEdit && form.teacherSignatureDataUrl && (
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, teacherSignatureDataUrl: '' }))}
              className="text-xs font-medium text-red-600 hover:underline"
            >
              Hapus TTD Guru
            </button>
          )}
        </div>
        {sigError && <p className="mb-2 text-xs text-red-600">{sigError}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-24 w-64 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-950">
            {form.teacherSignatureDataUrl ? (
              <img
                src={form.teacherSignatureDataUrl}
                alt="Tanda tangan Guru Wali Kelas"
                className="max-h-20 max-w-full object-contain"
              />
            ) : (
              <span className="text-[11px] text-slate-400">Belum ada gambar tanda tangan guru</span>
            )}
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTeacherPadOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <PenTool className="h-3.5 w-3.5" /> Gambar TTD Langsung
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" /> Unggah TTD Guru (PNG/JPG)
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => void handleUploadTeacherSig(e.target.files?.[0])}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {canEdit && (
        <div className="mt-6 flex justify-end">
          <button type="submit" className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold">
            <Save className="h-4 w-4" /> Simpan &amp; Sinkronkan Profil Guru
          </button>
        </div>
      )}

      <SignaturePadModal
        open={teacherPadOpen}
        title="Pad Tanda Tangan Guru / Wali Kelas"
        subtitle={`Penandatangan: ${form.fullName || 'Guru Kelas V-A'} · Klik Terapkan lalu Simpan Profil Guru.`}
        onClose={() => setTeacherPadOpen(false)}
        onApply={(pngDataUrl) => setForm((p) => ({ ...p, teacherSignatureDataUrl: pngDataUrl }))}
      />
    </form>
  );
}

function AcademicYearSection({
  years,
  activeYearId,
  setActiveYearId,
  canEdit,
  mutateAndRefresh,
}: {
  years: AcademicYear[];
  activeYearId: string;
  setActiveYearId: (id: string) => void;
  canEdit: boolean;
  mutateAndRefresh: <T>(fn: () => Promise<T>, msg?: string) => Promise<T>;
}) {
  const suggestedStartYear = (() => {
    const maxStart = years.reduce((max, y) => {
      const yrNum = parseInt(String(y.name || '').slice(0, 4), 10);
      return Number.isFinite(yrNum) && yrNum > max ? yrNum : max;
    }, 2026);
    return maxStart + 1;
  })();

  const [name, setName] = useState(`${suggestedStartYear}/${suggestedStartYear + 1}`);
  const [startDate, setStartDate] = useState(`${suggestedStartYear}-07-12`);
  const [endDate, setEndDate] = useState(`${suggestedStartYear + 1}-06-16`);
  const [copyFromId, setCopyFromId] = useState(activeYearId || years[0]?.id || '');
  const [copySchedulesAndDuties, setCopySchedulesAndDuties] = useState(true);
  const [copyCurriculumAndModules, setCopyCurriculumAndModules] = useState(true);
  const [includeStudents, setIncludeStudents] = useState(false);
  const [activateNewYear, setActivateNewYear] = useState(true);
  const [rolloverNotice, setRolloverNotice] = useState('');
  const [err, setErr] = useState('');
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);

  useEffect(() => {
    setName(`${suggestedStartYear}/${suggestedStartYear + 1}`);
    setStartDate(`${suggestedStartYear}-07-12`);
    setEndDate(`${suggestedStartYear + 1}-06-16`);
    if (activeYearId) setCopyFromId(activeYearId);
  }, [suggestedStartYear, activeYearId]);

  const handleCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setRolloverNotice('');
    try {
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{
            id: string;
            name: string;
            copiedSummary?: {
              subjects: number;
              tps: number;
              atps: number;
              protas: number;
              promes: number;
              lessonPlans: number;
              cocurricularPrograms: number;
              students: number;
            };
          }>(`/api/academic-years/${copyFromId}/copy-structure`, {
            method: 'POST',
            body: JSON.stringify({
              newName: name,
              startDate,
              endDate,
              copySchedulesAndDuties,
              copyCurriculumAndModules,
              includeStudents,
              activateNewYear,
            }),
          }),
        `Administrasi tahun ajaran ${name} siap dikelola`
      );
      const s = res.copiedSummary;
      if (s) {
        setRolloverNotice(
          `Tahun Ajaran ${res.name} berhasil disiapkan (${s.subjects} mapel, ${s.tps} TP, ${s.atps} ATP, ${s.protas} Prota, ${s.promes} Promes, ${s.lessonPlans} Modul Ajar, ${s.cocurricularPrograms} program kokurikuler disalin). Presensi, jurnal mengajar, nilai, dan rapor dimulai bersih untuk tahun baru.`
        );
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyiapkan tahun ajaran baru.');
    }
  };

  const handleActivateYear = async (ay: AcademicYear) => {
    setErr('');
    setRolloverNotice('');
    try {
      await mutateAndRefresh(
        () => apiFetch(`/api/academic-years/${ay.id}/activate`, { method: 'POST' }),
        `Tahun Ajaran ${ay.name} ditetapkan sebagai tahun aktif`
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengaktifkan tahun ajaran.');
    }
  };

  return (
    <div className="space-y-6">
      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {err}
        </div>
      )}
      {rolloverNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {rolloverNotice}
        </div>
      )}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Arsip & Daftar Tahun Ajaran SD Negeri Poncol 3
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Setiap tahun ajaran memiliki data kelas, murid, presensi, nilai, jurnal, dan arsip dokumen yang terisolasi rapi sehingga guru dapat membuat administrasi baru setiap tahun tanpa menimpa tahun sebelumnya.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <th className="py-2.5 pr-4 font-semibold">Tahun Ajaran</th>
                <th className="py-2.5 pr-4 font-semibold">Rentang Tanggal</th>
                <th className="py-2.5 pr-4 font-semibold">Semester 1</th>
                <th className="py-2.5 pr-4 font-semibold">Semester 2</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {years.map((ay) => {
                const isViewing = ay.id === activeYearId;
                return (
                  <tr key={ay.id} className={isViewing ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''}>
                    <td className="py-3 pr-4">
                      <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {ay.name}
                      </div>
                      {isViewing && (
                        <div className="text-[11px] font-medium text-blue-800 dark:text-blue-400">
                          Sedang dibuka di ruang kerja
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                      {formatDateId(ay.startDate)} s.d. {formatDateId(ay.endDate)}
                    </td>
                    <td className="py-3 pr-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                      {formatDateId(ay.semester1Start)} s.d. {formatDateId(ay.semester1End)}
                    </td>
                    <td className="py-3 pr-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                      {formatDateId(ay.semester2Start)} s.d. {formatDateId(ay.semester2End)}
                    </td>
                    <td className="py-3 pr-4">
                      <DocStatusLabel status={ay.isActive ? 'Aktif' : 'Diarsipkan'} />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        {!isViewing && (
                          <button
                            type="button"
                            onClick={() => setActiveYearId(ay.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <FolderOpen className="h-3.5 w-3.5" /> Lihat Tahun Ini
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setEditingYear({ ...ay })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Sunting Tanggal
                          </button>
                        )}
                        {canEdit && !ay.isActive && (
                          <button
                            type="button"
                            onClick={() => void handleActivateYear(ay)}
                            className="btn-brand inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Jadikan Tahun Aktif
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {canEdit && editingYear && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setErr('');
              try {
                await mutateAndRefresh(
                  () =>
                    apiFetch('/api/academic-years', {
                      method: 'POST',
                      body: JSON.stringify(editingYear),
                    }),
                  `Rentang tanggal Tahun Ajaran ${editingYear.name} diperbarui`
                );
                setEditingYear(null);
              } catch (error) {
                setErr(error instanceof Error ? error.message : 'Gagal memperbarui tahun ajaran.');
              }
            }}
            className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Sunting Tanggal Tahun Ajaran {editingYear.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingYear(null)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" /> Tutup
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Nama Tahun Ajaran</label>
                <input
                  type="text"
                  required
                  value={editingYear.name}
                  onChange={(e) => setEditingYear({ ...editingYear, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Mulai Tahun Ajaran</label>
                <input
                  type="date"
                  required
                  value={editingYear.startDate}
                  onChange={(e) => setEditingYear({ ...editingYear, startDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Akhir Tahun Ajaran</label>
                <input
                  type="date"
                  required
                  value={editingYear.endDate}
                  onChange={(e) => setEditingYear({ ...editingYear, endDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Mulai Semester 1</label>
                <input
                  type="date"
                  required
                  value={editingYear.semester1Start}
                  onChange={(e) => setEditingYear({ ...editingYear, semester1Start: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Akhir Semester 1</label>
                <input
                  type="date"
                  required
                  value={editingYear.semester1End}
                  onChange={(e) => setEditingYear({ ...editingYear, semester1End: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Mulai Semester 2</label>
                <input
                  type="date"
                  required
                  value={editingYear.semester2Start}
                  onChange={(e) => setEditingYear({ ...editingYear, semester2Start: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Akhir Semester 2</label>
                <input
                  type="date"
                  required
                  value={editingYear.semester2End}
                  onChange={(e) => setEditingYear({ ...editingYear, semester2End: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingYear(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-white dark:border-slate-700"
              >
                Batal
              </button>
              <button type="submit" className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold">
                <Save className="h-3.5 w-3.5" /> Simpan Tanggal Tahun Ajaran
              </button>
            </div>
          </form>
        )}
      </div>

      {canEdit && (
        <form onSubmit={handleCopy} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-50">
            Siapkan Administrasi Tahun Ajaran Baru
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Buat buku administrasi guru Kelas V untuk tahun ajaran baru dengan memilih komponen yang ingin dibawa ulang dari tahun sebelumnya. Presensi, nilai, jurnal mengajar, catatan murid, dan rapor selalu dimulai bersih per tahun ajaran.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Sumber Tahun Ajaran</label>
              <select
                value={copyFromId}
                onChange={(e) => setCopyFromId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Nama Tahun Ajaran Baru *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="mis. 2027/2028"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Tanggal Mulai Tahun Ajaran *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Tanggal Akhir Tahun Ajaran *</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs md:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
            <label className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={copySchedulesAndDuties}
                onChange={(e) => setCopySchedulesAndDuties(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                <strong className="block font-semibold">Salin Rombel, Mapel, Jadwal & Tugas Guru</strong>
                Membawa daftar mata pelajaran Kelas V, alokasi JP, jadwal pelajaran, dan pembagian tugas wali kelas.
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={copyCurriculumAndModules}
                onChange={(e) => setCopyCurriculumAndModules(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                <strong className="block font-semibold">Salin Perangkat Kurikulum, Modul & Kokurikuler</strong>
                Menyalin KSP, CP, Analisis CP, TP, ATP, Prota, Promes, Modul Ajar, LKPD, Media & Program Kokurikuler siap disesuaikan.
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeStudents}
                onChange={(e) => setIncludeStudents(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                <strong className="block font-semibold">Salin Daftar Murid Tahun Sumber (Opsional)</strong>
                Biarkan tidak tercentang apabila rombongan peserta didik Kelas V yang masuk adalah angkatan baru.
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={activateNewYear}
                onChange={(e) => setActivateNewYear(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span>
                <strong className="block font-semibold">Langsung Aktifkan Tahun Ajaran Baru</strong>
                Menetapkan tahun ajaran baru sebagai tahun aktif dan langsung membuka ruang kerja administrasinya.
              </span>
            </label>
          </div>

          <div className="mt-4 flex justify-end">
            <button type="submit" className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold">
              <Copy className="h-4 w-4" /> Buat & Siapkan Administrasi Tahun {name}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function ClassroomSection({
  classroom,
  canEdit,
  mutateAndRefresh,
}: {
  classroom: Classroom;
  canEdit: boolean;
  mutateAndRefresh: <T>(fn: () => Promise<T>, msg?: string) => Promise<T>;
}) {
  const [form, setForm] = useState<Classroom>(classroom);
  useEffect(() => {
    setForm(classroom);
  }, [classroom]);
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () => apiFetch(`/api/classrooms/${form.id}`, { method: 'PUT', body: JSON.stringify(form) }),
      'Konfigurasi kelas tersimpan'
    );
  };

  return (
    <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-slate-50">Pengaturan Kelas V & Kriteria Ketercapaian</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium">Nama Rombel *</label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={form.rombelName}
            onChange={(e) => setForm({ ...form, rombelName: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Ruang Kelas</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.roomName}
            onChange={(e) => setForm({ ...form, roomName: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Hari Belajar per Minggu</label>
          <select
            disabled={!canEdit}
            value={form.learningDaysPerWeek}
            onChange={(e) => setForm({ ...form, learningDaysPerWeek: Number(e.target.value) as 5 | 6 })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value={5}>5 Hari (Senin – Jumat)</option>
            <option value={6}>6 Hari (Senin – Sabtu)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Acuan KKTP Sekolah (Opsional, Bukan Ambang Tunggal)</label>
          <input
            type="number"
            min={0}
            max={100}
            disabled={!canEdit}
            value={form.passingThreshold}
            onChange={(e) => setForm({ ...form, passingThreshold: Number(e.target.value) })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium">Kebijakan Kriteria Ketercapaian Satuan Pendidikan</label>
          <input
            type="text"
            disabled={!canEdit}
            value={form.passingPolicyLabel}
            onChange={(e) => setForm({ ...form, passingPolicyLabel: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>
      {canEdit && (
        <div className="mt-6 flex justify-end">
          <button type="submit" className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold">
            <Save className="h-4 w-4" /> Simpan Pengaturan Kelas
          </button>
        </div>
      )}
    </form>
  );
}

function SubjectSection({
  subjects,
  activeYearId,
  defaultTeacherName,
  canEdit,
  mutateAndRefresh,
}: {
  subjects: Subject[];
  activeYearId: string;
  defaultTeacherName: string;
  canEdit: boolean;
  mutateAndRefresh: <T>(fn: () => Promise<T>, msg?: string) => Promise<T>;
}) {
  const [newSub, setNewSub] = useState({
    name: '',
    code: '',
    weeklyHours: 2,
    category: 'Muatan Lokal' as Subject['category'],
    teacherName: defaultTeacherName,
    localContentNote: '',
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await mutateAndRefresh(
      () =>
        apiFetch('/api/subjects', {
          method: 'POST',
          body: JSON.stringify({ ...newSub, academicYearId: activeYearId, isActive: true }),
        }),
      'Mata pelajaran ditambahkan'
    );
    setNewSub({ ...newSub, name: '', code: '', localContentNote: '' });
  };

  const toggleSubject = async (sub: Subject) => {
    await mutateAndRefresh(
      () =>
        apiFetch('/api/subjects', {
          method: 'POST',
          body: JSON.stringify({ ...sub, isActive: !sub.isActive }),
        }),
      `Status ${sub.name} diperbarui`
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-50">Daftar Mata Pelajaran Kelas V (Fase C)</h2>
        <p className="mb-4 text-xs text-slate-500">
          Mendukung variasi Seni & Budaya, Bahasa Inggris, Muatan Lokal, serta program Koding & Kecerdasan Artifisial sesuai KSP sekolah.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <th className="py-2.5 pr-4 font-semibold">Kode</th>
                <th className="py-2.5 pr-4 font-semibold">Mata Pelajaran</th>
                <th className="py-2.5 pr-4 font-semibold">Kategori</th>
                <th className="py-2.5 pr-4 font-semibold text-right">JP / Minggu</th>
                <th className="py-2.5 pr-4 font-semibold">Pengampu</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 pr-4 font-mono-tabular text-xs font-semibold">{s.code}</td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2.5">
                      <SubjectRealisticSymbol subjectCode={s.code} subjectName={s.name} className="h-7 w-7 shrink-0" />
                      <div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">{s.name}</div>
                        {s.localContentNote && <div className="text-xs text-slate-500">{s.localContentNote}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">{s.category}</td>
                  <td className="py-3 pr-4 text-right font-mono-tabular">{s.weeklyHours}</td>
                  <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">{s.teacherName}</td>
                  <td className="py-3 pr-4">
                    <DocStatusLabel status={s.isActive ? 'Aktif' : 'Diarsipkan'} />
                  </td>
                  {canEdit && (
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void toggleSubject(s)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                      >
                        {s.isActive ? 'Nonaktifkan' : 'Aktifkan'}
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
        <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-slate-50">Tambah Mata Pelajaran / Muatan Lokal</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Nama Mata Pelajaran *</label>
              <input
                type="text"
                required
                value={newSub.name}
                onChange={(e) => setNewSub({ ...newSub, name: e.target.value })}
                placeholder="mis. Seni Tari / Bahasa Sunda"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Kode *</label>
              <input
                type="text"
                required
                value={newSub.code}
                onChange={(e) => setNewSub({ ...newSub, code: e.target.value })}
                placeholder="mis. ST-V"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Kategori</label>
              <select
                value={newSub.category}
                onChange={(e) => setNewSub({ ...newSub, category: e.target.value as Subject['category'] })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="Wajib">Wajib</option>
                <option value="Seni dan Budaya">Seni dan Budaya</option>
                <option value="Bahasa Inggris">Bahasa Inggris</option>
                <option value="Muatan Lokal">Muatan Lokal</option>
                <option value="Pilihan / Koding & KA">Pilihan / Koding & KA</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Alokasi Jam / Minggu</label>
              <input
                type="number"
                min={1}
                max={12}
                value={newSub.weeklyHours}
                onChange={(e) => setNewSub({ ...newSub, weeklyHours: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Guru Pengampu</label>
              <input
                type="text"
                value={newSub.teacherName}
                onChange={(e) => setNewSub({ ...newSub, teacherName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Catatan Kebijakan Sekolah</label>
              <input
                type="text"
                value={newSub.localContentNote}
                onChange={(e) => setNewSub({ ...newSub, localContentNote: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button type="submit" className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">
              <Plus className="h-4 w-4" /> Tambah Mapel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function parseBulkStudentLines(raw: string): Array<Record<string, string>> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.flatMap<Record<string, string>>((line) => {
    const cleanedLine = line.replace(/^\d+[.)]\s+/, '').trim();
    const parts = cleanedLine.includes('\t')
      ? cleanedLine.split('\t').map((p) => p.trim())
      : cleanedLine.includes(';')
        ? cleanedLine.split(';').map((p) => p.trim())
        : cleanedLine.includes(',')
          ? cleanedLine.split(',').map((p) => p.trim())
          : [cleanedLine];

    // Skip literal header row if user copied Excel header
    const firstLower = (parts[0] || '').toLowerCase();
    if (
      firstLower === 'nama' ||
      firstLower === 'nama lengkap' ||
      firstLower === 'nama peserta didik' ||
      (firstLower === 'no' && (parts[1] || '').toLowerCase().includes('nama'))
    ) {
      return [];
    }

    // If first column is a short sequence number/code (e.g. "1" or "V-A-01") and second col is Name
    if (parts.length >= 2 && (/^\d{1,2}$/.test(parts[0]) || /^[A-Za-z0-9]+-[A-Za-z0-9]+-\d+$/.test(parts[0]))) {
      const fullName = parts[1] || '';
      if (!fullName) return [];
      return [{
        internalCode: parts[0],
        fullName,
        gender: parts[2] || '',
        nis: parts[3] || '',
        nisn: parts[4] || '',
        guardianName: parts[5] || '',
        guardianContact: parts[6] || '',
      }];
    }

    const fullName = parts[0] || '';
    if (!fullName) return [];
    return [{
      fullName,
      gender: parts[1] || '',
      nis: parts[2] || '',
      nisn: parts[3] || '',
      guardianName: parts[4] || '',
      guardianContact: parts[5] || '',
    }];
  });
}

function StudentSection({
  students,
  school,
  activeYearId,
  classroomId,
  rombelName,
  yearName,
  canEdit,
  userRole,
  createdBy,
  mutateAndRefresh,
  openPreview,
}: {
  students: Student[];
  school: School;
  activeYearId: string;
  classroomId?: string;
  rombelName: string;
  yearName: string;
  canEdit: boolean;
  userRole: string;
  createdBy: string;
  mutateAndRefresh: <T>(fn: () => Promise<T>, msg?: string) => Promise<T>;
  openPreview: (p: Parameters<ReturnType<typeof useWorkspace>['openPreview']>[0]) => void;
}) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'aktif' | 'mutasi_keluar'>('aktif');
  const [showAdd, setShowAdd] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [importFeedback, setImportFeedback] = useState('');
  const [importError, setImportError] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [replaceDemoOnSave, setReplaceDemoOnSave] = useState(true);

  const emptyForm = {
    internalCode: '',
    fullName: '',
    gender: 'L' as 'L' | 'P' | '',
    nis: '',
    nisn: '',
    birthDate: '',
    entryYear: '2022',
    guardianName: '',
    guardianRelation: 'Ibu',
    guardianContact: '',
    supportNeedNote: '',
  };
  const [form, setForm] = useState(emptyForm);

  const isDemoStu = (s: Student) => /^stu_0[1-8]$/.test(s.id) || String(s.nisn || '').includes('(Demo)');
  const demoStudents = useMemo(() => students.filter(isDemoStu), [students]);

  const parsedPasteRows = useMemo(() => parseBulkStudentLines(pasteText), [pasteText]);

  const filtered = students.filter((s) => {
    const matchQ =
      s.fullName.toLowerCase().includes(search.toLowerCase()) ||
      s.internalCode.toLowerCase().includes(search.toLowerCase()) ||
      String(s.nis || '').toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' ? true : s.status === statusFilter;
    return matchQ && matchStatus;
  });

  const suggestNextCode = () => {
    const prefix = `${rombelName}-`;
    const num = students.length + 1;
    return `${prefix}${String(num).padStart(2, '0')}`;
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId('');
    setShowAdd(false);
  };

  const handleStartEdit = (stu: Student) => {
    setEditingId(stu.id);
    setForm({
      internalCode: stu.internalCode,
      fullName: stu.fullName,
      gender: stu.gender || '',
      nis: stu.nis || '',
      nisn: String(stu.nisn || '').replace(/\s*\(Demo\)$/i, ''),
      birthDate: stu.birthDate || '',
      entryYear: stu.entryYear || '2022',
      guardianName: stu.guardianName || '',
      guardianRelation: stu.guardianRelation || 'Ibu',
      guardianContact: stu.guardianContact || '',
      supportNeedNote: stu.supportNeedNote || '',
    });
    setShowAdd(true);
    setShowPaste(false);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError('');
    try {
      await mutateAndRefresh(
        () =>
          apiFetch('/api/students', {
            method: 'POST',
            body: JSON.stringify({
              ...form,
              id: editingId || undefined,
              schoolId: school?.id,
              academicYearId: activeYearId,
              classroomId,
              status: 'aktif',
              supportRestricted: Boolean(form.supportNeedNote),
            }),
          }),
        editingId ? `Data murid ${form.fullName} diperbarui` : `Data murid ${form.fullName} ditambahkan`
      );
      resetForm();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal menyimpan data murid.');
    }
  };

  const handleDeleteStudent = async (stu: Student) => {
    setImportError('');
    setImportFeedback('');
    const confirmed = window.confirm(
      isDemoStu(stu)
        ? `Hapus murid contoh "${stu.fullName}" beserta data latihan bawaannya?`
        : `Hapus data murid "${stu.fullName}" (${stu.internalCode}) secara permanen?`
    );
    if (!confirmed) return;
    try {
      await mutateAndRefresh(
        () => apiFetch(`/api/students/${stu.id}`, { method: 'DELETE' }),
        `Data murid ${stu.fullName} dihapus`
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal menghapus murid.');
    }
  };

  const handleClearDemoStudents = async () => {
    if (demoStudents.length === 0) return;
    setImportError('');
    setImportFeedback('');
    if (
      !window.confirm(
        `Bersihkan ${demoStudents.length} data murid contoh (Adinda s.d. Hendra) beserta nilai/presensi demo agar kelas V-A bersih dan siap diisi data murid nyata?`
      )
    ) {
      return;
    }
    try {
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{ ok: boolean; removedCount: number }>('/api/students/clear-demo', {
            method: 'POST',
            body: JSON.stringify({ academicYearId: activeYearId }),
          }),
        `${demoStudents.length} data murid contoh berhasil dibersihkan`
      );
      setImportFeedback(`${res.removedCount} murid contoh telah dibersihkan. Silakan tambah, tempel nama, atau impor daftar murid nyata Kelas ${rombelName}.`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membersihkan data demo.');
    }
  };

  const handleSaveBulkPaste = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError('');
    if (parsedPasteRows.length === 0) {
      setImportError('Tempel minimal satu baris nama murid terlebih dahulu.');
      return;
    }
    try {
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{
            insertedCount: number;
            clearedDemoCount?: number;
            errors: Array<{ row: number; reason: string }>;
          }>('/api/students/import', {
            method: 'POST',
            body: JSON.stringify({
              rows: parsedPasteRows,
              schoolId: school?.id,
              academicYearId: activeYearId,
              classroomId,
              replaceDemoStudents: demoStudents.length > 0 && replaceDemoOnSave,
            }),
          }),
        `${parsedPasteRows.length} data murid berhasil disimpan ke Kelas ${rombelName}`
      );
      setImportFeedback(
        `Berhasil menyimpan ${res.insertedCount} murid nyata${
          res.clearedDemoCount ? ` (dan membersihkan ${res.clearedDemoCount} murid contoh)` : ''
        }.${res.errors.length > 0 ? ` Dilewati (${res.errors.length}): ${res.errors.map((x) => `Baris ${x.row}: ${x.reason}`).join('; ')}` : ''}`
      );
      setPasteText('');
      setShowPaste(false);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal menyimpan daftar tempel murid.');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportFeedback('Membaca berkas...');
    try {
      const rows = await parseSpreadsheetFile(file);
      let replaceDemo = false;
      if (demoStudents.length > 0) {
        replaceDemo = window.confirm(
          `Ditemukan ${demoStudents.length} murid contoh (demo). Klik OK untuk membersihkan murid contoh sebelum mengimpor ${rows.length} baris baru, atau Cancel untuk tetap mempertahankan murid contoh.`
        );
      }
      const res = await mutateAndRefresh(
        () =>
          apiFetch<{
            insertedCount: number;
            clearedDemoCount?: number;
            errors: Array<{ row: number; reason: string }>;
          }>('/api/students/import', {
            method: 'POST',
            body: JSON.stringify({
              rows,
              schoolId: school?.id,
              academicYearId: activeYearId,
              classroomId,
              replaceDemoStudents: replaceDemo,
            }),
          }),
        'Impor data murid selesai'
      );
      setImportFeedback(
        `Berhasil mengimpor ${res.insertedCount} murid${
          res.clearedDemoCount ? ` & membersihkan ${res.clearedDemoCount} murid contoh` : ''
        }. ${
          res.errors.length > 0 ? `Dilewati (${res.errors.length}): ${res.errors.map((x) => `Baris ${x.row}: ${x.reason}`).join('; ')}` : ''
        }`
      );
    } catch (err) {
      setImportFeedback('');
      setImportError(err instanceof Error ? err.message : 'Gagal membaca berkas impor.');
    }
    e.target.value = '';
  };

  const handleExportList = () => {
    // Privacy rule: do NOT expose NISN or parent phone in general export!
    openPreview({
      docKind: 'Daftar_Murid',
      bookLabel: 'Buku Kerja 1 · Data Dasar',
      title: `Daftar Peserta Didik Kelas ${rombelName}`,
      subtitle: 'Ekspor Umum (Minimisasi Data: NISN & kontak pribadi disamarkan)',
      className: `Kelas V (${rombelName} · Fase C)`,
      semesterLabel: 'Semester 1 & 2 (Ganjil & Genap)',
      yearName,
      version: 'v1',
      createdBy,
      allowedFormats: ['PDF', 'DOCX', 'XLSX', 'CSV'],
      sections: [
        {
          heading: 'Daftar Murid',
          table: {
            columns: ['ID Internal', 'Nama Lengkap', 'L/P', 'NIS', 'Status'],
            rows: filtered.map((s) => [s.internalCode, s.fullName, s.gender || '-', s.nis || '-', s.status]),
          },
        },
      ],
      flatRows: filtered.map((s) => ({
        ID_Internal: s.internalCode,
        Nama_Lengkap: s.fullName,
        JK: s.gender || '-',
        NIS: s.nis || '-',
        Status: s.status,
      })),
    });
  };

  return (
    <div className="space-y-5">
      {canEdit && demoStudents.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 md:flex-row md:items-center md:justify-between dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <div className="font-bold">Masih terdapat {demoStudents.length} data murid contoh (demo) di Kelas {rombelName}</div>
              <p className="mt-0.5 text-amber-900/85 dark:text-amber-200/85">
                Anda dapat langsung menempel daftar nama dari Excel/WhatsApp, mengimpor unduhan Dapodik (.xlsx/.csv), menyunting satu per satu, atau membersihkan seluruh murid contoh sebelum mengisi murid nyata.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setShowPaste(true);
                setShowAdd(false);
              }}
              className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
            >
              <ClipboardPaste className="h-3.5 w-3.5" /> Tempel Daftar Nama
            </button>
            <button
              type="button"
              onClick={() => void handleClearDemoStudents()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" /> Bersihkan Data Demo
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, ID, atau NIS..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'aktif' | 'mutasi_keluar')}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="aktif">Murid Aktif ({students.filter((s) => s.status === 'aktif').length})</option>
              <option value="mutasi_keluar">Mutasi / Nonaktif</option>
              <option value="all">Semua Status ({students.length})</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportList}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> Pratinjau &amp; Ekspor
            </button>
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={downloadStudentImportTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                >
                  Template XLSX
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700">
                  <Upload className="h-3.5 w-3.5" /> Impor XLSX/Dapodik
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImport} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowPaste((v) => !v);
                    setShowAdd(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" /> Tempel Cepat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (showAdd) {
                      resetForm();
                    } else {
                      setEditingId('');
                      setForm({ ...emptyForm, internalCode: suggestNextCode() });
                      setShowAdd(true);
                      setShowPaste(false);
                    }
                  }}
                  className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Murid
                </button>
              </>
            )}
          </div>
        </div>

        {importFeedback && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            {importFeedback}
          </div>
        )}
        {importError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {importError}
          </div>
        )}

        {showPaste && canEdit && (
          <form
            onSubmit={handleSaveBulkPaste}
            className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                  Tempel Daftar Nama Murid Kelas {rombelName} (Dari Excel / Word / WhatsApp)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Tempel 1 nama per baris, atau salin kolom Excel dengan urutan: <span className="font-mono">Nama · L/P · NIS · NISN · Wali · No HP</span> (kolom selain Nama bersifat opsional).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaste(false)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Contoh:\n1. Ahmad Fauzi\tL\t2026001\n2. Siti Aisyah\tP\t2026002\natau cukup daftar nama per baris`}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-900"
            />
            {parsedPasteRows.length > 0 && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  Pratinjau terbaca: {parsedPasteRows.length} murid siap masuk Kelas {rombelName}
                </div>
                <div className="max-h-28 overflow-y-auto text-[11px] text-slate-600 dark:text-slate-400">
                  {parsedPasteRows.slice(0, 8).map((r, i) => (
                    <div key={i}>
                      {i + 1}. <strong>{r.fullName}</strong>
                      {r.gender ? ` (${r.gender})` : ''}
                      {r.nis ? ` · NIS ${r.nis}` : ''}
                    </div>
                  ))}
                  {parsedPasteRows.length > 8 && <div>... dan {parsedPasteRows.length - 8} murid lainnya</div>}
                </div>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {demoStudents.length > 0 ? (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={replaceDemoOnSave}
                    onChange={(e) => setReplaceDemoOnSave(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  Bersihkan {demoStudents.length} murid contoh (demo) sebelum menyimpan
                </label>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={parsedPasteRows.length === 0}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" /> Simpan {parsedPasteRows.length} Murid
              </button>
            </div>
          </form>
        )}

        {showAdd && canEdit && (
          <form
            ref={formRef}
            onSubmit={handleSaveStudent}
            className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                {editingId ? `Sunting Data Murid (${form.fullName})` : 'Tambah Peserta Didik Baru'}
              </h3>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" /> Batal
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  ID Internal *
                </label>
                <input
                  type="text"
                  required
                  placeholder={`mis. ${rombelName}-01`}
                  value={form.internalCode}
                  onChange={(e) => setForm({ ...form, internalCode: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Nama Lengkap Murid *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nama lengkap sesuai akta / Dapodik"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Jenis Kelamin
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' | '' })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                  <option value="">Tidak dicantumkan</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  NIS / NIPD (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Nomor Induk Siswa"
                  value={form.nis}
                  onChange={(e) => setForm({ ...form, nis: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  NISN (Akses Terbatas)
                </label>
                <input
                  type="text"
                  placeholder="Opsional"
                  value={form.nisn}
                  onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Tanggal Lahir (Opsional)
                </label>
                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Nama Orang Tua / Wali
                </label>
                <input
                  type="text"
                  placeholder="Nama Ibu / Ayah / Wali"
                  value={form.guardianName}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Kontak / No. HP Wali
                </label>
                <input
                  type="text"
                  placeholder="Nomor WA / Telepon"
                  value={form.guardianContact}
                  onChange={(e) => setForm({ ...form, guardianContact: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Catatan Kebutuhan Dukungan Belajar (Akses Terbatas)
                </label>
                <input
                  type="text"
                  placeholder="Catatan gaya belajar atau pendampingan khusus murid"
                  value={form.supportNeedNote}
                  onChange={(e) => setForm({ ...form, supportNeedNote: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="flex items-end justify-end gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
                >
                  Batal
                </button>
                <button type="submit" className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">
                  <Save className="h-3.5 w-3.5" /> {editingId ? 'Simpan Perubahan' : 'Simpan Murid'}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <th className="py-2.5 pr-4 font-semibold">ID Internal</th>
                <th className="py-2.5 pr-4 font-semibold">Nama Lengkap</th>
                <th className="py-2.5 pr-4 font-semibold">L/P</th>
                <th className="py-2.5 pr-4 font-semibold">NIS / NISN</th>
                <th className="py-2.5 pr-4 font-semibold">Wali Murid</th>
                {userRole !== 'pengawas' && <th className="py-2.5 pr-4 font-semibold">Catatan Dukungan (Terbatas)</th>}
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="py-8 text-center text-xs text-slate-500">
                    Belum ada data peserta didik pada filter ini. Gunakan <strong>Tempel Cepat</strong>, <strong>Impor XLSX/Dapodik</strong>, atau <strong>Tambah Murid</strong>.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const demoFlag = isDemoStu(s);
                  return (
                    <tr key={s.id} className={editingId === s.id ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''}>
                      <td className="py-3 pr-4 font-mono-tabular text-xs font-semibold whitespace-nowrap">{s.internalCode}</td>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        <span>{s.fullName}</span>
                        {demoFlag && (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            Contoh
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">{s.gender || '-'}</td>
                      <td className="py-3 pr-4 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                        {s.nis || '-'}
                        {userRole !== 'pengawas' && s.nisn ? ` / ${s.nisn}` : ''}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                        {s.guardianName || '-'} {s.guardianContact && userRole !== 'pengawas' ? `· ${s.guardianContact}` : ''}
                      </td>
                      {userRole !== 'pengawas' && (
                        <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">
                          {s.supportNeedNote || '-'}
                        </td>
                      )}
                      <td className="py-3 pr-4">
                        <DocStatusLabel status={s.status} />
                      </td>
                      {canEdit && (
                        <td className="py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(s)}
                            className="mr-1.5 inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-brand hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Sunting
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteStudent(s)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                            aria-label={`Hapus ${s.fullName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
