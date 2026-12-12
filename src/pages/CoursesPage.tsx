import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, BookOpen, ClipboardList, FolderOpen, Settings } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useSemester } from '../contexts/SemesterContext';
import type { MataKuliah } from '../types/database';

interface CourseWithCount extends MataKuliah {
  taskCount: number;
}

export function CoursesPage() {
  const { profile } = useAuth();
  const {
    selectedSemester,
    activeSemester,
    loading: semesterLoading,
    error: semesterError,
  } = useSemester();
  const targetSemester = selectedSemester || activeSemester;

  const [courses, setCourses] = useState<CourseWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    if (!supabase || !targetSemester) {
      setCourses([]);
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
        .select('id_tugas, id_mk, mata_kuliah!inner(id_semester)')
        .eq('mata_kuliah.id_semester', targetSemester.id_semester),
    ]);

    if (mkRes.error) {
      console.error('Gagal memuat mata kuliah:', mkRes.error);
      setDataError(`Gagal memuat daftar mata kuliah: ${mkRes.error.message}`);
      setCourses([]);
      setLoading(false);
      return;
    }

    if (tugasRes.error) {
      console.error('Gagal menghitung jumlah tugas per mata kuliah:', tugasRes.error);
      setDataError(`Jumlah tugas gagal dimuat: ${tugasRes.error.message}`);
    }

    const countMap = new Map<string, number>();
    if (tugasRes.data) {
      for (const row of tugasRes.data as Array<{ id_mk: string }>) {
        countMap.set(row.id_mk, (countMap.get(row.id_mk) || 0) + 1);
      }
    }

    const enriched = ((mkRes.data as MataKuliah[]) || []).map((mk) => ({
      ...mk,
      taskCount: countMap.get(mk.id_mk) || 0,
    }));

    setCourses(enriched);
    setLoading(false);
  }, [targetSemester]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">Daftar Mata Kuliah</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilih mata kuliah untuk melihat daftar informasi tugas pada{' '}
            <strong>{targetSemester?.nama_semester || 'semester aktif'}</strong>.
          </p>
        </div>

        {profile?.role === 'admin' && (
          <Link to="/admin/mata-kuliah" className="btn-secondary">
            <Settings className="h-4 w-4" />
            Kelola Mata Kuliah
          </Link>
        )}
      </div>

      {(semesterError || dataError) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{semesterError || dataError}</span>
        </div>
      )}

      {semesterLoading || loading ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          Memuat daftar mata kuliah...
        </div>
      ) : courses.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Belum ada mata kuliah pada {targetSemester?.nama_semester || 'semester ini'}.
          </p>
          {profile?.role === 'admin' && (
            <Link to="/admin/mata-kuliah" className="btn-primary mt-4">
              Tambah Mata Kuliah Sekarang
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((mk) => (
            <Link
              key={mk.id_mk}
              to={`/tugas?mk=${mk.id_mk}`}
              className="card-surface group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-card-hover"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-navy-800 ring-1 ring-sky-200">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  {mk.kode_mk && (
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {mk.kode_mk}
                    </span>
                  )}
                </div>

                <h2 className="mt-4 font-display text-base font-bold text-navy-900 group-hover:text-navy-700">
                  {mk.nama_mk}
                </h2>
                <p className="mt-1 text-xs text-slate-500">{targetSemester?.nama_semester}</p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-navy-800">
                  <ClipboardList className="h-4 w-4 text-sky-600" />
                  {mk.taskCount} Informasi Tugas
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-sky-700 group-hover:translate-x-0.5 transition">
                  Buka <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
