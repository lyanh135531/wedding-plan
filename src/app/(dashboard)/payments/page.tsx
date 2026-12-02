'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LivePaymentsWorkspace } from '@/components/modules/finance/LivePaymentsWorkspace';

export default function PaymentsPage() {
  return (
    <PageShell
      title="Thanh Toán & Chi"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Thanh toán & Chi', href: '/payments' },
      ]}
      showScopeSelector
      maxWidth="standard"
    >
      <LivePaymentsWorkspace />
    </PageShell>
  );
}
