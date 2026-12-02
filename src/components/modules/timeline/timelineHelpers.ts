import type {
  TimelineCategory,
  TimelineItemDto,
  TimelineItemFamilyDto,
  TimelineStatus,
} from '@/schemas/timeline';
import { removeVietnameseDiacritics } from '@/lib/utils';

export type AnyTimelineItem = TimelineItemDto | TimelineItemFamilyDto;

export const TIMELINE_CATEGORY_META: Record<
  TimelineCategory,
  { label: string; badgeClass: string }
> = {
  makeup: { label: 'Trang điểm & Chuẩn bị', badgeClass: 'bg-[#FAF6EC] text-[#8A6D3B] border-[#E6D7B6]' },
  car_pickup: { label: 'Đón xe & Rước dâu', badgeClass: 'bg-info-bg text-info border-info/25' },
  ancestor_ceremony: { label: 'Lễ gia tiên', badgeClass: 'bg-[#FAF6EC] text-[#8A6D3B] border-[#E6D7B6]' },
  transfer: { label: 'Di chuyển', badgeClass: 'bg-page text-text-muted border-border-subtle' },
  hall_prep: { label: 'Chuẩn bị sảnh tiệc', badgeClass: 'bg-page text-text-muted border-border-subtle' },
  guest_welcome: { label: 'Đón khách', badgeClass: 'bg-primary/10 text-primary border-primary/20' },
  ceremony: { label: 'Nghi lễ chính', badgeClass: 'bg-[#173C33]/10 text-[#173C33] border-[#173C33]/25' },
  banquet: { label: 'Khai tiệc', badgeClass: 'bg-warning-bg text-warning border-warning/25' },
  photoshoot: { label: 'Chụp ảnh kỷ niệm', badgeClass: 'bg-info-bg text-info border-info/25' },
  wrapup: { label: 'Thu dọn & Tổng kết', badgeClass: 'bg-page text-text-muted border-border-subtle' },
  handover: { label: 'Bàn giao nhà hàng', badgeClass: 'bg-success-bg text-success border-success/25' },
  other: { label: 'Mục khác', badgeClass: 'bg-page text-text-muted border-border-subtle' },
};

export const TIMELINE_STATUS_META: Record<
  TimelineStatus,
  { label: string; badgeVariant: 'neutral' | 'info' | 'success' | 'warning' }
> = {
  not_started: { label: 'Chưa bắt đầu', badgeVariant: 'neutral' },
  in_progress: { label: 'Đang diễn ra', badgeVariant: 'info' },
  completed: { label: 'Hoàn thành', badgeVariant: 'success' },
  skipped: { label: 'Tạm bỏ qua', badgeVariant: 'warning' },
};

function vnParts(iso: string | null | undefined) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const sv = date.toLocaleString('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const [datePart, timePart] = sv.split(' ');
  if (!datePart) return null;
  const [y, m, d] = datePart.split('-');
  return { y, m, d, datePart, timePart: timePart ?? '00:00' };
}

/**
 * Format ISO timestamp into HH:mm in Asia/Ho_Chi_Minh timezone.
 */
export function formatTimelineClock(iso: string | null | undefined): string {
  return vnParts(iso)?.timePart ?? '';
}

/**
 * Format ISO timestamp into DD/MM/YYYY in Asia/Ho_Chi_Minh timezone.
 */
export function formatTimelineDate(iso: string | null | undefined): string {
  const parts = vnParts(iso);
  if (!parts) return '';
  return `${parts.d}/${parts.m}/${parts.y}`;
}

/**
 * Format ISO timestamp into HTML datetime-local input value (YYYY-MM-DDTHH:mm) in VN timezone.
 */
export function toVnDateTimeInput(iso: string | null | undefined): string {
  const parts = vnParts(iso);
  if (!parts) return '';
  return `${parts.datePart}T${parts.timePart}`;
}

/**
 * Convert HTML datetime-local value into ISO string with +07:00 offset.
 */
export function fromVnDateTimeInput(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00+07:00`;
  }
  return trimmed;
}

/**
 * Compute aggregate timeline progress and delay metrics.
 */
export function computeTimelineSummary(items: AnyTimelineItem[]) {
  let notStarted = 0;
  let inProgress = 0;
  let completed = 0;
  let skipped = 0;
  let delayedCount = 0;

  for (const item of items) {
    if (item.status === 'not_started') notStarted++;
    else if (item.status === 'in_progress') inProgress++;
    else if (item.status === 'completed') completed++;
    else if (item.status === 'skipped') skipped++;

    if ((item.delayMinutes ?? 0) > 0) delayedCount++;
  }

  return {
    total: items.length,
    notStarted,
    inProgress,
    completed,
    skipped,
    delayedCount,
  };
}

/**
 * Filter timeline items diacritic-insensitively and sort chronologically.
 */
export function filterAndSortTimeline(
  items: AnyTimelineItem[],
  filters: {
    search: string;
    statusFilter: TimelineStatus | 'all';
    categoryFilter: TimelineCategory | 'all';
  }
): AnyTimelineItem[] {
  const norm = removeVietnameseDiacritics(filters.search.trim());

  return items
    .filter((item) => {
      if (filters.statusFilter !== 'all' && item.status !== filters.statusFilter) return false;
      if (filters.categoryFilter !== 'all' && item.category !== filters.categoryFilter) {
        return false;
      }

      if (norm) {
        const catLabel = TIMELINE_CATEGORY_META[item.category]?.label ?? '';
        const notes = 'operationalNotes' in item ? item.operationalNotes ?? '' : '';
        const haystack = removeVietnameseDiacritics(
          `${item.title} ${item.locationName ?? ''} ${item.personInCharge ?? ''} ${item.backupPerson ?? ''} ${catLabel} ${notes}`
        );
        if (!haystack.includes(norm)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      const diff =
        new Date(a.scheduledStartTime).getTime() - new Date(b.scheduledStartTime).getTime();
      if (diff !== 0) return diff;
      return a.sortOrder - b.sortOrder;
    });
}
