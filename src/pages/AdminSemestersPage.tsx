import { useState } from 'react';
import {
  AlertCircle,
  Archive,
  CalendarRange,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSemester } from '../contexts/SemesterContext';
import type { Semester } from '../types/database';
import { formatIndonesianDateTime } from '../utils/date';

export function AdminSemestersPage() {
  const { semesters, refreshSemesters } = useSemester();

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setSuccess(null);

    const clean = newName.trim();
    if (clean.length < 2) {
      setError('Nama semester minimal 2 karakter.');
      return;
    }

    setBusy(true);
    const { error: err } = await supabase
      .from('semester')
      .insert({ nama_semester: clean, status_aktif: semesters.length === 0 });
    setBusy(false);

    if (err) {
      setError(err.message);
      return;
    }

    setNewName('');
    setSuccess(`Semester "${clean}" berhasil ditambahkan.`);
    await refreshSemesters();
  };

  const handleSaveEdit = async (id: string) => {
    if (!supabase) return;
    setError(null);
    setSuccess(null);

    const clean = editingName.trim();
    if (clean.length < 2) {
      setError('Nama semester minimal 2 karakter.');
      return;
    }

    setBusy(true);
    const { error: err } = await supabase
      .from('semester')
      .update({ nama_semester: clean })
      .eq('id_semester', id);
    setBusy(false);

    if (err) {
      setError(err.message);
      return;
    }

    setEditingId(null);
    setSuccess('Nama semester berhasil diperbarui.');
    await refreshSemesters();
  };

  const handleSetActive = async (sem: Semester) => {
    if (!supabase || sem.status_aktif) return;
    setError(null);
    setSuccess(null);

    setBusy(true);
    const { error: err } = await supabase.rpc('set_active_semester', {
      p_id_semester: sem.id_semester,
    });
    setBusy(false);

    if (err) {
      setError(err.message);
      return;
    }

    setSuccess(
      `"${sem.nama_semester}" kini menjadi Semester Aktif. Semester sebelumnya otomatis menjadi arsip dan seluruh datanya tetap tersimpan.`
    );
    await refreshSemesters();
  };

  const handleDelete = async (sem: Semester) => {
    if (!supabase) return;
    if (sem.status_aktif) {
      setError('Semester yang sedang aktif tidak dapat dihapus. Aktifkan semester lain terlebih dahulu.');
      return;
    }
    if (!window.confirm(`Hapus semester "${sem.nama_semester}"? Hanya semester kosong yang dapat dihapus.`))
      return;

    setError(null);
    setSuccess(null);
    const { error: err } = await supabase
      .from('semester')
      .delete()
      .eq('id_semester', sem.id_semester);

    if (err) {
      setError(
        err.message.includes('foreign key') || err.code === '23503'
          ? 'Semester ini tidak dapat dihapus karena sudah memiliki mata kuliah dan data tugas arsip.'
          : err.message
      );
      return;
    }

    setSuccess(`Semester "${sem.nama_semester}" dihapus.`);
    await refreshSemesters();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Pengaturan Semester</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola keberlanjutan semester dari Semester 3 dan seterusnya. Hanya satu semester yang
          aktif pada satu waktu; semester lama tetap tersimpan sebagai arsip.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleAdd} className="card-surface flex flex-col gap-3 p-5 sm:flex-row">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nama semester baru (contoh: Semester 4)"
          className="input-field flex-1"
          required
        />
        <button type="submit" disabled={busy} className="btn-primary shrink-0">
          <Plus className="h-4 w-4" />
          Tambah Semester
        </button>
      </form>

      <div className="grid gap-4">
        {semesters.map((sem) => (
          <div
            key={sem.id_semester}
            className={`card-surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center ${
              sem.status_aktif ? 'border-sky-300 ring-1 ring-sky-200' : ''
            }`}
          >
            <div className="space-y-1">
              {editingId === sem.id_semester ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    className="input-field max-w-xs py-1.5"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSaveEdit(sem.id_semester)}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  <CalendarRange className="h-5 w-5 text-navy-800" />
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    {sem.nama_semester}
                  </h2>
                  {sem.status_aktif ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      Aktif
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      <Archive className="h-3 w-3" /> Arsip
                    </span>
                  )}
                </div>
              )}
              <p className="text-xs text-slate-500">
                Dibuat pada {formatIndonesianDateTime(sem.created_at)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!sem.status_aktif && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSetActive(sem)}
                  className="btn-primary px-3.5 py-2 text-xs"
                >
                  Jadikan Aktif
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingId(sem.id_semester);
                  setEditingName(sem.nama_semester);
                }}
                className="btn-secondary px-3 py-2 text-xs"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Ubah Nama
              </button>
              {!sem.status_aktif && (
                <button
                  type="button"
                  onClick={() => handleDelete(sem)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
