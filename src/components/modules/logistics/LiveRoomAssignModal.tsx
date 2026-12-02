'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import type { GuestFamilyDto, GuestOwnerDto } from '@/schemas/guests';
import type { AccommodationDto } from '@/schemas/logistics';

export interface LiveRoomAssignValues {
  guestId: string;
  roomNumber: string;
  checkInDate: string | null;
  checkOutDate: string | null;
  notes: string | null;
}

export interface LiveRoomAssignModalProps {
  isOpen: boolean;
  accommodation: AccommodationDto | null;
  guests: (GuestOwnerDto | GuestFamilyDto)[];
  onClose: () => void;
  onSubmit: (values: LiveRoomAssignValues) => Promise<void>;
}

/**
 * Editorial dialog to assign a wedding guest to a room in the selected accommodation.
 */
export function LiveRoomAssignModal({
  isOpen,
  accommodation,
  guests,
  onClose,
  onSubmit,
}: LiveRoomAssignModalProps) {
  const [guestId, setGuestId] = React.useState('');
  const [roomNumber, setRoomNumber] = React.useState('');
  const [checkInDate, setCheckInDate] = React.useState('');
  const [checkOutDate, setCheckOutDate] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setGuestId(guests[0]?.id ?? '');
    setRoomNumber('');
    setCheckInDate('');
    setCheckOutDate('');
    setNotes('');
    setError(null);
  }, [isOpen, guests]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestId) {
      setError('Vui lòng chọn khách mời.');
      return;
    }
    if (!roomNumber.trim()) {
      setError('Vui lòng nhập số phòng hoặc tên phòng.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        guestId,
        roomNumber: roomNumber.trim(),
        checkInDate: checkInDate.trim() || null,
        checkOutDate: checkOutDate.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xếp phòng cho khách.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={accommodation ? `Xếp phòng tại ${accommodation.name}` : 'Xếp phòng khách mời'}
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
          <label htmlFor="room-guest-select" className="block text-xs font-medium text-text-main">
            Khách mời / Đại diện gia đình *
          </label>
          <select
            id="room-guest-select"
            value={guestId}
            onChange={(e) => setGuestId(e.target.value)}
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          >
            <option value="">— Chọn khách mời —</option>
            {guests.map((g) => (
              <option key={g.id} value={g.id}>
                {g.display_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="room-number-input" className="block text-xs font-medium text-text-main">
            Số phòng / Mã phòng *
          </label>
          <input
            id="room-number-input"
            type="text"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            placeholder="Ví dụ: P.302 hoặc Phòng 405 (2 giường)"
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="room-checkin-input" className="block text-xs font-medium text-text-main">
              Ngày nhận phòng
            </label>
            <input
              id="room-checkin-input"
              type="date"
              value={checkInDate}
              onChange={(e) => setCheckInDate(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="room-checkout-input" className="block text-xs font-medium text-text-main">
              Ngày trả phòng
            </label>
            <input
              id="room-checkout-input"
              type="date"
              value={checkOutDate}
              onChange={(e) => setCheckOutDate(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="room-notes-input" className="block text-xs font-medium text-text-main">
            Ghi chú riêng
          </label>
          <input
            id="room-notes-input"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ví dụ: Ở cùng con nhỏ, cần thêm giường phụ..."
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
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
            disabled={submitting || guests.length === 0}
            className="h-10 px-4 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {submitting ? 'Đang xếp...' : 'Xác nhận xếp phòng'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
