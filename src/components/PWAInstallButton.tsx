import React, { useState } from 'react';
import { CheckCircle2, Download, Laptop, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'header' | 'panel' }> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Sudah Berjalan sebagai Aplikasi Mandiri
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-xs whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5" />
        Pasang Aplikasi
      </button>
    );
  }

  if (isIOS || variant === 'panel') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'panel'
              ? 'btn-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap'
              : 'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap'
          }
        >
          <Download className="h-3.5 w-3.5" />
          {isIOS ? 'Pasang di iPhone/iPad' : 'Panduan Pasang Aplikasi'}
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                  Pasang ARSAKALA sebagai Aplikasi Mandiri
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Tutup panduan"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {isIOS ? (
                <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                    <Smartphone className="h-4 w-4 text-brand" /> Pengguna Safari (iPhone / iPad):
                  </p>
                  <ol className="list-decimal space-y-1 pl-5">
                    <li>Ketuk ikon <strong>Bagikan (Share)</strong> pada bilah Safari.</li>
                    <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                    <li>Ketuk <strong>Tambah</strong>; ARSAKALA akan muncul sebagai aplikasi tersendiri.</li>
                  </ol>
                </div>
              ) : (
                <div className="mt-3 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                    <Laptop className="h-4 w-4 text-brand" /> Di Chrome / Edge (Windows, Mac, Chromebook, Android):
                  </p>
                  <ol className="list-decimal space-y-1 pl-5">
                    <li>
                      Buka tautan aplikasi di tab browser langsung (bukan di dalam pratinjau bingkai kecil).
                    </li>
                    <li>
                      Klik tombol <strong>Pasang Aplikasi</strong> di sebelah kanan bilah alamat browser (atau buka menu{' '}
                      <strong>⋮ → Simpan dan bagikan → Pasang ARSAKALA</strong>).
                    </li>
                    <li>
                      Aplikasi akan terpasang di Desktop / Start Menu / Layar HP dan berjalan di jendela tersendiri.
                    </li>
                  </ol>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      Mode Luring — Antarmuka tersimpan aktif; sambungkan jaringan untuk menyimpan data ke server.
    </div>
  );
};
