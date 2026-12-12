import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { DaftarMahasiswa, Pengguna, UserRole } from '../types/database';
import { formatIndonesianDateTime } from '../utils/date';

export function AdminUsersPage() {
  const { profile } = useAuth();

  const [tab, setTab] = useState<'roster' | 'accounts'>('roster');
  const [roster, setRoster] = useState<DaftarMahasiswa[]>([]);
  const [accounts, setAccounts] = useState<Pengguna[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Form tambah mahasiswa resmi satuan
  const [newNama, setNewNama] = useState('');
  const [newNim, setNewNim] = useState('');

  // Bulk import mahasiswa resmi
  const [bulkText, setBulkText] = useState('');
  const [showBulk, setShowBulk] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [rosterRes, accRes] = await Promise.all([
      supabase.from('daftar_mahasiswa').select('*').order('nama', { ascending: true }),
      supabase.from('pengguna').select('*').order('created_at', { ascending: false }),
    ]);

    if (rosterRes.data) setRoster(rosterRes.data as DaftarMahasiswa[]);
    if (accRes.data) setAccounts(accRes.data as Pengguna[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setSuccess(null);

    const nama = newNama.trim();
    const nim = newNim.trim();
    if (nama.length < 2 || nim.length < 4) {
      setError('Nama minimal 2 karakter dan NIM minimal 4 karakter.');
      return;
    }

    setBusy(true);
    const { error: err } = await supabase.from('daftar_mahasiswa').insert({ nama, nim });
    setBusy(false);

    if (err) {
      setError(err.message.includes('duplicate') ? 'NIM sudah ada di daftar resmi.' : err.message);
      return;
    }

    setNewNama('');
    setNewNim('');
    setSuccess(`Mahasiswa "${nama}" berhasil ditambahkan ke daftar resmi.`);
    await loadAll();
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setSuccess(null);

    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setError('Masukkan minimal satu baris data dengan format: NIM, Nama Mahasiswa');
      return;
    }

    const rows: Array<{ nim: string; nama: string }> = [];
    for (const line of lines) {
      const sep = line.includes(';') ? ';' : line.includes('|') ? '|' : ',';
      const parts = line.split(sep).map((p) => p.trim());
      if (parts.length < 2 || !parts[0] || !parts[1]) {
        setError(`Format tidak valid pada baris: "${line}". Gunakan format: NIM, Nama Mahasiswa`);
        return;
      }
      rows.push({ nim: parts[0], nama: parts.slice(1).join(' ') });
    }

    setBusy(true);
    const { error: err } = await supabase
      .from('daftar_mahasiswa')
      .upsert(rows, { onConflict: 'nim', ignoreDuplicates: true });
    setBusy(false);

    if (err) {
      setError(err.message);
      return;
    }

    setBulkText('');
    setShowBulk(false);
    setSuccess(`${rows.length} baris data mahasiswa diproses ke daftar resmi.`);
    await loadAll();
  };

  const handleDeleteRoster = async (item: DaftarMahasiswa) => {
    if (!supabase) return;
    if (item.status_akun === 'terdaftar') {
      setError('Mahasiswa yang sudah memiliki akun tidak dapat dihapus dari daftar resmi.');
      return;
    }
    if (!window.confirm(`Hapus "${item.nama}" (${item.nim}) dari daftar resmi?`)) return;

    setError(null);
    const { error: err } = await supabase
      .from('daftar_mahasiswa')
      .delete()
      .eq('id_roster', item.id_roster);

    if (err) {
      setError(err.message);
      return;
    }
    await loadAll();
  };

  const handleChangeRole = async (acc: Pengguna, nextRole: UserRole) => {
    if (!supabase) return;
    if (acc.id_pengguna === profile?.id_pengguna) {
      setError('Anda tidak dapat mengubah role akun Anda sendiri.');
      return;
    }

    setError(null);
    setSuccess(null);
    const { error: err } = await supabase
      .from('pengguna')
      .update({ role: nextRole })
      .eq('id_pengguna', acc.id_pengguna);

    if (err) {
      setError(err.message);
      return;
    }
    setSuccess(`Role ${acc.nama} diperbarui menjadi ${nextRole.toUpperCase()}.`);
    await loadAll();
  };

  const q = search.trim().toLowerCase();
  const filteredRoster = roster.filter(
    (r) => r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q)
  );
  const filteredAccounts = accounts.filter(
    (a) =>
      a.nama.toLowerCase().includes(q) ||
      (a.nim || '').toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Pengelolaan Pengguna &amp; Daftar Mahasiswa Resmi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Masukkan daftar nama dan NIM resmi mahasiswa MPI 3-E sebagai validasi registrasi.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('roster')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'roster' ? 'bg-navy-800 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Daftar Mahasiswa Resmi ({roster.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('accounts')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'accounts' ? 'bg-navy-800 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            <Users className="h-4 w-4" />
            Akun Terdaftar ({accounts.length})
          </button>
        </div>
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

      {tab === 'roster' && (
        <>
          {/* Add Roster Card */}
          <div className="card-surface p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-navy-900">
                Tambah Mahasiswa ke Daftar Resmi
              </h2>
              <button
                type="button"
                onClick={() => setShowBulk((b) => !b)}
                className="text-xs font-semibold text-sky-700 hover:underline"
              >
                {showBulk ? 'Kembali ke Input Satuan' : 'Impor Banyak Mahasiswa (CSV/Teks)'}
              </button>
            </div>

            {showBulk ? (
              <form onSubmit={handleBulkImport} className="space-y-3">
                <p className="text-xs text-slate-600">
                  Tempel daftar mahasiswa (satu mahasiswa per baris) dengan format{' '}
                  <code>NIM, Nama Lengkap</code>.
                </p>
                <textarea
                  rows={5}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'240101001, Nama Mahasiswa Satu\n240101002, Nama Mahasiswa Dua'}
                  className="input-field font-mono text-xs"
                />
                <button type="submit" disabled={busy} className="btn-primary">
                  <UserPlus className="h-4 w-4" />
                  {busy ? 'Memproses...' : 'Impor ke Daftar Resmi'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAddRoster} className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    value={newNama}
                    onChange={(e) => setNewNama(e.target.value)}
                    placeholder="Nama Lengkap Mahasiswa"
                    className="input-field"
                    required
                  />
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={newNim}
                    onChange={(e) => setNewNim(e.target.value)}
                    placeholder="NIM Resmi"
                    className="input-field"
                    required
                  />
                </div>
                <div className="sm:col-span-3">
                  <button type="submit" disabled={busy} className="btn-primary w-full">
                    <Plus className="h-4 w-4" />
                    Tambah
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Search & Roster Table */}
          <div className="card-surface overflow-hidden">
            <div className="border-b border-slate-200 p-4">
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau NIM..."
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Nama Mahasiswa</th>
                    <th className="px-5 py-3.5">NIM</th>
                    <th className="px-5 py-3.5">Status Akun</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                        Memuat daftar mahasiswa...
                      </td>
                    </tr>
                  ) : filteredRoster.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                        Belum ada data mahasiswa resmi. Tambahkan mahasiswa menggunakan form di atas.
                      </td>
                    </tr>
                  ) : (
                    filteredRoster.map((item) => (
                      <tr key={item.id_roster} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-medium text-navy-900">{item.nama}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-700">{item.nim}</td>
                        <td className="px-5 py-3.5">
                          {item.status_akun === 'terdaftar' ? (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              Sudah Terdaftar
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                              Belum Terdaftar
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {item.status_akun === 'belum_terdaftar' ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteRoster(item)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Terkunci</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'accounts' && (
        <div className="card-surface overflow-hidden">
          <div className="border-b border-slate-200 p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari akun berdasarkan nama, NIM, atau email..."
                className="input-field pl-10"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Nama</th>
                  <th className="px-5 py-3.5">NIM</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Terdaftar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                      Tidak ada akun pengguna yang ditemukan.
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((acc) => (
                    <tr key={acc.id_pengguna} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-navy-900">{acc.nama}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                        {acc.nim || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{acc.email}</td>
                      <td className="px-5 py-3.5">
                        <select
                          value={acc.role}
                          disabled={acc.id_pengguna === profile?.id_pengguna}
                          onChange={(e) => handleChangeRole(acc, e.target.value as UserRole)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-navy-900 disabled:bg-slate-100"
                          aria-label={`Ubah role untuk ${acc.nama}`}
                        >
                          <option value="mahasiswa">Mahasiswa</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatIndonesianDateTime(acc.created_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
