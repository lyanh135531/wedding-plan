'use client';

import * as React from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { LiveDataImport } from '@/components/modules/data-import/LiveDataImport';

export default function DataImportPage() {
  return (
    <PageShell
      title="Nhập Dữ Liệu"
      breadcrumbs={[
        { label: 'Trang chủ', href: '/overview' },
        { label: 'Nhập dữ liệu', href: '/data/import' },
      ]}
      showScopeSelector={false}
      maxWidth="standard"
    >
      <LiveDataImport />
    </PageShell>
  );
}
