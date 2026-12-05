import { AlertTriangle, Archive, CheckCircle2, Clock, Lock } from 'lucide-react';
import type { DocStatus, ObligationCategory } from '../types/app';
import { obligationLabel } from '../utils/formatters';

export function DocStatusLabel({ status }: { status: DocStatus | string }) {
  if (status === 'Disahkan') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        <span>Disahkan</span>
      </span>
    );
  }
  if (
    status === 'Siap digunakan' ||
    status === 'Aktif' ||
    status === 'Divalidasi' ||
    status === 'Selesai' ||
    status === 'Layak / Disahkan'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>{status}</span>
      </span>
    );
  }
  if (status === 'Perlu revisi' || status === 'perlu_dinilai' || status === 'Perlu Perbaikan') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>{status === 'perlu_dinilai' ? 'Perlu dinilai' : status}</span>
      </span>
    );
  }
  if (status === 'Diarsipkan' || status === 'mutasi_keluar' || status === 'nonaktif') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Archive className="h-3.5 w-3.5 shrink-0" />
        <span>{status === 'mutasi_keluar' ? 'Mutasi Keluar' : status}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function ObligationText({ category }: { category: ObligationCategory }) {
  return (
    <span className="text-xs text-slate-500 dark:text-slate-400">
      Kategori: {obligationLabel(category)}
    </span>
  );
}
