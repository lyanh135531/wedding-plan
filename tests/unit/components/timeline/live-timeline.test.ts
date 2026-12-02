import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  LiveTimelineWorkspace,
  computeTimelineSummary,
  filterAndSortTimeline,
  formatTimelineClock,
  formatTimelineDate,
  fromVnDateTimeInput,
  toVnDateTimeInput,
} from '@/components/modules/timeline';
import type { TimelineItemDto } from '@/schemas/timeline';

const h = React.createElement;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const TS = '2026-12-01T00:00:00.000Z';

describe('LiveTimelineWorkspace helpers and luxury UI', () => {
  const sampleItems: TimelineItemDto[] = [
    {
      id: 'tl-2',
      eventId: EVENT_ID,
      title: 'Khai tiệc sảnh chính',
      category: 'banquet',
      scheduledStartTime: '2026-12-12T04:30:00.000Z',
      scheduledEndTime: '2026-12-12T06:00:00.000Z',
      actualStartTime: null,
      actualEndTime: null,
      locationName: 'Sảnh Ngọc',
      personInCharge: 'MC Quốc Bảo',
      inChargePhone: null,
      backupPerson: null,
      backupPhone: null,
      supportAssignmentId: null,
      assignedItemIds: [],
      assignedTaskIds: [],
      operationalNotes: 'Chuẩn bị pháo kim tuyến',
      isShared: true,
      status: 'not_started',
      sortOrder: 2,
      version: 1,
      createdAt: TS,
      updatedAt: TS,
      delayMinutes: 0,
    },
    {
      id: 'tl-1',
      eventId: EVENT_ID,
      title: 'Đón dâu nhà gái',
      category: 'ancestor_ceremony',
      scheduledStartTime: '2026-12-12T01:00:00.000Z',
      scheduledEndTime: '2026-12-12T02:00:00.000Z',
      actualStartTime: '2026-12-12T01:15:00.000Z',
      actualEndTime: null,
      locationName: 'Nhà gái',
      personInCharge: 'Chú Tư',
      inChargePhone: null,
      backupPerson: null,
      backupPhone: null,
      supportAssignmentId: null,
      assignedItemIds: [],
      assignedTaskIds: [],
      operationalNotes: null,
      isShared: true,
      status: 'in_progress',
      sortOrder: 1,
      version: 1,
      createdAt: TS,
      updatedAt: TS,
      delayMinutes: 15,
    },
  ];

  it('sorts timeline chronologically, formats VN times deterministically, and filters by keyword', () => {
    const ordered = filterAndSortTimeline(sampleItems, {
      search: '',
      statusFilter: 'all',
      categoryFilter: 'all',
    });
    expect(ordered.map((i) => i.id)).toEqual(['tl-1', 'tl-2']);

    expect(formatTimelineClock('2026-12-12T01:00:00.000Z')).toBe('08:00');
    expect(formatTimelineDate('2026-12-12T01:00:00.000Z')).toBe('12/12/2026');
    expect(toVnDateTimeInput('2026-12-12T01:00:00.000Z')).toBe('2026-12-12T08:00');
    expect(fromVnDateTimeInput('2026-12-12T08:00')).toBe('2026-12-12T08:00:00+07:00');

    expect(
      filterAndSortTimeline(sampleItems, {
        search: 'kim tuyen',
        statusFilter: 'not_started',
        categoryFilter: 'banquet',
      }).map((i) => i.id)
    ).toEqual(['tl-2']);

    expect(computeTimelineSummary(sampleItems)).toEqual({
      total: 2,
      notStarted: 1,
      inProgress: 1,
      completed: 0,
      skipped: 0,
      delayedCount: 1,
    });
  });

  it('renders LiveTimelineWorkspace Forest Emerald hero for owner and hides mutation actions in family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'owner' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Lễ Vu Quy', isRepresentative: true }] },
          h(LiveTimelineWorkspace)
        )
      )
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Lịch Trình Ngày Cưới');
    expect(ownerHtml).toContain('Lễ Vu Quy');
    expect(ownerHtml).toContain('Thêm mốc lịch trình');
    expect(ownerHtml).toContain('Dời lịch dây chuyền');

    const familyHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'family_view' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Lễ Vu Quy', isRepresentative: true }] },
          h(LiveTimelineWorkspace)
        )
      )
    );

    expect(familyHtml).toContain('Lịch Trình Ngày Cưới');
    expect(familyHtml).not.toContain('Thêm mốc lịch trình');
    expect(familyHtml).not.toContain('Dời lịch dây chuyền');
  });
});
