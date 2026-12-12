-- ============================================================================
-- MPI TASKHUB — Student Assignment Information System (Kelas MPI 3-E)
-- Skema Database PostgreSQL + Row Level Security + Audit Log Triggers + Storage
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- Ekstensi UUID
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. TABEL UTAMA
-- ============================================================================

-- 1.1 DAFTAR_MAHASISWA (Roster Resmi Mahasiswa MPI 3-E yang dikelola Admin)
CREATE TABLE IF NOT EXISTS public.daftar_mahasiswa (
  id_roster UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL CHECK (char_length(trim(nama)) >= 2),
  nim TEXT NOT NULL UNIQUE CHECK (char_length(trim(nim)) >= 4),
  status_akun TEXT NOT NULL DEFAULT 'belum_terdaftar'
    CHECK (status_akun IN ('belum_terdaftar', 'terdaftar')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daftar_mahasiswa_status ON public.daftar_mahasiswa (status_akun);

-- 1.2 PENGGUNA (Profil Pengguna Terautentikasi: Admin & Mahasiswa)
CREATE TABLE IF NOT EXISTS public.pengguna (
  id_pengguna UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama TEXT NOT NULL CHECK (char_length(trim(nama)) >= 2),
  nim TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'mahasiswa' CHECK (role IN ('admin', 'mahasiswa')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pengguna_role ON public.pengguna (role);

-- 1.3 SEMESTER (Pengelolaan Semester Berkelanjutan: Aktif & Arsip)
CREATE TABLE IF NOT EXISTS public.semester (
  id_semester UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_semester TEXT NOT NULL UNIQUE CHECK (char_length(trim(nama_semester)) >= 2),
  status_aktif BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Jamin maksimal hanya SATU semester yang boleh aktif pada satu waktu
CREATE UNIQUE INDEX IF NOT EXISTS idx_semester_single_active
  ON public.semester (status_aktif)
  WHERE status_aktif = true;

-- 1.4 MATA_KULIAH (Setiap mata kuliah terhubung ke tepat satu semester)
CREATE TABLE IF NOT EXISTS public.mata_kuliah (
  id_mk UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_mk TEXT,
  nama_mk TEXT NOT NULL CHECK (char_length(trim(nama_mk)) >= 2),
  id_semester UUID NOT NULL REFERENCES public.semester(id_semester) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_mata_kuliah_semester_nama UNIQUE (id_semester, nama_mk)
);

CREATE INDEX IF NOT EXISTS idx_mata_kuliah_semester ON public.mata_kuliah (id_semester);

-- 1.5 TUGAS (Informasi tugas kuliah — BUKAN pengumpulan jawaban)
CREATE TABLE IF NOT EXISTS public.tugas (
  id_tugas UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_mk UUID NOT NULL REFERENCES public.mata_kuliah(id_mk) ON DELETE RESTRICT,
  id_pembuat UUID REFERENCES public.pengguna(id_pengguna) ON DELETE SET NULL,
  id_pembaru_terakhir UUID REFERENCES public.pengguna(id_pengguna) ON DELETE SET NULL,
  judul_tugas TEXT NOT NULL CHECK (char_length(trim(judul_tugas)) >= 3),
  deskripsi TEXT NOT NULL DEFAULT '',
  tanggal_diberikan DATE NOT NULL DEFAULT CURRENT_DATE,
  deadline TIMESTAMPTZ NOT NULL,
  punya_jam_deadline BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tugas_mk ON public.tugas (id_mk);
CREATE INDEX IF NOT EXISTS idx_tugas_deadline ON public.tugas (deadline);
CREATE INDEX IF NOT EXISTS idx_tugas_updated_at ON public.tugas (updated_at DESC);

-- 1.6 LAMPIRAN (Materi kuliah, instruksi, referensi, dan dokumen pendukung)
CREATE TABLE IF NOT EXISTS public.lampiran (
  id_lampiran UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_tugas UUID NOT NULL REFERENCES public.tugas(id_tugas) ON DELETE CASCADE,
  id_pengunggah UUID REFERENCES public.pengguna(id_pengguna) ON DELETE SET NULL,
  nama_file TEXT NOT NULL CHECK (char_length(trim(nama_file)) >= 1),
  lokasi_file TEXT NOT NULL UNIQUE,
  jenis_file TEXT NOT NULL,
  ukuran_file BIGINT NOT NULL CHECK (ukuran_file > 0 AND ukuran_file <= 10485760),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lampiran_tugas ON public.lampiran (id_tugas);

-- 1.7 RIWAYAT_PERUBAHAN (Audit Log permanen & tidak dapat dimanipulasi user)
CREATE TABLE IF NOT EXISTS public.riwayat_perubahan (
  id_riwayat UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_tugas UUID REFERENCES public.tugas(id_tugas) ON DELETE SET NULL,
  id_pengguna UUID REFERENCES public.pengguna(id_pengguna) ON DELETE SET NULL,
  nama_pengguna TEXT NOT NULL,
  identitas_pengguna TEXT NOT NULL,
  jenis_aktivitas TEXT NOT NULL,
  nama_tugas TEXT NOT NULL,
  nama_field TEXT NOT NULL,
  nilai_sebelumnya TEXT,
  nilai_sesudahnya TEXT,
  waktu_perubahan TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_riwayat_waktu ON public.riwayat_perubahan (waktu_perubahan DESC);
CREATE INDEX IF NOT EXISTS idx_riwayat_tugas ON public.riwayat_perubahan (id_tugas);
CREATE INDEX IF NOT EXISTS idx_riwayat_aktivitas ON public.riwayat_perubahan (jenis_aktivitas);

-- ============================================================================
-- 2. FUNGSI HELPER KEAMANAN & UTILITAS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.pengguna
    WHERE id_pengguna = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_registered_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.pengguna
    WHERE id_pengguna = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.format_wib_timestamp(ts TIMESTAMPTZ, with_time BOOLEAN DEFAULT true)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  local_ts TIMESTAMP;
  bulan_arr TEXT[] := ARRAY[
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  m_idx INTEGER;
BEGIN
  IF ts IS NULL THEN
    RETURN '-';
  END IF;

  local_ts := ts AT TIME ZONE 'Asia/Jakarta';
  m_idx := EXTRACT(MONTH FROM local_ts)::INTEGER;

  IF with_time THEN
    RETURN EXTRACT(DAY FROM local_ts)::INTEGER || ' ' ||
           bulan_arr[m_idx] || ' ' ||
           EXTRACT(YEAR FROM local_ts)::INTEGER || ', pukul ' ||
           to_char(local_ts, 'HH24.MI') || ' WIB';
  ELSE
    RETURN EXTRACT(DAY FROM local_ts)::INTEGER || ' ' ||
           bulan_arr[m_idx] || ' ' ||
           EXTRACT(YEAR FROM local_ts)::INTEGER || ' (tanpa jam spesifik)';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.format_id_date(d DATE)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  bulan_arr TEXT[] := ARRAY[
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  m_idx INTEGER;
BEGIN
  IF d IS NULL THEN
    RETURN '-';
  END IF;
  m_idx := EXTRACT(MONTH FROM d)::INTEGER;
  RETURN EXTRACT(DAY FROM d)::INTEGER || ' ' ||
         bulan_arr[m_idx] || ' ' ||
         EXTRACT(YEAR FROM d)::INTEGER;
END;
$$;

-- ============================================================================
-- 3. RPC REGISTRASI MAHASISWA & MANAJEMEN SEMESTER
-- ============================================================================

-- Mengambil daftar nama mahasiswa yang belum mendaftar (TANPA mengekspos NIM)
CREATE OR REPLACE FUNCTION public.get_unregistered_roster_names()
RETURNS TABLE (
  id_roster UUID,
  nama TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT dm.id_roster, dm.nama
  FROM public.daftar_mahasiswa dm
  WHERE dm.status_akun = 'belum_terdaftar'
  ORDER BY dm.nama ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_unregistered_roster_names() TO anon, authenticated;

-- Memvalidasi NIM terhadap id_roster sebelum auth.signUp
CREATE OR REPLACE FUNCTION public.verify_student_registration(
  p_roster_id UUID,
  p_nim TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_roster public.daftar_mahasiswa%ROWTYPE;
  v_clean_nim TEXT := trim(COALESCE(p_nim, ''));
BEGIN
  IF p_roster_id IS NULL OR v_clean_nim = '' THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', 'Nama mahasiswa dan NIM wajib diisi.'
    );
  END IF;

  SELECT * INTO v_roster
  FROM public.daftar_mahasiswa
  WHERE id_roster = p_roster_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', 'Nama mahasiswa tidak ditemukan pada daftar resmi.'
    );
  END IF;

  IF v_roster.status_akun = 'terdaftar' THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', 'Mahasiswa ini sudah memiliki akun aktif.'
    );
  END IF;

  IF upper(trim(v_roster.nim)) <> upper(v_clean_nim) THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', 'NIM tidak sesuai dengan nama mahasiswa pada daftar resmi.'
    );
  END IF;

  IF EXISTS (SELECT 1 FROM public.pengguna WHERE upper(trim(nim)) = upper(v_clean_nim)) THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', 'NIM ini sudah terdaftar pada akun lain.'
    );
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'nama', v_roster.nama
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_student_registration(UUID, TEXT) TO anon, authenticated;

-- Mengaktifkan tepat satu semester secara atomik (hanya Admin)
CREATE OR REPLACE FUNCTION public.set_active_semester(p_id_semester UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya Admin yang berwenang mengubah semester aktif.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.semester WHERE id_semester = p_id_semester) THEN
    RAISE EXCEPTION 'Semester yang dipilih tidak ditemukan.';
  END IF;

  UPDATE public.semester
  SET status_aktif = false
  WHERE status_aktif = true AND id_semester <> p_id_semester;

  UPDATE public.semester
  SET status_aktif = true
  WHERE id_semester = p_id_semester;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_active_semester(UUID) TO authenticated;

-- ============================================================================
-- 4. TRIGGER AUTENTIKASI, INTEGRITAS DATA & AUDIT LOG OTOMATIS
-- ============================================================================

-- 4.1 Validasi ketat saat registrasi Supabase Auth (auth.users)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_roster_id UUID;
  v_nim TEXT;
  v_roster public.daftar_mahasiswa%ROWTYPE;
  v_jwt_role TEXT;
BEGIN
  v_jwt_role := current_setting('request.jwt.claim.role', true);

  -- Jika user dibuat lewat halaman registrasi publik (membawa id_roster & nim)
  IF NEW.raw_user_meta_data ? 'id_roster' THEN
    v_roster_id := (NEW.raw_user_meta_data->>'id_roster')::UUID;
    v_nim := trim(COALESCE(NEW.raw_user_meta_data->>'nim', ''));

    SELECT * INTO v_roster
    FROM public.daftar_mahasiswa
    WHERE id_roster = v_roster_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Data mahasiswa tidak ditemukan pada daftar resmi.';
    END IF;

    IF v_roster.status_akun = 'terdaftar' THEN
      RAISE EXCEPTION 'Mahasiswa ini sudah terdaftar.';
    END IF;

    IF upper(trim(v_roster.nim)) <> upper(v_nim) THEN
      RAISE EXCEPTION 'NIM tidak cocok dengan daftar mahasiswa resmi.';
    END IF;

    IF EXISTS (SELECT 1 FROM public.pengguna WHERE upper(trim(nim)) = upper(v_roster.nim)) THEN
      RAISE EXCEPTION 'Satu NIM hanya boleh memiliki satu akun.';
    END IF;

    -- Selalu paksa role = 'mahasiswa' (abaikan klaim role dari klien)
    INSERT INTO public.pengguna (id_pengguna, nama, nim, email, role)
    VALUES (
      NEW.id,
      v_roster.nama,
      v_roster.nim,
      lower(trim(NEW.email)),
      'mahasiswa'
    );

    UPDATE public.daftar_mahasiswa
    SET status_akun = 'terdaftar',
        updated_at = now()
    WHERE id_roster = v_roster.id_roster;

    RETURN NEW;
  END IF;

  -- Jika dipanggil dari API publik (anon) tanpa id_roster, tolak registrasi liar
  IF v_jwt_role = 'anon' THEN
    RAISE EXCEPTION 'Registrasi publik wajib melalui verifikasi daftar mahasiswa resmi.';
  END IF;

  -- Jika dibuat oleh Admin/Dashboard Supabase (mis. untuk akun Admin), izinkan pembuatan auth.users
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- 4.2 Cegah non-admin mengubah role atau NIM pada tabel pengguna
CREATE OR REPLACE FUNCTION public.guard_pengguna_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin untuk mengubah role pengguna.';
    END IF;
    IF NEW.nim IS DISTINCT FROM OLD.nim THEN
      RAISE EXCEPTION 'Hanya Admin yang dapat mengubah NIM.';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Perubahan email dikelola oleh sistem autentikasi.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_pengguna_update ON public.pengguna;
CREATE TRIGGER trg_guard_pengguna_update
  BEFORE UPDATE ON public.pengguna
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_pengguna_update();

-- 4.3 Jaga integritas pembuat & timestamp tugas
CREATE OR REPLACE FUNCTION public.before_tugas_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.id_pembuat := auth.uid();
      NEW.id_pembaru_terakhir := auth.uid();
    END IF;
    NEW.created_at := now();
    NEW.updated_at := now();
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.id_pembuat := OLD.id_pembuat;
    NEW.created_at := OLD.created_at;
    IF auth.uid() IS NOT NULL THEN
      NEW.id_pembaru_terakhir := auth.uid();
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_tugas_write ON public.tugas;
CREATE TRIGGER trg_before_tugas_write
  BEFORE INSERT OR UPDATE ON public.tugas
  FOR EACH ROW
  EXECUTE FUNCTION public.before_tugas_write();

-- 4.4 Audit Log otomatis untuk INSERT / UPDATE / DELETE pada tabel TUGAS
CREATE OR REPLACE FUNCTION public.audit_tugas_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID;
  v_actor_name TEXT := 'Sistem';
  v_actor_ident TEXT := 'SYSTEM';
  v_old_mk TEXT;
  v_new_mk TEXT;
BEGIN
  v_actor_id := auth.uid();

  IF v_actor_id IS NOT NULL THEN
    SELECT nama, COALESCE(nim, email)
    INTO v_actor_name, v_actor_ident
    FROM public.pengguna
    WHERE id_pengguna = v_actor_id;

    v_actor_name := COALESCE(v_actor_name, 'Pengguna');
    v_actor_ident := COALESCE(v_actor_ident, v_actor_id::TEXT);
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT nama_mk INTO v_new_mk FROM public.mata_kuliah WHERE id_mk = NEW.id_mk;

    INSERT INTO public.riwayat_perubahan (
      id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
      jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
    ) VALUES (
      NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
      'Menambahkan informasi tugas', NEW.judul_tugas, 'Tugas Baru',
      '-',
      'Mata Kuliah: ' || COALESCE(v_new_mk, '-') || ' | Deadline: ' || public.format_wib_timestamp(NEW.deadline, NEW.punya_jam_deadline)
    );
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.id_mk IS DISTINCT FROM OLD.id_mk THEN
      SELECT nama_mk INTO v_old_mk FROM public.mata_kuliah WHERE id_mk = OLD.id_mk;
      SELECT nama_mk INTO v_new_mk FROM public.mata_kuliah WHERE id_mk = NEW.id_mk;
      INSERT INTO public.riwayat_perubahan (
        id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
        jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
      ) VALUES (
        NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
        'Mengubah mata kuliah tugas', NEW.judul_tugas, 'Mata Kuliah',
        COALESCE(v_old_mk, '-'), COALESCE(v_new_mk, '-')
      );
    END IF;

    IF NEW.judul_tugas IS DISTINCT FROM OLD.judul_tugas THEN
      INSERT INTO public.riwayat_perubahan (
        id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
        jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
      ) VALUES (
        NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
        'Mengubah judul tugas', NEW.judul_tugas, 'Judul Tugas',
        OLD.judul_tugas, NEW.judul_tugas
      );
    END IF;

    IF NEW.deskripsi IS DISTINCT FROM OLD.deskripsi THEN
      INSERT INTO public.riwayat_perubahan (
        id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
        jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
      ) VALUES (
        NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
        'Mengubah instruksi tugas', NEW.judul_tugas, 'Instruksi / Deskripsi',
        NULLIF(OLD.deskripsi, ''), NULLIF(NEW.deskripsi, '')
      );
    END IF;

    IF NEW.tanggal_diberikan IS DISTINCT FROM OLD.tanggal_diberikan THEN
      INSERT INTO public.riwayat_perubahan (
        id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
        jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
      ) VALUES (
        NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
        'Mengubah tanggal diberikan', NEW.judul_tugas, 'Tanggal Diberikan',
        public.format_id_date(OLD.tanggal_diberikan), public.format_id_date(NEW.tanggal_diberikan)
      );
    END IF;

    IF NEW.deadline IS DISTINCT FROM OLD.deadline OR NEW.punya_jam_deadline IS DISTINCT FROM OLD.punya_jam_deadline THEN
      INSERT INTO public.riwayat_perubahan (
        id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
        jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
      ) VALUES (
        NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
        'Mengubah deadline tugas', NEW.judul_tugas, 'Deadline',
        public.format_wib_timestamp(OLD.deadline, OLD.punya_jam_deadline),
        public.format_wib_timestamp(NEW.deadline, NEW.punya_jam_deadline)
      );
    END IF;

    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    SELECT nama_mk INTO v_old_mk FROM public.mata_kuliah WHERE id_mk = OLD.id_mk;

    INSERT INTO public.riwayat_perubahan (
      id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
      jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
    ) VALUES (
      NULL, v_actor_id, v_actor_name, v_actor_ident,
      'Menghapus informasi tugas', OLD.judul_tugas, 'Status Tugas',
      'Mata Kuliah: ' || COALESCE(v_old_mk, '-') || ' | Deadline: ' || public.format_wib_timestamp(OLD.deadline, OLD.punya_jam_deadline),
      'Dihapus oleh Admin'
    );
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_tugas_changes ON public.tugas;
CREATE TRIGGER trg_audit_tugas_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.tugas
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_tugas_changes();

-- 4.5 Audit Log otomatis untuk lampiran (Tambah, Ganti, Hapus)
CREATE OR REPLACE FUNCTION public.before_lampiran_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.id_pengunggah := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_lampiran_insert ON public.lampiran;
CREATE TRIGGER trg_before_lampiran_insert
  BEFORE INSERT ON public.lampiran
  FOR EACH ROW
  EXECUTE FUNCTION public.before_lampiran_insert();

CREATE OR REPLACE FUNCTION public.audit_lampiran_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID;
  v_actor_name TEXT := 'Sistem';
  v_actor_ident TEXT := 'SYSTEM';
  v_judul_tugas TEXT;
  v_tugas_exists BOOLEAN := false;
BEGIN
  v_actor_id := auth.uid();

  IF v_actor_id IS NOT NULL THEN
    SELECT nama, COALESCE(nim, email)
    INTO v_actor_name, v_actor_ident
    FROM public.pengguna
    WHERE id_pengguna = v_actor_id;

    v_actor_name := COALESCE(v_actor_name, 'Pengguna');
    v_actor_ident := COALESCE(v_actor_ident, v_actor_id::TEXT);
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT judul_tugas INTO v_judul_tugas FROM public.tugas WHERE id_tugas = NEW.id_tugas;

    INSERT INTO public.riwayat_perubahan (
      id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
      jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
    ) VALUES (
      NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
      'Menambahkan lampiran', COALESCE(v_judul_tugas, 'Tugas'), 'Lampiran',
      '-', NEW.nama_file || ' (' || round((NEW.ukuran_file::NUMERIC / 1024.0), 1) || ' KB)'
    );
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    SELECT judul_tugas INTO v_judul_tugas FROM public.tugas WHERE id_tugas = NEW.id_tugas;

    INSERT INTO public.riwayat_perubahan (
      id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
      jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
    ) VALUES (
      NEW.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
      'Mengganti lampiran', COALESCE(v_judul_tugas, 'Tugas'), 'Lampiran',
      OLD.nama_file, NEW.nama_file || ' (' || round((NEW.ukuran_file::NUMERIC / 1024.0), 1) || ' KB)'
    );
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    SELECT judul_tugas INTO v_judul_tugas FROM public.tugas WHERE id_tugas = OLD.id_tugas;
    v_tugas_exists := FOUND;

    -- Hindari duplikasi log jika lampiran ikut terhapus karena penghapusan tugas induk
    IF v_tugas_exists THEN
      INSERT INTO public.riwayat_perubahan (
        id_tugas, id_pengguna, nama_pengguna, identitas_pengguna,
        jenis_aktivitas, nama_tugas, nama_field, nilai_sebelumnya, nilai_sesudahnya
      ) VALUES (
        OLD.id_tugas, v_actor_id, v_actor_name, v_actor_ident,
        'Menghapus lampiran', v_judul_tugas, 'Lampiran',
        OLD.nama_file, 'Dihapus'
      );
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_lampiran_changes ON public.lampiran;
CREATE TRIGGER trg_audit_lampiran_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.lampiran
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_lampiran_changes();

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) & HAK AKSES
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_registered_user() TO authenticated;

REVOKE ALL ON TABLE public.daftar_mahasiswa FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.daftar_mahasiswa TO authenticated;

REVOKE ALL ON TABLE public.pengguna FROM anon;
REVOKE INSERT ON TABLE public.pengguna FROM authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.pengguna TO authenticated;

REVOKE ALL ON TABLE public.semester FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.semester TO authenticated;

REVOKE ALL ON TABLE public.mata_kuliah FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mata_kuliah TO authenticated;

REVOKE ALL ON TABLE public.tugas FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tugas TO authenticated;

REVOKE ALL ON TABLE public.lampiran FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lampiran TO authenticated;

ALTER TABLE public.daftar_mahasiswa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengguna ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semester ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mata_kuliah ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tugas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lampiran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.riwayat_perubahan ENABLE ROW LEVEL SECURITY;

-- DAFTAR_MAHASISWA: hanya Admin yang bisa membaca dan mengelola langsung
DROP POLICY IF EXISTS "Admin kelola daftar_mahasiswa" ON public.daftar_mahasiswa;
CREATE POLICY "Admin kelola daftar_mahasiswa"
  ON public.daftar_mahasiswa
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PENGGUNA: pengguna terdaftar bisa melihat profil pengguna lain (untuk info pembuat/pembaru);
-- update oleh diri sendiri (kolom role/nim dilindungi trigger) atau Admin; delete hanya Admin.
DROP POLICY IF EXISTS "Pengguna terdaftar lihat pengguna" ON public.pengguna;
CREATE POLICY "Pengguna terdaftar lihat pengguna"
  ON public.pengguna
  FOR SELECT
  TO authenticated
  USING (public.is_registered_user());

DROP POLICY IF EXISTS "Pengguna atau Admin update pengguna" ON public.pengguna;
CREATE POLICY "Pengguna atau Admin update pengguna"
  ON public.pengguna
  FOR UPDATE
  TO authenticated
  USING (public.is_admin() OR auth.uid() = id_pengguna)
  WITH CHECK (public.is_admin() OR auth.uid() = id_pengguna);

DROP POLICY IF EXISTS "Admin hapus pengguna" ON public.pengguna;
CREATE POLICY "Admin hapus pengguna"
  ON public.pengguna
  FOR DELETE
  TO authenticated
  USING (public.is_admin() AND auth.uid() <> id_pengguna);

-- SEMESTER: semua pengguna terdaftar boleh melihat; hanya Admin boleh kelola
DROP POLICY IF EXISTS "Pengguna terdaftar lihat semester" ON public.semester;
CREATE POLICY "Pengguna terdaftar lihat semester"
  ON public.semester
  FOR SELECT
  TO authenticated
  USING (public.is_registered_user());

DROP POLICY IF EXISTS "Admin kelola semester" ON public.semester;
CREATE POLICY "Admin kelola semester"
  ON public.semester
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- MATA_KULIAH: semua pengguna terdaftar boleh melihat; hanya Admin boleh kelola
DROP POLICY IF EXISTS "Pengguna terdaftar lihat mata_kuliah" ON public.mata_kuliah;
CREATE POLICY "Pengguna terdaftar lihat mata_kuliah"
  ON public.mata_kuliah
  FOR SELECT
  TO authenticated
  USING (public.is_registered_user());

DROP POLICY IF EXISTS "Admin kelola mata_kuliah" ON public.mata_kuliah;
CREATE POLICY "Admin kelola mata_kuliah"
  ON public.mata_kuliah
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- TUGAS: semua pengguna terdaftar boleh melihat, menambah, dan mengedit tugas siapa pun;
-- HANYA Admin yang boleh menghapus tugas!
DROP POLICY IF EXISTS "Pengguna terdaftar lihat tugas" ON public.tugas;
CREATE POLICY "Pengguna terdaftar lihat tugas"
  ON public.tugas
  FOR SELECT
  TO authenticated
  USING (public.is_registered_user());

DROP POLICY IF EXISTS "Pengguna terdaftar tambah tugas" ON public.tugas;
CREATE POLICY "Pengguna terdaftar tambah tugas"
  ON public.tugas
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_registered_user());

DROP POLICY IF EXISTS "Pengguna terdaftar edit tugas" ON public.tugas;
CREATE POLICY "Pengguna terdaftar edit tugas"
  ON public.tugas
  FOR UPDATE
  TO authenticated
  USING (public.is_registered_user())
  WITH CHECK (public.is_registered_user());

DROP POLICY IF EXISTS "Hanya Admin hapus tugas" ON public.tugas;
CREATE POLICY "Hanya Admin hapus tugas"
  ON public.tugas
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- LAMPIRAN: semua pengguna terdaftar boleh melihat dan menambah lampiran;
-- Penggantian/penghapusan lampiran diperbolehkan untuk Admin atau pengunggahnya sendiri.
DROP POLICY IF EXISTS "Pengguna terdaftar lihat lampiran" ON public.lampiran;
CREATE POLICY "Pengguna terdaftar lihat lampiran"
  ON public.lampiran
  FOR SELECT
  TO authenticated
  USING (public.is_registered_user());

DROP POLICY IF EXISTS "Pengguna terdaftar tambah lampiran" ON public.lampiran;
CREATE POLICY "Pengguna terdaftar tambah lampiran"
  ON public.lampiran
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_registered_user());

DROP POLICY IF EXISTS "Admin atau pengunggah update lampiran" ON public.lampiran;
CREATE POLICY "Admin atau pengunggah update lampiran"
  ON public.lampiran
  FOR UPDATE
  TO authenticated
  USING (public.is_admin() OR id_pengunggah = auth.uid())
  WITH CHECK (public.is_admin() OR id_pengunggah = auth.uid());

DROP POLICY IF EXISTS "Admin atau pengunggah hapus lampiran" ON public.lampiran;
CREATE POLICY "Admin atau pengunggah hapus lampiran"
  ON public.lampiran
  FOR DELETE
  TO authenticated
  USING (public.is_admin() OR id_pengunggah = auth.uid());

-- RIWAYAT_PERUBAHAN (AUDIT LOG): hanya dapat dibaca; TIDAK BISA di-insert/update/delete oleh client
DROP POLICY IF EXISTS "Pengguna terdaftar lihat riwayat" ON public.riwayat_perubahan;
CREATE POLICY "Pengguna terdaftar lihat riwayat"
  ON public.riwayat_perubahan
  FOR SELECT
  TO authenticated
  USING (public.is_registered_user());

REVOKE ALL ON TABLE public.riwayat_perubahan FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.riwayat_perubahan FROM authenticated;
GRANT SELECT ON TABLE public.riwayat_perubahan TO authenticated;

-- ============================================================================
-- 6. SUPABASE STORAGE BUCKET & POLICY (LAMPIRAN)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'lampiran-tugas',
  'lampiran-tugas',
  false,
  10485760, -- 10 MB
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.rar',
    'application/x-rar-compressed'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Pengguna terdaftar baca storage lampiran" ON storage.objects;
CREATE POLICY "Pengguna terdaftar baca storage lampiran"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'lampiran-tugas' AND public.is_registered_user());

DROP POLICY IF EXISTS "Pengguna terdaftar unggah storage lampiran" ON storage.objects;
CREATE POLICY "Pengguna terdaftar unggah storage lampiran"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'lampiran-tugas' AND public.is_registered_user());

DROP POLICY IF EXISTS "Admin atau pengunggah hapus storage lampiran" ON storage.objects;
CREATE POLICY "Admin atau pengunggah hapus storage lampiran"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'lampiran-tugas'
    AND (public.is_admin() OR owner = auth.uid())
  );

-- ============================================================================
-- 7. DATA AWAL SEMESTER (OPSIONAL — AMAN TANPA DATA MAHASISWA PALSU)
-- ============================================================================
-- Anda dapat langsung menambahkan semester awal (mis. Semester 3) tanpa mengarang
-- nama/NIM mahasiswa. Data daftar mahasiswa resmi diisi oleh Admin melalui aplikasi.
INSERT INTO public.semester (nama_semester, status_aktif)
VALUES ('Semester 3', true)
ON CONFLICT (nama_semester) DO NOTHING;
