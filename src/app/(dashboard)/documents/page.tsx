'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveDocumentsWorkspace } from '@/components/modules/documents/LiveDocumentsWorkspace';

export default function DocumentsPage() {
  return (
    <PageShell
      title="Tài Liệu & Ảnh"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Tài liệu & Ảnh', href: '/documents' },
      ]}
      showScopeSelector={false}
      maxWidth="standard"
    >
      <LiveDocumentsWorkspace />
    </PageShell>
  );
}
