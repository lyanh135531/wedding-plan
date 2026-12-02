'use client';

import * as React from 'react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { TextInput } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { api, jsonBody } from '@/lib/api/request';
import type { DocumentRecord } from './documentHelpers';

export interface DocumentEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: DocumentRecord | null;
  onSaved: (message: string) => Promise<void>;
}

export const DocumentEditModal: React.FC<DocumentEditModalProps> = ({
  isOpen,
  onClose,
  file,
  onSaved,
}) => {
  const [originalName, setOriginalName] = React.useState('');
  const [isArchived, setIsArchived] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lock = React.useRef(false);

  React.useEffect(() => {
    if (!isOpen || !file) return;
    setError(null);
    lock.current = false;
    setOriginalName(file.originalName);
    setIsArchived(file.isArchived);
  }, [isOpen, file]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || lock.current || saving) return;

    const cleanName = originalName.trim();
    if (!cleanName) {
      setError('Vui lòng nhập tên tài liệu.');
      return;
    }

    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      await api(`/api/v1/documents/${encodeURIComponent(file.id)}`, {
        method: 'PATCH',
        body: jsonBody({
          originalName: cleanName,
          isArchived,
          expectedUpdatedAt: file.updatedAt,
        }),
      });
      await onSaved(
        isArchived
          ? `Đã chuyển "${cleanName}" vào kho lưu trữ.`
          : `Đã cập nhật tài liệu "${cleanName}".`
      );
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể cập nhật tài liệu.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title="Thông tin tài liệu"
      description="Đổi tên gợi nhớ hoặc chuyển tài liệu sang trạng thái lưu trữ."
      maxWidth="sm"
      footer={
        <>
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" form="document-edit-form" variant="primary" loading={saving}>
            Lưu
          </Button>
        </>
      }
    >
      <form id="document-edit-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger">{error}</Alert>}

        <TextInput
          label="Tên tài liệu"
          required
          value={originalName}
          disabled={saving}
          onChange={(e) => {
            setOriginalName(e.target.value);
            setError(null);
          }}
        />

        <div className="rounded-xl border border-border-subtle bg-[#FAF8F4] px-3.5 py-2">
          <Switch
            label="Đã lưu trữ (tắt để khôi phục)"
            description="Ẩn khỏi danh sách hiện tại nhưng vẫn giữ an toàn trong kho lưu trữ."
            checked={isArchived}
            disabled={saving}
            onChange={setIsArchived}
          />
        </div>
      </form>
    </ModalDialog>
  );
};
