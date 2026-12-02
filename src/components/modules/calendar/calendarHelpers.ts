import { removeVietnameseDiacritics } from '@/lib/utils';
import { weddingDateKey } from '@/lib/dates';

export type CalendarFeedItemType = 'event' | 'task' | 'appointment' | 'payment_schedule';

export interface CalendarFeedItem {
  id: string;
  itemType: CalendarFeedItemType;
  title: string;
  dateTime: string;
  dateString?: string;
  status?: string;
  priority?: string;
  location?: string;
  sourceId?: string;
}

export interface AppointmentDto {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  eventId: string | null;
  location: string | null;
  attendees: string | null;
  notes: string | null;
  sharedWithFamily?: boolean;
  version: number;
}

export const CALENDAR_TYPE_META: Record<
  CalendarFeedItemType,
  {
    label: string;
    href: string;
    badgeVariant: 'success' | 'info' | 'warning' | 'neutral';
  }
> = {
  event: { label: 'Buổi lễ', href: '/settings', badgeVariant: 'success' },
  appointment: { label: 'Cuộc hẹn', href: '/calendar', badgeVariant: 'info' },
  task: { label: 'Công việc', href: '/tasks', badgeVariant: 'neutral' },
  payment_schedule: { label: 'Hạn thanh toán', href: '/payments', badgeVariant: 'warning' },
};

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function toVnDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 16);
}

export function fromVnDatetimeLocal(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const date = new Date(`${trimmed}:00+07:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function formatVnTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDateGroupHeading(dateKey: string, now = new Date()): {
  heading: string;
  isToday: boolean;
} {
  const todayKey = weddingDateKey(now);
  const tomorrowKey = weddingDateKey(new Date(now.getTime() + 86400000));
  const [y, m, d] = dateKey.split('-');
  const shortDate = `${d}/${m}/${y}`;

  if (dateKey === todayKey) {
    return { heading: `Hôm nay · ${shortDate}`, isToday: true };
  }
  if (dateKey === tomorrowKey) {
    return { heading: `Ngày mai · ${shortDate}`, isToday: false };
  }

  const weekday = new Date(`${dateKey}T12:00:00+07:00`).toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
  });
  return { heading: `${weekday}, ${shortDate}`, isToday: false };
}

export function formatAppointmentRange(startIso: string, endIso: string): {
  dateLabel: string;
  timeRange: string;
} {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) {
    return { dateLabel: 'Chưa rõ ngày', timeRange: '' };
  }
  const dateKey = weddingDateKey(start);
  const [y, m, d] = dateKey.split('-');
  const weekday = start.toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'short',
  });
  const startHm = formatVnTimeOnly(startIso);
  const endHm = Number.isNaN(end.getTime()) ? '' : formatVnTimeOnly(endIso);
  return {
    dateLabel: `${weekday}, ${d}/${m}/${y}`,
    timeRange: endHm ? `${startHm} – ${endHm}` : startHm,
  };
}

export interface CalendarSummaryStats {
  totalFeedItems: number;
  appointmentCount: number;
  taskCount: number;
  paymentScheduleCount: number;
  eventCount: number;
}

export function computeCalendarSummary(
  feed: CalendarFeedItem[],
  appointments: AppointmentDto[]
): CalendarSummaryStats {
  let taskCount = 0;
  let paymentScheduleCount = 0;
  let eventCount = 0;

  for (const item of feed) {
    if (item.itemType === 'task') taskCount++;
    else if (item.itemType === 'payment_schedule') paymentScheduleCount++;
    else if (item.itemType === 'event') eventCount++;
  }

  return {
    totalFeedItems: feed.length,
    appointmentCount: appointments.length,
    taskCount,
    paymentScheduleCount,
    eventCount,
  };
}

export interface GroupedCalendarDay {
  dateKey: string;
  heading: string;
  isToday: boolean;
  items: CalendarFeedItem[];
}

export function groupCalendarFeedByDate(
  feed: CalendarFeedItem[],
  filters: {
    typeFilter: 'all' | CalendarFeedItemType;
    search: string;
  },
  now = new Date()
): GroupedCalendarDay[] {
  const cleanSearch = removeVietnameseDiacritics(filters.search.trim()).toLowerCase();

  const matching = feed
    .filter((item) => {
      if (filters.typeFilter !== 'all' && item.itemType !== filters.typeFilter) return false;
      if (cleanSearch) {
        const haystack = removeVietnameseDiacritics(
          `${item.title} ${item.location || ''} ${CALENDAR_TYPE_META[item.itemType]?.label || ''}`
        ).toLowerCase();
        if (!haystack.includes(cleanSearch)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

  const buckets = new Map<string, CalendarFeedItem[]>();
  for (const item of matching) {
    const key = item.dateString || weddingDateKey(item.dateTime);
    const list = buckets.get(key) || [];
    list.push(item);
    buckets.set(key, list);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, items]) => {
      const { heading, isToday } = formatDateGroupHeading(dateKey, now);
      return { dateKey, heading, isToday, items };
    });
}
