import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Clock,
  History,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useSemester } from '../contexts/SemesterContext';
import { TaskFormModal } from '../components/TaskFormModal';
import type { MataKuliah, RiwayatPerubahan, Tugas } from '../types/database';
import { formatIndonesianDateTime, getDeadlineStatus } from '../utils/date';

export function DashboardPage() {
  const { profile } = useAuth();
  const {
    activeSemester,
    selectedSemester,
    loading: semesterLoading,
    error: semesterError,
  } = useSemester();

  const targetSemester = selectedSemester || activeSemester;

  const [courses, setCourses] = useState<MataKuliah[]>([]);
  const [tasks, setTasks] = useState<Tugas[]>([]);
  const [recentLogs, setRecentLogs] = useState<RiwayatPerubahan[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const fetchData = useCallback(async () => {
    if (!supabase || !targetSemester) {
      setCourses([]);
      setTasks([]);
      setDataError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setDataError(null);

    const [mkRes, tugasRes, logRes] = await Promise.all([
      supabase
        .from('mata_kuliah')
        .select('*')
        .eq('id_semester', targetSemester.id_semester)
        .order('nama_mk', { ascending: true }),
      supabase
        .from('tugas')
        .select(
          `
          *,
          mata_kuliah!inner(id_mk, kode_mk, nama_mk, id_semester),
          pembuat:pengguna!tugas_id_pembuat_fkey(id_pengguna, nama, nim, role),
          pembaru_terakhir:pengguna!tugas_id_pembaru_terakhir_fkey(id_pengguna, nama, nim, role)
        `
        )
        .eq('mata_kuliah.id_semester', targetSemester.id_semester)
        .order('deadline', { ascending: true }),
      supabase
        .from('riwayat_perubahan')
        .select('*')
        .order('waktu_perubahan', { ascending: false })
        .limit(8),
    ]);

    const errors: string[] = [];
    if (mkRes.error) {
      console.error('Gagal memuat mata kuliah:', mkRes.error);
      errors.push(`Mata kuliah: ${mkRes.error.message}`);
      setCourses([]);
    } else {
      setCourses((mkRes.data as MataKuliah[]) || []);
    }

    if (tugasRes.error) {
      console.error('Gagal memuat tugas:', tugasRes.error);
      errors.push(`Tugas: ${tugasRes.error.message}`);
      setTasks([]);
    } else {
      setTasks((tugasRes.data as Tugas[]) || []);
    }

    if (logRes.error) {
      console.error('Gagal memuat riwayat:', logRes.error);
      errors.push(`Riwayat: ${logRes.error.message}`);
      setRecentLogs([]);
    } else {
      setRecentLogs((logRes.data as RiwayatPerubahan[]) || []);
    }

    if (errors.length > 0) {
      setDataError(errors.join(' | '));
    }

    setLoading(false);
  }, [targetSemester]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.judul_tugas.toLowerCase().includes(q) ||
        (t.mata_kuliah?.nama_mk || '').toLowerCase().includes(q) ||
        (t.mata_kuliah?.kode_mk || '').toLowerCase().includes(q)
    );
  }, [tasks, searchQuery]);

  const stats = useMemo(() => {
    const now = new Date();
    const upcoming = tasks.filter((t) => new Date(t.deadline).getTime() >= now.getTime());
    const approaching = upcoming.filter((t) => {
      const diffHours = (new Date(t.deadline).getTime() - now.getTime()) / 3600000;
      return diffHours <= 72;
    });
    const sevenDaysAgo = now.getTime() - 7 * 86400000;
    const recentUpdatesCount = recentLogs.filter(
      (l) => new Date(l.waktu_perubahan).getTime() >= sevenDaysAgo
    ).length;

    return {
      totalTasks: tasks.length,
      upcomingCount: upcoming.length,
      approachingCount: approaching.length,
      recentUpdatesCount,
    };
  }, [tasks, recentLogs]);

  const nearestDeadlines = useMemo(() => {
    const upcoming = filteredTasks.filter(
      (t) => getDeadlineStatus(t.deadline).urgency !== 'overdue'
    );
    const overdue = filteredTasks.filter(
      (t) => getDeadlineStatus(t.deadline).urgency === 'overdue'
    );
    return [...upcoming, ...overdue.slice(-2)].slice(0, 6);
  }, [filteredTasks]);

  const latestUpdatedTasks = useMemo(() => {
    return [...filteredTasks]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 5);
  }, [filteredTasks]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-navy-900 via-navy-800 to-navy-700 p-6 text-white shadow-card sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-sky-400/30">
            <Sparkles className="h-3.5 w-3.5" />
            {semesterLoading
              ? 'Memuat semester...'
              : semesterError
                ? 'Gagal memuat semester'
                : targetSemester
                  ? `${targetSemester.nama_semester} (${targetSemester.status_aktif ? 'Aktif' : 'Arsip'})`
                  : 'Belum Ada Semester'}
          </span>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight">
            Selamat Datang, {profile?.nama}
          </h1>
          <p className="mt-1 text-sm text-sky-100/90">
            Pusat informasi tugas kelas MPI 3-E — pantau instruksi, deadline, dan materi kuliah
            secara terorganisasi.
          </p>
        </div>

        <button
          type="button"
          disabled={courses.length === 0}
          onClick={() => setModalOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 shadow transition hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          Tambah Informasi Tugas
        </button>
      </div>

      {dataError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal mengambil data dashboard dari Supabase: {dataError}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="card-surface p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tugas berdasarkan judul tugas atau mata kuliah..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {/* Stat Cards (No completion stats!) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Info Tugas
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
              <ClipboardList className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-navy-900">{stats.totalTasks}</p>
          <p className="mt-1 text-xs text-slate-500">
            Pada {targetSemester?.nama_semester || 'semester aktif'}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Deadline Akan Datang
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <CalendarClock className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-navy-900">
            {stats.upcomingCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Masih dalam rentang waktu pengerjaan</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Mendekati Deadline
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-navy-900">
            {stats.approachingCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Batas waktu &le; 3 hari ke depan</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pembaruan Terbaru
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <History className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-navy-900">
            {stats.recentUpdatesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Aktivitas tercatat 7 hari terakhir</p>
        </div>
      </div>

      {/* Main Grid: Nearest Deadlines & Recent Updates */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Deadline Terdekat */}
        <section className="card-surface p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-navy-800" />
              <h2 className="font-display text-lg font-bold text-navy-900">Deadline Terdekat</h2>
            </div>
            <Link
              to="/tugas"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900"
            >
              Semua Tugas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat informasi deadline...</p>
          ) : nearestDeadlines.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
              {courses.length === 0
                ? 'Admin belum menambahkan mata kuliah pada semester ini.'
                : 'Belum ada informasi tugas yang cocok dengan pencarian.'}
            </div>
          ) : (
            <div className="space-y-3">
              {nearestDeadlines.map((task) => {
                const status = getDeadlineStatus(task.deadline);
                return (
                  <Link
                    key={task.id_tugas}
                    to={`/tugas/${task.id_tugas}`}
                    className="block rounded-xl border border-slate-200 bg-white p-4 transition hover:border-sky-300 hover:bg-sky-50/30 hover:shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700">
                          <BookOpen className="h-3.5 w-3.5" />
                          {task.mata_kuliah?.nama_mk}
                        </span>
                        <h3 className="mt-1 truncate font-display text-sm font-bold text-navy-900">
                          {task.judul_tugas}
                        </h3>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.badgeClass}`}
                      >
                        {status.label}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Deadline: {formatIndonesianDateTime(task.deadline, task.punya_jam_deadline)}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Informasi Terbaru */}
        <section className="card-surface p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-navy-800" />
              <h2 className="font-display text-lg font-bold text-navy-900">Informasi Terbaru</h2>
            </div>
            <Link
              to="/riwayat"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900"
            >
              Audit Log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {recentLogs.length === 0 && latestUpdatedTasks.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Belum ada pembaruan informasi terbaru.
              </p>
            ) : recentLogs.length > 0 ? (
              recentLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id_riwayat}
                  className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-navy-100 px-2 py-0.5 text-[11px] font-semibold text-navy-800">
                      {log.jenis_aktivitas}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatIndonesianDateTime(log.waktu_perubahan)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-navy-900">{log.nama_tugas}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Oleh <span className="font-semibold">{log.nama_pengguna}</span> (
                    {log.identitas_pengguna})
                  </p>
                  {log.id_tugas && (
                    <Link
                      to={`/tugas/${log.id_tugas}`}
                      className="mt-2 inline-block text-xs font-semibold text-sky-700 hover:underline"
                    >
                      Lihat detail tugas &rarr;
                    </Link>
                  )}
                </div>
              ))
            ) : (
              latestUpdatedTasks.map((t) => (
                <Link
                  key={t.id_tugas}
                  to={`/tugas/${t.id_tugas}`}
                  className="block rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
                >
                  <p className="text-sm font-semibold text-navy-900">{t.judul_tugas}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Pembaruan terakhir oleh {t.pembaru_terakhir?.nama || t.pembuat?.nama || '-'}
                  </p>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>

      <TaskFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        courses={courses}
        onSaved={fetchData}
      />
    </div>
  );
}
