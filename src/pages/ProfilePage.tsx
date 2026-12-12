import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Hash,
  Lock,
  Mail,
  Shield,
  UserCircle2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIndonesianDateTime } from '../utils/date';

export function ProfilePage() {
  const { profile, refreshProfile } = useAuth();

  const [nama, setNama] = useState(profile?.nama || '');
  const [savingName, setSavingName] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    setMessage(null);
    setError(null);

    if (nama.trim().length < 2) {
      setError('Nama minimal 2 karakter.');
      return;
    }

    setSavingName(true);
    const { error: err } = await supabase
      .from('pengguna')
      .update({ nama: nama.trim() })
      .eq('id_pengguna', profile.id_pengguna);
    setSavingName(false);

    if (err) {
      setError(err.message);
      return;
    }

    await refreshProfile();
    setMessage('Nama profil berhasil diperbarui.');
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setMessage(null);
    setError(null);

    if (newPassword.length < 8) {
      setError('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setSavingPass(true);
    const { error: err } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPass(false);

    if (err) {
      setError(err.message);
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setMessage('Password berhasil diperbarui.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Profil Pengguna</h1>
        <p className="mt-1 text-sm text-slate-600">
          Informasi identitas akun Anda pada MPI TaskHub Kelas MPI 3-E.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Account Info Card */}
      <div className="card-surface p-6">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 font-display text-xl font-bold text-white">
            {profile?.nama?.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-navy-900">{profile?.nama}</h2>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-navy-800 ring-1 ring-sky-200">
              <Shield className="h-3.5 w-3.5 text-sky-700" />
              {profile?.role === 'admin' ? 'Administrator' : 'Mahasiswa MPI 3-E'}
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Hash className="h-3.5 w-3.5" /> NIM
            </p>
            <p className="mt-1 font-semibold text-navy-900">{profile?.nim || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Mail className="h-3.5 w-3.5" /> Email
            </p>
            <p className="mt-1 font-semibold text-navy-900">{profile?.email}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <UserCircle2 className="h-3.5 w-3.5" /> Terdaftar Sejak
            </p>
            <p className="mt-1 font-semibold text-navy-900">
              {profile?.created_at ? formatIndonesianDateTime(profile.created_at) : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Edit Display Name */}
      <form onSubmit={handleUpdateName} className="card-surface space-y-4 p-6">
        <h3 className="font-display text-base font-bold text-navy-900">Perbarui Nama Tampilan</h3>
        <div>
          <label htmlFor="prof-nama" className="mb-1.5 block text-sm font-medium text-slate-700">
            Nama Lengkap
          </label>
          <input
            id="prof-nama"
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            className="input-field"
            required
          />
        </div>
        <button type="submit" disabled={savingName} className="btn-primary">
          {savingName ? 'Menyimpan...' : 'Simpan Nama'}
        </button>
      </form>

      {/* Change Password */}
      <form onSubmit={handleUpdatePassword} className="card-surface space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-navy-800" />
          <h3 className="font-display text-base font-bold text-navy-900">Ubah Password</h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-pass" className="mb-1.5 block text-sm font-medium text-slate-700">
              Password Baru
            </label>
            <div className="relative">
              <input
                id="prof-pass"
                type={showNewPass ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 karakter"
                className="input-field pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowNewPass((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800"
                aria-label="Tampilkan atau sembunyikan password"
              >
                {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label
              htmlFor="prof-pass-conf"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Konfirmasi Password Baru
            </label>
            <input
              id="prof-pass-conf"
              type={showNewPass ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className="input-field"
              required
            />
          </div>
        </div>
        <button type="submit" disabled={savingPass} className="btn-secondary">
          {savingPass ? 'Memperbarui...' : 'Perbarui Password'}
        </button>
      </form>
    </div>
  );
}
