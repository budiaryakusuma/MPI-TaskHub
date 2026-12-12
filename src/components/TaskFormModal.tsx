import { useEffect, useState } from 'react';
import { AlertCircle, Paperclip, Upload, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { MataKuliah, Tugas } from '../types/database';
import {
  formatFileSize,
  sanitizeStorageFileName,
  validateAttachmentFile,
} from '../utils/attachments';
import {
  buildJakartaDeadlineIso,
  toJakartaDateInput,
  toJakartaTimeInput,
} from '../utils/date';
import { AttachmentSection } from './AttachmentSection';

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  courses: MataKuliah[];
  initialTask?: Tugas | null;
  defaultCourseId?: string;
  onSaved: () => Promise<void> | void;
}

export function TaskFormModal({
  open,
  onClose,
  courses,
  initialTask,
  defaultCourseId,
  onSaved,
}: TaskFormModalProps) {
  const { user } = useAuth();

  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [givenDate, setGivenDate] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [hasDeadlineTime, setHasDeadlineTime] = useState(true);
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setQueuedFiles([]);

    if (initialTask) {
      setCourseId(initialTask.id_mk);
      setTitle(initialTask.judul_tugas);
      setDescription(initialTask.deskripsi);
      setGivenDate(initialTask.tanggal_diberikan);
      setDeadlineDate(toJakartaDateInput(initialTask.deadline));
      setHasDeadlineTime(initialTask.punya_jam_deadline);
      setDeadlineTime(
        initialTask.punya_jam_deadline ? toJakartaTimeInput(initialTask.deadline) : '23:59'
      );
    } else {
      const today = toJakartaDateInput(new Date().toISOString());
      setCourseId(defaultCourseId || courses[0]?.id_mk || '');
      setTitle('');
      setDescription('');
      setGivenDate(today);
      setDeadlineDate(today);
      setHasDeadlineTime(true);
      setDeadlineTime('23:59');
    }
  }, [open, initialTask, defaultCourseId, courses]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    for (const file of selected) {
      const validationMsg = validateAttachmentFile(file);
      if (validationMsg) {
        setError(validationMsg);
        return;
      }
    }

    setError(null);
    setQueuedFiles((prev) => [...prev, ...selected]);
  };

  const removeQueuedFile = (index: number) => {
    setQueuedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user) return;
    setError(null);

    const cleanTitle = title.trim();
    if (!courseId) {
      setError('Mata kuliah wajib dipilih.');
      return;
    }
    if (cleanTitle.length < 3) {
      setError('Judul tugas minimal 3 karakter.');
      return;
    }
    if (!givenDate || !deadlineDate) {
      setError('Tanggal diberikan dan tanggal deadline wajib diisi.');
      return;
    }

    const deadlineIso = buildJakartaDeadlineIso(deadlineDate, deadlineTime, hasDeadlineTime);
    setSaving(true);

    let savedTaskId = initialTask?.id_tugas || '';

    if (initialTask) {
      const { error: updateErr } = await supabase
        .from('tugas')
        .update({
          id_mk: courseId,
          judul_tugas: cleanTitle,
          deskripsi: description.trim(),
          tanggal_diberikan: givenDate,
          deadline: deadlineIso,
          punya_jam_deadline: hasDeadlineTime,
        })
        .eq('id_tugas', initialTask.id_tugas);

      if (updateErr) {
        setSaving(false);
        setError(updateErr.message);
        return;
      }
    } else {
      const { data: insertedTask, error: insertErr } = await supabase
        .from('tugas')
        .insert({
          id_mk: courseId,
          judul_tugas: cleanTitle,
          deskripsi: description.trim(),
          tanggal_diberikan: givenDate,
          deadline: deadlineIso,
          punya_jam_deadline: hasDeadlineTime,
        })
        .select('id_tugas')
        .single();

      if (insertErr || !insertedTask) {
        setSaving(false);
        setError(insertErr?.message || 'Gagal menyimpan informasi tugas.');
        return;
      }

      savedTaskId = (insertedTask as { id_tugas: string }).id_tugas;
    }

    // Unggah lampiran baru jika ada
    for (const file of queuedFiles) {
      const storagePath = `${savedTaskId}/${Date.now()}-${sanitizeStorageFileName(file.name)}`;
      const { error: uploadErr } = await supabase.storage
        .from('lampiran-tugas')
        .upload(storagePath, file, { upsert: false });

      if (uploadErr) {
        setSaving(false);
        setError(`Tugas tersimpan, tetapi gagal mengunggah "${file.name}": ${uploadErr.message}`);
        await onSaved();
        return;
      }

      const { error: metaErr } = await supabase.from('lampiran').insert({
        id_tugas: savedTaskId,
        nama_file: file.name,
        lokasi_file: storagePath,
        jenis_file: file.type || file.name.split('.').pop()?.toUpperCase() || 'FILE',
        ukuran_file: file.size,
      });

      if (metaErr) {
        await supabase.storage.from('lampiran-tugas').remove([storagePath]);
        setSaving(false);
        setError(`Gagal menyimpan metadata lampiran "${file.name}": ${metaErr.message}`);
        await onSaved();
        return;
      }
    }

    setSaving(false);
    await onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-navy-900">
              {initialTask ? 'Edit Informasi Tugas' : 'Tambah Informasi Tugas'}
            </h2>
            <p className="text-xs text-slate-500">
              Setiap penambahan atau perubahan otomatis dicatat dalam Audit Log.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup formulir"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="task-mk" className="mb-1.5 block text-sm font-medium text-slate-700">
              Mata Kuliah
            </label>
            <select
              id="task-mk"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="input-field"
              required
            >
              <option value="">-- Pilih Mata Kuliah --</option>
              {courses.map((mk) => (
                <option key={mk.id_mk} value={mk.id_mk}>
                  {mk.kode_mk ? `[${mk.kode_mk}] ` : ''}
                  {mk.nama_mk}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-title" className="mb-1.5 block text-sm font-medium text-slate-700">
              Judul Tugas
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Resume Bab 4 Manajemen Kurikulum Pesantren"
              className="input-field"
              required
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
              Deskripsi / Instruksi Pengerjaan
            </label>
            <textarea
              id="task-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tuliskan instruksi lengkap dari dosen, format penulisan, ketentuan kelompok, atau sumber referensi..."
              className="input-field resize-y"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-given-date"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Tanggal Diberikan
              </label>
              <input
                id="task-given-date"
                type="date"
                value={givenDate}
                onChange={(e) => setGivenDate(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div>
              <label
                htmlFor="task-deadline-date"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Tanggal Deadline
              </label>
              <input
                id="task-deadline-date"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={hasDeadlineTime}
                  onChange={(e) => setHasDeadlineTime(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-800 focus:ring-sky-500"
                />
                <span>Tentukan jam deadline spesifik (WIB)</span>
              </label>

              {hasDeadlineTime && (
                <input
                  type="time"
                  value={deadlineTime}
                  onChange={(e) => setDeadlineTime(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  required
                />
              )}
            </div>
          </div>

          {initialTask && initialTask.lampiran && initialTask.lampiran.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">Lampiran Saat Ini</p>
              <AttachmentSection
                taskId={initialTask.id_tugas}
                attachments={initialTask.lampiran}
                onUpdated={onSaved}
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {initialTask ? 'Tambah Lampiran Pendukung Baru' : 'Lampiran Pendukung (Opsional)'}
            </label>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-navy-500 hover:bg-sky-50/40">
              <Upload className="h-5 w-5 text-navy-700" />
              <span className="text-sm font-medium text-navy-900">
                Pilih file materi, instruksi, atau referensi
              </span>
              <span className="text-xs text-slate-500">
                Maks. 10 MB/file (PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, PNG/JPG/WEBP, ZIP/RAR).
                Bukan untuk upload jawaban tugas.
              </span>
              <input type="file" multiple className="hidden" onChange={handleFileChange} />
            </label>

            {queuedFiles.length > 0 && (
              <ul className="mt-3 space-y-2">
                {queuedFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-navy-900">
                      <Paperclip className="h-3.5 w-3.5 shrink-0 text-navy-700" />
                      <span className="truncate">{file.name}</span>
                      <span className="shrink-0 text-slate-500">({formatFileSize(file.size)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeQueuedFile(idx)}
                      className="ml-2 text-rose-600 hover:text-rose-800"
                    >
                      Hapus
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={saving || courses.length === 0} className="btn-primary">
              {saving
                ? 'Menyimpan...'
                : initialTask
                  ? 'Simpan Perubahan'
                  : 'Publikasikan Informasi Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
