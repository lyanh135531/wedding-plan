'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import type { AccommodationDto } from '@/schemas/logistics';

export interface LiveAccommodationFormValues {
  name: string;
  locationAddress: string | null;
  totalRooms: number;
  contactPhone: string | null;
  notes: string | null;
}

export interface LiveAccommodationModalProps {
  isOpen: boolean;
  editing: AccommodationDto | null;
  onClose: () => void;
  onSubmit: (values: LiveAccommodationFormValues) => Promise<void>;
}

/**
 * Editorial dialog for adding or editing a guest accommodation venue.
 */
export function LiveAccommodationModal({
  isOpen,
  editing,
  onClose,
  onSubmit,
}: LiveAccommodationModalProps) {
  const [name, setName] = React.useState('');
  const [locationAddress, setLocationAddress] = React.useState('');
  const [totalRooms, setTotalRooms] = React.useState<number>(5);
  const [contactPhone, setContactPhone] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setName(editing.name);
      setLocationAddress(editing.locationAddress ?? '');
      setTotalRooms(editing.totalRooms);
      setContactPhone(editing.contactPhone ?? '');
      setNotes(editing.notes ?? '');
    } else {
      setName('');
      setLocationAddress('');
      setTotalRooms(5);
      setContactPhone('');
      setNotes('');
    }
    setError(null);
  }, [isOpen, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên nơi lưu trú không được để trống.');
      return;
    }
    if (!Number.isInteger(totalRooms) || totalRooms <= 0) {
      setError('Số lượng phòng phải lớn hơn 0.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        locationAddress: locationAddress.trim() || null,
        totalRooms,
        contactPhone: contactPhone.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu thông tin lưu trú.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? 'Cập nhật nơi lưu trú' : 'Thêm khách sạn / nơi lưu trú'}
      maxWidth="md"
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

        <div className="space-y-1.5">
          <label htmlFor="acc-name-input" className="block text-xs font-medium text-text-main">
            Tên khách sạn / Homestay *
          </label>
          <input
            id="acc-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Khách sạn Grand Plaza hoặc Nhà khách Quân đội"
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="acc-rooms-input" className="block text-xs font-medium text-text-main">
              Số phòng dự kiến *
            </label>
            <input
              id="acc-rooms-input"
              type="number"
              min={1}
              max={500}
              value={totalRooms}
              onChange={(e) => setTotalRooms(Number(e.target.value) || 1)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-phone-input" className="block text-xs font-medium text-text-main">
              Số điện thoại lễ tân
            </label>
            <input
              id="acc-phone-input"
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Ví dụ: 0901234567"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="acc-address-input" className="block text-xs font-medium text-text-main">
            Địa chỉ chi tiết
          </label>
          <input
            id="acc-address-input"
            type="text"
            value={locationAddress}
            onChange={(e) => setLocationAddress(e.target.value)}
            placeholder="Ví dụ: 117 Trần Duy Hưng, Cầu Giấy, Hà Nội"
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="acc-notes-input" className="block text-xs font-medium text-text-main">
            Ghi chú điều phối
          </label>
          <textarea
            id="acc-notes-input"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Giờ nhận/trả phòng, ưu tiên người lớn tuổi tầng thấp..."
            className="w-full p-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary resize-none"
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
            {submitting ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm nơi lưu trú'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
