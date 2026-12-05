import React from 'react';
import type { MainMenuKey } from '../context/WorkspaceContext';

interface SymbolProps {
  className?: string;
}

export function ArsakalaBrandMark({ className = 'h-9 w-9' }: SymbolProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="9" fill="#881320" stroke="#F59E0B" strokeWidth="1.5" />
      <path
        d="M11 11.5C11 10.67 11.67 10 12.5 10H19.5V29.5C17.2 28.4 14.3 28.2 11.8 29.2C11.34 29.38 11 29.02 11 28.53V11.5Z"
        fill="#FFFBEB"
      />
      <path
        d="M29 11.5C29 10.67 28.33 10 27.5 10H20.5V29.5C22.8 28.4 25.7 28.2 28.2 29.2C28.66 29.38 29 29.02 29 28.53V11.5Z"
        fill="#FFFFFF"
      />
      <path d="M20 10V29.8" stroke="#881320" strokeWidth="1.4" />
      <path d="M22.5 10V18.2L24.5 16.7L26.5 18.2V10H22.5Z" fill="#F59E0B" />
      <path d="M13.5 14.5H17.5M13.5 18H17.5M13.5 21.5H16.8" stroke="#881320" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M22.5 21.5H26.5M22.5 24.5H25.8" stroke="#1E293B" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="31.5" cy="8.5" r="2.2" fill="#FCD34D" />
    </svg>
  );
}

