'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { api, jsonBody } from '@/lib/api/request';
import type { IdeaStatus } from '@/schemas/preparation';
import {
  IDEA_STATUS_META,
  SUGGESTED_WEDDING_SWATCHES,
  type LiveIdeaRecord,
  parseHexSwatchesInput,
} from './ideaHelpers';

export interface LiveIdeaModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  idea: LiveIdeaRecord | null;
  onSaved: (message: string) => Promise<void>;
}

const selectClass =
  'w-full min-h-11 rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

const textareaClass =
  'w-full rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

export const LiveIdeaModal: React.FC<LiveIdeaModalProps> = ({
  isOpen,
  onClose,
  eventId,
  idea,
  onSaved,
}) => {
  const isEdit = Boolean(idea);
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [status, setStatus] = React.useState<IdeaStatus>('reference');
  const [externalUrl, setExternalUrl] = React.useState('');
  const [swatchesText, setSwatchesText] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);
  const statusId = React.useId();

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    lock.current = false;

    if (idea) {
      setTitle(idea.title);
      setCategory(idea.category || '');
      setStatus(idea.status);
      setExternalUrl(idea.externalUrl || '');
      setSwatchesText(idea.colorSwatches.join(', '));
      setNotes(idea.notes || '');
    } else {
      setTitle('');
      setCategory('');
      setStatus('reference');
      setExternalUrl('');
      setSwatchesText('');
      setNotes('');
    }
  }, [isOpen, idea]);

  const parsedSwatches = React.useMemo(
    () => parseHexSwatchesInput(swatchesText),
    [swatchesText]
  );

  const toggleSuggestedSwatch = (hex: string) => {
    const existing = parsedSwatches.valid;
    const next = existing.includes(hex)
      ? existing.filter((c) => c !== hex)
      : [...existing, hex];
    setSwatchesText(next.join(', '));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tên ý tưởng.');
      return;
    }

    if (parsedSwatches.invalid.length > 0) {
      setError(
        `Mã màu hex không hợp lệ: ${parsedSwatches.invalid.join(', ')}. Nhập dạng #RRGGBB.`
      );
      return;
    }

    const payload = {
      title: cleanTitle,
      category: category.trim() || null,
      status,
      externalUrl: externalUrl.trim() || null,
      colorSwatches: parsedSwatches.valid,
      notes: notes.trim() || null,
      isShared: idea ? idea.isShared : false,
    };

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      if (idea) {
        await api(`/api/v1/preparation/ideas/${encodeURIComponent(idea.id)}`, {
          method: 'PATCH',
          body: jsonBody({
            ...payload,
            version: idea.version,
          }),
        });
        await onSaved(`Đã cập nhật ý tưởng "${cleanTitle}".`);
      } else {
        await api('/api/v1/preparation/ideas', {
          method: 'POST',
          body: jsonBody({
            eventId,
            ...payload,
          }),
        });
        await onSaved(`Đã thêm ý tưởng "${cleanTitle}".`);
      }
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu ý tưởng.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={isEdit ? 'Chỉnh sửa ý tưởng cưới' : 'Thêm ý tưởng mới'}
      description="Lưu cảm hứng trang trí, tone màu chủ đạo, trang phục và đường dẫn tham khảo."
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" form="live-idea-form" variant="primary" loading={saving}>
            {isEdit ? 'Lưu thay đổi' : 'Lưu ý tưởng'}
          </Button>
        </>
      }
    >
      <form id="live-idea-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Tên ý tưởng"
          required
          placeholder="Ví dụ: Cổng hoa phong cách Botanical tối giản..."
          value={title}
          disabled={saving}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Nhóm ý tưởng"
            placeholder="Trang trí, Hoa cưới, Trang phục..."
            value={category}
            disabled={saving}
            onChange={(e) => setCategory(e.target.value)}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor={statusId} className="text-sm font-medium text-text-main">
              Trạng thái cân nhắc
            </label>
            <select
              id={statusId}
              className={selectClass}
              value={status}
              disabled={saving}
              onChange={(e) => setStatus(e.target.value as IdeaStatus)}
            >
              {(Object.keys(IDEA_STATUS_META) as IdeaStatus[]).map((key) => (
                <option key={key} value={key}>
                  {IDEA_STATUS_META[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <TextInput
          label="Link tham khảo (Pinterest / Instagram / Website)"
          type="url"
          placeholder="https://pinterest.com/pin/..."
          value={externalUrl}
          disabled={saving}
          onChange={(e) => {
            setExternalUrl(e.target.value);
            setError(null);
          }}
        />

        <div className="rounded-xl border border-border-subtle bg-[#FAF8F4] p-3.5 space-y-2.5">
          <TextInput
            label="Bảng mã màu (#RRGGBB)"
            placeholder="#173C33, #D4BF8F, #FAF8F4"
            value={swatchesText}
            disabled={saving}
            onChange={(e) => {
              setSwatchesText(e.target.value);
              setError(null);
            }}
          />

          <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
            <span>Gợi ý nhanh:</span>
            {SUGGESTED_WEDDING_SWATCHES.map((hex) => {
              const selected = parsedSwatches.valid.includes(hex);
              return (
                <button
                  key={hex}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleSuggestedSwatch(hex)}
                  aria-label={`Chọn màu ${hex}`}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 border text-[11px] font-mono transition-colors ${
                    selected
                      ? 'border-primary bg-surface font-semibold text-primary-luxury'
                      : 'border-border-subtle bg-surface hover:border-border-control'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  />
                  {hex}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-text-main">Ghi chú ý tưởng</span>
          <textarea
            rows={2}
            className={textareaClass}
            placeholder="Điểm thích ở mẫu này, vật liệu hoa hoặc ánh sáng đi kèm..."
            value={notes}
            disabled={saving}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </form>
    </ModalDialog>
  );
};
