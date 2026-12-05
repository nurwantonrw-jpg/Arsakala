/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PreviewExportModal } from './components/PreviewExportModal';
import { DashboardView } from './modules/DashboardView';
import { DataDasarView } from './modules/DataDasarView';
import { AdministrasiUmumView } from './modules/AdministrasiUmumView';
import { KurikulumView } from './modules/KurikulumView';
import { PembelajaranView } from './modules/PembelajaranView';
import { AsesmenView } from './modules/AsesmenView';
import { WaliKelasView } from './modules/WaliKelasView';
import { KokurikulerView } from './modules/KokurikulerView';
import { PelaporanView } from './modules/PelaporanView';
import { DokumenView } from './modules/DokumenView';
import { PengaturanView } from './modules/PengaturanView';

function MainRouter() {
  const { user, authChecked, workspace, loadingWorkspace, activeMenu } = useWorkspace();

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        Memuat status sesi aplikasi...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (loadingWorkspace && !workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        Memuat data administrasi Kelas V...
      </div>
    );
  }

  const renderActiveView = () => {
    switch (activeMenu) {
      case 'beranda':
        return <DashboardView />;
      case 'data_dasar':
        return <DataDasarView />;
      case 'administrasi_umum':
        return <AdministrasiUmumView />;
      case 'kurikulum':
        return <KurikulumView />;
      case 'pembelajaran':
        return <PembelajaranView />;
      case 'asesmen':
        return <AsesmenView />;
      case 'wali_kelas':
        return <WaliKelasView />;
      case 'kokurikuler':
        return <KokurikulerView />;
      case 'pelaporan':
        return <PelaporanView />;
      case 'dokumen':
        return <DokumenView />;
      case 'pengaturan':
        return <PengaturanView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <AppShell>
      {renderActiveView()}
      <PreviewExportModal />
    </AppShell>
  );
}

export default function App() {
  return (
    <WorkspaceProvider>
      <MainRouter />
      <OfflineIndicator />
    </WorkspaceProvider>
  );
}
