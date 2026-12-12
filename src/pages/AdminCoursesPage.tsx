import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BookOpen, CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSemester } from '../contexts/SemesterContext';
import type { MataKuliah } from '../types/database';

export function AdminCoursesPage() {
  const { semesters, activeSemester } = useSemester();

  const [filterSemesterId, setFilterSemesterId] = useState('');
  const [courses, setCourses] = useState<MataKuliah[]>([]);
  const [loading, setLoading] = useState(true);

  const [kodeMk, setKodeMk] = useState('');
  const [namaMk, setNamaMk] = useState('');
  const [formSemesterId, setFormSemesterId] = useState('');
  const [editingCourse, setEditingCourse] = useState<MataKuliah | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (activeSemester && !filterSemesterId) {
      setFilterSemesterId(activeSemester.id_semester);
    }
    if (activeSemester && !formSemesterId) {
      setFormSemesterId(activeSemester.id_semester);
    }
  }, [activeSemester, filterSemesterId, formSemesterId]);

  const loadCourses = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    let query = supabase
      .from('mata_kuliah')
      .select('*, semester(*)')
      .order('nama_mk', { ascending: true });

    if (filterSemesterId) {
      query = query.eq('id_semester', filterSemesterId);
    }

    const { data, error: err } = await query;
    if (err) setError(err.message);
    if (data) setCourses(data as MataKuliah[]);
    setLoading(false);
  }, [filterSemesterId]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const resetForm = () => {
    setEditingCourse(null);
    setKodeMk('');
    setNamaMk('');
    setFormSemesterId(filterSemesterId || activeSemester?.id_semester || semesters[0]?.id_semester || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setSuccess(null);

    const cleanName = namaMk.trim();
    const cleanCode = kodeMk.trim() || null;

    if (cleanName.length < 2 || !formSemesterId) {
      setError('Nama mata kuliah dan semester wajib diisi.');
      return;
    }

    setBusy(true);

    if (editingCourse) {
      const { error: err } = await supabase
        .from('mata_kuliah')
        .update({
          kode_mk: cleanCode,
          nama_mk: cleanName,
          id_semester: formSemesterId,
        })
        .eq('id_mk', editingCourse.id_mk);
      setBusy(false);

      if (err) {
        setError(err.message);
        return;
      }
      setSuccess(`Mata kuliah "${cleanName}" diperbarui.`);
    } else {
      const { error: err } = await supabase.from('mata_kuliah').insert({
        kode_mk: cleanCode,
        nama_mk: cleanName,
        id_semester: formSemesterId,
      });
      setBusy(false);

      if (err) {
        setError(err.message);
        return;
      }
      setSuccess(`Mata kuliah "${cleanName}" berhasil ditambahkan.`);
    }

    resetForm();
    await loadCourses();
  };

  const handleStartEdit = (mk: MataKuliah) => {
    setEditingCourse(mk);
    setKodeMk(mk.kode_mk || '');
    setNamaMk(mk.nama_mk);
    setFormSemesterId(mk.id_semester);
  };

  const handleDelete = async (mk: MataKuliah) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Hapus mata kuliah "${mk.nama_mk}"? Mata kuliah yang sudah memiliki informasi tugas tidak dapat dihapus.`
      )
    ) {
      return;
    }

    setError(null);
    setSuccess(null);
    const { error: err } = await supabase.from('mata_kuliah').delete().eq('id_mk', mk.id_mk);
    if (err) {
      setError(
        err.code === '23503' || err.message.includes('foreign key')
          ? `Mata kuliah "${mk.nama_mk}" masih memiliki data tugas terkait sehingga tidak boleh dihapus.`
          : err.message
      );
      return;
    }

    setSuccess(`Mata kuliah "${mk.nama_mk}" dihapus.`);
    await loadCourses();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Pengaturan Mata Kuliah</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tambahkan, ubah, atau hapus mata kuliah per semester dengan menjaga integritas data tugas.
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

      {/* Form Add / Edit Course */}
      <form onSubmit={handleSubmit} className="card-surface space-y-4 p-5">
        <h2 className="font-display text-base font-bold text-navy-900">
          {editingCourse ? `Edit Mata Kuliah: ${editingCourse.nama_mk}` : 'Tambah Mata Kuliah Baru'}
        </h2>

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <input
              type="text"
              value={kodeMk}
              onChange={(e) => setKodeMk(e.target.value)}
              placeholder="Kode MK (opsional)"
              className="input-field"
            />
          </div>
          <div className="sm:col-span-5">
            <input
              type="text"
              value={namaMk}
              onChange={(e) => setNamaMk(e.target.value)}
              placeholder="Nama Mata Kuliah"
              className="input-field"
              required
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={formSemesterId}
              onChange={(e) => setFormSemesterId(e.target.value)}
              className="input-field"
              required
            >
              <option value="">-- Pilih Semester --</option>
              {semesters.map((s) => (
                <option key={s.id_semester} value={s.id_semester}>
                  {s.nama_semester} {s.status_aktif ? '(Aktif)' : '(Arsip)'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn-primary">
            <Plus className="h-4 w-4" />
            {editingCourse ? 'Simpan Perubahan' : 'Tambah Mata Kuliah'}
          </button>
          {editingCourse && (
            <button type="button" onClick={resetForm} className="btn-secondary">
              Batal Edit
            </button>
          )}
        </div>
      </form>

      {/* Filter & List */}
      <div className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <BookOpen className="h-4 w-4 text-sky-700" />
            Daftar Mata Kuliah ({courses.length})
          </div>

          <select
            value={filterSemesterId}
            onChange={(e) => setFilterSemesterId(e.target.value)}
            className="input-field max-w-xs py-1.5 text-xs"
            aria-label="Filter semester mata kuliah"
          >
            <option value="">Semua Semester</option>
            {semesters.map((s) => (
              <option key={s.id_semester} value={s.id_semester}>
                {s.nama_semester} {s.status_aktif ? '(Aktif)' : '(Arsip)'}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Kode</th>
                <th className="px-5 py-3.5">Nama Mata Kuliah</th>
                <th className="px-5 py-3.5">Semester</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                    Memuat mata kuliah...
                  </td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                    Belum ada mata kuliah untuk filter semester ini.
                  </td>
                </tr>
              ) : (
                courses.map((mk) => (
                  <tr key={mk.id_mk} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                      {mk.kode_mk || '-'}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-navy-900">{mk.nama_mk}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {mk.semester?.nama_semester || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(mk)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-navy-800 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(mk)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
