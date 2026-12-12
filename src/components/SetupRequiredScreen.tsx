import { Database, ExternalLink, FileCode2, KeyRound, ShieldAlert } from 'lucide-react';

export function SetupRequiredScreen() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="card-surface overflow-hidden">
          <div className="bg-navy-900 px-6 py-7 text-white sm:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
                <Database className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                  MPI TaskHub — Konfigurasi Supabase Diperlukan
                </h1>
                <p className="mt-0.5 text-sm text-sky-200">
                  Student Assignment Information System • Kelas MPI 3-E
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="text-sm leading-relaxed">
                <p className="font-semibold">Database &amp; Autentikasi Belum Terhubung</p>
                <p className="mt-1 text-amber-800">
                  Aplikasi belum mendeteksi kredensial Supabase pada file <code>.env</code>. Lengkapi
                  konfigurasi berikut agar sistem database, login, penyimpanan lampiran, dan Audit Log
                  dapat berjalan penuh.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="font-display text-base font-bold text-navy-900">
                Langkah Konfigurasi Cepat
              </h2>

              <ol className="space-y-3 text-sm text-slate-700">
                <li className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-navy-900">Jalankan Skema SQL di Supabase</p>
                    <p className="mt-0.5 text-slate-600">
                      Buka <strong>SQL Editor</strong> pada dashboard proyek Supabase Anda, lalu
                      salin dan jalankan seluruh isi file{' '}
                      <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">
                        supabase/schema.sql
                      </code>
                      .
                    </p>
                  </div>
                </li>

                <li className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-navy-900">Buat File .env dari .env.example</p>
                    <p className="mt-0.5 text-slate-600">
                      Salin <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">.env.example</code>{' '}
                      menjadi <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">.env</code>{' '}
                      lalu isi dengan <strong>Project URL</strong> dan <strong>anon public key</strong>{' '}
                      dari Project Settings &rarr; API.
                    </p>
                  </div>
                </li>

                <li className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
                    3
                  </span>
                  <div>
                    <p className="font-semibold text-navy-900">Buat Akun Admin Pertama</p>
                    <p className="mt-0.5 text-slate-600">
                      Ikuti panduan di{' '}
                      <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">
                        SUPABASE_SETUP.md
                      </code>{' '}
                      untuk mendaftarkan Admin melalui Supabase Auth + SQL Editor.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-xs text-slate-100">
              <div className="mb-2 flex items-center gap-2 text-sky-300">
                <FileCode2 className="h-4 w-4" />
                <span className="font-semibold">Contoh isi file .env</span>
              </div>
              <pre className="overflow-x-auto leading-relaxed">
{`VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...`}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="h-4 w-4 text-navy-700" />
                Jangan pernah menaruh <code>service_role</code> key di frontend.
              </span>
              <a
                href="https://supabase.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-navy-700 hover:text-navy-900"
              >
                Buka Supabase Dashboard <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
