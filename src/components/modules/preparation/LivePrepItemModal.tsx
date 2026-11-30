'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { api, jsonBody } from '@/lib/api/request';
import type { ItemPriority, ItemStatus } from '@/schemas/preparation';
import {
  PREP_ITEM_PRIORITY_META,
  PREP_ITEM_STATUS_META,
  type LivePrepItem,
  toDateInputValue,
} from './preparationHelpers';

export interface LivePrepItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  item: LivePrepItem | null;
  onSaved: (message: string) => Promise<void>;
}

const selectClass =
  'w-full min-h-11 rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

const textareaClass =
  'w-full rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

export const LivePrepItemModal: React.FC<LivePrepItemModalProps> = ({
  isOpen,
  onClose,
  eventId,
  item,
  onSaved,
}) => {
  const isEdit = Boolean(item);
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [quantity, setQuantity] = React.useState('1');
  const [status, setStatus] = React.useState<ItemStatus>('not_prepared');
  const [priority, setPriority] = React.useState<ItemPriority>('medium');
  const [keeper, setKeeper] = React.useState('');
  const [bringTime, setBringTime] = React.useState('');
  const [location, setLocation] = React.useState('');
  const [isRental, setIsRental] = React.useState(false);
  const [returnDueDate, setReturnDueDate] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);
  const statusId = React.useId();
  const priorityId = React.useId();
  const dueDateId = React.useId();

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    lock.current = false;

    if (item) {
      setTitle(item.title);
      setCategory(item.category || '');
      setQuantity(String(item.quantity));
      setStatus(item.status);
      setPriority(item.priority);
      setKeeper(item.keeper || '');
      setBringTime(item.bringTime || '');
      setLocation(item.location || '');
      setIsRental(item.isRental);
      setReturnDueDate(toDateInputValue(item.returnDueDate));
      setNotes(item.notes || '');
    } else {
      setTitle('');
      setCategory('');
      setQuantity('1');
      setStatus('not_prepared');
      setPriority('medium');
      setKeeper('');
      setBringTime('');
      setLocation('');
      setIsRental(false);
      setReturnDueDate('');
      setNotes('');
    }
  }, [isOpen, item]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tên đồ dùng.');
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      setError('Số lượng phải là số nguyên lớn hơn 0.');
      return;
    }

    if (isRental && !returnDueDate.trim()) {
      setError('Đồ thuê / mượn bắt buộc phải chọn hạn trả.');
      return;
    }

    const payload = {
      title: cleanTitle,
      category: category.trim() || null,
      quantity: parsedQty,
      status,
      priority,
      keeper: keeper.trim() || null,
      bringTime: bringTime.trim() || null,
      location: location.trim() || null,
      isRental,
      returnDueDate: isRental && returnDueDate ? `${returnDueDate}T12:00:00+07:00` : null,
      notes: notes.trim() || null,
      isShared: item ? item.isShared : false,
    };

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      if (item) {
        await api(`/api/v1/preparation/items/${encodeURIComponent(item.id)}`, {
          method: 'PATCH',
          body: jsonBody({
            ...payload,
            version: item.version,
          }),
        });
        await onSaved(`Đã cập nhật "${cleanTitle}".`);
      } else {
        await api('/api/v1/preparation/items', {
          method: 'POST',
          body: jsonBody({
            eventId,
            ...payload,
          }),
        });
        await onSaved(`Đã thêm "${cleanTitle}" vào danh sách chuẩn bị.`);
      }
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu đồ dùng.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={isEdit ? 'Chỉnh sửa đồ dùng' : 'Thêm đồ dùng cần chuẩn bị'}
      description="Theo dõi người giữ, vị trí cất giữ, trạng thái đóng gói và hạn trả nếu là đồ thuê."
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" form="live-prep-item-form" variant="primary" loading={saving}>
            {isEdit ? 'Lưu thay đổi' : 'Thêm đồ dùng'}
          </Button>
        </>
      }
    >
      <form id="live-prep-item-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Tên đồ dùng"
          required
          placeholder="Ví dụ: Hộp nhẫn cưới, Áo dài lễ gia tiên..."
          value={title}
          disabled={saving}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Nhóm đồ dùng"
            placeholder="Trang phục, Nghi lễ, Phụ kiện..."
            value={category}
            disabled={saving}
            onChange={(e) => setCategory(e.target.value)}
          />
          <TextInput
            label="Số lượng"
            type="number"
            min={1}
            required
            value={quantity}
            disabled={saving}
            onChange={(e) => {
              setQuantity(e.target.value);
              setError(null);
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={statusId} className="text-sm font-medium text-text-main">
              Trạng thái chuẩn bị
            </label>
            <select
              id={statusId}
              className={selectClass}
              value={status}
              disabled={saving}
              onChange={(e) => setStatus(e.target.value as ItemStatus)}
            >
              {(Object.keys(PREP_ITEM_STATUS_META) as ItemStatus[]).map((key) => (
                <option key={key} value={key}>
                  {PREP_ITEM_STATUS_META[key].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={priorityId} className="text-sm font-medium text-text-main">
              Mức độ ưu tiên
            </label>
            <select
              id={priorityId}
              className={selectClass}
              value={priority}
              disabled={saving}
              onChange={(e) => setPriority(e.target.value as ItemPriority)}
            >
              {(Object.keys(PREP_ITEM_PRIORITY_META) as ItemPriority[]).map((key) => (
                <option key={key} value={key}>
                  {PREP_ITEM_PRIORITY_META[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Người giữ đồ"
            placeholder="Tên người phụ trách giữ"
            value={keeper}
            disabled={saving}
            onChange={(e) => setKeeper(e.target.value)}
          />
          <TextInput
            label="Giờ mang đến"
            placeholder="Ví dụ: 08:30 sáng"
            value={bringTime}
            disabled={saving}
            onChange={(e) => setBringTime(e.target.value)}
          />
        </div>

        <TextInput
          label="Nơi để đồ"
          placeholder="Ví dụ: Cốp xe dâu, Phòng trang điểm..."
          value={location}
          disabled={saving}
          onChange={(e) => setLocation(e.target.value)}
        />

        <div className="rounded-xl border border-border-subtle bg-[#FAF8F4] px-3.5 py-2.5 space-y-3">
          <Switch
            label="Đồ thuê / mượn (cần theo dõi hạn trả)"
            description="Bật nếu món đồ này thuê từ studio/tiệm để hệ thống nhắc ngày hoàn trả."
            checked={isRental}
            disabled={saving}
            onChange={(checked) => {
              setIsRental(checked);
              setError(null);
            }}
          />

          {isRental && (
            <div className="flex flex-col gap-1.5 pt-1 border-t border-border-subtle">
              <label htmlFor={dueDateId} className="text-sm font-medium text-text-main">
                Hạn trả đồ thuê / mượn <span className="text-danger">*</span>
              </label>
              <input
                id={dueDateId}
                type="date"
                required
                className={selectClass}
                value={returnDueDate}
                disabled={saving}
                onChange={(e) => {
                  setReturnDueDate(e.target.value);
                  setError(null);
                }}
              />
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-text-main">Ghi chú</span>
          <textarea
            rows={2}
            className={textareaClass}
            placeholder="Lưu ý đóng gói hoặc bảo quản..."
            value={notes}
            disabled={saving}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </form>
    </ModalDialog>
  );
};
