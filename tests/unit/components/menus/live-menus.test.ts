import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  LiveMenusWorkspace,
  computeMenuWorkspaceSummary,
  filterGuestMealRows,
  formatSnapshotTimestamp,
  groupCoursesByType,
  type GuestMealRow,
} from '@/components/modules/menus';
import type { CateringSnapshotDto, MealSummaryDto, MenuDto, MenuItemDto } from '@/schemas/catering';

const h = React.createElement;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const MENU_ID = '22222222-2222-4222-8222-222222222222';
const TS = '2026-11-28T07:30:00.000Z';

describe('LiveMenusWorkspace helpers and luxury UI', () => {
  const sampleMenus: MenuDto[] = [
    {
      id: MENU_ID,
      eventId: EVENT_ID,
      name: 'Thực đơn Tiệc Tối Sảnh Ngọc',
      mealType: 'banquet',
      description: 'Thực đơn 7 món tiêu chuẩn',
      isActive: true,
      version: 1,
      createdAt: TS,
      updatedAt: TS,
    },
  ];

  const sampleItems: MenuItemDto[] = [
    {
      id: '33333333-3333-4333-8333-333333333302',
      menuId: MENU_ID,
      eventId: EVENT_ID,
      courseOrder: 2,
      courseType: 'main',
      name: 'Bò Hầm Tiêu Đen',
      dietaryFlags: ['gluten_free'],
      allergens: null,
      notes: null,
      createdAt: TS,
      updatedAt: TS,
    },
    {
      id: '33333333-3333-4333-8333-333333333301',
      menuId: MENU_ID,
      eventId: EVENT_ID,
      courseOrder: 1,
      courseType: 'appetizer',
      name: 'Súp Hải Sản',
      dietaryFlags: ['seafood'],
      allergens: 'Tôm, cua',
      notes: 'Phục vụ nóng',
      createdAt: TS,
      updatedAt: TS,
    },
  ];

  const sampleSummary: MealSummaryDto = {
    eventId: EVENT_ID,
    adultMeals: 180,
    childMeals: 12,
    vegetarianMeals: 10,
    specialMeals: 4,
    confirmedMeals: 206,
    bufferMeals: 10,
    totalMeals: 216,
    confirmedGuestsCount: 206,
    missingMealSelectionCount: 3,
  };

  const sampleSnapshots: CateringSnapshotDto[] = [
    {
      id: '44444444-4444-4444-8444-444444444441',
      eventId: EVENT_ID,
      menuId: MENU_ID,
      snapshotVersion: 2,
      adultMeals: 180,
      childMeals: 12,
      vegetarianMeals: 10,
      specialMeals: 4,
      bufferMeals: 10,
      totalMeals: 216,
      notes: 'Chốt đợt 2',
      isLocked: true,
      lockedAt: TS,
      lockedBy: null,
      createdAt: TS,
    },
  ];

  it('groups courses in canonical progression and computes catering KPI summary', () => {
    const groups = groupCoursesByType(sampleItems);
    expect(groups.map((g) => g.courseType)).toEqual(['appetizer', 'main']);
    expect(groups[0].items[0].name).toBe('Súp Hải Sản');

    const kpis = computeMenuWorkspaceSummary(
      sampleMenus,
      { [MENU_ID]: sampleItems },
      sampleSummary,
      sampleSnapshots
    );
    expect(kpis.totalMenusCount).toBe(1);
    expect(kpis.totalDishesCount).toBe(2);
    expect(kpis.totalMeals).toBe(216);
    expect(kpis.specialDietaryMeals).toBe(26);
    expect(kpis.latestSnapshot?.snapshotVersion).toBe(2);
    expect(formatSnapshotTimestamp(TS)).toContain('28/11/2026');
  });

  it('filters guest meal rows by diacritic-insensitive search and tier', () => {
    const rows: GuestMealRow[] = [
      {
        guestId: 'g1',
        guestName: 'Nguyễn Minh Tuấn',
        sideLabel: 'Nhà trai',
        ageTier: 'adult',
        selection: {
          id: 's1',
          eventId: EVENT_ID,
          guestId: 'g1',
          mealTier: 'vegetarian',
          dietaryNotes: 'Ăn chay trường',
          allergyNotes: null,
          version: 1,
          createdAt: TS,
          updatedAt: TS,
        },
      },
      {
        guestId: 'g2',
        guestName: 'Trần Bảo Ngọc',
        sideLabel: 'Nhà gái',
        ageTier: 'adult',
        selection: null,
      },
    ];

    expect(filterGuestMealRows(rows, 'minh tuan', 'vegetarian').map((r) => r.guestId)).toEqual([
      'g1',
    ]);
    expect(filterGuestMealRows(rows, '', 'unselected').map((r) => r.guestId)).toEqual(['g2']);
  });

  it('renders LiveMenusWorkspace hero for owner and hides mutation actions in family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'owner' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Tiệc Tối Thành Hôn', isRepresentative: true }] },
          h(LiveMenusWorkspace)
        )
      )
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Thực Đơn &amp; Quản Lý Suất Ăn');
    expect(ownerHtml).toContain('Tiệc Tối Thành Hôn');
    expect(ownerHtml).toContain('Thêm thực đơn');
    expect(ownerHtml).toContain('Chốt suất bàn giao');

    const familyHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'family_view' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Tiệc Tối Thành Hôn', isRepresentative: true }] },
          h(LiveMenusWorkspace)
        )
      )
    );

    expect(familyHtml).toContain('Thực Đơn &amp; Quản Lý Suất Ăn');
    expect(familyHtml).not.toContain('Thêm thực đơn');
    expect(familyHtml).not.toContain('Chốt suất bàn giao');
  });
});
