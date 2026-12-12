import { useRef, useState } from 'react';
import {
  Download,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Paperclip,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Lampiran } from '../types/database';
import {
  formatFileSize,
  sanitizeStorageFileName,
  validateAttachmentFile,
} from '../utils/attachments';
import { formatIndonesianDateTime } from '../utils/date';

interface AttachmentSectionProps {
  taskId: string;
  attachments: Lampiran[];
  onUpdated: () => Promise<void> | void;
  readOnly?: boolean;
}

function getFileIcon(jenisFile: string, namaFile: string) {
  const lower = `${jenisFile} ${namaFile}`.toLowerCase();
  if (lower.includes('image') || /\.(png|jpe?g|webp)$/.test(lower)) {
    return FileImage;
  }
  if (lower.includes('sheet') || lower.includes('excel') || /\.(xls|xlsx)$/.test(lower)) {
    return FileSpreadsheet;
  }
  if (lower.includes('zip') || lower.includes('rar')) {
    return FileArchive;
  }
  return FileText;
}

export function AttachmentSection({
  taskId,
  attachments,
  onUpdated,
  readOnly = false,
}: AttachmentSectionProps) {
  const { profile } = useAuth();
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingItem, setReplacingItem] = useState<Lampiran | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManageAttachment = (item: Lampiran) =>
    !readOnly && (profile?.role === 'admin' || item.id_pengunggah === profile?.id_pengguna);

  const handleDownload = async (item: Lampiran) => {
    if (!supabase) return;
    setError(null);
    setBusyId(item.id_lampiran);

    const { data, error: urlError } = await supabase.storage
      .from('lampiran-tugas')
      .createSignedUrl(item.lokasi_file, 120, { download: item.nama_file });

    setBusyId(null);

    if (urlError || !data?.signedUrl) {
      setError(urlError?.message || 'Gagal membuat tautan unduhan lampiran.');
      return;
    }

    const link = document.createElement('a');
    link.href = data.signedUrl;
    link.download = item.nama_file;
    link.target = '_blank';
    link.rel = 'noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDelete = async (item: Lampiran) => {
    if (!supabase || !canManageAttachment(item)) return;
    if (!window.confirm(`Hapus lampiran "${item.nama_file}"?`)) return;

    setError(null);
    setBusyId(item.id_lampiran);

    const { error: dbErr } = await supabase
      .from('lampiran')
      .delete()
      .eq('id_lampiran', item.id_lampiran);

    if (dbErr) {
      setBusyId(null);
      setError(dbErr.message);
      return;
    }

    await supabase.storage.from('lampiran-tugas').remove([item.lokasi_file]);
    setBusyId(null);
    await onUpdated();
  };

  const triggerReplace = (item: Lampiran) => {
    setReplacingItem(item);
    replaceInputRef.current?.click();
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !replacingItem || !supabase) return;

    const validationError = validateAttachmentFile(file);
    if (validationError) {
      setError(validationError);
      setReplacingItem(null);
      return;
    }

    setError(null);
    setBusyId(replacingItem.id_lampiran);

    const newPath = `${taskId}/${Date.now()}-${sanitizeStorageFileName(file.name)}`;
    const { error: uploadErr } = await supabase.storage
      .from('lampiran-tugas')
      .upload(newPath, file, { upsert: false });

    if (uploadErr) {
      setBusyId(null);
      setReplacingItem(null);
      setError(uploadErr.message);
      return;
    }

    const oldPath = replacingItem.lokasi_file;
    const { error: updateErr } = await supabase
      .from('lampiran')
      .update({
        nama_file: file.name,
        lokasi_file: newPath,
        jenis_file: file.type || file.name.split('.').pop()?.toUpperCase() || 'FILE',
        ukuran_file: file.size,
      })
      .eq('id_lampiran', replacingItem.id_lampiran);

    if (updateErr) {
      await supabase.storage.from('lampiran-tugas').remove([newPath]);
      setBusyId(null);
      setReplacingItem(null);
      setError(updateErr.message);
      return;
    }

    await supabase.storage.from('lampiran-tugas').remove([oldPath]);
    setBusyId(null);
    setReplacingItem(null);
    await onUpdated();
  };

  return (
    <div className="space-y-3">
      <input
        ref={replaceInputRef}
        type="file"
        className="hidden"
        onChange={handleReplaceFile}
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {attachments.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-sm text-slate-500">
          <Paperclip className="h-4 w-4 text-slate-400" />
          <span>Belum ada file materi, instruksi, atau referensi yang dilampirkan.</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {attachments.map((item) => {
            const Icon = getFileIcon(item.jenis_file, item.nama_file);
            const isBusy = busyId === item.id_lampiran;
            const extLabel =
              item.nama_file.split('.').pop()?.toUpperCase() || item.jenis_file || 'FILE';

            return (
              <div
                key={item.id_lampiran}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-navy-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">{item.nama_file}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-medium text-navy-700">{extLabel}</span> •{' '}
                      {formatFileSize(item.ukuran_file)} • Diunggah{' '}
                      {item.pengunggah?.nama || 'Pengguna'} pada{' '}
                      {formatIndonesianDateTime(item.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDownload(item)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Unduh
                  </button>

                  {canManageAttachment(item) && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => triggerReplace(item)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                        title="Ganti file lampiran"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Ganti
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                        title="Hapus lampiran"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
