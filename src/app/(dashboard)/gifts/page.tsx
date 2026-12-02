'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveGiftsWorkspace } from '@/components/modules/gifts/GiftsDashboard';

export default function GiftsPage() {
  return (
    <PageShell
      title="Quà Mừng & Đối Soát"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Quà mừng', href: '/gifts' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LiveGiftsWorkspace />
    </PageShell>
  );
}
