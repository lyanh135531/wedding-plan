'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { IMPORT_COLUMNS, readGuestFile } from '@/lib/import/read-file';
import { api, jsonBody } from '@/lib/api/request';
import { useRole } from '@/context/RoleContext';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PermissionDeniedView } from '@/components/layout/PermissionDeniedView';

interface BatchRow {
  rowIndex: number;
  isValid: boolean;
  errorMessages: string[];
}

interface Batch {
  batchId: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  rows: BatchRow[];
}

/**
 * Derive smart default column mapping by case-insensitive header matching.
 */
export function buildInitialColumnMapping(headers: string[]): Record<string, number> {
  return Object.fromEntries(
    IMPORT_COLUMNS.map(([key, label]) => [
      key,
      headers.findIndex(
        (h) =>
          h.trim().toLowerCase() === key || h.trim().toLowerCase() === label.toLowerCase()
      ),
    ])
  );
}

/**
 * Editorial 4-step guest list CSV/XLSX import workspace with dry-run validation and rollback.
 */
export function LiveDataImport() {
  const { isOwner } = useRole();

  const [rows, setRows] = React.useState<string[][]>([]);
  const [mapping, setMapping] = React.useState<Record<string, number>>({});
  const [fileName, setFileName] = React.useState('');
  const [batch, setBatch] = React.useState<Batch | null>(null);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [notice, setNotice] = React.useState('');

  const [confirmCommitOpen, setConfirmCommitOpen] = React.useState(false);
  const [confirmRollbackOpen, setConfirmRollbackOpen] = React.useState(false);

  const lock = React.useRef(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (f) {
      setError((f as Error).message || 'Không thể xử lý tệp dữ liệu.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  if (!isOwner) {
    return (
      <PermissionDeniedView
        title="Nhập dữ liệu chỉ dành cho chủ sở hữu"
        message="Người nhà (family_view) không có quyền tải tệp và thêm hàng loạt khách mời vào hệ thống."
      />
    );
  }

  const currentStep = done ? 4 : batch ? 3 : rows.length > 0 ? 2 : 1;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void run(async () => {
      const data = await readGuestFile(file);
      setRows(data);
      setFileName(file.name);
      setBatch(null);
      setDone(false);
      setNotice('');
      setMapping(buildInitialColumnMapping(data[0] ?? []));
    });
    e.target.value = '';
  };

  const handleDownloadSampleCsv = () => {
    const headerRow = IMPORT_COLUMNS.map(([key]) => key).join(',');
    const sampleRow = [
      'Nguyễn Minh Tuấn',
      "'0901234567",
      'minhtuan@example.com',
      'Quận 1, TP.HCM',
      'groom',
      'adult',
      'Bạn đại học',
      'Ăn thường',
    ].join(',');
    const csvContent = `\uFEFF${headerRow}\n${sampleRow}\n`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mau-danh-sach-khach-moi.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setRows([]);
    setMapping({});
    setFileName('');
    setBatch(null);
    setDone(false);
    setError('');
    setNotice('');
  };

  const handleStage = () => {
    void run(async () => {
      const data = rows.slice(1).map((row) =>
        Object.fromEntries(
          IMPORT_COLUMNS.filter(([key]) => mapping[key] >= 0).map(([key]) => [
            key,
            (row[mapping[key]] || '').trim(),
          ])
        )
      );
      const result = await api<{ data: Batch }>('/api/v1/import/stage', {
        method: 'POST',
        body: jsonBody({ file_name: fileName, rows: data }),
      });
      setBatch(result.data);
    });
  };

  const handleConfirmCommit = () => {
    if (!batch) return;
    setConfirmCommitOpen(false);
    void run(async () => {
      const result = await api<{ data: { committedCount: number } }>(
        `/api/v1/import/${batch.batchId}/commit`,
        { method: 'POST' }
      );
      setDone(true);
      setNotice(
        `Đã nhập ${result.data.committedCount} khách mời vào danh sách thật. Hệ thống tự chống trùng nếu gửi lại cùng lô.`
      );
    });
  };

  const handleConfirmRollback = () => {
    if (!batch) return;
    setConfirmRollbackOpen(false);
    void run(async () => {
      await api(`/api/v1/import/${batch.batchId}/rollback`, { method: 'POST' });
      setBatch(null);
      setRows([]);
      setDone(false);
      setNotice('Đã hoàn tác toàn bộ lô khách vừa nhập.');
    });
  };

  const previewRow = rows[1] ?? [];
  const invalidRows = batch?.rows.filter((r) => !r.isValid) ?? [];

  return (
    <section className="max-w-7xl mx-auto space-y-5" aria-busy={busy}>
      {/* Hero Forest Emerald Header */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173C33] text-white px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_34px_-16px_rgba(23,60,51,0.38)]">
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
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#D4BF8F]/30 px-3 py-0.5 text-[11px] font-medium tracking-wide text-[#EFE1BE]">
                <FileSpreadsheet className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                Trình nhập liệu an toàn · CSV &amp; Excel
              </span>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Nhập Danh Sách Khách Mời
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Chọn tệp → ghép cột → kiểm tra hợp lệ từng dòng → xác nhận nhập. Dữ liệu chỉ được lưu chính thức sau bước xác nhận cuối cùng.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-white/10 text-white border border-white/20 hover:bg-white/15 px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
              >
                <Download className="w-4 h-4 text-[#D4BF8F]" aria-hidden="true" />
                Tải file mẫu CSV
              </button>

              {rows.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReset}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                >
                  Chọn tệp khác
                </button>
              )}
            </div>
          </div>

          {/* 4 Glass Stepper Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {(
              [
                { step: 1, title: 'Bước 01 · Tải tệp nguồn', desc: 'Hỗ trợ CSV, XLSX tối đa 5 MB' },
                { step: 2, title: 'Bước 02 · Ghép cột dữ liệu', desc: 'Khớp họ tên, SĐT, bên mời' },
                { step: 3, title: 'Bước 03 · Kiểm tra trước', desc: 'Phát hiện lỗi trước khi ghi DB' },
                { step: 4, title: 'Bước 04 · Hoàn tất nhập', desc: 'Có thể hoàn tác theo từng lô' },
              ] as const
            ).map((item) => {
              const active = currentStep === item.step;
              const passed = currentStep > item.step;
              return (
                <div
                  key={item.step}
                  className={`rounded-xl px-3.5 py-2.5 border transition-colors ${
                    active
                      ? 'bg-white/15 border-[#D4BF8F]/60'
                      : passed
                      ? 'bg-white/10 border-white/25'
                      : 'bg-white/5 border-white/10 opacity-75'
                  }`}
                >
                  <span
                    className={`text-xs font-semibold block ${
                      active || passed ? 'text-[#EFE1BE]' : 'text-white/80'
                    }`}
                  >
                    {item.title}
                  </span>
                  <span className="text-[11px] text-white/65 block mt-0.5">{item.desc}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError('')}>
          <span className="whitespace-pre-wrap">{error}</span>
        </Alert>
      )}

      {notice && (
        <Alert variant="success" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {/* Step 1: Upload Card */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-medium text-text-main">
              Chọn tệp CSV hoặc XLSX (tối đa 5 MB, 2.000 khách)
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Số điện thoại cần lưu dạng văn bản để không bị mất số 0 đầu. Tệp Excel không được chứa công thức.
            </p>
          </div>
          {fileName && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF6EC] border border-[#D4BF8F] px-3 py-1 text-xs font-medium text-[#6B5329] shrink-0">
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              {fileName}
            </span>
          )}
        </div>

        <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border-control hover:border-[#173C33]/50 bg-page/50 px-6 py-7 cursor-pointer transition-colors">
          <div className="w-11 h-11 rounded-full bg-[#173C33]/10 text-[#173C33] flex items-center justify-center">
            <Upload className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold text-text-main">
            Bấm để chọn tệp từ máy tính (.csv hoặc .xlsx)
          </span>
          <span className="text-xs text-text-muted">
            Dòng đầu tiên của tệp phải là tên tiêu đề các cột
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            disabled={busy}
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>

      {/* Step 2: Column Mapping */}
      {rows.length > 0 && !batch && (
        <div className="surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-subtle">
            <div>
              <h2 className="font-serif text-lg font-medium text-text-main">
                Ghép cột dữ liệu ({Math.max(rows.length - 1, 0)} dòng khách)
              </h2>
              <p className="text-xs text-text-muted">
                Cột Họ và tên (*) là bắt buộc. Các cột còn lại có thể bỏ qua nếu tệp không có.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {IMPORT_COLUMNS.map(([key, label]) => {
              const colIndex = mapping[key] ?? -1;
              const sampleVal = colIndex >= 0 ? previewRow[colIndex] : '';
              return (
                <div
                  key={key}
                  className="rounded-xl bg-page/60 border border-border-subtle p-3.5 space-y-2"
                >
                  <label
                    htmlFor={`map-${key}`}
                    className="block text-xs font-semibold text-text-main"
                  >
                    {label}
                    {key === 'display_name' && <span className="text-danger ml-1">*</span>}
                  </label>
                  <select
                    id={`map-${key}`}
                    disabled={busy}
                    value={colIndex}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                  >
                    <option value={-1}>Không nhập cột này</option>
                    {rows[0].map((header, idx) => (
                      <option key={idx} value={idx}>
                        {header || `Cột ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                  {colIndex >= 0 && (
                    <p className="text-[11px] text-text-muted truncate">
                      Mẫu dòng đầu: <strong className="text-text-main">{sampleVal || '—'}</strong>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end pt-2 border-t border-border-subtle">
            <button
              type="button"
              disabled={busy || !(mapping.display_name >= 0)}
              onClick={handleStage}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-50 text-xs sm:text-sm font-semibold transition-colors"
            >
              Kiểm tra dữ liệu
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3 & 4: Validation Results & Commit / Rollback */}
      {batch && (
        <div className="surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-subtle">
            <div>
              <h2 className="font-serif text-lg font-medium text-text-main">
                {done ? 'Kết quả nhập danh sách' : 'Kiểm tra trước khi nhập'}
              </h2>
              <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                {batch.totalRows} dòng tổng cộng · {batch.validRows} hợp lệ · {batch.errorRows} dòng lỗi
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-success-bg text-success px-3 py-1 font-semibold tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {batch.validRows} hợp lệ
              </span>
              {batch.errorRows > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-danger-bg text-danger px-3 py-1 font-semibold tabular-nums">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  {batch.errorRows} lỗi
                </span>
              )}
            </div>
          </div>

          {invalidRows.length > 0 && (
            <div className="rounded-xl bg-danger-bg/60 border border-danger/25 p-4 max-h-72 overflow-y-auto space-y-1.5">
              {invalidRows.map((r) => (
                <p key={r.rowIndex} className="text-xs text-danger">
                  <strong>Dòng {r.rowIndex + 1}:</strong> {r.errorMessages.join('; ')}
                </p>
              ))}
            </div>
          )}

          {!done ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-subtle">
              <button
                type="button"
                disabled={busy}
                onClick={() => setBatch(null)}
                className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
              >
                Quay lại sửa cột
              </button>

              <button
                type="button"
                disabled={busy || batch.errorRows > 0}
                onClick={() => setConfirmCommitOpen(true)}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-control bg-[#173C33] text-[#EFE1BE] hover:bg-[#1E4C41] disabled:opacity-45 text-xs sm:text-sm font-semibold transition-colors"
              >
                Xác nhận nhập {batch.validRows} khách
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-subtle">
              <Link
                href="/guests"
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] text-xs sm:text-sm font-semibold transition-colors"
              >
                Mở danh sách khách mời
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmRollbackOpen(true)}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 text-xs font-medium transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Hoàn tác lô nhập
              </button>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        isOpen={confirmCommitOpen}
        onCancel={() => setConfirmCommitOpen(false)}
        onConfirm={handleConfirmCommit}
        title="Xác nhận nhập khách mời?"
        description={`Hệ thống sẽ ghi ${batch?.validRows ?? 0} khách mời hợp lệ từ tệp "${fileName}" vào danh sách chính thức.`}
        confirmLabel="Nhập khách ngay"
        variant="primary"
        isLoading={busy}
      />

      <ConfirmDialog
        isOpen={confirmRollbackOpen}
        onCancel={() => setConfirmRollbackOpen(false)}
        onConfirm={handleConfirmRollback}
        title="Hoàn tác lô vừa nhập?"
        description="Hệ thống chỉ có thể hoàn tác nếu các khách mời vừa nhập chưa bị chỉnh sửa hoặc gán vào bàn tiệc / thiệp mời."
        confirmLabel="Xác nhận hoàn tác"
        variant="danger"
        isLoading={busy}
      />
    </section>
  );
}
