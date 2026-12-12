import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CalendarRange,
  ClipboardList,
  FileCog,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSemester } from '../contexts/SemesterContext';
import { supabase } from '../lib/supabase';
import { formatIndonesianDateTime, getDeadlineStatus } from '../utils/date';
import type { RiwayatPerubahan, Tugas } from '../types/database';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const mainNavItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/mata-kuliah', label: 'Mata Kuliah', icon: BookOpen },
  { to: '/tugas', label: 'Daftar Tugas', icon: ClipboardList },
  { to: '/riwayat', label: 'Riwayat Perubahan', icon: History },
  { to: '/profil', label: 'Profil', icon: UserCircle2 },
];

const adminNavItems: NavItem[] = [
  { to: '/admin/pengguna', label: 'Pengguna', icon: UserCheck },
  { to: '/admin/semester', label: 'Pengaturan Semester', icon: CalendarRange },
  { to: '/admin/mata-kuliah', label: 'Pengaturan Mata Kuliah', icon: BookOpen },
  { to: '/admin/tugas', label: 'Pengelolaan Tugas', icon: FileCog },
  { to: '/admin/audit-log', label: 'Audit Log', icon: ShieldCheck },
];

export function Layout() {
  const { profile, signOut } = useAuth();
  const {
    semesters,
    activeSemester,
    selectedSemester,
    selectedSemesterId,
    setSelectedSemesterId,
    error: semesterError,
    refreshSemesters,
  } = useSemester();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [urgentTasks, setUrgentTasks] = useState<Tugas[]>([]);
  const [recentUpdates, setRecentUpdates] = useState<RiwayatPerubahan[]>([]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const client = supabase;
    if (!client || !activeSemester) return;

    const loadNotifications = async () => {
      const { data: tasksData } = await client
        .from('tugas')
        .select('*, mata_kuliah!inner(id_mk, nama_mk, kode_mk, id_semester)')
        .eq('mata_kuliah.id_semester', activeSemester.id_semester)
        .gte('deadline', new Date().toISOString())
        .order('deadline', { ascending: true })
        .limit(4);

      if (tasksData) {
        setUrgentTasks(tasksData as Tugas[]);
      }

      const { data: logsData } = await client
        .from('riwayat_perubahan')
        .select('*')
        .order('waktu_perubahan', { ascending: false })
        .limit(3);

      if (logsData) {
        setRecentUpdates(logsData as RiwayatPerubahan[]);
      }
    };

    loadNotifications();
  }, [activeSemester, location.pathname]);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const notifCount = urgentTasks.filter((t) => {
    const status = getDeadlineStatus(t.deadline);
    return status.urgency === 'urgent' || status.urgency === 'soon';
  }).length;

  const isViewingArchive =
    Boolean(selectedSemester && activeSemester && selectedSemester.id_semester !== activeSemester.id_semester);

  const renderSidebarLinks = () => (
    <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5">
      <div>
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-sky-300/80">
          Menu Utama
        </p>
        <nav className="mt-2 space-y-1">
          {mainNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-sky-500/20 text-white ring-1 ring-sky-400/30'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {profile?.role === 'admin' && (
        <div>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-sky-300/80">
            Menu Khusus Admin
          </p>
          <nav className="mt-2 space-y-1">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-sky-500/20 text-white ring-1 ring-sky-400/30'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy-900 text-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-base font-bold tracking-tight text-white">
              MPI TaskHub
            </p>
            <p className="truncate text-[11px] text-sky-200/80">MPI 3-E • Info Tugas</p>
          </div>
        </div>

        {renderSidebarLinks()}

        <div className="border-t border-white/10 p-3">
          <div className="mb-2 rounded-lg bg-white/5 px-3 py-2">
            <p className="truncate text-xs font-semibold text-white">{profile?.nama}</p>
            <p className="truncate text-[11px] text-sky-200/80">
              {profile?.role === 'admin' ? 'Administrator' : `NIM ${profile?.nim || '-'}`}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-navy-900 text-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-base font-bold">MPI TaskHub</p>
                  <p className="text-[11px] text-sky-200/80">Kelas MPI 3-E</p>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renderSidebarLinks()}

            <div className="border-t border-white/10 p-3">
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-500/15 px-3 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-500/25 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Keluar Akun
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col pb-16 lg:pl-64 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
                aria-label="Buka navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link to="/dashboard" className="flex items-center gap-2 lg:hidden">
                <span className="font-display text-base font-bold text-navy-900">MPI TaskHub</span>
              </Link>

              {/* Semester Selector (Active & Archive) */}
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-xs font-medium text-slate-500">Semester:</span>
                <select
                  value={selectedSemesterId}
                  onChange={(e) => setSelectedSemesterId(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-navy-900 focus:border-navy-600 focus:outline-none"
                  aria-label="Pilih semester"
                >
                  {semesters.length === 0 ? (
                    <option value="">Belum ada semester</option>
                  ) : (
                    semesters.map((s) => (
                      <option key={s.id_semester} value={s.id_semester}>
                        {s.nama_semester} {s.status_aktif ? '(Aktif)' : '(Arsip)'}
                      </option>
                    ))
                  )}
                </select>
                {activeSemester && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-navy-800 ring-1 ring-sky-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Aktif: {activeSemester.nama_semester}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-navy-900"
                  aria-label="Notifikasi tugas"
                >
                  <Bell className="h-5 w-5" />
                  {notifCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {notifCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <h3 className="font-display text-sm font-bold text-navy-900">
                        Notifikasi &amp; Pembaruan
                      </h3>
                      <span className="text-[11px] font-medium text-slate-500">
                        {activeSemester?.nama_semester || 'Semester'}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Deadline Terdekat
                      </p>
                      {urgentTasks.length === 0 ? (
                        <p className="text-xs text-slate-500">Tidak ada deadline mendatang.</p>
                      ) : (
                        urgentTasks.slice(0, 3).map((t) => {
                          const st = getDeadlineStatus(t.deadline);
                          return (
                            <Link
                              key={t.id_tugas}
                              to={`/tugas/${t.id_tugas}`}
                              className="block rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 transition hover:border-sky-200 hover:bg-sky-50/60"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="line-clamp-1 text-xs font-semibold text-navy-900">
                                  {t.judul_tugas}
                                </p>
                                <span
                                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badgeClass}`}
                                >
                                  {st.label}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {t.mata_kuliah?.nama_mk}
                              </p>
                            </Link>
                          );
                        })
                      )}

                      <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Aktivitas Terbaru
                      </p>
                      {recentUpdates.length === 0 ? (
                        <p className="text-xs text-slate-500">Belum ada aktivitas tercatat.</p>
                      ) : (
                        recentUpdates.map((log) => (
                          <div key={log.id_riwayat} className="text-xs text-slate-600">
                            <span className="font-semibold text-navy-900">{log.nama_pengguna}</span>{' '}
                            • {log.jenis_aktivitas.toLowerCase()} pada{' '}
                            <span className="font-medium">{log.nama_tugas}</span>
                            <p className="text-[10px] text-slate-400">
                              {formatIndonesianDateTime(log.waktu_perubahan)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Profile Chip */}
              <Link
                to="/profil"
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 transition hover:border-sky-300 hover:bg-sky-50/50"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                  {profile?.nama?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="max-w-[140px] truncate text-xs font-semibold text-navy-900">
                    {profile?.nama}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500">
                    {profile?.role === 'admin' ? 'Admin' : 'Mahasiswa MPI 3-E'}
                  </p>
                </div>
              </Link>
            </div>
          </div>

          {/* Mobile Semester Strip */}
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/90 px-4 py-2 sm:hidden">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <CalendarClock className="h-3.5 w-3.5 text-navy-700" />
              <span>Semester:</span>
            </div>
            <select
              value={selectedSemesterId}
              onChange={(e) => setSelectedSemesterId(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-navy-900"
              aria-label="Pilih semester mobile"
            >
              {semesters.length === 0 ? (
                <option value="">Belum ada semester</option>
              ) : (
                semesters.map((s) => (
                  <option key={s.id_semester} value={s.id_semester}>
                    {s.nama_semester} {s.status_aktif ? '(Aktif)' : '(Arsip)'}
                  </option>
                ))
              )}
            </select>
          </div>
        </header>

        {/* Semester Error Banner */}
        {semesterError && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span>{semesterError}</span>
              <button
                type="button"
                onClick={() => refreshSemesters()}
                className="rounded-md border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {/* Archive Semester Banner */}
        {isViewingArchive && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span>
                Anda sedang melihat <strong>Arsip {selectedSemester?.nama_semester}</strong>. Data
                semester lama tetap tersimpan dengan aman.
              </span>
              {activeSemester && (
                <button
                  onClick={() => setSelectedSemesterId(activeSemester.id_semester)}
                  className="font-semibold text-navy-800 underline hover:text-navy-950"
                >
                  Kembali ke {activeSemester.nama_semester} (Aktif)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main View */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation (Android friendly) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        {mainNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition ${
                  isActive ? 'text-navy-800' : 'text-slate-500 hover:text-navy-700'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span className="truncate px-1">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
