import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  LiveSupportWorkspace,
  computeSupportSummary,
  filterSupportMembers,
  getInitials,
} from '@/components/modules/support';
import type { SupportAssignmentDto } from '@/schemas/support';

const h = React.createElement;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const TS = '2026-12-01T00:00:00.000Z';

describe('LiveSupportWorkspace helpers and luxury UI', () => {
  const sampleMembers: SupportAssignmentDto[] = [
    {
      id: 'sup-1',
      eventId: EVENT_ID,
      contactId: null,
      name: 'Lê Tuyết Mai',
      phone: '0912345678',
      roles: ['dieu_phoi', 'phu_dau'],
      arrivalTime: '06:00 sáng',
      backupName: 'Chị Hương',
      backupPhone: '0909998887',
      attireNotes: 'Áo dài be',
      duties: 'Hỗ trợ cô dâu trang phục và kiểm soát nghi lễ',
      assignedTaskIds: [],
      assignedItemIds: [],
      isShared: true,
      version: 1,
      createdAt: TS,
      updatedAt: TS,
    },
    {
      id: 'sup-2',
      eventId: EVENT_ID,
      contactId: null,
      name: 'MC Quốc Bảo',
      phone: '0908111222',
      roles: ['mc'],
      arrivalTime: '17:00',
      backupName: null,
      backupPhone: null,
      attireNotes: null,
      duties: 'Dẫn chương trình tiệc tối',
      assignedTaskIds: [],
      assignedItemIds: [],
      isShared: false,
      version: 1,
      createdAt: TS,
      updatedAt: TS,
    },
  ];

  it('computes summary stats, initials, and filters support members diacritic-insensitively', () => {
    expect(getInitials('Lê Tuyết Mai')).toBe('LM');
    expect(computeSupportSummary(sampleMembers)).toEqual({
      totalMembers: 2,
      sharedCount: 1,
      coordinatorsCount: 2,
      withBackupCount: 1,
    });

    expect(
      filterSupportMembers(sampleMembers, { search: 'tuyet mai', roleFilter: 'dieu_phoi' }).map(
        (m) => m.id
      )
    ).toEqual(['sup-1']);

    expect(
      filterSupportMembers(sampleMembers, { search: '0908111', roleFilter: 'mc' }).map((m) => m.id)
    ).toEqual(['sup-2']);
  });

  it('renders LiveSupportWorkspace Forest Emerald hero for owner and hides edit controls in family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'owner' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Tiệc Cưới Chính', isRepresentative: true }] },
          h(LiveSupportWorkspace)
        )
      )
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Đội Hỗ Trợ &amp; Phù Dâu Rể');
    expect(ownerHtml).toContain('Tiệc Cưới Chính');
    expect(ownerHtml).toContain('Thêm thành viên');

    const familyHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'family_view' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Tiệc Cưới Chính', isRepresentative: true }] },
          h(LiveSupportWorkspace)
        )
      )
    );

    expect(familyHtml).toContain('Đội Hỗ Trợ &amp; Phù Dâu Rể');
    expect(familyHtml).not.toContain('Thêm thành viên');
  });
});
