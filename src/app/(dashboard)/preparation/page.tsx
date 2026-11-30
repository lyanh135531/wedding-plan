'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LivePreparationWorkspace } from '@/components/modules/preparation/LivePreparationWorkspace';

export default function PreparationPage() {
  return (
    <PageShell
      title="Đồ Dùng & Cảnh Chụp"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Đồ dùng cần chuẩn bị', href: '/preparation' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LivePreparationWorkspace />
    </PageShell>
  );
}
