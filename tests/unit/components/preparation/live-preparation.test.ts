import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import type { PreparationItemDto } from '@/schemas/preparation';
import {
  computePrepSummary,
  evaluateRentalUrgency,
  filterAndSortPhotoShots,
  filterAndSortPrepItems,
  formatVnShortDate,
  parseLivePhotoShot,
  parseLivePrepItem,
  toDateInputValue,
} from '@/components/modules/preparation/preparationHelpers';
import { LivePreparationWorkspace } from '@/components/modules/preparation/LivePreparationWorkspace';

function makeItemDto(partial: Partial<PreparationItemDto> = {}): PreparationItemDto {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    eventId: '00000000-0000-4000-8000-000000000011',
    type: 'item',
    title: 'Hộp nhẫn cưới',
    category: 'Nghi lễ',
    status: 'not_prepared',
    priority: 'high',
    metadata: {
      quantity: 1,
      keeper: 'Phù rể Thành',
      location: 'Cốp xe dâu',
      bringTime: '08:30',
      notes: 'Giữ cẩn thận',
    },
    isRental: false,
    returnDueDate: null,
    isBlacklisted: false,
    isShared: false,
    version: 2,
    handedOverAt: null,
    createdAt: '2026-11-26T00:00:00.000Z',
    updatedAt: '2026-11-26T00:00:00.000Z',
    ...partial,
  };
}

function makeShotDto(partial: Partial<PreparationItemDto> = {}): PreparationItemDto {
  return {
    id: '00000000-0000-4000-8000-000000000101',
    eventId: '00000000-0000-4000-8000-000000000011',
    type: 'photo',
    title: 'Khoảnh khắc First Look',
    category: 'Trước giờ đón khách',
    status: 'pending',
    priority: 'must_have',
    metadata: {
      subjectGroup: 'Cô dâu & Chú rể',
      sessionName: 'Trước giờ đón khách',
      timeLocation: '09:30 tại sảnh vườn',
      gatheringLead: 'Chị Mai',
      isExecuted: false,
      notes: 'Góc tự nhiên',
    },
    isRental: false,
    returnDueDate: null,
    isBlacklisted: false,
    isShared: false,
    version: 1,
    handedOverAt: null,
    createdAt: '2026-11-26T00:00:00.000Z',
    updatedAt: '2026-11-26T00:00:00.000Z',
    ...partial,
  };
}

describe('Live Preparation Helpers & Streamlined Workspace', () => {
  it('parses item & photo DTOs accurately with date helpers in Asia/Ho_Chi_Minh', () => {
    const rentalItem = parseLivePrepItem(
      makeItemDto({
        status: 'brought',
        isRental: true,
        returnDueDate: '2026-12-01T05:00:00.000Z', // 12:00 ICT on 2026-12-01
      })
    );

    expect(rentalItem.keeper).toBe('Phù rể Thành');
    expect(rentalItem.quantity).toBe(1);
    expect(toDateInputValue(rentalItem.returnDueDate)).toBe('2026-12-01');
    expect(formatVnShortDate(rentalItem.returnDueDate)).toBe('01/12/2026');

    const shot = parseLivePhotoShot(
      makeShotDto({
        status: 'completed',
        handedOverAt: '2026-11-29T05:00:00.000Z',
        metadata: {
          subjectGroup: 'Gia đình hai họ',
          recipient: 'Photographer Minh',
          isExecuted: true,
        },
      })
    );
    expect(shot.isExecuted).toBe(true);
    expect(shot.recipient).toBe('Photographer Minh');
    expect(shot.handedOverAt).toBe('2026-11-29T05:00:00.000Z');
  });

  it('evaluates rental due date urgency accurately and ignores returned or non-rental items', () => {
    const now = new Date('2026-11-30T02:00:00.000Z'); // 09:00 ICT 2026-11-30

    const nonRental = parseLivePrepItem(makeItemDto());
    expect(evaluateRentalUrgency(nonRental, now)).toBeNull();

    const overdue = parseLivePrepItem(
      makeItemDto({
        isRental: true,
        returnDueDate: '2026-11-28T05:00:00.000Z',
        status: 'brought',
      })
    );
    expect(evaluateRentalUrgency(overdue, now)).toMatchObject({
      isOverdue: true,
      daysRemaining: -2,
    });

    const dueSoon = parseLivePrepItem(
      makeItemDto({
        isRental: true,
        returnDueDate: '2026-12-02T05:00:00.000Z',
        status: 'packed',
      })
    );
    expect(evaluateRentalUrgency(dueSoon, now)).toMatchObject({
      isOverdue: false,
      isDueSoon: true,
      daysRemaining: 2,
    });

    const returned = parseLivePrepItem(
      makeItemDto({
        isRental: true,
        returnDueDate: '2026-11-25T05:00:00.000Z',
        status: 'returned',
      })
    );
    expect(evaluateRentalUrgency(returned, now)).toBeNull();
  });

  it('computes summary metrics and sorts/filters items and shots with unaccented search', () => {
    const now = new Date('2026-11-30T02:00:00.000Z');
    const items = [
      parseLivePrepItem(makeItemDto({ id: 'i-packed', title: 'Áo dài đỏ', status: 'packed' })),
      parseLivePrepItem(
        makeItemDto({
          id: 'i-pending',
          title: 'Hộp nhẫn cưới',
          status: 'not_prepared',
          isRental: true,
          returnDueDate: '2026-12-01T05:00:00.000Z',
        })
      ),
    ];
    const shots = [
      parseLivePhotoShot(makeShotDto({ id: 's-done', title: 'Ảnh chào bàn', priority: 'nice_to_have', handedOverAt: '2026-11-29T05:00:00.000Z', metadata: { isExecuted: true } })),
      parseLivePhotoShot(makeShotDto({ id: 's-must', title: 'Trao nhẫn', priority: 'must_have', handedOverAt: null, metadata: { isExecuted: false } })),
    ];

    const summary = computePrepSummary(items, shots, now);
    expect(summary).toEqual({
      totalItems: 2,
      readyItems: 1,
      notPreparedItems: 1,
      rentalCount: 1,
      urgentRentalCount: 1,
      totalShots: 2,
      executedShots: 1,
      mustHaveRemaining: 1,
      unhandedShots: 1,
    });

    const sortedItems = filterAndSortPrepItems(items, 'all', 'nhan');
    expect(sortedItems.map((i) => i.id)).toEqual(['i-pending']);

    const sortedShots = filterAndSortPhotoShots(shots, 'all', '');
    expect(sortedShots.map((s) => s.id)).toEqual(['s-must', 's-done']);
  });

  it('renders LivePreparationWorkspace cleanly without music tab or sharing checkbox clutter', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        RoleProvider,
        { initialRole: 'owner' },
        React.createElement(
          EventScopeProvider,
          {
            initialEvents: [
              { id: '00000000-0000-4000-8000-000000000011', name: 'Tiệc Cưới Chính', isRepresentative: true },
            ],
          },
          React.createElement(LivePreparationWorkspace)
        )
      )
    );

    expect(html).toContain('Đồ Dùng &amp; Cảnh Chụp');
    expect(html).toContain('Đồ dùng cần chuẩn bị');
    expect(html).toContain('Danh sách ảnh (Shot list)');
    expect(html).not.toContain('href="/music"');
    expect(html).not.toContain('Danh sách nhạc');
    expect(html).not.toContain('Chia sẻ với người nhà');
  });
});
