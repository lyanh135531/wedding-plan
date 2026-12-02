import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { DataExportView, WorkbookExports } from '@/components/modules/data-export';

const h = React.createElement;

describe('DataExportView & WorkbookExports luxury UI', () => {
  it('renders Forest Emerald hero and printable sanitized preview without RoleProvider', () => {
    const html = renderToStaticMarkup(h(DataExportView, { live: false }));
    expect(html).toContain('bg-[#173C33]');
    expect(html).toContain('Xuất Dữ Liệu &amp; Bản In Chuẩn CSS Print');
    expect(html).toContain('Cơ chế bảo vệ chống CSV Formula Injection');
    expect(html).toContain('In trang này (A4)');
    expect(html).toContain('Tải CSV an toàn');
  });

  it('shows WorkbookExports grid to owner and hides it from family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(RoleProvider, { initialRole: 'owner' }, h(WorkbookExports))
    );
    expect(ownerHtml).toContain('Khách &amp; Thiệp mời');
    expect(ownerHtml).toContain('Toàn bộ Excel');
    expect(ownerHtml).toContain('Toàn bộ JSON');

    const familyHtml = renderToStaticMarkup(
      h(RoleProvider, { initialRole: 'family_view' }, h(WorkbookExports))
    );
    expect(familyHtml).toBe('');
  });
});