export function NavRealisticSymbol({
  menuKey,
  active = false,
  className = 'h-5 w-5',
}: {
  menuKey: MainMenuKey;
  active?: boolean;
  className?: string;
}) {
  const outline = active ? '#FFFFFF' : '#475569';
  const paper = active ? '#FFFBEB' : '#F8FAFC';
  const warmAccent = active ? '#FCD34D' : '#D97706';
  const tealAccent = active ? '#5EEAD4' : '#0F766E';
  const softFill = active ? 'rgba(255,255,255,0.28)' : '#E2E8F0';

  switch (menuKey) {
    case 'beranda':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M3 10.5L12 3.5L21 10.5V19.5C21 20.05 20.55 20.5 20 20.5H4C3.45 20.5 3 20.05 3 19.5V10.5Z" fill={paper} stroke={outline} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M2 10.5L12 2.8L22 10.5" stroke={warmAccent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="9.5" y="13" width="5" height="7.5" rx="0.8" fill={warmAccent} stroke={outline} strokeWidth="1.2" />
          <circle cx="12" cy="8.8" r="1.4" fill={softFill} stroke={outline} strokeWidth="1.1" />
        </svg>
      );
    case 'data_dasar':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="4" width="17" height="5" rx="1.2" fill={softFill} stroke={outline} strokeWidth="1.3" />
          <rect x="3.5" y="9.5" width="17" height="5" rx="1.2" fill={paper} stroke={outline} strokeWidth="1.3" />
          <rect x="3.5" y="15" width="17" height="5" rx="1.2" fill={softFill} stroke={outline} strokeWidth="1.3" />
          <path d="M9 6.5H15M9 12H15M9 17.5H15" stroke={warmAccent} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'administrasi_umum':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" fill={paper} stroke={outline} strokeWidth="1.4" />
          <path d="M3.5 9.2H20.5V7C20.5 5.9 19.6 5 18.5 5H5.5C4.4 5 3.5 5.9 3.5 7V9.2Z" fill={warmAccent} stroke={outline} strokeWidth="1.3" />
          <path d="M8 3.2V6.2M16 3.2V6.2" stroke={outline} strokeWidth="1.6" strokeLinecap="round" />
          <rect x="7" y="11.5" width="3.2" height="2.6" rx="0.5" fill={softFill} />
          <rect x="12.2" y="11.5" width="4.8" height="2.6" rx="0.5" fill={tealAccent} />
          <rect x="7" y="15.5" width="10" height="2.2" rx="0.5" fill={softFill} />
        </svg>
      );
    case 'kurikulum':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 5.2C4 4.26 4.76 3.5 5.7 3.5H18.5C19.33 3.5 20 4.17 20 5V18.5C20 19.33 19.33 20 18.5 20H6.2C4.98 20 4 19.02 4 17.8V5.2Z" fill={softFill} stroke={outline} strokeWidth="1.4" />
          <path d="M4 17.2C4 16.37 4.67 15.7 5.5 15.7H20V19.2C20 19.64 19.64 20 19.2 20H5.5C4.67 20 4 19.33 4 18.5V17.2Z" fill={paper} stroke={outline} strokeWidth="1.2" />
          <path d="M7.5 3.5V15.7" stroke={outline} strokeWidth="1.3" />
          <path d="M14 3.5V10.5L15.8 9.1L17.6 10.5V3.5" fill={warmAccent} stroke={outline} strokeWidth="1.1" strokeLinejoin="round" />
        </svg>
      );
    case 'pembelajaran':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="4" width="18" height="12.5" rx="1.5" fill={tealAccent} stroke={outline} strokeWidth="1.4" />
          <rect x="5" y="6" width="14" height="8.5" rx="0.6" fill={active ? '#134E4A' : '#115E59'} />
          <path d="M7.5 9.2H15.5M7.5 11.8H12.5" stroke="#ECFDF5" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M8 20L10.5 16.5H13.5L16 20" stroke={outline} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="13.5" y="13.8" width="4" height="1.5" rx="0.5" fill={warmAccent} />
        </svg>
      );
    case 'asesmen':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="4.5" width="14" height="16.5" rx="1.8" fill={paper} stroke={outline} strokeWidth="1.4" />
          <rect x="8.5" y="2.8" width="7" height="3.2" rx="1" fill={warmAccent} stroke={outline} strokeWidth="1.2" />
          <path d="M8.5 10.5L10.2 12.2L13.5 8.8" stroke={tealAccent} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.5 15.2H15.5M14.5 11H16" stroke={outline} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'wali_kelas':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="3.8" width="14.5" height="16.4" rx="1.6" fill={softFill} stroke={outline} strokeWidth="1.4" />
          <path d="M7.2 3.8V20.2" stroke={outline} strokeWidth="1.3" />
          <circle cx="13" cy="9.6" r="2.2" fill={paper} stroke={outline} strokeWidth="1.2" />
          <path d="M9.8 15.8C10.4 13.9 11.6 13.1 13 13.1C14.4 13.1 15.6 13.9 16.2 15.8" stroke={outline} strokeWidth="1.3" strokeLinecap="round" />
          <rect x="18.5" y="7" width="2" height="2.8" rx="0.4" fill={warmAccent} />
          <rect x="18.5" y="11" width="2" height="2.8" rx="0.4" fill={tealAccent} />
        </svg>
      );
    case 'kokurikuler':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3L19.5 6V11.8C19.5 16.3 16.3 19.7 12 21C7.7 19.7 4.5 16.3 4.5 11.8V6L12 3Z" fill={softFill} stroke={outline} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M12 7.2L13.4 10.1L16.6 10.5L14.2 12.7L14.8 15.9L12 14.3L9.2 15.9L9.8 12.7L7.4 10.5L10.6 10.1L12 7.2Z" fill={warmAccent} stroke={outline} strokeWidth="1.1" strokeLinejoin="round" />
        </svg>
      );
    case 'pelaporan':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 4.2C5 3.54 5.54 3 6.2 3H14.5L19 7.5V19.8C19 20.46 18.46 21 17.8 21H6.2C5.54 21 5 20.46 5 19.8V4.2Z" fill={paper} stroke={outline} strokeWidth="1.4" />
          <path d="M14.5 3V7.5H19" fill={softFill} stroke={outline} strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="8" y="13.5" width="2.2" height="4.5" rx="0.4" fill={tealAccent} />
          <rect x="11" y="11.2" width="2.2" height="6.8" rx="0.4" fill={warmAccent} />
          <rect x="14" y="14.5" width="2.2" height="3.5" rx="0.4" fill={outline} />
        </svg>
      );
    case 'dokumen':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M3.5 7.5L5.2 4.5H18.8L20.5 7.5V19C20.5 19.83 19.83 20.5 19 20.5H5C4.17 20.5 3.5 19.83 3.5 19V7.5Z" fill={softFill} stroke={outline} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M3.5 7.5H20.5" stroke={outline} strokeWidth="1.4" />
          <rect x="8.8" y="10.8" width="6.4" height="3.2" rx="0.8" fill={warmAccent} stroke={outline} strokeWidth="1.2" />
          <path d="M10.5 12.4H13.5" stroke={outline} strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'pengaturan':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill={softFill} stroke={outline} strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="4.5" fill={paper} stroke={outline} strokeWidth="1.4" />
          <circle cx="12" cy="12" r="1.8" fill={warmAccent} />
        </svg>
      );
  }
}

