'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  TIMELINE_CATEGORIES,
  type TimelineCategory,
  type TimelineItemDto,
} from '@/schemas/timeline';
import {
  TIMELINE_CATEGORY_META,
  fromVnDateTimeInput,
  toVnDateTimeInput,
} from './timelineHelpers';

export interface LiveTimelineFormValues {
  title: string;
  category: TimelineCategory;
  scheduledStartTime: string;
  scheduledEndTime: string;
  locationName: string | null;
  personInCharge: string | null;
  inChargePhone: string | null;
  backupPerson: string | null;
  backupPhone: string | null;
  operationalNotes: string | null;
  isShared: boolean;
}

export interface LiveTimelineModalProps {
  isOpen: boolean;
  editing: TimelineItemDto | null;
  onClose: () => void;
  onSubmit: (values: LiveTimelineFormValues) => Promise<void>;
}

/**
 * Editorial modal dialog to add or update a wedding run-sheet milestone.
 */
export function LiveTimelineModal({
  isOpen,
  editing,
  onClose,
  onSubmit,
}: LiveTimelineModalProps) {
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<TimelineCategory>('ceremony');
  const [startTime, setStartTime] = React.useState('');
  const [endTime, setEndTime] = React.useState('');
  const [locationName, setLocationName] = React.useState('');
  const [personInCharge, setPersonInCharge] = React.useState('');
  const [inChargePhone, setInChargePhone] = React.useState('');
  const [backupPerson, setBackupPerson] = React.useState('');
  const [operationalNotes, setOperationalNotes] = React.useState('');
  const [isShared, setIsShared] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setTitle(editing.title);
      setCategory(editing.category);
      setStartTime(toVnDateTimeInput(editing.scheduledStartTime));
      setEndTime(toVnDateTimeInput(editing.scheduledEndTime));
      setLocationName(editing.locationName ?? '');
      setPersonInCharge(editing.personInCharge ?? '');
      setInChargePhone(editing.inChargePhone ?? '');
      setBackupPerson(editing.backupPerson ?? '');
      setOperationalNotes(editing.operationalNotes ?? '');
      setIsShared(editing.isShared);
    } else {
      const now = new Date();
      const later = new Date(now.getTime() + 30 * 60000);
      setTitle('');
      setCategory('ceremony');
      setStartTime(toVnDateTimeInput(now.toISOString()));
      setEndTime(toVnDateTimeInput(later.toISOString()));
      setLocationName('');
      setPersonInCharge('');
      setInChargePhone('');
      setBackupPerson('');
      setOperationalNotes('');
      setIsShared(true);
    }
    setError(null);
  }, [isOpen, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Tiêu đề lịch trình không được để trống.');
      return;
    }
    if (!startTime || !endTime) {
      setError('Vui lòng chọn thời gian bắt đầu và kết thúc dự kiến.');
      return;
    }
    const isoStart = fromVnDateTimeInput(startTime);
    const isoEnd = fromVnDateTimeInput(endTime);
    if (new Date(isoEnd).getTime() < new Date(isoStart).getTime()) {
      setError('Thời gian kết thúc phải sau hoặc bằng thời gian bắt đầu.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        category,
        scheduledStartTime: isoStart,
        scheduledEndTime: isoEnd,
        locationName: locationName.trim() || null,
        personInCharge: personInCharge.trim() || null,
        inChargePhone: inChargePhone.trim() || null,
        backupPerson: backupPerson.trim() || null,
        backupPhone: editing?.backupPhone ?? null,
        operationalNotes: operationalNotes.trim() || null,
        isShared,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu mục lịch trình.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? 'Chỉnh sửa mốc lịch trình' : 'Thêm mốc lịch trình mới'}
      maxWidth="lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-control bg-danger-bg border border-danger/25 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="tl-title-input" className="block text-xs font-medium text-text-main">
              Tên công việc / Nghi lễ *
            </label>
            <input
              id="tl-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Đón dâu nhà gái & làm lễ gia tiên"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tl-cat-select" className="block text-xs font-medium text-text-main">
              Phân nhóm giai đoạn
            </label>
            <select
              id="tl-cat-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as TimelineCategory)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            >
              {TIMELINE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {TIMELINE_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tl-location-input" className="block text-xs font-medium text-text-main">
              Địa điểm thực hiện
            </label>
            <input
              id="tl-location-input"
              type="text"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="Ví dụ: Sảnh Ngọc — Tầng 2"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tl-start-input" className="block text-xs font-medium text-text-main">
              Bắt đầu dự kiến *
            </label>
            <input
              id="tl-start-input"
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tl-end-input" className="block text-xs font-medium text-text-main">
              Kết thúc dự kiến *
            </label>
            <input
              id="tl-end-input"
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tl-pic-input" className="block text-xs font-medium text-text-main">
              Người phụ trách chính
            </label>
            <input
              id="tl-pic-input"
              type="text"
              value={personInCharge}
              onChange={(e) => setPersonInCharge(e.target.value)}
              placeholder="Ví dụ: Anh Minh (MC) / Chị Lan"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tl-phone-input" className="block text-xs font-medium text-text-main">
              SĐT phụ trách
            </label>
            <input
              id="tl-phone-input"
              type="tel"
              value={inChargePhone}
              onChange={(e) => setInChargePhone(e.target.value)}
              placeholder="0901234567"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary tabular-nums"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="tl-backup-input" className="block text-xs font-medium text-text-main">
              Người hỗ trợ dự phòng
            </label>
            <input
              id="tl-backup-input"
              type="text"
              value={backupPerson}
              onChange={(e) => setBackupPerson(e.target.value)}
              placeholder="Ví dụ: Chú Tư / Bạn Đức"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tl-notes-input" className="block text-xs font-medium text-text-main">
            Ghi chú vận hành nội bộ
          </label>
          <textarea
            id="tl-notes-input"
            rows={2}
            value={operationalNotes}
            onChange={(e) => setOperationalNotes(e.target.value)}
            placeholder="Dặn dò kỹ thuật, vị trí đặt hoa, nhạc nền đi kèm..."
            className="w-full p-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary resize-none"
          />
        </div>

        <div className="rounded-control bg-page border border-border-subtle px-3.5 py-2.5">
          <Switch
            label="Hiển thị cho người nhà xem cùng"
            description="Chia sẻ mốc thời gian này ở chế độ Xem chung gia đình"
            checked={isShared}
            onChange={setIsShared}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-4 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {submitting ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm mốc lịch trình'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
