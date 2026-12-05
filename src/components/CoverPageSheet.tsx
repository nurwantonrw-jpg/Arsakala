import { formatTeacherNipOnly, splitCoverTitle, type CoverMetadata } from '../utils/coverRenderer';

interface CoverPageSheetProps {
  meta: CoverMetadata;
  paperSize: 'A4' | 'F4';
  orientation: 'portrait' | 'landscape';
}

export function CoverPageSheet({ meta, paperSize, orientation }: CoverPageSheetProps) {
  const { mainTitle, parenthetical } = splitCoverTitle(meta.title);
  const cleanNip = formatTeacherNipOnly(meta.teacherNip);
  const isLandscape = orientation === 'landscape';

  const maxWidth = isLandscape ? '960px' : paperSize === 'F4' ? '740px' : '720px';
  const aspectRatio =
    paperSize === 'F4'
      ? isLandscape
        ? '330 / 215'
        : '215 / 330'
      : isLandscape
        ? '297 / 210'
        : '210 / 297';

  return (
    <div
      className="cover-page-sheet paper-sheet relative mx-auto overflow-hidden bg-white text-[#0b355e] ring-1 ring-stone-300/90 select-text"
      style={{
        maxWidth,
        aspectRatio,
        width: '100%',
      }}
    >
      {/* Top-Left Geometric Corner Triangles */}
      <svg
        viewBox="0 0 220 350"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 h-[36%] w-[18%]"
        aria-hidden="true"
      >
        <polygon points="0,210 135,85 82,320" fill="#e5ded6" />
        <polygon points="0,0 82,0 135,88 0,225" fill="#f7941d" />
        <polygon points="80,0 218,0 135,88" fill="#0b4a8b" />
        <polygon points="0,222 83,322 0,348" fill="#0b4a8b" />
      </svg>

      {/* Top-Right Geometric Accent */}
      <svg
        viewBox="0 0 180 180"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 right-0 h-[18%] w-[16%]"
        aria-hidden="true"
      >
        <polygon points="10,0 76,0 74,20" fill="#e5ded6" />
        <polygon points="74,0 105,0 74,20" fill="#f7941d" />
        <polygon points="74,20 105,0 180,0 180,175" fill="#0b4a8b" />
      </svg>

      {/* Bottom-Right Geometric Corner Triangles */}
      <svg
        viewBox="0 0 260 450"
        preserveAspectRatio="none"
        className="pointer-events-none absolute right-0 bottom-0 h-[46%] w-[22%]"
        aria-hidden="true"
      >
        <polygon points="195,88 260,65 260,185" fill="#0b4a8b" />
        <polygon points="195,88 260,185 155,342" fill="#e5ded6" />
        <polygon points="260,185 260,450 158,450 155,342" fill="#f7941d" />
        <polygon points="155,342 162,450 42,450" fill="#0b4a8b" />
      </svg>

      {/* Content Layer */}
      <div className="relative z-10 flex h-full flex-col justify-between px-[8%] py-[5.5%]">
        {/* Top-Center: Minimalist Open-Book + Graduation Cap Emblem & School Name (No SD/Pemda Logo) */}
        <div className="flex flex-col items-center text-center">
          <svg
            viewBox="0 0 80 54"
            className="h-9 w-14 sm:h-11 sm:w-16"
            aria-hidden="true"
          >
            <path d="M38 40 Q21 36 7 25 L9 31 Q23 42 38 44 Z" fill="#f7941d" />
            <path d="M38 34 Q24 31 12 22 L14 27 Q26 35 38 37 Z" fill="#f7941d" />
            <path d="M42 40 Q59 36 73 25 L71 31 Q57 42 42 44 Z" fill="#0b4a8b" />
            <path d="M42 34 Q56 31 68 22 L66 27 Q54 35 42 37 Z" fill="#0b4a8b" />
            <polygon points="40,4 62,13 40,22 18,13" fill="#0b355e" />
            <path d="M29 19 L51 19 L50 27 Q40 31 30 27 Z" fill="#0b355e" />
            <line x1="58" y1="15" x2="58" y2="26" stroke="#f7941d" strokeWidth="2.2" />
            <circle cx="58" cy="28" r="2.2" fill="#f7941d" />
          </svg>
          <div className="mt-1 text-xs font-bold tracking-[0.06em] text-[#0b355e] uppercase sm:text-sm">
            {meta.schoolName.toUpperCase()}
          </div>
        </div>

        {/* Center Hero: Title, Subject, Academic Scope & Minimal Books-Clock Graphic */}
        <div className="my-auto flex flex-col items-center text-center">
          {meta.bookLabel && (
            <div className="mb-1.5 text-[11px] font-bold tracking-[0.14em] text-[#b45309] uppercase sm:text-xs">
              {meta.bookLabel}
            </div>
          )}
          <h1
            className={`max-w-[78%] font-display font-extrabold leading-[1.12] tracking-tight text-[#0b355e] uppercase text-balance ${
              mainTitle.length > 34
                ? 'text-xl sm:text-2xl'
                : isLandscape
                  ? 'text-2xl sm:text-4xl'
                  : 'text-2xl sm:text-3xl'
            }`}
          >
            {mainTitle}
          </h1>
          {parenthetical && (
            <div className="mt-0.5 font-display text-2xl font-extrabold leading-tight tracking-tight text-[#0b355e] uppercase sm:text-3xl">
              {parenthetical}
            </div>
          )}
          {meta.subjectName && (
            <div className="mt-3 text-xs font-bold tracking-[0.08em] text-[#0b355e] uppercase sm:text-sm">
              {meta.subjectName.toUpperCase()}
            </div>
          )}
          <div className="mt-1.5 text-[11px] font-semibold text-slate-600 sm:text-xs">
            {meta.className} · {meta.semesterLabel} · Tahun Ajaran {meta.yearName}
          </div>

          {/* Clean Orange Books & Desk Clock Vector Motif */}
          <svg
            viewBox="0 0 380 155"
            className={`${isLandscape ? 'mt-4 h-28 sm:h-36' : 'mt-7 h-32 sm:h-44'} w-auto max-w-[72%]`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="coverShadow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0f172a" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="orangeBookA" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#fdba74" />
                <stop offset="45%" stopColor="#f7941d" />
                <stop offset="100%" stopColor="#ea580c" />
              </linearGradient>
              <linearGradient id="clockBezel" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fb923c" />
                <stop offset="55%" stopColor="#ea580c" />
                <stop offset="100%" stopColor="#9a3412" />
              </linearGradient>
            </defs>

            <ellipse cx="190" cy="134" rx="165" ry="16" fill="url(#coverShadow)" />

            {/* Alarm Clock */}
            <g transform="translate(262, 72)">
              <line x1="-24" y1="34" x2="-33" y2="49" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
              <line x1="24" y1="34" x2="33" y2="49" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
              <path d="M-43,-28 A14,14 0 0,1 -20,-43 Z" fill="#c2410c" />
              <path d="M20,-43 A14,14 0 0,1 43,-28 Z" fill="#c2410c" />
              <path d="M-15,-42 A15,15 0 0,1 15,-42" fill="none" stroke="#64748b" strokeWidth="3.5" />
              <circle cx="0" cy="0" r="45" fill="url(#clockBezel)" />
              <circle cx="0" cy="0" r="35" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
              <line x1="0" y1="-31" x2="0" y2="-26" stroke="#334155" strokeWidth="2.2" />
              <line x1="31" y1="0" x2="26" y2="0" stroke="#334155" strokeWidth="2.2" />
              <line x1="0" y1="31" x2="0" y2="26" stroke="#334155" strokeWidth="2.2" />
              <line x1="-31" y1="0" x2="-26" y2="0" stroke="#334155" strokeWidth="2.2" />
              <line x1="0" y1="2" x2="-4" y2="-21" stroke="#0b355e" strokeWidth="4" strokeLinecap="round" />
              <line x1="-2" y1="0" x2="22" y2="0" stroke="#0b355e" strokeWidth="3" strokeLinecap="round" />
              <circle cx="0" cy="0" r="4" fill="#f7941d" />
            </g>

            {/* Bottom Book */}
            <g transform="translate(152, 106)">
              <rect x="-98" y="10" width="192" height="12" rx="4" fill="#d96b0b" />
              <rect x="-92" y="-12" width="182" height="24" rx="3" fill="#f1f5f9" />
              <line x1="-86" y1="-6" x2="82" y2="-6" stroke="#cbd5e1" strokeWidth="1" />
              <line x1="-86" y1="0" x2="82" y2="0" stroke="#cbd5e1" strokeWidth="1" />
              <line x1="-86" y1="6" x2="82" y2="6" stroke="#cbd5e1" strokeWidth="1" />
              <rect x="-100" y="-23" width="194" height="13" rx="4" fill="url(#orangeBookA)" />
              <rect x="36" y="-23" width="16" height="13" fill="#ffffff" />
              <rect x="36" y="10" width="16" height="12" fill="#ffffff" />
            </g>

            {/* Top Book */}
            <g transform="translate(144, 68)">
              <rect x="-94" y="10" width="186" height="11" rx="4" fill="#c25708" />
              <rect x="-88" y="-11" width="176" height="23" rx="3" fill="#f8fafc" />
              <line x1="-82" y1="-5" x2="80" y2="-5" stroke="#cbd5e1" strokeWidth="1" />
              <line x1="-82" y1="0" x2="80" y2="0" stroke="#cbd5e1" strokeWidth="1" />
              <line x1="-82" y1="5" x2="80" y2="5" stroke="#cbd5e1" strokeWidth="1" />
              <rect x="-96" y="-22" width="188" height="13" rx="4" fill="url(#orangeBookA)" />
              <rect x="28" y="-22" width="15" height="13" fill="#ffffff" />
              <rect x="28" y="10" width="15" height="11" fill="#ffffff" />
            </g>
          </svg>
        </div>

        {/* Bottom-Left: Orange Circle + 3 Vertical Navy Lines + Disusun oleh & Identity */}
        <div className="flex flex-col items-start text-left">
          <svg viewBox="0 0 90 92" className="mb-1.5 h-12 w-12 sm:h-14 sm:w-14" aria-hidden="true">
            <circle cx="42" cy="36" r="28" fill="#f7941d" />
            <line x1="28" y1="24" x2="28" y2="88" stroke="#0b355e" strokeWidth="2.8" />
            <line x1="42" y1="39" x2="42" y2="88" stroke="#0b355e" strokeWidth="2.8" />
            <line x1="60" y1="56" x2="60" y2="88" stroke="#0b355e" strokeWidth="2.8" />
          </svg>
          <div className="text-[11px] font-medium text-[#0b355e] sm:text-xs">Disusun oleh:</div>
          <div className="mt-0.5 text-sm font-bold text-[#0b355e] sm:text-base">{meta.teacherName}</div>
          <div className="text-xs font-bold text-[#0b355e] sm:text-sm">{meta.teacherRoleLabel}</div>
          {cleanNip && (
            <div className="mt-0.5 text-[11px] font-medium text-slate-700 font-mono-tabular">
              NIP. {cleanNip}
            </div>
          )}
          <div className="mt-1 text-[10.5px] font-medium text-slate-600 sm:text-[11px]">
            {meta.className} · {meta.semesterLabel} · TA {meta.yearName}
          </div>
          <div className="text-[10.5px] font-medium text-slate-600 sm:text-[11px]">{meta.schoolName}</div>
        </div>
      </div>
    </div>
  );
}
