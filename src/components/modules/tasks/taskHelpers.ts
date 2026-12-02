import { removeVietnameseDiacritics } from '@/lib/utils';
import type { DeadlineType, RelativeDirection, TaskPriority, TaskStatus } from '@/schemas/tasks';

export interface LiveTaskRecord {
  id: string;
  title: string;
  category: string | null;
  eventId: string | null;
  supportContacts: string[];
  priority: TaskPriority;
  status: TaskStatus;
  deadlineType: DeadlineType;
  fixedDate: string | null;
  fixedDatetime: string | null;
  relativeEventId: string | null;
  relativeOffsetDays: number | null;
  relativeDirection: RelativeDirection;
  pinnedManual: boolean;
  privateNotes: string | null;
  sharedWithFamily: boolean;
  sharedPublicTitle: string | null;
  sharedPublicNotes: string | null;
  computedDueDate: string | null;
  isWaitingOfficialDate: boolean;
  isOverdue: boolean;
  version: number;
}

export interface LiveTaskDetail extends LiveTaskRecord {
  checklist: Array<{
    id: string;
    title: string;
    isCompleted: boolean;
    sortOrder?: number;
  }>;
  dependencies: Array<{
    id: string;
    prerequisiteTaskId?: string;
    prerequisiteTitle: string;
    prerequisiteStatus?: string;
  }>;
}

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; badgeVariant: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  not_started: { label: 'Chưa bắt đầu', badgeVariant: 'neutral' },
  in_progress: { label: 'Đang thực hiện', badgeVariant: 'info' },
  blocked: { label: 'Đang vướng', badgeVariant: 'warning' },
  completed: { label: 'Đã hoàn thành', badgeVariant: 'success' },
  cancelled: { label: 'Đã hủy', badgeVariant: 'neutral' },
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeVariant: 'danger' | 'warning' | 'neutral' }
> = {
  urgent: { label: 'Khẩn cấp', badgeVariant: 'danger' },
  high: { label: 'Cao', badgeVariant: 'warning' },
  normal: { label: 'Bình thường', badgeVariant: 'neutral' },
  low: { label: 'Thấp', badgeVariant: 'neutral' },
};

export function parseLiveTask(raw: Record<string, unknown>): LiveTaskRecord {
  const str = (camel: string, snake: string): string | null => {
    const val = raw[camel] ?? raw[snake];
    return typeof val === 'string' && val.trim() ? val.trim() : null;
  };
  const bool = (camel: string, snake: string, fallback = false): boolean => {
    const val = raw[camel] ?? raw[snake];
    return typeof val === 'boolean' ? val : fallback;
  };

  const rawStatus = String(raw.status ?? 'not_started');
  const status: TaskStatus =
    rawStatus === 'in_progress' ||
    rawStatus === 'blocked' ||
    rawStatus === 'completed' ||
    rawStatus === 'cancelled'
      ? rawStatus
      : 'not_started';

  const rawPriority = String(raw.priority ?? 'normal');
  const priority: TaskPriority =
    rawPriority === 'urgent' || rawPriority === 'high' || rawPriority === 'low'
      ? rawPriority
      : 'normal';

  const rawDeadlineType = String(raw.deadlineType ?? raw.deadline_type ?? 'fixed_date');
  const deadlineType: DeadlineType =
    rawDeadlineType === 'fixed_datetime' || rawDeadlineType === 'relative_to_event'
      ? rawDeadlineType
      : 'fixed_date';

  const rawDir = String(raw.relativeDirection ?? raw.relative_direction ?? 'before');
  const relativeDirection: RelativeDirection = rawDir === 'after' ? 'after' : 'before';

  const rawContacts = raw.supportContacts ?? raw.support_contacts;
  const supportContacts = Array.isArray(rawContacts)
    ? rawContacts.map((v) => String(v).trim()).filter(Boolean)
    : [];

  const rawOffset = raw.relativeOffsetDays ?? raw.relative_offset_days;
  const relativeOffsetDays =
    typeof rawOffset === 'number' && Number.isFinite(rawOffset) ? rawOffset : null;

  const computedDueDate = str('computedDueDate', 'computed_due_date');
  const isWaitingOfficialDate = bool('isWaitingOfficialDate', 'is_waiting_official_date');
  const rawOverdue = raw.isOverdue ?? raw.is_overdue;

  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? ''),
    category: str('category', 'category'),
    eventId: str('eventId', 'event_id'),
    supportContacts,
    priority,
    status,
    deadlineType,
    fixedDate: str('fixedDate', 'fixed_date'),
    fixedDatetime: str('fixedDatetime', 'fixed_datetime'),
    relativeEventId: str('relativeEventId', 'relative_event_id'),
    relativeOffsetDays,
    relativeDirection,
    pinnedManual: bool('pinnedManual', 'pinned_manual'),
    privateNotes: str('privateNotes', 'private_notes'),
    sharedWithFamily: bool('sharedWithFamily', 'shared_with_family'),
    sharedPublicTitle: str('sharedPublicTitle', 'shared_public_title'),
    sharedPublicNotes: str('sharedPublicNotes', 'shared_public_notes'),
    computedDueDate,
    isWaitingOfficialDate,
    isOverdue: typeof rawOverdue === 'boolean' ? rawOverdue : false,
    version: typeof raw.version === 'number' ? raw.version : 1,
  };
}

