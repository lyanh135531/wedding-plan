'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import type { GuestFamilyDto, GuestOwnerDto } from '@/schemas/guests';
import type { TransportTripDto } from '@/schemas/logistics';

export interface LivePassengerAssignValues {
  guestId: string;
  pickupPoint: string | null;
  notes: string | null;
}

export interface LivePassengerModalProps {
  isOpen: boolean;
  trip: TransportTripDto | null;
  guests: (GuestOwnerDto | GuestFamilyDto)[];
  assignedGuestIds: string[];
  onClose: () => void;
  onSubmit: (values: LivePassengerAssignValues) => Promise<void>;
}

/**
 * Editorial modal dialog to assign an available guest to a shuttle/car trip.
 */
export function LivePassengerModal({
  isOpen,
  trip,
  guests,
  assignedGuestIds,
  onClose,
  onSubmit,
}: LivePassengerModalProps) {
  const availableGuests = React.useMemo(
    () => guests.filter((g) => !assignedGuestIds.includes(g.id)),
    [guests, assignedGuestIds]
  );

  const [guestId, setGuestId] = React.useState('');
  const [pickupPoint, setPickupPoint] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setGuestId(availableGuests[0]?.id ?? '');
    setPickupPoint(trip?.departureLocation ?? '');
    setNotes('');
    setError(null);
  }, [isOpen, availableGuests, trip]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestId) {
      setError('Vui lòng chọn khách mời.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        guestId,
        pickupPoint: pickupPoint.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xếp khách lên xe.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={trip ? `Thêm hành khách — ${trip.name}` : 'Xếp khách lên xe'}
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
          <label htmlFor="pax-guest-select" className="block text-xs font-medium text-text-main">
            Chọn khách mời *
          </label>
          <select
            id="pax-guest-select"
            value={guestId}
            onChange={(e) => setGuestId(e.target.value)}
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          >
            <option value="">
              {availableGuests.length === 0 ? 'Tất cả khách đã ở trên chuyến này' : '— Chọn khách mời —'}
            </option>
            {availableGuests.map((g) => (
              <option key={g.id} value={g.id}>
                {g.display_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pax-pickup-input" className="block text-xs font-medium text-text-main">
            Điểm đón khách
          </label>
          <input
            id="pax-pickup-input"
            type="text"
            value={pickupPoint}
            onChange={(e) => setPickupPoint(e.target.value)}
            placeholder="Ví dụ: Sảnh A Khách sạn Grand Plaza"
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pax-notes-input" className="block text-xs font-medium text-text-main">
            Ghi chú hỗ trợ
          </label>
          <input
            id="pax-notes-input"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ví dụ: Cần ghế đầu cho người lớn tuổi..."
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
            disabled={submitting || availableGuests.length === 0}
            className="h-10 px-4 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {submitting ? 'Đang thêm...' : 'Xếp lên chuyến xe'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
