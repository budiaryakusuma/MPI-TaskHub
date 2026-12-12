import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSemester } from '../contexts/SemesterContext';
import { TaskFormModal } from '../components/TaskFormModal';
import type { MataKuliah, Tugas } from '../types/database';
import { formatIndonesianDateTime, getDeadlineStatus } from '../utils/date';

export function AdminTasksPage() {
  const { semesters, activeSemester, error: semesterError } = useSemester();

  const [semesterId, setSemesterId] = useState('');
  const [courses, setCourses] = useState<MataKuliah[]>([]);
  const [tasks, setTasks] = useState<Tugas[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Tugas | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fallback = activeSemester || semesters[0];
    if (fallback && !semesterId) {
      setSemesterId(fallback.id_semester);
    }
  }, [activeSemester, semesters, semesterId]);

  const loadData = useCallback(async () => {
    if (!supabase || !semesterId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const [mkRes, tugasRes] = await Promise.all([
      supabase
        .from('mata_kuliah')
        .select('*')
        .eq('id_semester', semesterId)
        .order('nama_mk', { ascending: true }),
      supabase
        .from('tugas')
        .select(
          `
          *,
          mata_kuliah!inner(id_mk, kode_mk, nama_mk, id_semester),
          pembuat:pengguna!tugas_id_pembuat_fkey(id_pengguna, nama, nim, role),
          lampiran(*, pengunggah:pengguna(id_pengguna, nama, nim, role))
        `
        )
        .eq('mata_kuliah.id_semester', semesterId)
        .order('deadline', { ascending: true }),
    ]);

    const errors: string[] = [];
    if (mkRes.error) {
      errors.push(`Mata kuliah: ${mkRes.error.message}`);
      setCourses([]);
    } else {
      setCourses((mkRes.data as MataKuliah[]) || []);
    }

    if (tugasRes.error) {
      errors.push(`Tugas: ${tugasRes.error.message}`);
      setTasks([]);
    } else {
      setTasks((tugasRes.data as Tugas[]) || []);
    }

    if (errors.length > 0) setError(errors.join(' | '));
    setLoading(false);
  }, [semesterId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDelete = async (task: Tugas) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Hapus informasi tugas "${task.judul_tugas}" beserta seluruh lampirannya? Aksi ini dicatat permanen di Audit Log.`
      )
    ) {
      return;
    }

    setError(null);
    const paths = (task.lampiran || []).map((l) => l.lokasi_file);

    const { error: err } = await supabase.from('tugas').delete().eq('id_tugas', task.id_tugas);
    if (err) {
      setError(err.message);
      return;
    }

    if (paths.length > 0) {
      await supabase.storage.from('lampiran-tugas').remove(paths);
    }
    await loadData();
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.judul_tugas.toLowerCase().includes(q) ||
        (t.mata_kuliah?.nama_mk || '').toLowerCase().includes(q)
    );
  }, [tasks, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">Pengelolaan Tugas (Admin)</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola informasi tugas, lampiran, atau hapus tugas yang tidak valid atau duplikat.
          </p>
        </div>

        <button
          type="button"
          disabled={courses.length === 0}
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          Tambah Tugas
        </button>
      </div>

      {(semesterError || error) && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {semesterError || error}
        </div>
      )}

      <div className="card-surface grid gap-3 p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-8">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul tugas atau mata kuliah..."
            className="input-field pl-10"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={semesterId}
            onChange={(e) => setSemesterId(e.target.value)}
            className="input-field"
            aria-label="Pilih semester pengelolaan tugas"
          >
            {semesters.map((s) => (
              <option key={s.id_semester} value={s.id_semester}>
                {s.nama_semester} {s.status_aktif ? '(Aktif)' : '(Arsip)'}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Judul Tugas</th>
                <th className="px-5 py-3.5">Mata Kuliah</th>
                <th className="px-5 py-3.5">Deadline</th>
                <th className="px-5 py-3.5">Lampiran</th>
                <th className="px-5 py-3.5 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    Memuat tugas...
                  </td>
                </tr>
              ) : filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    Tidak ada tugas pada semester ini.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((t) => {
                  const st = getDeadlineStatus(t.deadline);
                  return (
                    <tr key={t.id_tugas} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-navy-900">{t.judul_tugas}</p>
                        <p className="text-xs text-slate-500">
                          Pembuat: {t.pembuat?.nama || 'Pengguna'}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                        {t.mata_kuliah?.nama_mk}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-xs text-slate-700">
                          {formatIndonesianDateTime(t.deadline, t.punya_jam_deadline)}
                        </p>
                        <span
                          className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badgeClass}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {t.lampiran?.length || 0} file
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/tugas/${t.id_tugas}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(t);
                              setModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-navy-800 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <TaskFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        courses={courses}
        initialTask={editingTask}
        onSaved={loadData}
      />
    </div>
  );
}
