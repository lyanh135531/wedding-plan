'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import type { TransportTripDto, VehicleType } from '@/schemas/logistics';
import {
  VEHICLE_TYPE_META,
  fromVietnamDateTimeInput,
  toVietnamDateTimeInput,
} from './logisticsHelpers';

export interface LiveTransportFormValues {
  name: string;
  vehicleType: VehicleType;
  capacity: number;
  departureTime: string | null;
  departureLocation: string | null;
  arrivalLocation: string | null;
  driverContact: string | null;
  notes: string | null;
}

export interface LiveTransportModalProps {
  isOpen: boolean;
  editing: TransportTripDto | null;
  onClose: () => void;
  onSubmit: (values: LiveTransportFormValues) => Promise<void>;
}

/**
 * Editorial modal dialog for creating or updating a wedding shuttle or car trip.
 */
export function LiveTransportModal({
  isOpen,
  editing,
  onClose,
  onSubmit,
}: LiveTransportModalProps) {
  const [name, setName] = React.useState('');
  const [vehicleType, setVehicleType] = React.useState<VehicleType>('shuttle_bus');
  const [capacity, setCapacity] = React.useState<number>(16);
  const [departureTime, setDepartureTime] = React.useState('');
  const [departureLocation, setDepartureLocation] = React.useState('');
  const [arrivalLocation, setArrivalLocation] = React.useState('');
  const [driverContact, setDriverContact] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setName(editing.name);
      setVehicleType(editing.vehicleType);
      setCapacity(editing.capacity);
      setDepartureTime(toVietnamDateTimeInput(editing.departureTime));
      setDepartureLocation(editing.departureLocation ?? '');
      setArrivalLocation(editing.arrivalLocation ?? '');
      setDriverContact(editing.driverContact ?? '');
      setNotes(editing.notes ?? '');
    } else {
      setName('');
      setVehicleType('shuttle_bus');
      setCapacity(16);
      setDepartureTime('');
      setDepartureLocation('');
      setArrivalLocation('');
      setDriverContact('');
      setNotes('');
    }
    setError(null);
  }, [isOpen, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên chuyến xe không được để trống.');
      return;
    }
    if (!Number.isInteger(capacity) || capacity <= 0) {
      setError('Sức chứa xe phải lớn hơn 0.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        vehicleType,
        capacity,
        departureTime: fromVietnamDateTimeInput(departureTime),
        departureLocation: departureLocation.trim() || null,
        arrivalLocation: arrivalLocation.trim() || null,
        driverContact: driverContact.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu chuyến xe.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? 'Chỉnh sửa chuyến xe' : 'Thêm chuyến xe đưa đón'}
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
          <label htmlFor="trip-name-input" className="block text-xs font-medium text-text-main">
            Tên chuyến xe *
          </label>
          <input
            id="trip-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Xe 29 chỗ đón đoàn nhà gái — Chuyến sáng"
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="trip-vehicle-select" className="block text-xs font-medium text-text-main">
              Loại phương tiện
            </label>
            <select
              id="trip-vehicle-select"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VehicleType)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            >
              {(Object.keys(VEHICLE_TYPE_META) as VehicleType[]).map((key) => (
                <option key={key} value={key}>
                  {VEHICLE_TYPE_META[key].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="trip-capacity-input" className="block text-xs font-medium text-text-main">
              Số chỗ tối đa *
            </label>
            <input
              id="trip-capacity-input"
              type="number"
              min={1}
              max={100}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value) || 1)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="trip-time-input" className="block text-xs font-medium text-text-main">
              Giờ khởi hành dự kiến
            </label>
            <input
              id="trip-time-input"
              type="datetime-local"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="trip-driver-input" className="block text-xs font-medium text-text-main">
              Tài xế &amp; SĐT liên hệ
            </label>
            <input
              id="trip-driver-input"
              type="text"
              value={driverContact}
              onChange={(e) => setDriverContact(e.target.value)}
              placeholder="Ví dụ: Anh Hùng - 0912345678"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="trip-from-input" className="block text-xs font-medium text-text-main">
              Điểm đón xuất phát
            </label>
            <input
              id="trip-from-input"
              type="text"
              value={departureLocation}
              onChange={(e) => setDepartureLocation(e.target.value)}
              placeholder="Ví dụ: Khách sạn Grand Plaza"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="trip-to-input" className="block text-xs font-medium text-text-main">
              Điểm đến trả khách
            </label>
            <input
              id="trip-to-input"
              type="text"
              value={arrivalLocation}
              onChange={(e) => setArrivalLocation(e.target.value)}
              placeholder="Ví dụ: Trung tâm Tiệc cưới Sảnh Ngọc"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="trip-notes-input" className="block text-xs font-medium text-text-main">
            Ghi chú chuyến xe
          </label>
          <textarea
            id="trip-notes-input"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Biển số xe, bảng tên gắn kính trước..."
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
            {submitting ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo chuyến xe'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
