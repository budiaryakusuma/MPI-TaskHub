import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Filter, Lock, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { RiwayatPerubahan } from '../types/database';
import { formatIndonesianDateTime } from '../utils/date';

export function AuditLogPage({ adminView = false }: { adminView?: boolean }) {
  const [logs, setLogs] = useState<RiwayatPerubahan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState('');

  const loadLogs = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('riwayat_perubahan')
      .select('*')
      .order('waktu_perubahan', { ascending: false })
      .limit(250);

    if (queryError) {
      console.error('Gagal memuat Audit Log:', queryError);
      setError(`Gagal memuat catatan Audit Log: ${queryError.message}`);
      setLogs([]);
    } else if (data) {
      setLogs(data as RiwayatPerubahan[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const activityTypes = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.jenis_aktivitas))).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((l) => {
      if (activityFilter && l.jenis_aktivitas !== activityFilter) return false;
      if (!q) return true;
      return (
        l.nama_pengguna.toLowerCase().includes(q) ||
        l.identitas_pengguna.toLowerCase().includes(q) ||
        l.nama_tugas.toLowerCase().includes(q) ||
        l.nama_field.toLowerCase().includes(q) ||
        (l.nilai_sebelumnya || '').toLowerCase().includes(q) ||
        (l.nilai_sesudahnya || '').toLowerCase().includes(q)
      );
    });
  }, [logs, searchQuery, activityFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-navy-800" />
            <h1 className="font-display text-2xl font-bold text-navy-900">
              {adminView ? 'Audit Log Sistem' : 'Riwayat Perubahan Tugas'}
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Catatan aktivitas otomatis dari trigger database PostgreSQL untuk menjaga akuntabilitas
            informasi kelas MPI 3-E.
          </p>
        </div>

        <button type="button" onClick={loadLogs} className="btn-secondary">
          <RefreshCw className="h-4 w-4" />
          Muat Ulang
        </button>
      </div>

      {/* Security Integrity Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-navy-900">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
        <p>
          <strong>Integritas Terjaga:</strong> Catatan Audit Log dibuat secara otomatis oleh sistem
          database pada transaksi yang sama dengan perubahan data dan tidak dapat diubah atau
          dihapus oleh pengguna maupun mahasiswa.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="card-surface grid gap-3 p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-7">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari berdasarkan nama pengguna, NIM, judul tugas, atau perubahan..."
            className="input-field pl-10"
          />
        </div>
        <div className="relative sm:col-span-5">
          <Filter className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value)}
            className="input-field pl-10"
            aria-label="Filter jenis aktivitas"
          >
            <option value="">Semua Jenis Aktivitas</option>
            {activityTypes.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Audit Log List */}
      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          Memuat catatan Audit Log...
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          Belum ada catatan riwayat perubahan yang sesuai filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLogs.map((log) => (
            <article key={log.id_riwayat} className="card-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-navy-800 px-2.5 py-1 text-xs font-semibold text-white">
                    {log.jenis_aktivitas}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    Bagian: {log.nama_field}
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {formatIndonesianDateTime(log.waktu_perubahan)}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-navy-900">
                    {log.nama_tugas}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Pengguna: <strong className="text-navy-900">{log.nama_pengguna}</strong> •
                    Identitas: <span className="font-mono">{log.identitas_pengguna}</span>
                  </p>
                </div>
                {log.id_tugas && (
                  <Link
                    to={`/tugas/${log.id_tugas}`}
                    className="text-xs font-semibold text-sky-700 hover:underline"
                  >
                    Buka Detail Tugas &rarr;
                  </Link>
                )}
              </div>

              <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="font-semibold text-slate-500">Nilai Sebelumnya</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-slate-700">
                    {log.nilai_sebelumnya || '-'}
                  </p>
                </div>
                <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3">
                  <p className="font-semibold text-navy-800">Nilai Sesudahnya</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-navy-950">
                    {log.nilai_sesudahnya || '-'}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
