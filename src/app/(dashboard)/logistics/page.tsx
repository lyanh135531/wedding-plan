'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveLogisticsWorkspace } from '@/components/modules/logistics/LiveLogisticsWorkspace';

export default function LogisticsPage() {
  return (
    <PageShell
      title="Lưu Trú & Xe"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Lưu trú & Xe', href: '/logistics' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LiveLogisticsWorkspace />
    </PageShell>
  );
}
