-- ============================================================================
-- MPI TASKHUB — PERBAIKAN HAK AKSES (GRANT) TABEL & FUNGSI SUPABASE
-- ============================================================================
-- Catatan penting:
-- 1. Skrip ini TIDAK menghapus atau mengubah data apa pun yang sudah ada.
-- 2. Skrip ini TIDAK mengubah struktur tabel dan TIDAK melemahkan aturan RLS.
-- 3. Jalankan seluruh isi file ini di Supabase Dashboard -> SQL Editor -> Run.
-- ============================================================================

-- 1. Pastikan role anon dan authenticated dapat mengakses schema public
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 2. Atur hak akses level tabel secara ketat sesuai kebutuhan tiap fitur
--    (Keamanan baris tetap dijaga oleh kebijakan Row Level Security / RLS)

-- DAFTAR_MAHASISWA: publik (anon) dilarang mengakses langsung;
-- authenticated diizinkan di level tabel, namun RLS membatasi hanya Admin.
REVOKE ALL ON TABLE public.daftar_mahasiswa FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.daftar_mahasiswa TO authenticated;

-- PENGGUNA: publik dilarang mengakses; authenticated boleh SELECT/UPDATE/DELETE sesuai RLS.
-- INSERT dikelola otomatis oleh trigger registrasi (SECURITY DEFINER), bukan client.
REVOKE ALL ON TABLE public.pengguna FROM anon;
REVOKE INSERT ON TABLE public.pengguna FROM authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.pengguna TO authenticated;

-- SEMESTER: semua pengguna terdaftar boleh melihat; hanya Admin boleh kelola (dijaga RLS).
REVOKE ALL ON TABLE public.semester FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.semester TO authenticated;

-- MATA_KULIAH: semua pengguna terdaftar boleh melihat; hanya Admin boleh kelola (dijaga RLS).
REVOKE ALL ON TABLE public.mata_kuliah FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mata_kuliah TO authenticated;

-- TUGAS: semua mahasiswa terdaftar & Admin boleh melihat, menambah, dan mengedit;
-- HANYA Admin yang boleh menghapus (dijaga oleh policy RLS "Hanya Admin hapus tugas").
REVOKE ALL ON TABLE public.tugas FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tugas TO authenticated;

-- LAMPIRAN: semua pengguna terdaftar boleh melihat & menambah;
-- edit/hapus hanya Admin atau pengunggahnya sendiri (dijaga RLS).
REVOKE ALL ON TABLE public.lampiran FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lampiran TO authenticated;

-- RIWAYAT_PERUBAHAN (AUDIT LOG): HANYA boleh dibaca (SELECT) oleh pengguna terdaftar.
-- Penulisan dilakukan eksklusif oleh trigger database (SECURITY DEFINER).
REVOKE ALL ON TABLE public.riwayat_perubahan FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.riwayat_perubahan FROM authenticated;
GRANT SELECT ON TABLE public.riwayat_perubahan TO authenticated;

-- 3. Pastikan fungsi helper RLS dan RPC memiliki hak EXECUTE yang sesuai
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_registered_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_active_semester(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_unregistered_roster_names() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_student_registration(UUID, TEXT) TO anon, authenticated;
