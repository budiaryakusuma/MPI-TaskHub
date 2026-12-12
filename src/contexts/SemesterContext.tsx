import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import type { Semester } from '../types/database';

interface SemesterContextValue {
  semesters: Semester[];
  activeSemester: Semester | null;
  selectedSemester: Semester | null;
  selectedSemesterId: string;
  setSelectedSemesterId: (id: string) => void;
  loading: boolean;
  error: string | null;
  refreshSemesters: () => Promise<void>;
}

const SemesterContext = createContext<SemesterContextValue | undefined>(undefined);

export function SemesterProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshSemesters = useCallback(async () => {
    if (!supabase || !profile) {
      setSemesters([]);
      setSelectedSemesterId('');
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('semester')
      .select('*')
      .order('status_aktif', { ascending: false })
      .order('created_at', { ascending: false });

    if (queryError) {
      console.error('Gagal memuat data semester dari Supabase:', queryError);
      const isPermError =
        queryError.code === '42501' ||
        queryError.message.toLowerCase().includes('permission denied');
      setError(
        isPermError
          ? `Akses ke tabel semester ditolak database (${queryError.message}). Jalankan file SQL supabase/fix_permissions.sql di Supabase SQL Editor.`
          : `Gagal memuat data semester: ${queryError.message}`
      );
      setSemesters([]);
      setSelectedSemesterId('');
      setLoading(false);
      return;
    }

    const list = (data as Semester[]) || [];
    setSemesters(list);
    const active = list.find((s) => s.status_aktif) ?? list[0] ?? null;
    setSelectedSemesterId((prev) => {
      if (prev && list.some((s) => s.id_semester === prev)) {
        return prev;
      }
      return active?.id_semester ?? '';
    });
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    refreshSemesters();
  }, [refreshSemesters]);

  const activeSemester = semesters.find((s) => s.status_aktif) ?? null;
  const selectedSemester =
    semesters.find((s) => s.id_semester === selectedSemesterId) ?? activeSemester;

  return (
    <SemesterContext.Provider
      value={{
        semesters,
        activeSemester,
        selectedSemester,
        selectedSemesterId: selectedSemester?.id_semester ?? '',
        setSelectedSemesterId,
        loading,
        error,
        refreshSemesters,
      }}
    >
      {children}
    </SemesterContext.Provider>
  );
}

export function useSemester(): SemesterContextValue {
  const ctx = useContext(SemesterContext);
  if (!ctx) {
    throw new Error('useSemester harus digunakan di dalam SemesterProvider.');
  }
  return ctx;
}