function vnDateKey(input: Date | string): string | null {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
}

export function formatTaskDueLabel(
  task: LiveTaskRecord,
  now = new Date()
): { label: string; tone: 'danger' | 'warning' | 'neutral' | 'muted' } {
  if (task.isWaitingOfficialDate) {
    return { label: 'Chờ chốt ngày buổi lễ', tone: 'muted' };
  }
  if (!task.computedDueDate) {
    return { label: 'Chưa có hạn', tone: 'muted' };
  }

  const dueKey = vnDateKey(task.computedDueDate);
  const todayKey = vnDateKey(now);
  if (!dueKey || !todayKey) {
    return { label: 'Chưa rõ hạn', tone: 'muted' };
  }

  const [y, m, d] = dueKey.split('-');
  const dateDisplay = `${d}/${m}/${y}`;
  const isActive = task.status !== 'completed' && task.status !== 'cancelled';

  const diffDays = Math.round(
    (new Date(`${dueKey}T00:00:00Z`).getTime() - new Date(`${todayKey}T00:00:00Z`).getTime()) /
      86400000
  );

  if (isActive && (task.isOverdue || diffDays < 0)) {
    return {
      label: diffDays < 0 ? `Quá hạn ${Math.abs(diffDays)} ngày (${dateDisplay})` : `Quá hạn (${dateDisplay})`,
      tone: 'danger',
    };
  }
  if (isActive && diffDays === 0) {
    if (task.deadlineType === 'fixed_datetime') {
      const hm = new Date(task.computedDueDate).toLocaleTimeString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      return { label: `Hôm nay · ${hm}`, tone: 'warning' };
    }
    return { label: 'Hôm nay', tone: 'warning' };
  }
  if (isActive && diffDays <= 3) {
    return { label: `Còn ${diffDays} ngày (${dateDisplay})`, tone: 'warning' };
  }

  return { label: `Hạn ${dateDisplay}`, tone: 'neutral' };
}

export interface TaskSummaryStats {
  total: number;
  completed: number;
  inProgress: number;
  blocked: number;
  overdue: number;
  completionPercent: number;
}

export function computeTaskSummary(tasks: LiveTaskRecord[], now = new Date()): TaskSummaryStats {
  let completed = 0;
  let inProgress = 0;
  let blocked = 0;
  let overdue = 0;
  let activeTotal = 0;

  for (const task of tasks) {
    if (task.status !== 'cancelled') activeTotal++;
    if (task.status === 'completed') completed++;
    else if (task.status === 'in_progress') inProgress++;
    else if (task.status === 'blocked') blocked++;

    if (task.status !== 'completed' && task.status !== 'cancelled') {
      const due = formatTaskDueLabel(task, now);
      if (due.tone === 'danger') overdue++;
    }
  }

  return {
    total: tasks.length,
    completed,
    inProgress,
    blocked,
    overdue,
    completionPercent: activeTotal > 0 ? Math.round((completed / activeTotal) * 100) : 0,
  };
}

export type TaskFilterOption = 'all' | TaskStatus | 'overdue';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export function filterAndSortTasks(
  tasks: LiveTaskRecord[],
  filters: {
    scope: string;
    statusFilter: TaskFilterOption;
    priorityFilter: 'all' | TaskPriority;
    search: string;
  },
  now = new Date()
): LiveTaskRecord[] {
  const cleanSearch = removeVietnameseDiacritics(filters.search.trim()).toLowerCase();

  return tasks
    .filter((task) => {
      if (filters.scope === 'common') {
        if (task.eventId) return false;
      } else if (filters.scope !== 'all' && task.eventId !== filters.scope) {
        return false;
      }

      if (filters.statusFilter === 'overdue') {
        if (task.status === 'completed' || task.status === 'cancelled') return false;
        if (formatTaskDueLabel(task, now).tone !== 'danger') return false;
      } else if (filters.statusFilter !== 'all' && task.status !== filters.statusFilter) {
        return false;
      }

      if (filters.priorityFilter !== 'all' && task.priority !== filters.priorityFilter) {
        return false;
      }

      if (cleanSearch) {
        const haystack = removeVietnameseDiacritics(
          `${task.title} ${task.category || ''} ${task.supportContacts.join(' ')} ${task.privateNotes || ''}`
        ).toLowerCase();
        if (!haystack.includes(cleanSearch)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      const aDone = a.status === 'completed' || a.status === 'cancelled';
      const bDone = b.status === 'completed' || b.status === 'cancelled';
      if (aDone !== bDone) return aDone ? 1 : -1;

      const priDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (priDiff !== 0) return priDiff;

      const aDue = a.computedDueDate ? new Date(a.computedDueDate).getTime() : Number.POSITIVE_INFINITY;
      const bDue = b.computedDueDate ? new Date(b.computedDueDate).getTime() : Number.POSITIVE_INFINITY;
      if (aDue !== bDue) return aDue - bDue;

      return a.title.localeCompare(b.title, 'vi');
    });
}
