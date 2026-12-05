import React, { useState } from 'react';
import { School } from 'lucide-react';

export const SCHOOL_ASSETS = {
  PEMDA_CREST: '/assets/aistudio/logo_pemda_magetan.png',
  EMBLEM_CREST: '/assets/aistudio/LOGO_SDN_PONCOL_3_444dbfd5.png',
  SCHOOL_COURTYARD: '/src/assets/images/gedung_sdn_poncol3_1796294274130.jpg',
  TEACHER_PORTRAIT: '/src/assets/images/profil_guru_nurwanto_1796295482544.jpg',
  TEACHER_DESK: '/src/assets/images/meja_administrasi_guru_1796294275021.jpg',
  CONCRETE_MEDIA_KIT: '/src/assets/images/media_belajar_konkret_1796294275986.jpg',
} as const;

interface SchoolAssetImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SchoolAssetImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'SD Negeri Poncol 3',
}: SchoolAssetImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 dark:from-slate-800 dark:to-slate-900 dark:text-slate-300 ${className}`}
      >
        <School className="h-6 w-6 opacity-70" />
        <span className="mt-1 px-2 text-center text-[10px] font-semibold tracking-tight">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
