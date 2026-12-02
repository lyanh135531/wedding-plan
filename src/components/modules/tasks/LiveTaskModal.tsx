'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { api, jsonBody } from '@/lib/api/request';
import type { WeddingEventItem } from '@/context/EventScopeContext';
import type { DeadlineType, RelativeDirection, TaskPriority } from '@/schemas/tasks';
import { TASK_PRIORITY_META, type LiveTaskRecord } from './taskHelpers';

export interface LiveTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: LiveTaskRecord | null;
  availableEvents: WeddingEventItem[];
  defaultEventId: string;
  onSaved: (message: string) => Promise<void>;
}

const controlClass =
  'w-full min-h-11 rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

const textareaClass =
  'w-full rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

function isoToVnDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
}

export const LiveTaskModal: React.FC<LiveTaskModalProps> = ({
  isOpen,
  onClose,
  task,
  availableEvents,
  defaultEventId,
  onSaved,
}) => {
  const isEdit = Boolean(task);
  const activeEvents = React.useMemo(
    () => availableEvents.filter((ev) => !ev.isCancelled),
    [availableEvents]
  );

  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [eventId, setEventId] = React.useState('');
  const [priority, setPriority] = React.useState<TaskPriority>('normal');
  const [deadlineType, setDeadlineType] = React.useState<DeadlineType>('fixed_date');
  const [fixedDate, setFixedDate] = React.useState('');
  const [fixedDatetime, setFixedDatetime] = React.useState('');
  const [relativeEventId, setRelativeEventId] = React.useState('');
  const [relativeOffsetDays, setRelativeOffsetDays] = React.useState('7');
  const [relativeDirection, setRelativeDirection] = React.useState<RelativeDirection>('before');
  const [pinnedManual, setPinnedManual] = React.useState(false);
  const [contactsText, setContactsText] = React.useState('');
  const [privateNotes, setPrivateNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);

  const priorityId = React.useId();
  const eventSelectId = React.useId();
  const deadlineSelectId = React.useId();
  const relEventSelectId = React.useId();
  const relDirId = React.useId();

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    lock.current = false;

    if (task) {
      setTitle(task.title);
      setCategory(task.category || '');
      setEventId(task.eventId || '');
      setPriority(task.priority);
      setDeadlineType(task.deadlineType);
      setFixedDate(task.fixedDate || '');
      setFixedDatetime(isoToVnDatetimeLocal(task.fixedDatetime));
      setRelativeEventId(task.relativeEventId || task.eventId || activeEvents[0]?.id || '');
      setRelativeOffsetDays(
        task.relativeOffsetDays !== null && task.relativeOffsetDays !== undefined
          ? String(task.relativeOffsetDays)
          : '7'
      );
      setRelativeDirection(task.relativeDirection || 'before');
      setPinnedManual(task.pinnedManual);
      setContactsText(task.supportContacts.join(', '));
      setPrivateNotes(task.privateNotes || '');
    } else {
      setTitle('');
      setCategory('');
      setEventId(defaultEventId);
      setPriority('normal');
      setDeadlineType('fixed_date');
      setFixedDate('');
      setFixedDatetime('');
      setRelativeEventId(defaultEventId || activeEvents[0]?.id || '');
      setRelativeOffsetDays('7');
      setRelativeDirection('before');
      setPinnedManual(false);
      setContactsText('');
      setPrivateNotes('');
    }
  }, [isOpen, task, defaultEventId, activeEvents]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tiêu đề công việc.');
      return;
    }

    if (deadlineType === 'fixed_date' && !fixedDate) {
      setError('Vui lòng chọn ngày hạn hoàn thành.');
      return;
    }
    if (deadlineType === 'fixed_datetime' && !fixedDatetime) {
      setError('Vui lòng chọn ngày giờ hạn hoàn thành.');
      return;
    }
    if (deadlineType === 'relative_to_event' && !relativeEventId) {
      setError('Vui lòng chọn buổi lễ làm mốc tính hạn.');
      return;
    }

    const parsedOffset = Number(relativeOffsetDays);
    if (
      deadlineType === 'relative_to_event' &&
      (!Number.isInteger(parsedOffset) || parsedOffset < 0)
    ) {
      setError('Số ngày cách buổi lễ phải là số nguyên không âm.');
      return;
    }

    const supportContacts = contactsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: cleanTitle,
      category: category.trim() || null,
      event_id: eventId || null,
      support_contacts: supportContacts,
      priority,
      status: task ? task.status : 'not_started',
      deadline_type: deadlineType,
      fixed_date: deadlineType === 'fixed_date' ? fixedDate : null,
      fixed_datetime:
        deadlineType === 'fixed_datetime' && fixedDatetime
          ? new Date(`${fixedDatetime}:00+07:00`).toISOString()
          : null,
      relative_event_id: deadlineType === 'relative_to_event' ? relativeEventId : null,
      relative_offset_days: deadlineType === 'relative_to_event' ? parsedOffset : null,
      relative_direction: deadlineType === 'relative_to_event' ? relativeDirection : 'before',
      pinned_manual: pinnedManual,
      private_notes: privateNotes.trim() || null,
      shared_with_family: task ? task.sharedWithFamily : false,
      shared_public_title: task ? task.sharedPublicTitle : null,
      shared_public_notes: task ? task.sharedPublicNotes : null,
    };

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      if (task) {
        await api(`/api/v1/tasks/${encodeURIComponent(task.id)}`, {
          method: 'PATCH',
          body: jsonBody({
            ...payload,
            version: task.version,
          }),
        });
        await onSaved(`Đã cập nhật công việc "${cleanTitle}".`);
      } else {
        await api('/api/v1/tasks', {
          method: 'POST',
          body: jsonBody(payload),
        });
        await onSaved(`Đã thêm công việc "${cleanTitle}".`);
      }
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu công việc.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={isEdit ? 'Chỉnh sửa công việc' : 'Thêm công việc mới'}
      description="Đặt hạn hoàn thành cố định hoặc tự động tính theo ngày tổ chức buổi lễ."
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" form="live-task-form" variant="primary" loading={saving}>
            Lưu
          </Button>
        </>
      }
    >
      <form id="live-task-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Tiêu đề công việc"
          required
          maxLength={200}
          placeholder="Ví dụ: Chốt mẫu thiệp mời, Thử váy cưới lần cuối..."
          value={title}
          disabled={saving}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Nhóm công việc"
            placeholder="Trang phục, Thủ tục, Nhà hàng..."
            value={category}
            disabled={saving}
            onChange={(e) => setCategory(e.target.value)}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor={priorityId} className="text-sm font-medium text-text-main">
              Mức độ ưu tiên
            </label>
            <select
              id={priorityId}
              className={controlClass}
              value={priority}
              disabled={saving}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              {(Object.keys(TASK_PRIORITY_META) as TaskPriority[]).map((key) => (
                <option key={key} value={key}>
                  {TASK_PRIORITY_META[key].label}
                </option>
              ))}
            </select>
          </div>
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
              onChange={(e) => {
                setEventId(e.target.value);
                if (deadlineType === 'relative_to_event' && e.target.value) {
                  setRelativeEventId(e.target.value);
                }
              }}
            >
              <option value="">Công việc chung</option>
              {activeEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={deadlineSelectId} className="text-sm font-medium text-text-main">
              Cách tính hạn
            </label>
            <select
              id={deadlineSelectId}
              className={controlClass}
              value={deadlineType}
              disabled={saving}
              onChange={(e) => {
                setDeadlineType(e.target.value as DeadlineType);
                setError(null);
              }}
            >
              <option value="fixed_date">Theo ngày cố định</option>
              <option value="fixed_datetime">Theo ngày giờ cụ thể</option>
              <option value="relative_to_event">Tự động theo ngày buổi lễ</option>
            </select>
          </div>
        </div>

        {deadlineType === 'fixed_date' && (
          <TextInput
            label="Hạn hoàn thành"
            type="date"
            required
            value={fixedDate}
            disabled={saving}
            onChange={(e) => {
              setFixedDate(e.target.value);
              setError(null);
            }}
          />
        )}

        {deadlineType === 'fixed_datetime' && (
          <TextInput
            label="Ngày giờ hoàn thành (giờ Việt Nam)"
            type="datetime-local"
            required
            value={fixedDatetime}
            disabled={saving}
            onChange={(e) => {
              setFixedDatetime(e.target.value);
              setError(null);
            }}
          />
        )}

        {deadlineType === 'relative_to_event' && (
          <div className="rounded-xl border border-border-subtle bg-[#FAF8F4] p-3.5 space-y-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={relEventSelectId} className="text-sm font-medium text-text-main">
                Buổi lễ làm mốc <span className="text-danger">*</span>
              </label>
              <select
                id={relEventSelectId}
                className={controlClass}
                value={relativeEventId}
                disabled={saving}
                onChange={(e) => {
                  setRelativeEventId(e.target.value);
                  setError(null);
                }}
              >
                <option value="">Chọn buổi lễ</option>
                {activeEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextInput
                label="Số ngày dịch chuyển"
                type="number"
                min={0}
                max={3650}
                required
                value={relativeOffsetDays}
                disabled={saving}
                onChange={(e) => setRelativeOffsetDays(e.target.value)}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor={relDirId} className="text-sm font-medium text-text-main">
                  Trước / Sau ngày lễ
                </label>
                <select
                  id={relDirId}
                  className={controlClass}
                  value={relativeDirection}
                  disabled={saving}
                  onChange={(e) => setRelativeDirection(e.target.value as RelativeDirection)}
                >
                  <option value="before">Trước ngày lễ</option>
                  <option value="after">Sau ngày lễ</option>
                </select>
              </div>
            </div>

            <Switch
              label="Ghim cố định (không tự dời nếu đổi ngày lễ)"
              checked={pinnedManual}
              disabled={saving}
              onChange={setPinnedManual}
            />
          </div>
        )}

        <TextInput
          label="Người phụ trách / liên hệ"
          placeholder="Nhập tên, phân cách bằng dấu phẩy (VD: Chú rể, Chị Mai)"
          value={contactsText}
          disabled={saving}
          onChange={(e) => setContactsText(e.target.value)}
        />

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-text-main">Ghi chú</span>
          <textarea
            rows={2}
            className={textareaClass}
            placeholder="Chi tiết cần lưu ý khi thực hiện..."
            value={privateNotes}
            disabled={saving}
            onChange={(e) => setPrivateNotes(e.target.value)}
          />
        </label>
      </form>
    </ModalDialog>
  );
};
