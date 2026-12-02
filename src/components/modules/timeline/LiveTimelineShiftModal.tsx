'use client';

import * as React from 'react';
import { Clock } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { api, jsonBody } from '@/lib/api/request';
import { formatTimelineClock } from './timelineHelpers';

interface ShiftPreviewRow {
  id: string;
  title: string;
  oldStartTime?: string;
  newStartTime?: string;
}

export interface LiveTimelineShiftModalProps {
  isOpen: boolean;
  eventId: string;
  onClose: () => void;
  onApplied: (delayMinutes: number) => Promise<void>;
}

const DELAY_PRESETS = [-15, 15, 30, 45, 60];

/**
 * Editorial modal dialog to preview and apply cascading delay adjustments across upcoming timeline items.
 */
export function LiveTimelineShiftModal({
  isOpen,
  eventId,
  onClose,
  onApplied,
}: LiveTimelineShiftModalProps) {
  const [delayMinutes, setDelayMinutes] = React.useState<number>(15);
  const [previewRows, setPreviewRows] = React.useState<ShiftPreviewRow[] | null>(null);
  const [loadingPreview, setLoadingPreview] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setDelayMinutes(15);
    setPreviewRows(null);
    setError(null);
  }, [isOpen]);

  const handlePreview = async () => {
    if (!eventId) return;
    setLoadingPreview(true);
    setError(null);
    try {
      const res = await api<{ data: ShiftPreviewRow[] | { affectedItems?: ShiftPreviewRow[] } }>(
        '/api/v1/timeline/shift',
        {
          method: 'POST',
          body: jsonBody({
            eventId,
            delayMinutes,
            confirmed: false,
          }),
        }
      );
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.affectedItems ?? [];
      setPreviewRows(list);
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xem trước thay đổi giờ.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId) return;
    setApplying(true);
    setError(null);
    try {
      await api('/api/v1/timeline/shift', {
        method: 'POST',
        body: jsonBody({
          eventId,
          delayMinutes,
          confirmed: true,
        }),
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      });
      await onApplied(delayMinutes);
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể dời lịch trình.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Dời lịch trình dây chuyền"
      maxWidth="md"
    >
      <form onSubmit={(e) => void handleApply(e)} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-control bg-danger-bg border border-danger/25 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <p className="text-xs text-text-muted leading-relaxed">
          Áp dụng cho toàn bộ các mốc <strong>Chưa bắt đầu</strong> để giữ nhịp chuyển tiếp đồng đều khi lễ hoặc tiệc phát sinh trễ/sớm.
        </p>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-text-main">Chọn nhanh độ lệch (phút)</span>
          <div className="flex flex-wrap gap-1.5">
            {DELAY_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => {
                  setDelayMinutes(mins);
                  setPreviewRows(null);
                }}
                className={`h-8 px-3 rounded-full text-xs font-medium border tabular-nums transition-colors ${
                  delayMinutes === mins
                    ? 'bg-[#173C33] text-[#EFE1BE] border-[#173C33]'
                    : 'bg-surface text-text-muted border-border-subtle hover:text-text-main'
                }`}
              >
                {mins > 0 ? `+${mins}` : mins} phút
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="shift-minutes-input" className="block text-xs font-medium text-text-main">
              Số phút điều chỉnh (-720 đến +720)
            </label>
            <input
              id="shift-minutes-input"
              type="number"
              min={-720}
              max={720}
              value={delayMinutes}
              onChange={(e) => {
                setDelayMinutes(Number(e.target.value) || 0);
                setPreviewRows(null);
              }}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control tabular-nums"
            />
          </div>

          <button
            type="button"
            disabled={loadingPreview}
            onClick={() => void handlePreview()}
            className="h-11 px-4 rounded-control border border-border-control bg-page hover:bg-[#EFECE5] text-xs font-medium text-text-main whitespace-nowrap transition-colors"
          >
            {loadingPreview ? 'Đang tính...' : 'Xem trước thay đổi'}
          </button>
        </div>

        {previewRows !== null && (
          <div className="rounded-xl bg-[#FAF6EC] border border-[#E5D7B8] p-3.5 space-y-2 max-h-48 overflow-y-auto">
            <p className="text-xs font-semibold text-[#6B5329]">
              {previewRows.length > 0
                ? `Có ${previewRows.length} mốc chưa diễn ra sẽ được cập nhật:`
                : 'Không có mốc chưa diễn ra nào chịu ảnh hưởng.'}
            </p>
            {previewRows.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-2 text-xs text-text-main">
                <span className="truncate">{row.title}</span>
                {row.oldStartTime && row.newStartTime && (
                  <span className="inline-flex items-center gap-1 tabular-nums text-[#6B5329] shrink-0">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {formatTimelineClock(row.oldStartTime)} → {formatTimelineClock(row.newStartTime)}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={applying}
            className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={applying}
            className="h-10 px-4 rounded-control bg-[#173C33] text-[#EFE1BE] hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {applying ? 'Đang cập nhật...' : 'Áp dụng dời lịch'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
