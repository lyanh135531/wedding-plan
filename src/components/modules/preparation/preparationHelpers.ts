import { removeVietnameseDiacritics } from '@/lib/utils';
import type { ItemPriority, ItemStatus, PhotoPriority, PreparationItemDto } from '@/schemas/preparation';

export type LivePrepTab = 'items' | 'shots';

export interface LivePrepItem {
  id: string;
  eventId: string;
  title: string;
  category: string | null;
  status: ItemStatus;
  priority: ItemPriority;
  quantity: number;
  keeper: string | null;
  location: string | null;
  bringTime: string | null;
  isRental: boolean;
  returnDueDate: string | null;
  notes: string | null;
  isShared: boolean;
  version: number;
}

export interface LivePhotoShot {
  id: string;
  eventId: string;
  title: string;
  subjectGroup: string | null;
  sessionName: string | null;
  timeLocation: string | null;
  priority: PhotoPriority;
  gatheringLead: string | null;
  isExecuted: boolean;
  notes: string | null;
  handedOverAt: string | null;
  recipient: string | null;
  handoverChannel: string | null;
  isShared: boolean;
  version: number;
}

export const PREP_ITEM_STATUS_META: Record<
  ItemStatus,
  {
    label: string;
    badgeVariant: 'warning' | 'info' | 'success' | 'neutral';
    nextStatus: ItemStatus | null;
    nextActionLabel: string | null;
  }
> = {
  not_prepared: {
    label: 'Chưa chuẩn bị',
    badgeVariant: 'warning',
    nextStatus: 'packed',
    nextActionLabel: 'Đóng gói',
  },
  packed: {
    label: 'Đã đóng gói',
    badgeVariant: 'info',
    nextStatus: 'brought',
    nextActionLabel: 'Đã mang tới',
  },
  brought: {
    label: 'Đã mang đến',
    badgeVariant: 'success',
    nextStatus: 'returned',
    nextActionLabel: 'Hoàn trả',
  },
  returned: {
    label: 'Đã trả',
    badgeVariant: 'neutral',
    nextStatus: null,
    nextActionLabel: null,
  },
};

export const PREP_ITEM_PRIORITY_META: Record<
  ItemPriority,
  { label: string; badgeVariant: 'danger' | 'warning' | 'neutral' }
> = {
  high: { label: 'Ưu tiên cao', badgeVariant: 'danger' },
  medium: { label: 'Vừa', badgeVariant: 'neutral' },
  low: { label: 'Thấp', badgeVariant: 'neutral' },
};

export const PREP_PHOTO_PRIORITY_META: Record<
  PhotoPriority,
  { label: string; badgeVariant: 'warning' | 'neutral' }
> = {
  must_have: { label: 'Bắt buộc chụp', badgeVariant: 'warning' },
  nice_to_have: { label: 'Bổ sung', badgeVariant: 'neutral' },
};

function cleanStr(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

export function parseLivePrepItem(dto: PreparationItemDto): LivePrepItem {
  const meta = (dto.metadata || {}) as Record<string, unknown>;
  const status: ItemStatus =
    dto.status === 'packed' ||
    dto.status === 'brought' ||
    dto.status === 'returned' ||
    dto.status === 'not_prepared'
      ? dto.status
      : 'not_prepared';

  const priority: ItemPriority =
    dto.priority === 'high' || dto.priority === 'low' || dto.priority === 'medium'
      ? dto.priority
      : 'medium';

  const rawQty = meta.quantity;
  const quantity =
    typeof rawQty === 'number' && Number.isFinite(rawQty) && rawQty > 0
      ? Math.round(rawQty)
      : 1;

  return {
    id: dto.id,
    eventId: dto.eventId,
    title: dto.title,
    category: cleanStr(dto.category),
    status,
    priority,
    quantity,
    keeper: cleanStr(meta.keeper),
    location: cleanStr(meta.location),
    bringTime: cleanStr(meta.bringTime),
    isRental: Boolean(dto.isRental),
    returnDueDate: dto.returnDueDate ?? null,
    notes: cleanStr(meta.notes),
    isShared: Boolean(dto.isShared),
    version: dto.version,
  };
}

export function parseLivePhotoShot(dto: PreparationItemDto): LivePhotoShot {
  const meta = (dto.metadata || {}) as Record<string, unknown>;
  const priority: PhotoPriority =
    dto.priority === 'nice_to_have' ? 'nice_to_have' : 'must_have';

  const isExecuted =
    typeof meta.isExecuted === 'boolean'
      ? meta.isExecuted
      : dto.status === 'completed';

  return {
    id: dto.id,
    eventId: dto.eventId,
    title: dto.title,
    subjectGroup: cleanStr(meta.subjectGroup),
    sessionName: cleanStr(meta.sessionName) || cleanStr(dto.category),
    timeLocation: cleanStr(meta.timeLocation),
    priority,
    gatheringLead: cleanStr(meta.gatheringLead),
    isExecuted,
    notes: cleanStr(meta.notes),
    handedOverAt: dto.handedOverAt ?? null,
    recipient: cleanStr(meta.recipient),
    handoverChannel: cleanStr(meta.handoverChannel),
    isShared: Boolean(dto.isShared),
    version: dto.version,
  };
}

function vnCalendarKey(input: Date | string): string | null {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
}

/**
 * Convert an ISO returnDueDate string to `YYYY-MM-DD` for HTML date inputs.
 */
export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  return vnCalendarKey(iso) ?? '';
}

