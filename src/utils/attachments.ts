export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_ATTACHMENT_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'txt',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'zip',
  'rar',
];

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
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
  'application/x-rar-compressed',
]);

export function validateAttachmentFile(file: File): string | null {
  if (file.size <= 0) {
    return `File "${file.name}" kosong dan tidak dapat diunggah.`;
  }
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return `Ukuran file "${file.name}" melebihi batas maksimal 10 MB.`;
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const extAllowed = ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext);
  const mimeAllowed = !file.type || ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type);

  if (!extAllowed || !mimeAllowed) {
    return `Format file "${file.name}" tidak diizinkan. Gunakan PDF, Office (DOCX/PPTX/XLSX), gambar (PNG/JPG/WEBP), TXT, atau arsip (ZIP/RAR).`;
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function sanitizeStorageFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
}
