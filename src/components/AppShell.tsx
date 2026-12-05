import React, { useMemo, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  CheckCircle2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
} from 'lucide-react';
import { useWorkspace, type MainMenuKey } from '../context/WorkspaceContext';
import { roleLabel } from '../utils/formatters';
import { ArsakalaBrandMark, NavRealisticSymbol } from './RealisticIcons';
import { PWAInstallButton } from './PWAInstallButton';
import { SCHOOL_ASSETS, SchoolAssetImage } from './SchoolAssetImage';

interface NavItem {
  key: MainMenuKey;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'beranda', label: 'Beranda' },
  { key: 'data_dasar', label: 'Data Dasar' },
  { key: 'administrasi_umum', label: 'Administrasi Umum' },
  { key: 'kurikulum', label: 'Kurikulum' },
  { key: 'pembelajaran', label: 'Pembelajaran' },
  { key: 'asesmen', label: 'Asesmen' },
  { key: 'wali_kelas', label: 'Wali Kelas' },
  { key: 'kokurikuler', label: 'Kokurikuler' },
  { key: 'pelaporan', label: 'Pelaporan' },
  { key: 'dokumen', label: 'Dokumen' },
  { key: 'pengaturan', label: 'Pengaturan' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    workspace,
    activeMenu,
    setNavigation,
    activeYearId,
    setActiveYearId,
    activeSemester,
    setActiveSemester,
    saveFeedback,
    darkMode,
    toggleDarkMode,
    logout,
  } = useWorkspace();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const activeSchool = workspace?.schools[0];
  const activeClass = workspace?.classrooms[0];
  const canEdit = user?.role === 'guru_wali' || user?.role === 'admin_sekolah';

  const pendingFollowUps = useMemo(() => {
    if (!workspace) return [];
    const items: Array<{ label: string; menu: MainMenuKey; sub?: string }> = [];
    const unverifiedCp = workspace.curriculumRefs.filter((c) => c.docType === 'CP' && !c.isVerified).length;
    if (unverifiedCp > 0) {
      items.push({ label: `${unverifiedCp} CP Fase C perlu verifikasi sumber resmi`, menu: 'kurikulum', sub: 'cp' });
    }
    const needGrade = workspace.assessments.filter((a) => a.stageStatus === 'perlu_dinilai').length;
    if (needGrade > 0) {
      items.push({ label: `${needGrade} asesmen menunggu input nilai`, menu: 'asesmen', sub: 'nilai' });
    }
    const promesWarnings = workspace.semesterPlans.filter((p) => Boolean(p.calendarImpactWarning)).length;
    if (promesWarnings > 0) {
      items.push({ label: `${promesWarnings} baris Promes terdampak perubahan kalender`, menu: 'kurikulum', sub: 'promes' });
    }
    const draftReports = workspace.reportDescriptions.filter((r) => !r.teacherApproved).length;
    if (draftReports > 0) {
      items.push({ label: `${draftReports} deskripsi rapor menunggu persetujuan guru`, menu: 'pelaporan', sub: 'rapor' });
    }
    return items;
  }, [workspace]);

  const handleNav = (key: MainMenuKey) => {
    setNavigation(key);
    setMobileOpen(false);
  };

  const schoolName = activeSchool?.name || 'SD Negeri Poncol 3';

  return (
    <div className="flex min-h-screen bg-[#F6F5F0] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={`no-print hidden border-r border-slate-200 bg-white transition-all duration-150 lg:flex lg:flex-col dark:border-slate-800 dark:bg-slate-900 ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        } shrink-0`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-3.5 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            {collapsed ? (
              <ArsakalaBrandMark className="h-9 w-9 shrink-0 shadow-xs" />
            ) : (
              <div className="flex shrink-0 items-center -space-x-1.5">
                <div className="h-9 w-9 overflow-hidden rounded-lg border border-amber-300/80 bg-white p-0.5 shadow-xs">
                  <SchoolAssetImage
                    src={SCHOOL_ASSETS.EMBLEM_CREST}
                    alt={`Lambang ${schoolName}`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <ArsakalaBrandMark className="h-7 w-7 rounded-md shadow-xs ring-2 ring-white dark:ring-slate-900" />
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold tracking-tight text-brand">
                  ARSAKALA
                </div>
                <div className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {schoolName} · Kelas V
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label={collapsed ? 'Perluas menu samping' : 'Ciutkan menu samping'}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3" aria-label="Menu Utama">
          {NAV_ITEMS.map((item) => {
            const active = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'btn-brand shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <NavRealisticSymbol menuKey={item.key} active={active} className="h-5 w-5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="flex items-center gap-2.5 border-t border-slate-200 p-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-slate-300 bg-slate-100 shadow-xs dark:border-slate-700">
              <SchoolAssetImage
                src={SCHOOL_ASSETS.TEACHER_PORTRAIT}
                alt={user?.fullName || 'Wali Kelas V'}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="min-w-0">
              <div className="truncate font-semibold text-slate-800 dark:text-slate-200">
                {user?.fullName}
              </div>
              <div className="mt-0.5 truncate">{user ? roleLabel(user.role) : ''}</div>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-white dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex shrink-0 items-center -space-x-1.5">
                  <div className="h-8 w-8 overflow-hidden rounded-lg border border-amber-300/80 bg-white p-0.5">
                    <SchoolAssetImage
                      src={SCHOOL_ASSETS.EMBLEM_CREST}
                      alt={`Lambang ${schoolName}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <ArsakalaBrandMark className="h-6 w-6 rounded-md ring-2 ring-white dark:ring-slate-900" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-brand">ARSAKALA</div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{schoolName}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {NAV_ITEMS.map((item) => {
                const active = activeMenu === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(item.key)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                      active
                        ? 'btn-brand'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <NavRealisticSymbol menuKey={item.key} active={active} className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs lg:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-display font-bold tracking-tight text-brand whitespace-nowrap">
                  ARSAKALA
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                  {schoolName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">Kelas {activeClass?.rombelName || 'V-A'} (Fase C)</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Academic Year & Semester Filter + Quick Rollover */}
            <div className="hidden items-center gap-1.5 md:flex">
              <select
                aria-label="Tahun Ajaran Aktif"
                value={activeYearId}
                onChange={(e) => setActiveYearId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {workspace?.academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id}>
                    TA {ay.name} {ay.isActive ? '(Aktif)' : '(Arsip)'}
                  </option>
                ))}
              </select>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => setNavigation('data_dasar', 'tahun')}
                  title="Buat atau kelola administrasi tahun ajaran baru"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  <CalendarPlus className="h-3.5 w-3.5 text-brand" /> Tahun Baru
                </button>
              )}

              <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveSemester(1)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    activeSemester === 1
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Sem 1
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSemester(2)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    activeSemester === 2
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Sem 2
                </button>
              </div>
            </div>

            {saveFeedback.state !== 'idle' && (
              <span
                className={`hidden items-center gap-1 text-xs font-medium sm:inline-flex ${
                  saveFeedback.state === 'error'
                    ? 'text-red-600 dark:text-red-400'
                    : saveFeedback.state === 'saving'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {saveFeedback.message}
              </span>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Pengingat tindak lanjut"
              >
                <Bell className="h-4 w-4" />
                {pendingFollowUps.length > 0 && (
                  <span className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-600 text-[9px] font-bold text-white">
                    {pendingFollowUps.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Perlu Ditindaklanjuti ({pendingFollowUps.length})
                  </div>
                  {pendingFollowUps.length === 0 ? (
                    <p className="text-xs text-slate-500">Semua item prioritas sudah tertangani.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {pendingFollowUps.map((p, i) => (
                        <li key={i}>
                          <button
                            type="button"
                            onClick={() => {
                              setNavigation(p.menu, p.sub || '');
                              setNotifOpen(false);
                            }}
                            className="w-full rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            {p.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={toggleDarkMode}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" /> Keluar
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
