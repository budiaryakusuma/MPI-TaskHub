# Dokumentasi Skema Database — MPI TaskHub

Dokumen ini menjelaskan struktur tabel, relasi, constraint, trigger otomatis, dan kebijakan Row Level Security (RLS) yang didefinisikan pada [schema.sql](file:///f:/MPI%20Task-Hub/supabase/schema.sql).

## Diagram Relasi Entitas (ERD)

```mermaid
erDiagram
    SEMESTER ||--o{ MATA_KULIAH : "memiliki"
    MATA_KULIAH ||--o{ TUGAS : "berisi"
    PENGGUNA ||--o{ TUGAS : "membuat / memperbarui"
    TUGAS ||--o{ LAMPIRAN : "memiliki"
    PENGGUNA ||--o{ LAMPIRAN : "mengunggah"
    TUGAS |o--o{ RIWAYAT_PERUBAHAN : "tercatat pada"
    PENGGUNA |o--o{ RIWAYAT_PERUBAHAN : "melakukan"
    DAFTAR_MAHASISWA ||--|| PENGGUNA : "memvalidasi registrasi"
```

## Ringkasan Tabel

| Tabel | Primary Key | Deskripsi & Aturan Utama |
|---|---|---|
| `daftar_mahasiswa` | `id_roster` | Daftar mahasiswa resmi kelas MPI 3-E yang diinput Admin. `nim` bersifat `UNIQUE`, `status_akun` bernilai `'belum_terdaftar'` atau `'terdaftar'`. |
| `pengguna` | `id_pengguna` | Terhubung 1-to-1 ke `auth.users(id)`. Menyimpan `nama`, `nim` (unique), `email` (unique), dan `role` (`'admin'` atau `'mahasiswa'`). |
| `semester` | `id_semester` | Menyimpan daftar semester (`status_aktif`: true/false). Partial unique index `idx_semester_single_active` menjamin maksimal hanya 1 semester aktif pada satu waktu. |
| `mata_kuliah` | `id_mk` | Terhubung ke `semester(id_semester)` dengan `ON DELETE RESTRICT`. Nama mata kuliah unik per semester. |
| `tugas` | `id_tugas` | Terhubung ke `mata_kuliah(id_mk)` dengan `ON DELETE RESTRICT`. Menyimpan informasi tugas (bukan hasil pengerjaan). |
| `lampiran` | `id_lampiran` | Terhubung ke `tugas(id_tugas)` (`ON DELETE CASCADE`). Menyimpan metadata file di bucket private `lampiran-tugas` (maks. 10 MB). |
| `riwayat_perubahan` | `id_riwayat` | Audit Log permanen. Menyimpan snapshot `nama_pengguna`, `identitas_pengguna`, `nama_tugas`, field yang diubah, nilai lama, dan nilai baru. |

## Mekanisme Keamanan Backend

1. **Validasi Registrasi Mahasiswa (`handle_new_auth_user`)**:
   - RPC `get_unregistered_roster_names()` hanya mengembalikan `id_roster` dan `nama` (tidak membocorkan NIM ke publik).
   - RPC `verify_student_registration(id_roster, nim)` memvalidasi kecocokan nama dan NIM di server.
   - Trigger `on_auth_user_created` di `auth.users` memverifikasi ulang NIM, menolak pendaftaran jika `status_akun = 'terdaftar'`, memaksa `role = 'mahasiswa'`, membuat baris di `pengguna`, dan menandai `status_akun = 'terdaftar'` dalam satu transaksi.
2. **Audit Log Tidak Dapat Dimanipulasi (`riwayat_perubahan`)**:
   - Hak `INSERT`, `UPDATE`, dan `DELETE` dicabut (`REVOKE`) dari role `anon` dan `authenticated`.
   - Seluruh pencatatan dilakukan oleh trigger `SECURITY DEFINER` (`trg_audit_tugas_changes` dan `trg_audit_lampiran_changes`) dalam transaksi yang sama dengan perubahan data.
3. **Otorisasi Berbasis Role (RLS)**:
   - Hanya `admin` yang dapat mengelola `daftar_mahasiswa`, `semester`, `mata_kuliah`, dan menghapus `tugas`.
   - Mahasiswa dan Admin dapat menambah dan mengedit `tugas` serta mengunggah/mengunduh `lampiran`.
   - Penggantian/penghapusan `lampiran` hanya diizinkan untuk `admin` atau pengunggah file tersebut (`id_pengunggah = auth.uid()`).
   - Trigger `trg_guard_pengguna_update` mencegah pengguna biasa menaikkan `role` dirinya sendiri menjadi `admin`.
