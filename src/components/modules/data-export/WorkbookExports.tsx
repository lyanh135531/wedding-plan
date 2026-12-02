'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderArchive,
  ShieldCheck,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { api } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';

interface DatasetCard {
  key: string;
  format: 'xlsx' | 'json';
  title: string;
  desc: string;
  highlight?: boolean;
}

const EXPORT_OPTIONS: ReadonlyArray<DatasetCard> = [
  {
    key: 'guests',
    format: 'xlsx',
    title: 'Khách & Thiệp mời',
    desc: 'Bảng khách mời, RSVP, thiệp và xếp bàn (.xlsx)',
  },
  {
    key: 'finance',
    format: 'xlsx',
    title: 'Ngân sách & Thu chi',
    desc: 'Danh mục ngân sách, khoản chi, thanh toán & sổ quỹ',
  },
  {
    key: 'operations',
    format: 'xlsx',
    title: 'Vận hành & Lịch trình',
    desc: 'Thực đơn, lưu trú, xe đưa đón, run-sheet & đội hỗ trợ',
  },
  {
    key: 'all',
    format: 'xlsx',
    title: 'Toàn bộ Excel',
    desc: 'Tất cả phân hệ gộp thành các sheet riêng biệt',
    highlight: true,
  },
  {
    key: 'all',
    format: 'json',
    title: 'Toàn bộ JSON',
    desc: 'Gói sao lưu cấu trúc đầy đủ để lưu trữ lâu dài',
  },
];

/**
 * Owner-only Excel workbook and JSON archival export control grid.
 */
export function WorkbookExports() {
  const { isOwner } = useRole();
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const [downloaded, setDownloaded] = React.useState(false);
  const [notice, setNotice] = React.useState('');

  if (!isOwner) return null;

  const download = async (dataset: string, format: 'xlsx' | 'json' = 'xlsx') => {
    if (busyKey) return;
    const actionKey = `${dataset}:${format}`;
    setBusyKey(actionKey);
    setError('');
    try {
      const response = await fetch(
        `/api/v1/export/workbook?dataset=${dataset}&format=${format}`,
        { cache: 'no-store' }
      );
      if (!response.ok) {
        throw new Error('Không thể xuất dữ liệu. Vui lòng thử lại.');
      }
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `wedding-${dataset}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (dataset === 'all') setDownloaded(true);
    } catch (f) {
      setError((f as Error).message || 'Lỗi khi tải tệp xuất dữ liệu.');
    } finally {
      setBusyKey(null);
    }
  };

  const confirmArchive = async () => {
    if (busyKey) return;
    setBusyKey('confirm');
    setError('');
    try {
      await api('/api/v1/archival/export-confirmation', { method: 'POST' });
      setNotice('Đã ghi nhận hoàn thành xuất và kiểm tra hồ sơ lưu trữ.');
    } catch (f) {
      setError((f as Error).message || 'Không thể xác nhận hồ sơ lưu trữ.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="surface-card p-5 space-y-4 print:hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border-subtle">
        <div className="space-y-0.5">
          <h2 className="font-serif text-lg font-medium text-text-main flex items-center gap-2">
            <FolderArchive className="w-4 h-4 text-[#173C33]" aria-hidden="true" />
            Xuất sổ dữ liệu (Excel &amp; JSON)
          </h2>
          <p className="text-xs text-text-muted leading-relaxed">
            Tệp Excel gồm các sheet riêng theo phân hệ. Gói JSON chứa toàn bộ dữ liệu nghiệp vụ và metadata tệp; tệp đính kèm cần sao lưu cùng thư mục uploads.
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {notice && (
        <Alert variant="success" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {EXPORT_OPTIONS.map((opt) => {
          const actionKey = `${opt.key}:${opt.format}`;
          const isBusy = busyKey === actionKey;
          return (
            <button
              key={actionKey}
              type="button"
              disabled={busyKey !== null}
              onClick={() => void download(opt.key, opt.format)}
              className={`text-left rounded-xl p-4 border transition-colors flex items-start justify-between gap-3 disabled:opacity-50 ${
                opt.highlight
                  ? 'bg-[#173C33] text-white border-[#173C33] hover:bg-[#1E4C41]'
                  : 'bg-page/60 text-text-main border-border-subtle hover:border-[#173C33]/40 hover:bg-page'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <span
                  className={`text-sm font-semibold flex items-center gap-1.5 ${
                    opt.highlight ? 'text-[#EFE1BE]' : 'text-text-main'
                  }`}
                >
                  {opt.format === 'json' ? (
                    <FileJson className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  {opt.title}
                </span>
                <p
                  className={`text-xs leading-relaxed ${
                    opt.highlight ? 'text-white/75' : 'text-text-muted'
                  }`}
                >
                  {opt.desc}
                </p>
              </div>
              <Download
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  opt.highlight ? 'text-[#D4BF8F]' : 'text-primary'
                } ${isBusy ? 'animate-pulse' : ''}`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      {downloaded && (
        <div className="pt-2 border-t border-border-subtle flex items-center justify-between gap-3">
          <span className="text-xs text-text-muted inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-success" aria-hidden="true" />
            Sau khi mở kiểm tra tệp, bạn có thể xác nhận hoàn tất sao lưu.
          </span>
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() => void confirmArchive()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-control bg-success-bg text-success border border-success/25 hover:bg-success/15 text-xs font-semibold transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Xác nhận đã kiểm tra bản xuất toàn bộ
          </button>
        </div>
      )}
    </section>
  );
}
