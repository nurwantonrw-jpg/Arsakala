import type { ObligationCategory, UserRole } from '../types/app';

export function formatDateId(isoDate?: string | null): string {
  if (!isoDate) return '-';
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  return `${d}-${m}-${y}`;
}

export function formatDateTimeId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

export function buildExportFilename(params: {
  yearName: string;
  docKind: string;
  subjectName?: string;
  version?: string;
}): string {
  const safe = (v: string) =>
    v
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const yr = safe(params.yearName.replace('/', '-'));
  const kind = safe(params.docKind);
  const mapel = safe(params.subjectName || 'Umum');
  const ver = safe(params.version || 'v1');
  return `${yr}_KelasV_${kind}_${mapel}_${dd}-${mm}-${yyyy}_${ver}`;
}

export function obligationLabel(cat: ObligationCategory): string {
  switch (cat) {
    case 'regulasi_nasional':
      return 'Berdasarkan regulasi nasional (perlu verifikasi JDIH)';
    case 'kebijakan_daerah_sekolah':
      return 'Ditetapkan pemerintah daerah / satuan pendidikan';
    case 'alat_bantu_direkomendasikan':
      return 'Alat bantu profesional yang direkomendasikan';
  }
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'guru_wali':
      return 'Guru / Wali Kelas V';
    case 'kepala_sekolah':
      return 'Kepala Sekolah';
    case 'admin_sekolah':
      return 'Admin Sekolah';
    case 'pengawas':
      return 'Pengawas (Akses Terbatas)';
  }
}

export const MEASURABLE_VERBS = [
  'mengidentifikasi',
  'menjelaskan',
  'membandingkan',
  'mengurutkan',
  'menghitung',
  'menyelesaikan',
  'membuktikan',
  'menganalisis',
  'menyimpulkan',
  'membuat',
  'merancang',
  'menyajikan',
  'mempraktikkan',
  'menulis',
  'membaca',
  'mengelompokkan',
  'mengukur',
  'menerapkan',
  'menunjukkan',
  'mendemonstrasikan',
];

export function evaluateTpQuality(statement: string, cpStatement?: string): {
  hasMeasurableVerb: boolean;
  foundVerb: string;
  singleFocusOk: boolean;
  lengthOk: boolean;
  cpConnected: boolean;
} {
  const lower = statement.toLowerCase();
  const foundVerb = MEASURABLE_VERBS.find((v) => lower.includes(v)) || '';
  const andCount = (lower.match(/\bdan\b/g) || []).length;
  return {
    hasMeasurableVerb: Boolean(foundVerb),
    foundVerb,
    singleFocusOk: andCount <= 1,
    lengthOk: statement.trim().length >= 25,
    cpConnected: Boolean(cpStatement && cpStatement.trim().length > 0),
  };
}