/**
 * Format `YYYY-MM-DD` / ISO string as `DD/MM/YYYY` in Asia/Ho_Chi_Minh.
 */
export function formatVnShortDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const key = vnCalendarKey(iso);
  if (!key) return null;
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

export interface RentalUrgencyInfo {
  isOverdue: boolean;
  isDueSoon: boolean;
  daysRemaining: number;
  dueLabel: string;
}

export function evaluateRentalUrgency(
  item: LivePrepItem,
  now = new Date()
): RentalUrgencyInfo | null {
  if (!item.isRental || !item.returnDueDate || item.status === 'returned') {
    return null;
  }

  const dueKey = vnCalendarKey(item.returnDueDate);
  const todayKey = vnCalendarKey(now);
  if (!dueKey || !todayKey) return null;

  const dueDay = new Date(`${dueKey}T00:00:00Z`).getTime();
  const todayDay = new Date(`${todayKey}T00:00:00Z`).getTime();
  const daysRemaining = Math.round((dueDay - todayDay) / (24 * 60 * 60 * 1000));
  const dueDateLabel = formatVnShortDate(item.returnDueDate) || dueKey;

  if (daysRemaining < 0) {
    return {
      isOverdue: true,
      isDueSoon: false,
      daysRemaining,
      dueLabel: `Quá hạn ${Math.abs(daysRemaining)} ngày (${dueDateLabel})`,
    };
  }
  if (daysRemaining === 0) {
    return {
      isOverdue: false,
      isDueSoon: true,
      daysRemaining: 0,
      dueLabel: `Hạn trả hôm nay (${dueDateLabel})`,
    };
  }
  if (daysRemaining <= 3) {
    return {
      isOverdue: false,
      isDueSoon: true,
      daysRemaining,
      dueLabel: `Còn ${daysRemaining} ngày (${dueDateLabel})`,
    };
  }
  return {
    isOverdue: false,
    isDueSoon: false,
    daysRemaining,
    dueLabel: `Hạn trả ${dueDateLabel}`,
  };
}

export interface PreparationSummaryStats {
  totalItems: number;
  readyItems: number;
  notPreparedItems: number;
  rentalCount: number;
  urgentRentalCount: number;
  totalShots: number;
  executedShots: number;
  mustHaveRemaining: number;
  unhandedShots: number;
}

export function computePrepSummary(
  items: LivePrepItem[],
  shots: LivePhotoShot[],
  now = new Date()
): PreparationSummaryStats {
  let readyItems = 0;
  let notPreparedItems = 0;
  let rentalCount = 0;
  let urgentRentalCount = 0;

  for (const item of items) {
    if (item.status === 'not_prepared') notPreparedItems++;
    else readyItems++;

    if (item.isRental) {
      rentalCount++;
      const urgency = evaluateRentalUrgency(item, now);
      if (urgency && (urgency.isOverdue || urgency.isDueSoon)) {
        urgentRentalCount++;
      }
    }
  }

  let executedShots = 0;
  let mustHaveRemaining = 0;
  let unhandedShots = 0;

  for (const shot of shots) {
    if (shot.isExecuted) executedShots++;
    else if (shot.priority === 'must_have') mustHaveRemaining++;
    if (!shot.handedOverAt) unhandedShots++;
  }

  return {
    totalItems: items.length,
    readyItems,
    notPreparedItems,
    rentalCount,
    urgentRentalCount,
    totalShots: shots.length,
    executedShots,
    mustHaveRemaining,
    unhandedShots,
  };
}

export type PrepItemFilter = 'all' | ItemStatus | 'rental';
export type PrepShotFilter = 'all' | 'pending' | 'completed' | 'must_have';

const STATUS_SORT_ORDER: Record<ItemStatus, number> = {
  not_prepared: 0,
  packed: 1,
  brought: 2,
  returned: 3,
};

export function filterAndSortPrepItems(
  items: LivePrepItem[],
  filter: PrepItemFilter,
  search: string
): LivePrepItem[] {
  const cleanSearch = removeVietnameseDiacritics(search.trim()).toLowerCase();

  return items
    .filter((item) => {
      if (filter === 'rental') {
        if (!item.isRental) return false;
      } else if (filter !== 'all' && item.status !== filter) {
        return false;
      }

      if (cleanSearch) {
        const haystack = removeVietnameseDiacritics(
          `${item.title} ${item.category || ''} ${item.keeper || ''} ${item.location || ''} ${item.notes || ''}`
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

export function filterAndSortPhotoShots(
  shots: LivePhotoShot[],
  filter: PrepShotFilter,
  search: string
): LivePhotoShot[] {
  const cleanSearch = removeVietnameseDiacritics(search.trim()).toLowerCase();

  return shots
    .filter((shot) => {
      if (filter === 'pending' && shot.isExecuted) return false;
      if (filter === 'completed' && !shot.isExecuted) return false;
      if (filter === 'must_have' && shot.priority !== 'must_have') return false;

      if (cleanSearch) {
        const haystack = removeVietnameseDiacritics(
          `${shot.title} ${shot.subjectGroup || ''} ${shot.sessionName || ''} ${shot.timeLocation || ''} ${shot.gatheringLead || ''}`
        ).toLowerCase();
        if (!haystack.includes(cleanSearch)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.isExecuted !== b.isExecuted) return a.isExecuted ? 1 : -1;
      if (a.priority !== b.priority) return a.priority === 'must_have' ? -1 : 1;
      return a.title.localeCompare(b.title, 'vi');
    });
}
