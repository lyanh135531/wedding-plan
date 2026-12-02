'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DocumentEditModal } from '@/components/modules/documents/DocumentEditModal';

export function DocumentActions({
  file,
  reload,
}: {
  file: {
    id: string;
    originalName: string;
    mimeType?: string;
    fileSizeBytes?: string;
    createdAt?: string;
    isArchived: boolean;
    updatedAt: string;
  };
  reload: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Đổi tên / Lưu trữ
      </Button>
      <DocumentEditModal
        isOpen={open}
        onClose={() => setOpen(false)}
        file={{
          id: file.id,
          originalName: file.originalName,
          mimeType: file.mimeType || 'application/octet-stream',
          fileSizeBytes: file.fileSizeBytes || '0',
          createdAt: file.createdAt || file.updatedAt,
          updatedAt: file.updatedAt,
          isArchived: file.isArchived,
        }}
        onSaved={async () => {
          reload();
        }}
      />
    </>
  );
}
