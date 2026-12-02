'use client';

import * as React from 'react';
import { Download, Printer, ShieldCheck } from 'lucide-react';
import { allPages } from '@/lib/api/request';
import { sanitizeForSpreadsheet } from '@/lib/export/formula-sanitizer';
import { Alert } from '@/components/ui/alert';
import { WorkbookExports } from './WorkbookExports';

function formatVnPrintTimestamp(date: Date = new Date()): string {
  const sv = date.toLocaleString('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const [datePart, timePart] = sv.split(' ');
  if (!datePart) return '';
  const [y, m, d] = datePart.split('-');
  return timePart ? `${d}/${m}/${y} · ${timePart}` : `${d}/${m}/${y}`;
}

/**
 * Editorial wedding export center featuring multi-sheet Excel workbooks, JSON archival, and A4 print preview.
 */
export const DataExportView: React.FC<{ live?: boolean }> = ({ live = false }) => {
  const [sanitizedPreview, setSanitizedPreview] = React.useState<string[][]>(
    live
      ? [['Họ và tên', 'Bên mời']]
      : [
          ["'Họ và tên", "'Bên mời", "'Ghi chú"],
          ["'Nguyễn Văn Minh", "'Nhà trai", "'+84901234567 (Đã gắn nháy đơn chống CSV Injection)"],
          ["'Trần Phương Linh", "'Nhà gái", "'=SUM(1,2) (Ký tự = đã được khử an toàn)"],
        ]
  );
  const [loading, setLoading] = React.useState(live);
  const [downloading, setDownloading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [printedAt, setPrintedAt] = React.useState('');

  React.useEffect(() => {
    if (!live) return;
    let cancelled = false;
    setPrintedAt(formatVnPrintTimestamp());
    allPages<{ display_name: string; side: string }>('/api/v1/guests')
      .then((guests) => {
        if (!cancelled) {
          setSanitizedPreview([
            ['Họ và tên', 'Bên mời'],
            ...guests.map((guest) => [
              sanitizeForSpreadsheet(guest.display_name),
              guest.side === 'groom'
                ? 'Nhà trai'
                : guest.side === 'bride'
                ? 'Nhà gái'
                : 'Chung',
            ]),
          ]);
        }
      })
      .catch((failure) => {
        if (!cancelled) setError((failure as Error).message || 'Không thể tải danh sách khách.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [live]);

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/export/guests', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('Không thể xuất danh sách khách mời. Vui lòng thử lại.');
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'danh-sach-khach-moi.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError((failure as Error).message || 'Lỗi khi tải tệp CSV.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const rowCount = Math.max(sanitizedPreview.length - 1, 0);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Hero Forest Emerald Header (hidden on print) */}
      <section className="relative overflow-hidden rounded-2xl bg-[#173C33] text-white px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_34px_-16px_rgba(23,60,51,0.38)] print:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#D4BF8F]/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-white/5 blur-2xl"
        />

        <div className="relative flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#D4BF8F]/30 px-3 py-0.5 text-[11px] font-medium tracking-wide text-[#EFE1BE]">
              <Printer className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
              Xuất dữ liệu &amp; Bản in A4 chuẩn
            </span>

            <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
              Xuất Dữ Liệu &amp; Bản In Chuẩn CSS Print
            </h1>
            <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
              Khử mã độc Formula Injection và định dạng trang in A4 chuẩn, hỗ trợ xuất Excel nhiều sheet và sao lưu JSON.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void download()}
              className="inline-flex items-center justify-center gap-1.5 rounded-control bg-white/10 text-white border border-white/20 hover:bg-white/15 disabled:opacity-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4 text-[#D4BF8F]" aria-hidden="true" />
              {downloading ? 'Đang tạo CSV...' : 'Tải CSV an toàn'}
            </button>

            <button
              type="button"
              disabled={loading || !!error}
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              In trang này (A4)
            </button>
          </div>
        </div>
      </section>

      {live && <WorkbookExports />}

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {loading && (
        <div role="status" className="surface-card p-5 animate-pulse print:hidden">
          <span className="text-xs text-text-muted">Đang tải danh sách khách mời...</span>
        </div>
      )}

      {/* Anti-Injection Protection Notice */}
      <div className="surface-card p-4 border-l-4 border-l-[#173C33] flex items-start gap-3 text-xs text-text-main print:hidden">
        <ShieldCheck className="w-5 h-5 text-[#173C33] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-semibold text-[#173C33] text-sm">
            Cơ chế bảo vệ chống CSV Formula Injection
          </p>
          <p className="text-text-muted leading-relaxed">
            {
              "Mọi ô dữ liệu bắt đầu bằng các ký tự nguy hiểm (=, +, -, @, \\t, \\r) đều được tự động gắn dấu nháy đơn ' ở đầu để ngăn chặn thực thi mã độc trên Microsoft Excel và Google Sheets."
            }
          </p>
        </div>
      </div>

      {/* Printable A4 Sheet Preview */}
      <div className="surface-card p-6 sm:p-8 print:border-none print:shadow-none print:p-0">
        <div className="text-center mb-6 space-y-1">
          <h2 className="font-serif text-xl sm:text-2xl font-medium uppercase tracking-wider text-text-main">
            Danh Sách Khách Mời Đám Cưới
          </h2>
          <p className="text-xs text-text-muted">
            {live ? `Ngày in: ${printedAt} · Tổng ${rowCount} khách` : 'Minh & Linh • Ngày in: 06/11/2026'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse border border-border-control text-xs">
            <thead className="bg-page print:bg-white">
              <tr>
                {sanitizedPreview[0].map((col, idx) => (
                  <th
                    key={idx}
                    className="border border-border-control px-3 py-2.5 font-semibold text-text-main"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sanitizedPreview.slice(1).map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-page/40 print:hover:bg-transparent">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="border border-border-control px-3 py-2 text-text-main"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 pt-4 border-t border-border-subtle flex justify-between text-[11px] text-text-muted">
          <span>Sổ Quản Lý Đám Cưới Cá Nhân</span>
          <span>
            {live ? `Xuất lúc ${printedAt}` : 'Trang 1 / 1 — Xuất lúc 06/11/2026 14:00'}
          </span>
        </div>
      </div>
    </div>
  );
};
