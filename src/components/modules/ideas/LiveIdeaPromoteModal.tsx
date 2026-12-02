'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { api, jsonBody } from '@/lib/api/request';
import type { LiveIdeaRecord } from './ideaHelpers';

export interface LiveIdeaPromoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  idea: LiveIdeaRecord | null;
  kind: 'task' | 'cost';
  onPromoted: (message: string) => Promise<void>;
}

const selectClass =
  'w-full min-h-11 rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

export const LiveIdeaPromoteModal: React.FC<LiveIdeaPromoteModalProps> = ({
  isOpen,
  onClose,
  idea,
  kind,
  onPromoted,
}) => {
  const [title, setTitle] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [categories, setCategories] = React.useState<Array<{ id: string; name: string }>>([]);
  const [loadingCats, setLoadingCats] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);
  const categorySelectId = React.useId();

  React.useEffect(() => {
    if (!isOpen || !idea) return;
    setError(null);
    lock.current = false;
    setTitle(idea.title);
    setCategoryId('');

    if (kind === 'cost') {
      let active = true;
      setLoadingCats(true);
      api<{ data: Array<{ id: string; name: string }> }>('/api/v1/finance/categories')
        .then((res) => {
          if (!active) return;
          setCategories(res.data);
          if (res.data[0]?.id) setCategoryId(res.data[0].id);
        })
        .catch((failure) => {
          if (active) setError((failure as Error).message || 'Không thể tải danh mục ngân sách.');
        })
        .finally(() => {
          if (active) setLoadingCats(false);
        });
      return () => {
        active = false;
      };
    }
  }, [isOpen, idea, kind]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idea || lock.current || saving) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Vui lòng nhập tên bản ghi mới.');
      return;
    }

    if (kind === 'cost' && !categoryId) {
      setError('Vui lòng chọn danh mục ngân sách.');
      return;
    }

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ data: { id: string; existing: boolean } }>(
        `/api/v1/preparation/ideas/${encodeURIComponent(idea.id)}/promote`,
        {
          method: 'POST',
          body: jsonBody({
            kind,
            title: cleanTitle,
            ...(kind === 'cost' ? { categoryId } : {}),
          }),
        }
      );
      await onPromoted(
        res.data.existing
          ? `Ý tưởng "${idea.title}" đã được liên kết trước đó, không tạo trùng.`
          : kind === 'task'
          ? `Đã tạo công việc "${cleanTitle}" từ ý tưởng.`
          : `Đã tạo khoản chi "${cleanTitle}" trong ngân sách.`
      );
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể chuyển đổi ý tưởng.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={kind === 'task' ? 'Tạo công việc từ ý tưởng' : 'Tạo khoản chi từ ý tưởng'}
      description={
        kind === 'task'
          ? 'Biến ý tưởng này thành một đầu việc thực tế và liên kết giữ dấu nguồn ý tưởng.'
          : 'Đưa ý tưởng đã chọn thành một hạng mục dự toán trong Ngân sách.'
      }
      maxWidth="sm"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button
            type="submit"
            form="idea-promote-form"
            variant="primary"
            loading={saving}
            disabled={kind === 'cost' && (loadingCats || categories.length === 0)}
          >
            {kind === 'task' ? 'Tạo công việc' : 'Tạo khoản chi'}
          </Button>
        </>
      }
    >
      <form id="idea-promote-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Tên bản ghi mới"
          required
          value={title}
          disabled={saving}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
        />

        {kind === 'cost' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={categorySelectId} className="text-sm font-medium text-text-main">
              Danh mục ngân sách <span className="text-danger">*</span>
            </label>
            <select
              id={categorySelectId}
              className={selectClass}
              value={categoryId}
              disabled={saving || loadingCats}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {loadingCats ? (
                <option value="">Đang tải danh mục...</option>
              ) : categories.length === 0 ? (
                <option value="">Chưa có danh mục ngân sách</option>
              ) : (
                categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>
          </div>
        )}
      </form>
    </ModalDialog>
  );
};
