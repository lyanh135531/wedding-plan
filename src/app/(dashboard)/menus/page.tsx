'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveMenusWorkspace } from '@/components/modules/menus/LiveMenusWorkspace';

export default function MenusPage() {
  return (
    <PageShell
      title="Thực Đơn"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Thực đơn', href: '/menus' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LiveMenusWorkspace />
    </PageShell>
  );
}
