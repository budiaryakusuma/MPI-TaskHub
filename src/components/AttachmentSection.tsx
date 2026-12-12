import { useRef, useState } from 'react';
import {
  Download,
  Eye,
  X,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Paperclip,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import DOMPurify from 'dompurify';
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
const [previewItem, setPreviewItem] = useState<Lampiran | null>(null);
const [previewUrl, setPreviewUrl] = useState<string | null>(null);
const [previewLoading, setPreviewLoading] = useState(false);
const [excelSheets, setExcelSheets] = useState<
  { name: string; rows: unknown[][] }[]
>([]);

const [wordPreviewHtml, setWordPreviewHtml] = useState<string | null>(null);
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


  const handlePreview = async (item: Lampiran) => {
  if (!supabase) return;

  setError(null);
  setPreviewItem(item);
  setPreviewUrl(null);
  setExcelSheets([]);
  setWordPreviewHtml(null);
  setPreviewLoading(true);

  try {
    const { data, error: urlError } = await supabase.storage
      .from('lampiran-tugas')
      .createSignedUrl(item.lokasi_file, 120);

    if (urlError || !data?.signedUrl) {
      throw new Error(
        urlError?.message || 'Gagal membuka preview lampiran.'
      );
    }

    const fileUrl = data.signedUrl;
    const extension = item.nama_file.split('.').pop()?.toLowerCase();

    setPreviewUrl(fileUrl);

    // Preview Excel
    if (extension === 'xlsx' || extension === 'xls') {
      const response = await fetch(fileUrl);

      if (!response.ok) {
        throw new Error('Gagal mengambil file Excel.');
      }

      const arrayBuffer = await response.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });

      const sheets = workbook.SheetNames.map((name) => {
        const worksheet = workbook.Sheets[name];

        return {
          name,
          rows: XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: '',
          }) as unknown[][],
        };
      });

      setExcelSheets(sheets);
    }

    // Preview Word DOCX
    if (extension === 'docx') {
      const response = await fetch(fileUrl);

      if (!response.ok) {
        throw new Error('Gagal mengambil file Word.');
      }

      const arrayBuffer = await response.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });

      setWordPreviewHtml(DOMPurify.sanitize(result.value));
    }
  } catch (err) {
    setPreviewItem(null);
    setPreviewUrl(null);
    setExcelSheets([]);
    setWordPreviewHtml(null);

    setError(
      err instanceof Error
        ? err.message
        : 'Terjadi kesalahan saat membuka preview.'
    );
  } finally {
    setPreviewLoading(false);
  }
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
                    onClick={() => handlePreview(item)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                    title="Lihat pratinjau lampiran"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>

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


      {previewItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-2 sm:p-6">
          <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-navy-900">
                  {previewItem.nama_file}
                </h3>
                <p className="text-xs text-slate-500">Pratinjau Lampiran</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewItem(null);
                  setPreviewUrl(null);
                }}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                title="Tutup preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3">
              {previewLoading ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-500">
                  Memuat pratinjau...
                </div>
              ) : previewUrl ? (
                /\.(png|jpe?g|webp)$/i.test(previewItem.nama_file) ? (
                  <div className="flex min-h-full items-center justify-center">
                    <img
                      src={previewUrl}
                      alt={previewItem.nama_file}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : /\.pdf$/i.test(previewItem.nama_file) ? (
                  <iframe
                    src={previewUrl}
                    title={previewItem.nama_file}
                    className="h-full min-h-[70vh] w-full rounded-lg bg-white"
                  />
                ) : /\.(xlsx|xls)$/i.test(previewItem.nama_file) ? (
                  <div className="space-y-5">
                    {excelSheets.map((sheet) => (
                      <div
                        key={sheet.name}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                      >
                        <h4 className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-navy-900">
                          {sheet.name}
                        </h4>
                        <div className="overflow-auto">
                          <table className="w-full border-collapse text-xs">
                            <tbody>
                              {sheet.rows.map((row, rowIndex) => (
                                <tr key={rowIndex}>
                                  {row.map((cell, cellIndex) => (
                                    <td
                                      key={cellIndex}
                                      className="border border-slate-200 px-3 py-2 text-slate-700"
                                    >
                                      {String(cell ?? '')}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : /\.docx$/i.test(previewItem.nama_file) ? (
                  <div
                    className="mx-auto min-h-full max-w-4xl rounded-lg bg-white p-6 text-sm leading-7 text-slate-800 shadow-sm sm:p-10"
                    dangerouslySetInnerHTML={{
                      __html: wordPreviewHtml || '<p>Dokumen kosong.</p>',
                    }}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-center text-sm text-slate-600">
                    Format file ini belum didukung untuk preview. Silakan unduh file.
                  </div>
                )
              ) : null}
            </div>
          </div>
        </div>
      )}

</div>
  );
}