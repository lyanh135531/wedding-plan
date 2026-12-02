import { removeVietnameseDiacritics } from '@/lib/utils';
import type { IdeaStatus, PreparationItemDto } from '@/schemas/preparation';

export interface LiveIdeaRecord {
  id: string;
  eventId: string;
  title: string;
  category: string | null;
  status: IdeaStatus;
  externalUrl: string | null;
  colorSwatches: string[];
  notes: string | null;
  linkedTaskId: string | null;
  linkedCostItemId: string | null;
  isShared: boolean;
  version: number;
}

export const IDEA_STATUS_META: Record<
  IdeaStatus,
  { label: string; badgeVariant: 'neutral' | 'info' | 'success' | 'danger' }
> = {
  reference: { label: 'Tham khảo', badgeVariant: 'neutral' },
  considering: { label: 'Đang cân nhắc', badgeVariant: 'info' },
  decided: { label: 'Đã chọn', badgeVariant: 'success' },
  discarded: { label: 'Không chọn', badgeVariant: 'danger' },
};

export const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const SUGGESTED_WEDDING_SWATCHES = [
  '#173C33',
  '#D4BF8F',
  '#FAF8F4',
  '#8C6D3F',
  '#C8A29A',
  '#6E8275',
] as const;

export function parseIdeaRecord(dto: PreparationItemDto): LiveIdeaRecord {
  const meta = (dto.metadata || {}) as Record<string, unknown>;
  const status: IdeaStatus =
    dto.status === 'considering' ||
    dto.status === 'decided' ||
    dto.status === 'discarded' ||
    dto.status === 'reference'
      ? dto.status
      : 'reference';

  const rawSwatches = meta.colorSwatches;
  const colorSwatches = Array.isArray(rawSwatches)
    ? rawSwatches
        .map((c) => String(c).trim())
        .filter((c) => HEX_COLOR_PATTERN.test(c))
    : [];

  return {
    id: dto.id,
    eventId: dto.eventId,
    title: dto.title,
    category: typeof dto.category === 'string' && dto.category.trim() ? dto.category.trim() : null,
    status,
    externalUrl:
      typeof meta.externalUrl === 'string' && meta.externalUrl.trim()
        ? meta.externalUrl.trim()
        : null,
    colorSwatches,
    notes: typeof meta.notes === 'string' && meta.notes.trim() ? meta.notes.trim() : null,
    linkedTaskId:
      typeof meta.linkedTaskId === 'string' && meta.linkedTaskId.trim()
        ? meta.linkedTaskId.trim()
        : null,
    linkedCostItemId:
      typeof meta.linkedCostItemId === 'string' && meta.linkedCostItemId.trim()
        ? meta.linkedCostItemId.trim()
        : null,
    isShared: Boolean(dto.isShared),
    version: dto.version,
  };
}

/**
 * Parse comma-separated hex colors input; returns `{ valid: string[]; invalid: string[] }`.
 */
export function parseHexSwatchesInput(raw: string): {
  valid: string[];
  invalid: string[];
} {
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    const normalized = part.startsWith('#') ? part : `#${part}`;
    if (HEX_COLOR_PATTERN.test(normalized)) {
      const upper = normalized.toUpperCase();
      if (!seen.has(upper)) {
        seen.add(upper);
        valid.push(upper);
      }
    } else {
      invalid.push(part);
    }
  }

  return { valid, invalid };
}

export interface IdeaSummaryStats {
  total: number;
  decided: number;
  considering: number;
  reference: number;
  promotedCount: number;
}

export function computeIdeaSummary(ideas: LiveIdeaRecord[]): IdeaSummaryStats {
  let decided = 0;
  let considering = 0;
  let reference = 0;
  let promotedCount = 0;

  for (const idea of ideas) {
    if (idea.status === 'decided') decided++;
    else if (idea.status === 'considering') considering++;
    else if (idea.status === 'reference') reference++;

    if (idea.linkedTaskId || idea.linkedCostItemId) promotedCount++;
  }

  return {
    total: ideas.length,
    decided,
    considering,
    reference,
    promotedCount,
  };
}

const STATUS_SORT_ORDER: Record<IdeaStatus, number> = {
  decided: 0,
  considering: 1,
  reference: 2,
  discarded: 3,
};

export function filterAndSortIdeas(
  ideas: LiveIdeaRecord[],
  filters: {
    statusFilter: 'all' | IdeaStatus;
    search: string;
  }
): LiveIdeaRecord[] {
  const cleanSearch = removeVietnameseDiacritics(filters.search.trim()).toLowerCase();

  return ideas
    .filter((idea) => {
      if (filters.statusFilter !== 'all' && idea.status !== filters.statusFilter) return false;
      if (cleanSearch) {
        const haystack = removeVietnameseDiacritics(
          `${idea.title} ${idea.category || ''} ${idea.notes || ''}`
        ).toLowerCase();
        if (!haystack.includes(cleanSearch)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const rankDiff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
      if (rankDiff !== 0) return rankDiff;
      return a.title.localeCompare(b.title, 'vi');
    });
}
