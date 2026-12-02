'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveFundWorkspace } from '@/components/modules/finance/LiveFundWorkspace';

export default function FundPage() {
  return (
    <PageShell
      title="Sổ Quỹ & Nguồn Tiền"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Sổ quỹ & Nguồn tiền', href: '/fund' },
      ]}
      showScopeSelector={false}
      maxWidth="standard"
    >
      <LiveFundWorkspace />
    </PageShell>
  );
}