const BOOK_PALETTES = [
  { spine: '#1E3A8A', cover: '#2563EB', paper: '#FEF3C7', ribbon: '#D97706' }, // Buku 1 Navy
  { spine: '#0F766E', cover: '#0D9488', paper: '#ECFDF5', ribbon: '#F59E0B' }, // Buku 2 Teal
  { spine: '#9A3412', cover: '#C2410C', paper: '#FFFBEB', ribbon: '#FBBF24' }, // Buku 3 Terracotta
  { spine: '#4338CA', cover: '#4F46E5', paper: '#EEF2FF', ribbon: '#F59E0B' }, // Buku 4 Indigo
  { spine: '#065F46', cover: '#059669', paper: '#ECFDF5', ribbon: '#FBBF24' }, // Buku 5 Emerald
  { spine: '#7C2D12', cover: '#B45309', paper: '#FEF3C7', ribbon: '#1E3A8A' }, // Buku 6 Amber Wood
  { spine: '#334155', cover: '#475569', paper: '#F1F5F9', ribbon: '#D97706' }, // Buku 7 Slate Archival
];

export function BukuKerjaSymbol({ index, className = 'h-11 w-10' }: { index: number; className?: string }) {
  const palette = BOOK_PALETTES[index % BOOK_PALETTES.length]!;
  return (
    <svg viewBox="0 0 40 44" fill="none" className={className} aria-hidden="true">
      {/* Page block bottom thickness */}
      <path
        d="M7 6.5C7 4.84 8.34 3.5 10 3.5H33C34.1 3.5 35 4.4 35 5.5V36.5C35 37.6 34.1 38.5 33 38.5H10C8.34 38.5 7 37.16 7 35.5V6.5Z"
        fill={palette.cover}
      />
      {/* Hardcover spine */}
      <path
        d="M7 6.5C7 4.84 8.34 3.5 10 3.5H13.5V38.5H10C8.34 38.5 7 37.16 7 35.5V6.5Z"
        fill={palette.spine}
      />
      {/* Realistic paper stack bottom */}
      <rect x="10.5" y="34" width="23" height="3.2" rx="1.2" fill={palette.paper} />
      <line x1="12" y1="35.6" x2="32" y2="35.6" stroke="#CBD5E1" strokeWidth="0.7" />
      {/* Gold embossed cover label */}
      <rect x="17.5" y="10" width="13.5" height="9" rx="1.4" fill="#FFFBEB" fillOpacity="0.94" stroke="#F59E0B" strokeWidth="1" />
      <text
        x="24.25"
        y="16.4"
        textAnchor="middle"
        fill={palette.spine}
        fontSize="6.5"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        B{index + 1}
      </text>
      {/* Hanging ribbon bookmark */}
      <path d="M26 38.5V43L28 41.2L30 43V38.5H26Z" fill={palette.ribbon} />
    </svg>
  );
}

