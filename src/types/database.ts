export type UserRole = 'admin' | 'mahasiswa';

export type AccountStatus = 'belum_terdaftar' | 'terdaftar';

export interface DaftarMahasiswa {
  id_roster: string;
  nama: string;
  nim: string;
  status_akun: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface RosterOption {
  id_roster: string;
  nama: string;
}

export interface Pengguna {
  id_pengguna: string;
  nama: string;
  nim: string | null;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Semester {
  id_semester: string;
  nama_semester: string;
  status_aktif: boolean;
  created_at: string;
}

export interface MataKuliah {
  id_mk: string;
  kode_mk: string | null;
  nama_mk: string;
  id_semester: string;
  created_at: string;
  semester?: Semester;
}

export interface Lampiran {
  id_lampiran: string;
  id_tugas: string;
  id_pengunggah: string | null;
  nama_file: string;
  lokasi_file: string;
  jenis_file: string;
  ukuran_file: number;
  created_at: string;
  pengunggah?: Pick<Pengguna, 'id_pengguna' | 'nama' | 'nim' | 'role'> | null;
}

export interface Tugas {
  id_tugas: string;
  id_mk: string;
  id_pembuat: string | null;
  id_pembaru_terakhir: string | null;
  judul_tugas: string;
  deskripsi: string;
  tanggal_diberikan: string;
  deadline: string;
  punya_jam_deadline: boolean;
  created_at: string;
  updated_at: string;
  mata_kuliah?: MataKuliah & { semester?: Semester };
  pembuat?: Pick<Pengguna, 'id_pengguna' | 'nama' | 'nim' | 'role'> | null;
  pembaru_terakhir?: Pick<Pengguna, 'id_pengguna' | 'nama' | 'nim' | 'role'> | null;
  lampiran?: Lampiran[];
}

export interface RiwayatPerubahan {
  id_riwayat: string;
  id_tugas: string | null;
  id_pengguna: string | null;
  nama_pengguna: string;
  identitas_pengguna: string;
  jenis_aktivitas: string;
  nama_tugas: string;
  nama_field: string;
  nilai_sebelumnya: string | null;
  nilai_sesudahnya: string | null;
  waktu_perubahan: string;
}
