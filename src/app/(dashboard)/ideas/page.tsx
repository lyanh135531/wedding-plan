'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveIdeasWorkspace } from '@/components/modules/ideas/LiveIdeasWorkspace';

export default function IdeasPage() {
  return (
    <PageShell
      title="Ý Tưởng Cưới"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Ý tưởng cưới', href: '/ideas' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LiveIdeasWorkspace />
    </PageShell>
  );
}
