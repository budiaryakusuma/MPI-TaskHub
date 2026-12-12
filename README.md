# MPI TaskHub — Student Assignment Information System

**MPI TaskHub** adalah aplikasi web pusat informasi tugas kuliah untuk mahasiswa **Manajemen Pendidikan Islam kelas MPI 3-E**.

> **Catatan Penting:** MPI TaskHub adalah sistem informasi tugas (mata kuliah, judul, instruksi, deadline, materi/referensi, dan audit log perubahan), **bukan** aplikasi pengumpulan jawaban atau penilaian tugas mahasiswa.

## Teknologi Utama

- **Frontend:** React 18, TypeScript, Vite
- **Styling:** Tailwind CSS
- **Ikon:** Lucide React
- **Backend / Database / Auth / Storage:** Supabase (PostgreSQL, Row Level Security, Triggers, Supabase Auth, Supabase Storage)

## Menjalankan Proyek Secara Lokal

1. Pastikan **Node.js LTS** (`node` & `npm`) sudah terpasang.
2. Siapkan proyek Supabase dengan mengikuti panduan pada [SUPABASE_SETUP.md](file:///f:/MPI%20Task-Hub/SUPABASE_SETUP.md) dan jalankan skema [schema.sql](file:///f:/MPI%20Task-Hub/supabase/schema.sql).
3. Salin `.env.example` menjadi `.env` lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
4. Jalankan perintah berikut:

```bash
npm install
npm run dev
```

## Perintah Bermanfaat

- `npm run dev` — Menjalankan server pengembangan Vite
- `npm run lint` — Memeriksa type safety TypeScript (`tsc -b --noEmit`)
- `npm run build` — Mem-build aplikasi produksi ke folder `dist/`
- `npm run preview` — Mempratinjau hasil build produksi
