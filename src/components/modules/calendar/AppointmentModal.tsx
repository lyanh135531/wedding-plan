'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { api, jsonBody } from '@/lib/api/request';
import type { WeddingEventItem } from '@/context/EventScopeContext';
import {
  fromVnDatetimeLocal,
  toVnDatetimeLocal,
  type AppointmentDto,
} from './calendarHelpers';

export interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: AppointmentDto | null;
  availableEvents: WeddingEventItem[];
  onSaved: (message: string) => Promise<void>;
}

const controlClass =
  'w-full min-h-11 rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

const textareaClass =
  'w-full rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  isOpen,
  onClose,
  appointment,
  availableEvents,
  onSaved,
}) => {
  const isEdit = Boolean(appointment);
  const activeEvents = React.useMemo(
    () => availableEvents.filter((ev) => !ev.isCancelled),
    [availableEvents]
  );

  const [title, setTitle] = React.useState('');
  const [startLocal, setStartLocal] = React.useState('');
  const [endLocal, setEndLocal] = React.useState('');
  const [eventId, setEventId] = React.useState('');
  const [location, setLocation] = React.useState('');
  const [attendees, setAttendees] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);
  const eventSelectId = React.useId();

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    lock.current = false;

    if (appointment) {
      setTitle(appointment.title);
      setStartLocal(toVnDatetimeLocal(appointment.startTime));
      setEndLocal(toVnDatetimeLocal(appointment.endTime));
      setEventId(appointment.eventId || '');
      setLocation(appointment.location || '');
      setAttendees(appointment.attendees || '');
      setNotes(appointment.notes || '');
    } else {
      setTitle('');
      setStartLocal('');
      setEndLocal('');
      setEventId('');
      setLocation('');
      setAttendees('');
      setNotes('');
    }
  }, [isOpen, appointment]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tên cuộc hẹn.');
      return;
    }

    const startTime = fromVnDatetimeLocal(startLocal);
    const endTime = fromVnDatetimeLocal(endLocal);
    if (!startTime || !endTime) {
      setError('Vui lòng chọn đầy đủ thời gian bắt đầu và kết thúc.');
      return;
    }
    if (new Date(endTime) < new Date(startTime)) {
      setError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }

    const payload = {
      title: cleanTitle,
      startTime,
      endTime,
      eventId: eventId || null,
      location: location.trim() || null,
      attendees: attendees.trim() || null,
      notes: notes.trim() || null,
      sharedWithFamily: appointment ? Boolean(appointment.sharedWithFamily) : false,
    };

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      if (appointment) {
        await api(`/api/v1/appointments/${encodeURIComponent(appointment.id)}`, {
          method: 'PATCH',
          body: jsonBody({
            ...payload,
            version: appointment.version,
          }),
        });
        await onSaved(`Đã cập nhật lịch hẹn "${cleanTitle}".`);
      } else {
        await api('/api/v1/appointments', {
          method: 'POST',
          body: jsonBody(payload),
        });
        await onSaved(`Đã thêm lịch hẹn "${cleanTitle}".`);
      }
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu lịch hẹn.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={isEdit ? 'Chỉnh sửa lịch hẹn' : 'Thêm lịch hẹn mới'}
      description="Ghi nhận lịch thử váy, gặp nhà cung cấp, chụp ảnh hoặc đặt cọc (giờ Việt Nam)."
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" form="appointment-form" variant="primary" loading={saving}>
            {isEdit ? 'Lưu thay đổi' : 'Lưu'}
          </Button>
        </>
      }
    >
      <form id="appointment-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Tên cuộc hẹn"
          required
          placeholder="Ví dụ: Thử váy cưới studio, Gặp điều phối tiệc..."
          value={title}
          disabled={saving}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Bắt đầu cuộc hẹn"
            type="datetime-local"
            required
            value={startLocal}
            disabled={saving}
            onChange={(e) => {
              setStartLocal(e.target.value);
              setError(null);
            }}
          />
          <TextInput
            label="Kết thúc cuộc hẹn"
            type="datetime-local"
            required
            value={endLocal}
            disabled={saving}
            onChange={(e) => {
              setEndLocal(e.target.value);
              setError(null);
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={eventSelectId} className="text-sm font-medium text-text-main">
              Buổi lễ liên quan
            </label>
            <select
              id={eventSelectId}
              className={controlClass}
              value={eventId}
              disabled={saving}
              onChange={(e) => setEventId(e.target.value)}
            >
              <option value="">Không gắn buổi cụ thể</option>
              {activeEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          <TextInput
            label="Người tham gia"
            placeholder="Cô dâu, Chú rể, Bạn..."
            value={attendees}
            disabled={saving}
            onChange={(e) => setAttendees(e.target.value)}
          />
        </div>

        <TextInput
          label="Địa điểm"
          placeholder="Tên cửa hàng / địa chỉ gặp mặt..."
          value={location}
          disabled={saving}
          onChange={(e) => setLocation(e.target.value)}
        />

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-text-main">Ghi chú</span>
          <textarea
            rows={2}
            className={textareaClass}
            placeholder="Giấy tờ, mẫu tham khảo hoặc câu hỏi cần mang theo..."
            value={notes}
            disabled={saving}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </form>
    </ModalDialog>
  );
};
