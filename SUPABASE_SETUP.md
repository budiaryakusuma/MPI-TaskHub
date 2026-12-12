# Panduan Konfigurasi Supabase — MPI TaskHub

Ikuti langkah-langkah berikut agar MPI TaskHub terhubung dengan database, autentikasi, dan penyimpanan file Supabase secara nyata:

## 1. Buat Proyek Supabase Baru
1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan login.
2. Klik **New Project**, pilih organisasi, beri nama proyek (mis. `mpi-taskhub`), atur password database, dan pilih region terdekat (mis. Singapore).
3. Tunggu hingga proses provisioning proyek selesai.

## 2. Jalankan Skema SQL Database
1. Di dashboard proyek Supabase Anda, buka menu **SQL Editor** -> **New query**.
2. Salin seluruh isi file [schema.sql](file:///f:/MPI%20Task-Hub/supabase/schema.sql) dan tempel ke editor.
3. Klik **Run** untuk membuat seluruh tabel, index, fungsi RPC, trigger Audit Log otomatis, kebijakan RLS, dan bucket Storage `lampiran-tugas`.

## 3. Atur Autentikasi Email
1. Buka **Authentication** -> **Providers** -> **Email**.
2. Pastikan **Enable Email provider** aktif.
3. Untuk memudahkan mahasiswa langsung login setelah registrasi tanpa tertahan email verifikasi (opsional sesuai kebutuhan kelas): Anda dapat mematikan **Confirm email** pada pengujian awal, atau membiarkannya aktif jika mahasiswa menggunakan email aktif masing-masing.

## 4. Buat Akun Admin Pertama
Akun Admin **tidak boleh** dibuat melalui halaman registrasi mahasiswa publik. Gunakan mekanisme khusus berikut:
1. Buka **Authentication** -> **Users** -> **Add user** -> **Create new user** di Supabase Dashboard.
2. Masukkan email dan password untuk Admin (centang **Auto Confirm User**).
3. Salin **User UID** yang baru dibuat, lalu jalankan perintah SQL berikut di **SQL Editor**:

```sql
INSERT INTO public.pengguna (id_pengguna, nama, nim, email, role)
VALUES (
  'PASTE-UUID-USER-DI-SINI',
  'Nama Admin MPI 3-E',
  NULL,
  'email-admin@contoh.ac.id',
  'admin'
);
```

## 5. Konfigurasi File `.env` Lokal
1. Buka **Project Settings** -> **API** di Supabase Dashboard.
2. Salin **Project URL** dan **anon / public key** (JANGAN PERNAH menyalin `service_role` key ke file `.env` frontend!).
3. Duplikasi file [.env.example](file:///f:/MPI%20Task-Hub/.env.example) menjadi `.env` di root proyek:

```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

## 6. Menjalankan Aplikasi Lokal
```bash
npm install
npm run dev
```

Setelah login sebagai Admin:
1. Buka menu **Pengguna & Roster** untuk memasukkan daftar nama & NIM mahasiswa resmi kelas MPI 3-E.
2. Buka menu **Pengaturan Mata Kuliah** untuk menambahkan mata kuliah pada semester aktif.
3. Mahasiswa kini dapat melakukan registrasi menggunakan nama resmi dan NIM masing-masing.
