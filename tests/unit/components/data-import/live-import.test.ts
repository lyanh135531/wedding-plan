import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import {
  LiveDataImport,
  buildInitialColumnMapping,
} from '@/components/modules/data-import';

const h = React.createElement;

describe('LiveDataImport wizard helpers and luxury UI', () => {
  it('auto-matches English keys and Vietnamese column headers cleanly', () => {
    const mapped = buildInitialColumnMapping([
      'Họ và tên',
      'phone',
      'Nhóm',
      'Cột lạ',
    ]);
    expect(mapped.display_name).toBe(0);
    expect(mapped.phone).toBe(1);
    expect(mapped.group_name).toBe(2);
    expect(mapped.email).toBe(-1);
  });

  it('renders Forest Emerald hero stepper for owner and denies family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(RoleProvider, { initialRole: 'owner' }, h(LiveDataImport))
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Nhập Danh Sách Khách Mời');
    expect(ownerHtml).toContain('Tải file mẫu CSV');
    expect(ownerHtml).toContain('Bước 01');
    expect(ownerHtml).toContain('Bước 04');

    const familyHtml = renderToStaticMarkup(
      h(RoleProvider, { initialRole: 'family_view' }, h(LiveDataImport))
    );

    expect(familyHtml).toContain('Nhập dữ liệu chỉ dành cho chủ sở hữu');
    expect(familyHtml).not.toContain('Tải file mẫu CSV');
  });
});
