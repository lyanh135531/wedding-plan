export interface DocumentRecord {
  id: string;
  originalName: string;
  mimeType: string;
  fileSizeBytes: string;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
}

export type DocumentTypeFilter = 'all' | 'image' | 'pdf';

export function isImageMime(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith('image/');
}

export function isPdfMime(mimeType: string): boolean {
  return mimeType.toLowerCase().includes('pdf');
}

export function formatFileKindLabel(mimeType: string): string {
  if (isImageMime(mimeType)) return 'Hình ảnh';
  if (isPdfMime(mimeType)) return 'Tài liệu PDF';
  return 'Tệp đính kèm';
}

export function formatFileSize(bytesStr: string | number): string {
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export interface DocumentSummaryStats {
  totalItems: number;
  imageCount: number;
  pdfCount: number;
  otherCount: number;
}

export function computeDocumentSummary(
  files: DocumentRecord[],
  totalItems: number
): DocumentSummaryStats {
  let imageCount = 0;
  let pdfCount = 0;
  let otherCount = 0;

  for (const file of files) {
    if (isImageMime(file.mimeType)) imageCount++;
    else if (isPdfMime(file.mimeType)) pdfCount++;
    else otherCount++;
  }

  return {
    totalItems,
    imageCount,
    pdfCount,
    otherCount,
  };
}

export function filterDocumentsByType(
  files: DocumentRecord[],
  typeFilter: DocumentTypeFilter
): DocumentRecord[] {
  if (typeFilter === 'all') return files;
  if (typeFilter === 'image') return files.filter((f) => isImageMime(f.mimeType));
  return files.filter((f) => isPdfMime(f.mimeType));
}
