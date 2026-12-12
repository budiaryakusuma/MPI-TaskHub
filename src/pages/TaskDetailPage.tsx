import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  Edit3,
  History,
  Paperclip,
  Trash2,
  User,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { AttachmentSection } from '../components/AttachmentSection';
import { TaskFormModal } from '../components/TaskFormModal';
import type { MataKuliah, RiwayatPerubahan, Tugas } from '../types/database';
import {
  formatIndonesianDate,
  formatIndonesianDateTime,
  getDeadlineStatus,
} from '../utils/date';

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [task, setTask] = useState<Tugas | null>(null);
  const [coursesInSemester, setCoursesInSemester] = useState<MataKuliah[]>([]);
  const [history, setHistory] = useState<RiwayatPerubahan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!supabase || !id) return;
    setLoading(true);
    setError(null);

    const { data, error: taskErr } = await supabase
      .from('tugas')
      .select(
        `
        *,
        mata_kuliah(id_mk, kode_mk, nama_mk, id_semester, semester(*)),
        pembuat:pengguna!tugas_id_pembuat_fkey(id_pengguna, nama, nim, role),
        pembaru_terakhir:pengguna!tugas_id_pembaru_terakhir_fkey(id_pengguna, nama, nim, role),
        lampiran(*, pengunggah:pengguna(id_pengguna, nama, nim, role))
      `
      )
      .eq('id_tugas', id)
      .maybeSingle();

    if (taskErr) {
      setError(taskErr.message);
      setLoading(false);
      return;
    }

    if (!data) {
      setTask(null);
      setLoading(false);
      return;
    }

    const loadedTask = data as Tugas;
    setTask(loadedTask);

    const semesterId = loadedTask.mata_kuliah?.id_semester;
    const [mkRes, logRes] = await Promise.all([
      semesterId
        ? supabase
            .from('mata_kuliah')
            .select('*')
            .eq('id_semester', semesterId)
            .order('nama_mk', { ascending: true })
        : Promise.resolve({ data: [] }),
      supabase
        .from('riwayat_perubahan')
        .select('*')
        .eq('id_tugas', id)
        .order('waktu_perubahan', { ascending: false }),
    ]);

    if (mkRes.data) setCoursesInSemester(mkRes.data as MataKuliah[]);
    if (logRes.data) setHistory(logRes.data as RiwayatPerubahan[]);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleDeleteTask = async () => {
    if (!supabase || !task || profile?.role !== 'admin') return;
    if (
      !window.confirm(
        `Hapus permanen informasi tugas "${task.judul_tugas}"? Catatan penghapusan tetap tersimpan di Audit Log.`
      )
    ) {
      return;
    }

    setDeleting(true);
    const paths = (task.lampiran || []).map((l) => l.lokasi_file);

    const { error: deleteErr } = await supabase.from('tugas').delete().eq('id_tugas', task.id_tugas);
    if (deleteErr) {
      setDeleting(false);
      setError(deleteErr.message);
      return;
    }

    if (paths.length > 0) {
      await supabase.storage.from('lampiran-tugas').remove(paths);
    }

    navigate('/tugas', { replace: true });
  };

  if (loading) {
    return (
      <div className="card-surface p-10 text-center text-sm text-slate-500">
        Memuat detail informasi tugas...
      </div>
    );
  }

  if (!task) {
    return (
      <div className="card-surface p-10 text-center">
        <p className="text-sm font-medium text-slate-600">
          Informasi tugas tidak ditemukan atau telah dihapus.
        </p>
        <Link to="/tugas" className="btn-primary mt-4">
          Kembali ke Daftar Tugas
        </Link>
      </div>
    );
  }

  const status = getDeadlineStatus(task.deadline);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/tugas"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-navy-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Tugas
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <a href="#riwayat-tugas" className="btn-secondary">
            <History className="h-4 w-4" />
            Lihat Riwayat Perubahan
          </a>
          <button type="button" onClick={() => setEditOpen(true)} className="btn-primary">
            <Edit3 className="h-4 w-4" />
            Edit Informasi
          </button>
          {profile?.role === 'admin' && (
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteTask}
              className="btn-danger"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? 'Menghapus...' : 'Hapus Tugas'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Detail Card */}
      <article className="card-surface overflow-hidden">
        <div className="border-b border-slate-200 bg-gradient-to-r from-navy-900 to-navy-800 p-6 text-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-sky-200">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3 py-1 font-semibold text-sky-100 ring-1 ring-sky-400/30">
                  <BookOpen className="h-3.5 w-3.5" />
                  {task.mata_kuliah?.kode_mk ? `[${task.mata_kuliah.kode_mk}] ` : ''}
                  {task.mata_kuliah?.nama_mk}
                </span>
                {task.mata_kuliah?.semester && (
                  <span className="rounded-full bg-white/10 px-2.5 py-1 font-medium">
                    {task.mata_kuliah.semester.nama_semester}
                  </span>
                )}
              </div>
              <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                {task.judul_tugas}
              </h1>
            </div>

            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold ${status.badgeClass}`}
            >
              {status.label}
            </span>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {/* Metadata Grid */}
          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Calendar className="h-3.5 w-3.5" /> Tanggal Diberikan
              </p>
              <p className="mt-1 text-sm font-semibold text-navy-900">
                {formatIndonesianDate(task.tanggal_diberikan)}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5" /> Deadline
              </p>
              <p className="mt-1 text-sm font-semibold text-navy-900">
                {formatIndonesianDateTime(task.deadline, task.punya_jam_deadline)}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <User className="h-3.5 w-3.5" /> Pembuat Informasi
              </p>
              <p className="mt-1 text-sm font-semibold text-navy-900">
                {task.pembuat?.nama || 'Pengguna'}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <History className="h-3.5 w-3.5" /> Terakhir Diperbarui
              </p>
              <p className="mt-1 text-sm font-semibold text-navy-900">
                {formatIndonesianDateTime(task.updated_at)}
              </p>
              {task.pembaru_terakhir && (
                <p className="text-[11px] text-slate-500">Oleh {task.pembaru_terakhir.nama}</p>
              )}
            </div>
          </div>

          {/* Instruksi Lengkap */}
          <div>
            <h2 className="font-display text-base font-bold text-navy-900">
              Instruksi &amp; Deskripsi Tugas
            </h2>
            <div className="mt-2.5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700">
              {task.deskripsi || 'Tidak ada instruksi tambahan.'}
            </div>
          </div>

          {/* Lampiran */}
          <div>
            <div className="mb-2.5 flex items-center gap-2">
              <Paperclip className="h-4 w-4 text-navy-800" />
              <h2 className="font-display text-base font-bold text-navy-900">
                Lampiran Materi &amp; Referensi ({task.lampiran?.length || 0})
              </h2>
            </div>
            <AttachmentSection
              taskId={task.id_tugas}
              attachments={task.lampiran || []}
              onUpdated={loadDetail}
            />
          </div>
        </div>
      </article>

      {/* Riwayat Perubahan Terkait */}
      <section id="riwayat-tugas" className="card-surface p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-navy-800" />
            <h2 className="font-display text-lg font-bold text-navy-900">
              Riwayat Perubahan Tugas Ini
            </h2>
          </div>
          <Link to="/riwayat" className="text-xs font-semibold text-sky-700 hover:underline">
            Buka Seluruh Audit Log
          </Link>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada riwayat perubahan tercatat.</p>
        ) : (
          <div className="space-y-3">
            {history.map((item) => (
              <div
                key={item.id_riwayat}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-navy-800 px-2.5 py-0.5 text-xs font-semibold text-white">
                      {item.jenis_aktivitas}
                    </span>
                    <span className="font-semibold text-navy-900">{item.nama_pengguna}</span>
                    <span className="text-xs text-slate-500">({item.identitas_pengguna})</span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {formatIndonesianDateTime(item.waktu_perubahan)}
                  </span>
                </div>

                <div className="mt-2.5 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <p className="font-semibold text-slate-500">{item.nama_field} Sebelumnya:</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">
                      {item.nilai_sebelumnya || '-'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-2.5">
                    <p className="font-semibold text-navy-800">{item.nama_field} Terbaru:</p>
                    <p className="mt-1 whitespace-pre-wrap text-navy-950">
                      {item.nilai_sesudahnya || '-'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <TaskFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        courses={coursesInSemester}
        initialTask={task}
        onSaved={loadDetail}
      />
    </div>
  );
}
