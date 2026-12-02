import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  GiftsDashboard,
  LiveGiftsWorkspace,
} from '@/components/modules/gifts/GiftsDashboard';

const h = React.createElement;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';

describe('LiveGiftsWorkspace & GiftsDashboard luxury UI', () => {
  it('renders Forest Emerald hero and AT25/owner controls, while blocking family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'owner' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Tiệc Cưới Chính', isRepresentative: true }] },
          h(LiveGiftsWorkspace)
        )
      )
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Sổ Quà Mừng &amp; Đối Soát Tài Chính');
    expect(ownerHtml).toContain('+ Ghi nhận quà mừng');
    expect(ownerHtml).toContain('Đối soát két tiền');
    expect(ownerHtml).toContain('Tiệc Cưới Chính');

    const directHtml = renderToStaticMarkup(
      h(RoleProvider, { initialRole: 'owner' }, h(GiftsDashboard, { eventId: 'ev-test-1' }))
    );
    expect(directHtml).toContain('Ghi chép tiền mừng, phong bì chung (AT25)');

    const familyHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'family_view' },
        h(GiftsDashboard, { eventId: 'ev-test-1' })
      )
    );

    expect(familyHtml).toContain('Sổ quà mừng &amp; Đối soát tài chính');
    expect(familyHtml).toContain('Người nhà (family_view) không có quyền xem thông tin quà mừng');
    expect(familyHtml).not.toContain('+ Ghi nhận quà mừng');
  });
});
