import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import type { PreparationItemDto } from '@/schemas/preparation';
import {
  computeIdeaSummary,
  filterAndSortIdeas,
  parseHexSwatchesInput,
  parseIdeaRecord,
} from '@/components/modules/ideas/ideaHelpers';
import { LiveIdeasWorkspace } from '@/components/modules/ideas/LiveIdeasWorkspace';

function makeIdeaDto(partial: Partial<PreparationItemDto> = {}): PreparationItemDto {
  return {
    id: 'idea-1',
    eventId: 'ev-1',
    type: 'idea',
    title: 'Cổng hoa trắng ngà & lá xanh',
    category: 'Trang trí',
    status: 'decided',
    priority: null,
    metadata: {
      externalUrl: 'https://pinterest.com/pin/1',
      colorSwatches: ['#173C33', '#FAF8F4', 'invalid'],
      notes: 'Hoa hồng Ecuador + lá olive',
      linkedTaskId: 'task-99',
    },
    isRental: false,
    returnDueDate: null,
    isBlacklisted: false,
    isShared: false,
    version: 1,
    handedOverAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...partial,
  };
}

describe('Live Ideas Helpers & Streamlined Workspace', () => {
  it('parses idea records, filters invalid swatches, and validates hex inputs cleanly', () => {
    const parsed = parseIdeaRecord(makeIdeaDto());
    expect(parsed.colorSwatches).toEqual(['#173C33', '#FAF8F4']);
    expect(parsed.linkedTaskId).toBe('task-99');
    expect(parsed.linkedCostItemId).toBeNull();

    expect(parseHexSwatchesInput('173c33, #d4bf8f, #173C33')).toEqual({
      valid: ['#173C33', '#D4BF8F'],
      invalid: [],
    });
    expect(parseHexSwatchesInput('#173C33, red')).toEqual({
      valid: ['#173C33'],
      invalid: ['red'],
    });
  });

  it('computes summary counts and sorts decided ideas first with unaccented search', () => {
    const ideas = [
      parseIdeaRecord(makeIdeaDto({ id: 'i-ref', title: 'Đèn thả bàn tiệc', status: 'reference', metadata: {} })),
      parseIdeaRecord(makeIdeaDto({ id: 'i-dec', title: 'Cổng hoa', status: 'decided' })),
      parseIdeaRecord(makeIdeaDto({ id: 'i-con', title: 'Váy đuôi cá', status: 'considering', metadata: {} })),
    ];

    expect(computeIdeaSummary(ideas)).toEqual({
      total: 3,
      decided: 1,
      considering: 1,
      reference: 1,
      promotedCount: 1,
    });

    const sorted = filterAndSortIdeas(ideas, { statusFilter: 'all', search: '' });
    expect(sorted.map((i) => i.id)).toEqual(['i-dec', 'i-con', 'i-ref']);

    const search = filterAndSortIdeas(ideas, { statusFilter: 'all', search: 'vay duoi' });
    expect(search.map((i) => i.id)).toEqual(['i-con']);
  });

  it('renders LiveIdeasWorkspace hero and clean UI without family-sharing clutter', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        RoleProvider,
        { initialRole: 'owner' },
        React.createElement(
          EventScopeProvider,
          { initialEvents: [{ id: 'ev-1', name: 'Tiệc Cưới Chính', isRepresentative: true }] },
          React.createElement(LiveIdeasWorkspace)
        )
      )
    );

    expect(html).toContain('Ý Tưởng &amp; Cảm Hứng Cưới');
    expect(html).toContain('Thêm ý tưởng');
    expect(html).not.toContain('Chia sẻ với người nhà');
  });
});
