import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  Lock,
  Mail,
  UserCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { RosterOption } from '../types/database';

export function RegisterPage() {
  const navigate = useNavigate();

  const [rosterOptions, setRosterOptions] = useState<RosterOption[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(true);

  const [selectedRosterId, setSelectedRosterId] = useState('');
  const [nim, setNim] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadRoster = async () => {
      if (!supabase) {
        setLoadingRoster(false);
        return;
      }
      setLoadingRoster(true);
      const { data, error: rpcError } = await supabase.rpc('get_unregistered_roster_names');
      if (rpcError) {
        setError('Gagal memuat daftar nama mahasiswa resmi. Pastikan skema SQL sudah terpasang.');
      } else {
        setRosterOptions((data as RosterOption[]) || []);
      }
      setLoadingRoster(false);
    };

    loadRoster();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!supabase) {
      setError('Koneksi Supabase belum dikonfigurasi.');
      return;
    }

    const cleanNim = nim.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!selectedRosterId) {
      setError('Silakan pilih nama Anda dari daftar mahasiswa resmi.');
      return;
    }
    if (!cleanNim) {
      setError('NIM wajib diketik secara manual.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Format email tidak valid.');
      return;
    }
    if (password.length < 8) {
      setError('Password minimal terdiri dari 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);

    // 1. Validasi nama & NIM terhadap daftar mahasiswa resmi di server
    const { data: verification, error: verifyError } = await supabase.rpc(
      'verify_student_registration',
      {
        p_roster_id: selectedRosterId,
        p_nim: cleanNim,
      }
    );

    if (verifyError) {
      setSubmitting(false);
      setError(verifyError.message);
      return;
    }

    const verifyResult = verification as { valid: boolean; message?: string; nama?: string };
    if (!verifyResult?.valid) {
      setSubmitting(false);
      setError(verifyResult?.message || 'Validasi NIM terhadap daftar mahasiswa resmi gagal.');
      return;
    }

    // 2. Daftarkan akun melalui Supabase Auth (trigger PostgreSQL akan memvalidasi ulang & membuat profil)
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          id_roster: selectedRosterId,
          nim: cleanNim,
          nama: verifyResult.nama,
        },
      },
    });

    setSubmitting(false);

    if (signUpError) {
      if (signUpError.message.toLowerCase().includes('already registered')) {
        setError('Email ini sudah terdaftar. Gunakan email lain atau silakan login.');
      } else {
        setError(signUpError.message);
      }
      return;
    }

    if (signUpData.session) {
      navigate('/dashboard', { replace: true });
      return;
    }

    setSuccessMessage(
      'Registrasi berhasil! Silakan periksa email Anda untuk verifikasi (jika diaktifkan), lalu masuk ke halaman Login.'
    );
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
            <GraduationCap className="h-8 w-8" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Registrasi Mahasiswa MPI 3-E
          </h1>
          <p className="mt-1 text-sm text-sky-200">
            MPI TaskHub • Verifikasi NIM terhadap Daftar Resmi Kelas
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="text-sm text-slate-700">{successMessage}</p>
              <Link to="/login" className="btn-primary w-full">
                Lanjut ke Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="reg-nama"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Nama Mahasiswa (Daftar Resmi)
                </label>
                <div className="relative">
                  <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    id="reg-nama"
                    value={selectedRosterId}
                    onChange={(e) => setSelectedRosterId(e.target.value)}
                    disabled={loadingRoster || rosterOptions.length === 0}
                    className="input-field pl-10"
                    required
                  >
                    <option value="">
                      {loadingRoster
                        ? 'Memuat daftar mahasiswa...'
                        : rosterOptions.length === 0
                          ? 'Belum ada nama mahasiswa tersedia — hubungi Admin'
                          : '-- Pilih Nama Anda --'}
                    </option>
                    {rosterOptions.map((item) => (
                      <option key={item.id_roster} value={item.id_roster}>
                        {item.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Hanya mahasiswa yang namanya telah didaftarkan Admin dan belum memiliki akun yang
                  muncul di daftar.
                </p>
              </div>

              <div>
                <label htmlFor="reg-nim" className="mb-1.5 block text-sm font-medium text-slate-700">
                  NIM (Ketik Manual untuk Verifikasi)
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-nim"
                    type="text"
                    value={nim}
                    onChange={(e) => setNim(e.target.value)}
                    placeholder="Ketik NIM sesuai data resmi"
                    className="input-field pl-10"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email Aktif
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email.mahasiswa@contoh.ac.id"
                    className="input-field pl-10"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-pass"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 8 karakter"
                      className="input-field pl-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-navy-800"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Konfirmasi Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password"
                      className="input-field pl-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-navy-800"
                      aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi' : 'Tampilkan konfirmasi'}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || loadingRoster || rosterOptions.length === 0}
                className="btn-primary w-full py-3"
              >
                {submitting ? 'Memverifikasi & Mendaftar...' : 'Daftar Akun Mahasiswa'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            Sudah memiliki akun?{' '}
            <Link to="/login" className="font-semibold text-navy-800 hover:text-navy-600 hover:underline">
              Masuk di sini
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
