'use client';

import * as React from 'react';
import {
  Archive,
  ArchiveRestore,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Search,
  Upload,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { api, jsonBody } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import { DocumentEditModal } from './DocumentEditModal';
import {
  type DocumentRecord,
  type DocumentTypeFilter,
  computeDocumentSummary,
  filterDocumentsByType,
  formatFileKindLabel,
  formatFileSize,
  isImageMime,
} from './documentHelpers';

export function LiveDocumentsWorkspace() {
  const { isOwner } = useRole();

  const [files, setFiles] = React.useState<DocumentRecord[]>([]);
  const [archived, setArchived] = React.useState(false);
  const [typeFilter, setTypeFilter] = React.useState<DocumentTypeFilter>('all');
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(25);
  const [totalItems, setTotalItems] = React.useState(0);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();

  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [revision, setRevision] = React.useState(0);
  const [query, setQuery] = React.useState('');
  const [uploadResults, setUploadResults] = React.useState<string[]>([]);
  const [editTarget, setEditTarget] = React.useState<DocumentRecord | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const uploadRef = React.useRef(false);
  const searchInputId = React.useId();

  React.useEffect(() => {
    const controller = new AbortController();
    const offset = (currentPage - 1) * pageSize;
    const filterKey = `${currentPage}:${pageSize}:${archived}:${query}:${revision}`;
    beginLoad(filterKey);
    setError(null);

    api<{ data: DocumentRecord[]; total?: number; hasMore: boolean }>(
      `/api/v1/documents?offset=${offset}&limit=${pageSize}&archived=${archived}&q=${encodeURIComponent(query)}`,
      { signal: controller.signal }
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setFiles(result.data);
          setTotalItems(result.total ?? offset + result.data.length);
          markLoaded(filterKey);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError((failure as Error).message || 'Không thể tải tài liệu.');
          finishLoad();
        }
      });

    return () => controller.abort();
  }, [currentPage, pageSize, revision, archived, query, beginLoad, markLoaded, finishLoad]);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const selectedFiles = Array.from(input.files || []);
    if (!selectedFiles.length || uploadRef.current) return;
    if (selectedFiles.length > 20) {
      setError('Chọn tối đa 20 tệp mỗi lần.');
      input.value = '';
      return;
    }

    uploadRef.current = true;
    setUploading(true);
    setError(null);
    setUploadResults([]);
    const results: string[] = [];
    try {
      for (const file of selectedFiles) {
        try {
          const body = new FormData();
          body.set('file', file);
          body.set('entity_type', 'wedding');
          body.set('is_private', 'true');
          body.set('owner_only', 'true');
          const response = await fetch('/api/upload', { method: 'POST', body });
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || 'Không thể tải tệp lên.');
          results.push(`${file.name}: đã tải lên`);
        } catch (failure) {
          results.push(`${file.name}: ${(failure as Error).message}`);
        }
        setUploadResults([...results]);
      }
      input.value = '';
      setCurrentPage(1);
      setRevision((value) => value + 1);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      uploadRef.current = false;
      setUploading(false);
    }
  };

  const handleToggleArchive = async (file: DocumentRecord) => {
    if (!isOwner || busyId === file.id) return;
    setBusyId(file.id);
    setError(null);
    try {
      const nextArchived = !file.isArchived;
      await api(`/api/v1/documents/${encodeURIComponent(file.id)}`, {
        method: 'PATCH',
        body: jsonBody({
          originalName: file.originalName,
          isArchived: nextArchived,
          expectedUpdatedAt: file.updatedAt,
        }),
      });
      setNotice(
        nextArchived
          ? `Đã chuyển "${file.originalName}" vào lưu trữ.`
          : `Đã khôi phục "${file.originalName}".`
      );
      setRevision((v) => v + 1);
    } catch (failure) {
      setError((failure as Error).message || 'Không thể cập nhật trạng thái lưu trữ.');
    } finally {
      setBusyId(null);
    }
  };

  const summary = React.useMemo(
    () => computeDocumentSummary(files, totalItems),
    [files, totalItems]
  );

  const visibleFiles = React.useMemo(
    () => filterDocumentsByType(files, typeFilter),
    [files, typeFilter]
  );

  return (
    <div className="max-w-7xl mx-auto space-y-5" aria-busy={refreshing || uploading}>
      {/* Hero Forest Emerald Header */}
      <section className="relative overflow-hidden rounded-2xl bg-[#173C33] text-white px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_34px_-16px_rgba(23,60,51,0.38)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#D4BF8F]/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-white/5 blur-2xl"
        />

        <div className="relative space-y-5">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#D4BF8F]/30 px-3 py-0.5 text-[11px] font-medium tracking-wide text-[#EFE1BE]">
                <FolderOpen className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                Lưu giữ mọi chi tiết · Kho lưu trữ cưới
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Tài Liệu &amp; Hình Ảnh
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Lưu giữ hợp đồng nhà cung cấp, ảnh mẫu váy cưới, layout sảnh tiệc và giấy tờ quan trọng trong cùng một nơi riêng tư.
              </p>
            </div>

            {isOwner && (
              <label
                htmlFor="document-upload"
                className={`inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors shrink-0 self-start cursor-pointer ${
                  loading || uploading ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{uploading ? 'Đang tải lên...' : 'Chọn tệp tải lên'}</span>
              </label>
            )}
          </div>

          {/* 3 Glass KPI Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tổng tệp trong mục</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && files.length === 0 ? '—' : `${summary.totalItems} tệp`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                {archived ? 'Đang xem mục lưu trữ' : 'Đang hoạt động'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('image')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Hình ảnh (trang này)</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && files.length === 0 ? '—' : `${summary.imageCount} ảnh`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                JPEG, PNG, WebP (tối đa 20 MB)
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('pdf')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tài liệu PDF (trang này)</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && files.length === 0 ? '—' : `${summary.pdfCount} tệp`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Hợp đồng, báo giá (tối đa 10 MB)
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Owner Dropzone / Upload Card */}
      {isOwner && (
        <section className="surface-card p-5 space-y-3 border-dashed border-[#D4BF8F]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <label
                htmlFor="document-upload"
                className="block text-sm font-semibold text-primary-luxury cursor-pointer"
              >
                Tải tài liệu hoặc ảnh lên
              </label>
              <p className="text-xs text-text-muted">
                {uploading
                  ? 'Đang tải lên...'
                  : 'Chọn cùng lúc tối đa 20 tệp (ảnh ≤ 20 MB, PDF ≤ 10 MB). Lưu trữ riêng tư cho hai bạn.'}
              </p>
            </div>

            <input
              id="document-upload"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={loading || uploading}
              onChange={upload}
              className="text-xs text-text-muted file:mr-3 file:rounded-control file:border file:border-border-subtle file:bg-[#FAF8F4] file:px-3.5 file:py-2 file:text-xs file:font-medium file:text-primary-luxury hover:file:bg-page cursor-pointer"
            />
          </div>

          {uploadResults.length > 0 && (
            <ul
              role="status"
              className="rounded-xl bg-[#FAF8F4] border border-border-subtle px-3.5 py-2.5 text-xs space-y-1 text-text-main"
            >
              {uploadResults.map((result, idx) => (
                <li key={idx}>{result}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {error && (
        <Alert
          variant="danger"
          action={{ label: 'Thử tải lại', onClick: () => setRevision((v) => v + 1) }}
        >
          {error}
        </Alert>
      )}

      {notice && (
        <Alert variant="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {/* Search & Filter Controls */}
      <section className="surface-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-control border border-border-subtle bg-[#FAF8F4] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setArchived(false);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-[6px] font-medium transition-colors ${
                !archived
                  ? 'bg-[#173C33] text-white shadow-2xs'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              Đang sử dụng
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  setArchived(true);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-[6px] font-medium transition-colors ${
                  archived
                    ? 'bg-[#173C33] text-white shadow-2xs'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                Đã lưu trữ
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: 'all', label: 'Tất cả' },
                { value: 'image', label: 'Hình ảnh' },
                { value: 'pdf', label: 'PDF' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.value}
                type="button"
                onClick={() => setTypeFilter(pill.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  typeFilter === pill.value
                    ? 'bg-primary text-white'
                    : 'bg-page text-text-muted hover:text-text-main'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <label htmlFor={searchInputId} className="sr-only">
            Tìm tài liệu theo tên
          </label>
          <div className="relative flex-1 sm:w-72">
            <Search
              className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id={searchInputId}
              type="search"
              aria-label="Tìm tài liệu theo tên"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Tìm theo tên tệp..."
              className="w-full min-h-10 pl-9 pr-3 py-1.5 rounded-control border border-border-control bg-surface text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
        </div>
      </section>

      {/* Documents List */}
      {loading && files.length === 0 ? (
        <div
          role="status"
          aria-label="Đang tải tài liệu"
          className="space-y-2.5 animate-pulse"
        >
          <span className="sr-only">Đang tải tài liệu...</span>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-card bg-surface border border-border-subtle" />
          ))}
        </div>
      ) : visibleFiles.length > 0 ? (
        <div className="space-y-3">
          <ul className="space-y-2.5">
            {visibleFiles.map((file) => {
              const isImg = isImageMime(file.mimeType);
              const fileHref = `/api/files/${file.id}${isOwner ? '' : '?variant=preview'}`;
              const isBusy = busyId === file.id;

              return (
                <li
                  key={file.id}
                  className="surface-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 hover:border-border-control transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    {isImg ? (
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#FAF8F4] border border-border-subtle flex items-center justify-center shrink-0">
                        <ImageIcon className="w-5 h-5 text-[#9A7222]" aria-hidden="true" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#F3F8F5] border border-[#D4E3DA] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-[#173C33]" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          variant={isImg ? 'warning' : 'info'}
                          text={formatFileKindLabel(file.mimeType)}
                          size="sm"
                        />
                        {file.isArchived && (
                          <StatusBadge variant="neutral" text="Đã lưu trữ" size="sm" />
                        )}
                      </div>

                      <a
                        href={fileHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-sm sm:text-base text-primary-luxury hover:text-primary hover:underline break-all inline-flex items-center gap-1.5"
                      >
                        <span>{file.originalName}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
                      </a>

                      <p className="text-xs text-text-muted tabular-nums">
                        {formatFileSize(file.fileSizeBytes)} •{' '}
                        {new Date(file.createdAt).toLocaleDateString('vi-VN', {
                          timeZone: 'Asia/Ho_Chi_Minh',
                        })}
                      </p>
                    </div>
                  </div>

                  {isOwner && (
                    <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setEditTarget(file)}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-page hover:border-border-control transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Đổi tên / Lưu trữ
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleArchive(file)}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-medium text-text-main hover:bg-page transition-colors"
                      >
                        {file.isArchived ? (
                          <>
                            <ArchiveRestore className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            Khôi phục
                          </>
                        ) : (
                          <>
                            <Archive className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                            Lưu trữ
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <Pagination
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setCurrentPage(1);
            }}
            pageSizeOptions={[10, 25, 50, 100]}
            unitLabel="tài liệu"
          />
        </div>
      ) : (
        <EmptyState
          type={query.trim() || typeFilter !== 'all' ? 'no_filter_match' : 'no_data'}
          title={
            archived
              ? 'Chưa có tài liệu nào trong lưu trữ'
              : 'Tài liệu cho ngày chung đôi'
          }
          description={
            archived
              ? 'Các hợp đồng hoặc ảnh cũ sau khi lưu trữ sẽ nằm gọn tại đây.'
              : 'Lưu hợp đồng, hình ảnh và các tài liệu cần thiết trong một không gian riêng, dễ tìm lại khi cần.'
          }
          icon={
            <FileText className="w-7 h-7 text-[#BFA16E]" strokeWidth={1.4} aria-hidden="true" />
          }
        />
      )}

      {/* Rename / Archive Modal */}
      <DocumentEditModal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        file={editTarget}
        onSaved={async (msg) => {
          setNotice(msg);
          setRevision((v) => v + 1);
        }}
      />
    </div>
  );
}
