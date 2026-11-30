'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { api, jsonBody } from '@/lib/api/request';
import type { PhotoPriority } from '@/schemas/preparation';
import {
  PREP_PHOTO_PRIORITY_META,
  type LivePhotoShot,
} from './preparationHelpers';

export interface LivePhotoShotModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  shot: LivePhotoShot | null;
  onSaved: (message: string) => Promise<void>;
}

const selectClass =
  'w-full min-h-11 rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

const textareaClass =
  'w-full rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

export const LivePhotoShotModal: React.FC<LivePhotoShotModalProps> = ({
  isOpen,
  onClose,
  eventId,
  shot,
  onSaved,
}) => {
  const isEdit = Boolean(shot);
  const [title, setTitle] = React.useState('');
  const [sessionName, setSessionName] = React.useState('');
  const [priority, setPriority] = React.useState<PhotoPriority>('must_have');
  const [subjectGroup, setSubjectGroup] = React.useState('');
  const [gatheringLead, setGatheringLead] = React.useState('');
  const [timeLocation, setTimeLocation] = React.useState('');
  const [isExecuted, setIsExecuted] = React.useState(false);
  const [notes, setNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);
  const priorityId = React.useId();

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    lock.current = false;

    if (shot) {
      setTitle(shot.title);
      setSessionName(shot.sessionName || '');
      setPriority(shot.priority);
      setSubjectGroup(shot.subjectGroup || '');
      setGatheringLead(shot.gatheringLead || '');
      setTimeLocation(shot.timeLocation || '');
      setIsExecuted(shot.isExecuted);
      setNotes(shot.notes || '');
    } else {
      setTitle('');
      setSessionName('');
      setPriority('must_have');
      setSubjectGroup('');
      setGatheringLead('');
      setTimeLocation('');
      setIsExecuted(false);
      setNotes('');
    }
  }, [isOpen, shot]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tên cảnh chụp.');
      return;
    }

    const basePayload = {
      title: cleanTitle,
      sessionName: sessionName.trim() || null,
      priority,
      subjectGroup: subjectGroup.trim() || null,
      gatheringLead: gatheringLead.trim() || null,
      timeLocation: timeLocation.trim() || null,
      notes: notes.trim() || null,
      isShared: shot ? shot.isShared : false,
    };

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      if (shot) {
        await api(`/api/v1/preparation/shots/${encodeURIComponent(shot.id)}`, {
          method: 'PATCH',
          body: jsonBody({
            ...basePayload,
            isExecuted,
            version: shot.version,
          }),
        });
        await onSaved(`Đã cập nhật cảnh chụp "${cleanTitle}".`);
      } else {
        await api('/api/v1/preparation/shots', {
          method: 'POST',
          body: jsonBody({
            eventId,
            ...basePayload,
          }),
        });
        await onSaved(`Đã thêm cảnh chụp "${cleanTitle}".`);
      }
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu cảnh chụp.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={isEdit ? 'Chỉnh sửa cảnh chụp' : 'Thêm cảnh chụp (Shot list)'}
      description="Ghi rõ nhóm người chụp, người tập hợp khách và góc máy mong muốn để bàn giao cho ekip ảnh."
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" form="live-photo-shot-form" variant="primary" loading={saving}>
            {isEdit ? 'Lưu thay đổi' : 'Thêm cảnh chụp'}
          </Button>
        </>
      }
    >
      <form id="live-photo-shot-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Cảnh chụp"
          required
          placeholder="Ví dụ: First look cô dâu & chú rể, Ảnh đại gia đình hai họ..."
          value={title}
          disabled={saving}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Buổi chụp"
            placeholder="Ví dụ: Sáng gia tiên, Đón khách, Tiệc..."
            value={sessionName}
            disabled={saving}
            onChange={(e) => setSessionName(e.target.value)}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor={priorityId} className="text-sm font-medium text-text-main">
              Mức độ ưu tiên
            </label>
            <select
              id={priorityId}
              className={selectClass}
              value={priority}
              disabled={saving}
              onChange={(e) => setPriority(e.target.value as PhotoPriority)}
            >
              {(Object.keys(PREP_PHOTO_PRIORITY_META) as PhotoPriority[]).map((key) => (
                <option key={key} value={key}>
                  {PREP_PHOTO_PRIORITY_META[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Nhóm người chụp"
            placeholder="Ví dụ: Gia đình nhà gái, Bạn đại học..."
            value={subjectGroup}
            disabled={saving}
            onChange={(e) => setSubjectGroup(e.target.value)}
          />
          <TextInput
            label="Người tập hợp"
            placeholder="Ai gọi mọi người vào khung hình?"
            value={gatheringLead}
            disabled={saving}
            onChange={(e) => setGatheringLead(e.target.value)}
          />
        </div>

        <TextInput
          label="Thời gian & địa điểm"
          placeholder="Ví dụ: 10:45 tại khu vực cổng hoa sảnh A"
          value={timeLocation}
          disabled={saving}
          onChange={(e) => setTimeLocation(e.target.value)}
        />

        {isEdit && (
          <div className="rounded-xl border border-border-subtle bg-[#FAF8F4] px-3.5 py-2">
            <Switch
              label="Đã hoàn thành chụp cảnh này"
              checked={isExecuted}
              disabled={saving}
              onChange={setIsExecuted}
            />
          </div>
        )}

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-text-main">Ghi chú cho nhiếp ảnh gia</span>
          <textarea
            rows={2}
            className={textareaClass}
            placeholder="Góc máy, cảm xúc tự nhiên, chi tiết không được bỏ sót..."
            value={notes}
            disabled={saving}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </form>
    </ModalDialog>
  );
};
