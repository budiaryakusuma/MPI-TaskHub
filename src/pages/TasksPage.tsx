import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Filter,
  Paperclip,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSemester } from '../contexts/SemesterContext';
import { TaskFormModal } from '../components/TaskFormModal';
import type { MataKuliah, Tugas } from '../types/database';
import {
  formatIndonesianDate,
  formatIndonesianDateTime,
  getDeadlineStatus,
} from '../utils/date';

type SortMode = 'deadline_asc' | 'deadline_desc' | 'newest';
type DeadlineFilter = 'all' | 'upcoming' | 'urgent' | 'overdue';

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    selectedSemester,
    activeSemester,
    loading: semesterLoading,
    error: semesterError,
  } = useSemester();
  const targetSemester = selectedSemester || activeSemester;

  const [courses, setCourses] = useState<MataKuliah[]>([]);
  const [tasks, setTasks] = useState<Tugas[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMk, setSelectedMk] = useState(searchParams.get('mk') || '');
  const [sortMode, setSortMode] = useState<SortMode>('deadline_asc');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all');

  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const mkParam = searchParams.get('mk') || '';
    setSelectedMk(mkParam);
  }, [searchParams]);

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
    const [mkRes, tugasRes] = await Promise.all([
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
          lampiran(id_lampiran)
        `
        )
        .eq('mata_kuliah.id_semester', targetSemester.id_semester),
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
      console.error('Gagal memuat daftar tugas:', tugasRes.error);
      errors.push(`Tugas: ${tugasRes.error.message}`);
      setTasks([]);
    } else {
      setTasks((tugasRes.data as Tugas[]) || []);
    }

    if (errors.length > 0) {
      setDataError(errors.join(' | '));
    }
    setLoading(false);
  }, [targetSemester]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCourseChange = (mkId: string) => {
    setSelectedMk(mkId);
    if (mkId) {
      setSearchParams({ mk: mkId });
    } else {
      setSearchParams({});
    }
  };

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = tasks.filter((t) => {
      if (selectedMk && t.id_mk !== selectedMk) return false;
      if (q) {
        const match =
          t.judul_tugas.toLowerCase().includes(q) ||
          t.deskripsi.toLowerCase().includes(q) ||
          (t.mata_kuliah?.nama_mk || '').toLowerCase().includes(q);
        if (!match) return false;
      }

      const st = getDeadlineStatus(t.deadline);
      if (deadlineFilter === 'upcoming' && st.urgency === 'overdue') return false;
      if (deadlineFilter === 'urgent' && st.urgency !== 'urgent' && st.urgency !== 'soon')
        return false;
      if (deadlineFilter === 'overdue' && st.urgency !== 'overdue') return false;

      return true;
    });

    return filtered.sort((a, b) => {
      if (sortMode === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortMode === 'deadline_desc') {
        return new Date(b.deadline).getTime() - new Date(a.deadline).getTime();
      }
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });
  }, [tasks, selectedMk, searchQuery, sortMode, deadlineFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">Daftar Informasi Tugas</h1>
          <p className="mt-1 text-sm text-slate-600">
            Menampilkan seluruh informasi tugas pada{' '}
            <strong>{targetSemester?.nama_semester || 'semester aktif'}</strong>.
          </p>
        </div>

        <button
          type="button"
          disabled={courses.length === 0}
          onClick={() => setModalOpen(true)}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          Tambah Tugas
        </button>
      </div>

      {(semesterError || dataError) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{semesterError || dataError}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="card-surface grid gap-3 p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul tugas, instruksi, atau mata kuliah..."
            className="input-field pl-10"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={selectedMk}
            onChange={(e) => handleCourseChange(e.target.value)}
            className="input-field"
            aria-label="Filter mata kuliah"
          >
            <option value="">Semua Mata Kuliah</option>
            {courses.map((mk) => (
              <option key={mk.id_mk} value={mk.id_mk}>
                {mk.nama_mk}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilter)}
            className="input-field"
            aria-label="Filter status deadline"
          >
            <option value="all">Semua Status</option>
            <option value="upcoming">Akan Datang</option>
            <option value="urgent">Mendekati</option>
            <option value="overdue">Terlambat</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <div className="relative">
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="input-field pl-9"
              aria-label="Urutkan tugas"
            >
              <option value="deadline_asc">Deadline Terdekat</option>
              <option value="deadline_desc">Deadline Terjauh</option>
              <option value="newest">Tugas Terbaru</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tasks List */}
      {semesterLoading || loading ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          Memuat daftar informasi tugas...
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          {courses.length === 0
            ? 'Belum ada mata kuliah pada semester ini. Admin perlu menambahkan mata kuliah terlebih dahulu.'
            : 'Tidak ada informasi tugas yang sesuai dengan filter saat ini.'}
        </div>
      ) : (
        <div className="grid gap-4">
          {visibleTasks.map((task) => {
            const status = getDeadlineStatus(task.deadline);
            const attachmentCount = task.lampiran?.length || 0;

            return (
              <Link
                key={task.id_tugas}
                to={`/tugas/${task.id_tugas}`}
                className="card-surface group block p-5 transition hover:border-sky-300 hover:shadow-card-hover"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-navy-800 ring-1 ring-sky-200">
                        <BookOpen className="h-3.5 w-3.5 text-sky-700" />
                        {task.mata_kuliah?.kode_mk ? `[${task.mata_kuliah.kode_mk}] ` : ''}
                        {task.mata_kuliah?.nama_mk}
                      </span>
                      {attachmentCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          <Paperclip className="h-3 w-3" />
                          {attachmentCount} Lampiran
                        </span>
                      )}
                    </div>

                    <h2 className="font-display text-lg font-bold text-navy-900 group-hover:text-navy-700">
                      {task.judul_tugas}
                    </h2>

                    {task.deskripsi && (
                      <p className="line-clamp-2 text-sm text-slate-600">{task.deskripsi}</p>
                    )}
                  </div>

                  <span
                    className={`shrink-0 self-start rounded-full border px-3 py-1 text-xs font-semibold ${status.badgeClass}`}
                  >
                    {status.label}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    Diberikan: {formatIndonesianDate(task.tanggal_diberikan)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-navy-800">
                    Deadline: {formatIndonesianDateTime(task.deadline, task.punya_jam_deadline)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    Pembuat: {task.pembuat?.nama || 'Pengguna'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <TaskFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        courses={courses}
        defaultCourseId={selectedMk}
        onSaved={fetchData}
      />
    </div>
  );
}
