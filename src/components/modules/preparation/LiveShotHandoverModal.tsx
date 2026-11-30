'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { api, jsonBody } from '@/lib/api/request';
import type { LivePhotoShot } from './preparationHelpers';

export interface LiveShotHandoverModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  shot: LivePhotoShot | null; // null = handover entire event's pending shots
  unhandedCount: number;
  onHandedOver: (message: string) => Promise<void>;
}

const textareaClass =
  'w-full rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

export const LiveShotHandoverModal: React.FC<LiveShotHandoverModalProps> = ({
  isOpen,
  onClose,
  eventId,
  shot,
  unhandedCount,
  onHandedOver,
}) => {
  const [recipient, setRecipient] = React.useState('');
  const [channel, setChannel] = React.useState('Zalo / Gửi trực tiếp');
  const [notes, setNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    lock.current = false;
    setRecipient('');
    setChannel('Zalo / Gửi trực tiếp');
    setNotes('');
  }, [isOpen, shot]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || saving) return;

    const cleanRecipient = recipient.trim();
    if (!cleanRecipient) {
      setError('Vui lòng nhập tên người nhận bàn giao.');
      return;
    }

    const targetId = shot ? shot.id : eventId;
    if (!targetId) return;

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      await api(`/api/v1/preparation/shots/${encodeURIComponent(targetId)}/handover`, {
        method: 'POST',
        body: jsonBody({
          recipient: cleanRecipient,
          channel: channel.trim() || 'direct_handover',
          notes: notes.trim() || null,
        }),
      });
      await onHandedOver(
        shot
          ? `Đã bàn giao cảnh "${shot.title}" cho ${cleanRecipient}.`
          : `Đã bàn giao ${unhandedCount} cảnh chụp cho ${cleanRecipient}.`
      );
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể ghi nhận bàn giao.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={shot ? 'Bàn giao cảnh chụp cho ekip' : 'Bàn giao toàn bộ danh sách ảnh'}
      description={
        shot
          ? `Ghi nhận đã chuyển yêu cầu cảnh "${shot.title}" tới nhiếp ảnh gia.`
          : `Ghi nhận bàn giao ${unhandedCount} cảnh chụp chưa bàn giao cho ekip quay chụp.`
      }
      maxWidth="sm"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" form="shot-handover-form" variant="primary" loading={saving}>
            Xác nhận bàn giao
          </Button>
        </>
      }
    >
      <form id="shot-handover-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Người nhận bàn giao"
          required
          placeholder="Ví dụ: Photographer Minh, Studio..."
          value={recipient}
          disabled={saving}
          onChange={(e) => {
            setRecipient(e.target.value);
            setError(null);
          }}
        />

        <TextInput
          label="Kênh bàn giao"
          placeholder="Gửi trực tiếp / Zalo / Email..."
          value={channel}
          disabled={saving}
          onChange={(e) => setChannel(e.target.value)}
        />

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-text-main">Ghi chú thêm</span>
          <textarea
            rows={2}
            className={textareaClass}
            placeholder="Đã thống nhất giờ có mặt trước 30 phút..."
            value={notes}
            disabled={saving}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </form>
    </ModalDialog>
  );
};