export function SubjectRealisticSymbol({
  subjectCode,
  subjectName,
  className = 'h-7 w-7',
}: {
  subjectCode?: string;
  subjectName?: string;
  className?: string;
}) {
  const key = `${subjectCode || ''} ${subjectName || ''}`.toLowerCase();

  if (key.includes('mat')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#EFF6FF" stroke="#BFDBFE" />
        <path d="M7 20L20 7V20H7Z" fill="#FDE68A" stroke="#B45309" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M12.5 17H17V12.5" stroke="#1E3A8A" strokeWidth="1.2" />
      </svg>
    );
  }
  if (key.includes('bind') || key.includes('indonesia')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#FEF2F2" stroke="#FECACA" />
        <rect x="7" y="6.5" width="11" height="15" rx="1.2" fill="#FFFFFF" stroke="#991B1B" strokeWidth="1.2" />
        <path d="M9.5 10.5H15.5M9.5 13.5H14.5M9.5 16.5H13" stroke="#DC2626" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M16.5 19.5L21 9.5L22.5 10.2L18 20.2L16.3 20.8L16.5 19.5Z" fill="#D97706" stroke="#78350F" strokeWidth="0.9" />
      </svg>
    );
  }
  if (key.includes('ipas') || key.includes('alam') || key.includes('sosial')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#ECFDF5" stroke="#A7F3D0" />
        <path d="M8.5 17.5C8.5 12 12.5 8 18 8C18 13.5 14 17.5 8.5 17.5Z" fill="#10B981" stroke="#065F46" strokeWidth="1.2" />
        <circle cx="17.5" cy="17.5" r="3.6" fill="#E0F2FE" stroke="#0369A1" strokeWidth="1.2" />
        <path d="M20 20L22.2 22.2" stroke="#0369A1" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (key.includes('pkn') || key.includes('pancasila')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#FFFBEB" stroke="#FDE68A" />
        <path d="M14 5.5L20.5 8V13.2C20.5 17.3 17.7 20.5 14 21.8C10.3 20.5 7.5 17.3 7.5 13.2V8L14 5.5Z" fill="#F59E0B" stroke="#78350F" strokeWidth="1.2" />
        <path d="M14 9.5L15.1 11.8L17.6 12.1L15.8 13.8L16.3 16.3L14 15.1L11.7 16.3L12.2 13.8L10.4 12.1L12.9 11.8L14 9.5Z" fill="#FFFBEB" />
      </svg>
    );
  }
  if (key.includes('seni')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#FDF2F8" stroke="#FBCFE8" />
        <path d="M14 6.5C9.8 6.5 6.8 9.4 6.8 13.2C6.8 16.8 9.6 19.5 12.8 19.5C14.1 19.5 14.6 18.6 14.3 17.7C14 16.9 14.7 16.2 15.5 16.2H17.2C19.6 16.2 21.2 14.7 21.2 12.5C21.2 9 18 6.5 14 6.5Z" fill="#FDE68A" stroke="#9D174D" strokeWidth="1.2" />
        <circle cx="10.5" cy="11.5" r="1.2" fill="#EF4444" />
        <circle cx="14" cy="9.8" r="1.2" fill="#2563EB" />
        <circle cx="17.5" cy="11.5" r="1.2" fill="#10B981" />
      </svg>
    );
  }
  if (key.includes('inggris') || key.includes('bing')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#EEF2FF" stroke="#C7D2FE" />
        <circle cx="14" cy="14" r="6.8" fill="#DBEAFE" stroke="#3730A3" strokeWidth="1.2" />
        <ellipse cx="14" cy="14" rx="3.2" ry="6.8" stroke="#3730A3" strokeWidth="1.1" />
        <path d="M7.5 14H20.5" stroke="#3730A3" strokeWidth="1.1" />
      </svg>
    );
  }
  if (key.includes('pjok') || key.includes('olahraga')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#ECFEFF" stroke="#A5F3FC" />
        <circle cx="14" cy="14.5" r="5.8" fill="#FFFFFF" stroke="#0E7490" strokeWidth="1.3" />
        <path d="M12.5 7H15.5M14 14.5L16.5 12" stroke="#0E7490" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (key.includes('pai') || key.includes('agama') || key.includes('islam')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#ECFDF5" stroke="#A7F3D0" />
        <path d="M15.8 7.6C12.3 8 9.6 10.9 9.6 14.5C9.6 18.3 12.7 21.4 16.5 21.4C18 21.4 19.4 20.9 20.5 20C18.8 20.4 16.9 19.8 15.7 18.4C14 16.4 14 13.1 15.9 11.1C16.9 10 18.2 9.4 19.5 9.4C18.4 8.2 17.1 7.6 15.8 7.6Z" fill="#059669" stroke="#065F46" strokeWidth="1" />
        <path d="M18.8 9.2L19.4 10.6L20.9 10.8L19.8 11.8L20 13.3L18.8 12.6L17.6 13.3L17.8 11.8L16.7 10.8L18.2 10.6L18.8 9.2Z" fill="#D97706" />
      </svg>
    );
  }
  if (key.includes('kod') || key.includes('ka')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#F1F5F9" stroke="#CBD5E1" />
        <rect x="9" y="9" width="10" height="10" rx="1.8" fill="#1E293B" stroke="#0F172A" strokeWidth="1.2" />
        <rect x="11.8" y="11.8" width="4.4" height="4.4" rx="0.6" fill="#38BDF8" />
        <path d="M11.5 6.5V9M16.5 6.5V9M11.5 19V21.5M16.5 19V21.5M6.5 11.5H9M6.5 16.5H9M19 11.5H21.5M19 16.5H21.5" stroke="#475569" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="24" height="24" rx="6" fill="#FFF7ED" stroke="#FED7AA" />
      <rect x="8" y="7" width="12" height="14" rx="1.5" fill="#FFFFFF" stroke="#C2410C" strokeWidth="1.2" />
      <path d="M10.5 11.5H17.5M10.5 14.5H17.5M10.5 17.5H15" stroke="#EA580C" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function OfficialStampSeal({ schoolName = 'SD Negeri Poncol 3', className = 'h-16 w-16' }: SymbolProps & { schoolName?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="28" stroke="#881320" strokeOpacity="0.38" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx="32" cy="32" r="23" stroke="#881320" strokeOpacity="0.5" strokeWidth="1.2" />
      <path d="M13 26.5H51M13 37.5H51" stroke="#881320" strokeOpacity="0.3" strokeWidth="1" />
      <text
        x="32"
        y="31.5"
        textAnchor="middle"
        fill="#881320"
        fillOpacity="0.6"
        fontSize="5.1"
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {schoolName.toUpperCase().slice(0, 18)}
      </text>
      <text
        x="32"
        y="36.2"
        textAnchor="middle"
        fill="#881320"
        fillOpacity="0.48"
        fontSize="3.8"
        fontWeight="600"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        KEC. PONCOL · MAGETAN
      </text>
    </svg>
  );
}
