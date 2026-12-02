'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveSupportWorkspace } from '@/components/modules/support/LiveSupportWorkspace';

export default function SupportPage() {
  return (
    <PageShell
      title="Đội Hỗ Trợ"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Đội hỗ trợ', href: '/support' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LiveSupportWorkspace />
    </PageShell>
  );
}
