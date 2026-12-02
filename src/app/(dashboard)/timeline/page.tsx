'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveTimelineWorkspace } from '@/components/modules/timeline/LiveTimelineWorkspace';

export default function TimelinePage() {
  return (
    <PageShell
      title="Lịch Trình Ngày Cưới"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Lịch trình ngày cưới', href: '/timeline' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LiveTimelineWorkspace />
    </PageShell>
  );
}
