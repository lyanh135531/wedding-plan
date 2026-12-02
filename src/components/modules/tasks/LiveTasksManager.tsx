'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckSquare,
  Edit3,
  ListChecks,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api, allPages, jsonBody } from '@/lib/api/request';
import { useRole } from '@/context/RoleContext';
import { useEventScope } from '@/context/EventScopeContext';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ModalDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { usePagination } from '@/components/common/usePagination';
import { useLoadState } from '@/components/common/useLoadState';
import type { TaskPriority, TaskStatus } from '@/schemas/tasks';
import { LiveTaskModal } from './LiveTaskModal';
import { LiveTaskDetailModal } from './LiveTaskDetailModal';
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  type LiveTaskRecord,
  type TaskFilterOption,
  computeTaskSummary,
  filterAndSortTasks,
  formatTaskDueLabel,
  parseLiveTask,
} from './taskHelpers';

export function LiveTasksManager() {
  const { isOwner } = useRole();
  const { currentScope, availableEvents } = useEventScope();

  const [tasks, setTasks] = React.useState<LiveTaskRecord[]>([]);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [revision, setRevision] = React.useState(0);

  // Filters
  const [statusFilter, setStatusFilter] = React.useState<TaskFilterOption>('all');
  const [priorityFilter, setPriorityFilter] = React.useState<'all' | TaskPriority>('all');
  const [search, setSearch] = React.useState('');

  // Modals
  const [taskModalTarget, setTaskModalTarget] = React.useState<LiveTaskRecord | null | undefined>(
    undefined
  );
  const [detailTaskId, setDetailTaskId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<LiveTaskRecord | null>(null);
  const [overrideTarget, setOverrideTarget] = React.useState<{
    task: LiveTaskRecord;
    nextStatus: TaskStatus;
    message: string;
  } | null>(null);
  const [overrideReason, setOverrideReason] = React.useState('');
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    const requestId = ++generation.current;
    beginLoad('tasks');
    setError(null);
    try {
      const rows = await allPages<Record<string, unknown>>('/api/v1/tasks');
      if (requestId !== generation.current) return;
      setTasks(rows.map(parseLiveTask));
      markLoaded('tasks');
    } catch (failure) {
      if (requestId === generation.current) {
        setError((failure as Error).message || 'Không thể tải danh sách công việc.');
        finishLoad();
      }
    }
  }, [beginLoad, markLoaded, finishLoad]);

  React.useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load, revision]);

  const eventMap = React.useMemo(
    () => new Map(availableEvents.map((ev) => [ev.id, ev.name])),
    [availableEvents]
  );

  const scopedTasks = React.useMemo(
    () =>
      tasks.filter((task) =>
        currentScope === 'all'
          ? true
          : currentScope === 'common'
          ? !task.eventId
          : task.eventId === currentScope
      ),
    [tasks, currentScope]
  );

  const summary = React.useMemo(() => computeTaskSummary(scopedTasks), [scopedTasks]);

  const filteredTasks = React.useMemo(
    () =>
      filterAndSortTasks(tasks, {
        scope: currentScope,
        statusFilter,
        priorityFilter,
        search,
      }),
    [tasks, currentScope, statusFilter, priorityFilter, search]
  );

  const pagination = usePagination(filteredTasks, {
    defaultPageSize: 25,
    resetKey: `${currentScope}:${statusFilter}:${priorityFilter}:${search}`,
  });

  const handleSaved = async (msg?: string) => {
    if (msg) setNotice(msg);
    await load();
  };

  const handleStatusChange = async (
    task: LiveTaskRecord,
    nextStatus: TaskStatus,
    reason?: string
  ) => {
    if (!isOwner || busyTaskId === task.id) return;
    setBusyTaskId(task.id);
    setError(null);
    try {
      await api(`/api/v1/tasks/${encodeURIComponent(task.id)}/status`, {
        method: 'PATCH',
        body: jsonBody({
          status: nextStatus,
          version: task.version,
          ...(reason ? { override_reason: reason } : {}),
        }),
      });
      setOverrideTarget(null);
      setOverrideReason('');
      await handleSaved(
        `Đã cập nhật "${task.title}" sang ${TASK_STATUS_META[nextStatus].label.toLowerCase()}.`
      );
    } catch (failure) {
      const err = failure as Error & { status?: number };
      if (
        err.status === 409 &&
        nextStatus === 'completed' &&
        !reason &&
        err.message.toLowerCase().includes('tiên quyết')
      ) {
        setOverrideReason('');
        setOverrideTarget({
          task,
          nextStatus,
          message: err.message,
        });
      } else {
        setError(err.message || 'Không thể cập nhật trạng thái.');
      }
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await api(`/api/v1/tasks/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      const removedTitle = deleteTarget.title;
      setDeleteTarget(null);
      await handleSaved(`Đã xóa công việc "${removedTitle}".`);
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xóa công việc.');
    } finally {
      setDeleting(false);
    }
  };

  const scopeLabel =
    currentScope === 'common'
      ? 'Công việc chung'
      : eventMap.get(currentScope) || 'Tất cả buổi lễ';

  const defaultEventIdForCreate = availableEvents.some(
    (ev) => ev.id === currentScope && !ev.isCancelled
  )
    ? currentScope
    : '';

  const hasFilters = Boolean(
    search.trim() || statusFilter !== 'all' || priorityFilter !== 'all'
  );

  const clearFilters = () => {
    setStatusFilter('all');
    setPriorityFilter('all');
    setSearch('');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5" aria-busy={refreshing || Boolean(busyTaskId)}>
      {/* Hero Forest Emerald Header */}
      <section className="relative overflow-hidden rounded-2xl bg-[#173C33] text-white px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_34px_-16px_rgba(23,60,51,0.38)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#D4BF8F]/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-white/5 blur-2xl"
        />

        <div className="relative space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#D4BF8F]/30 px-3 py-0.5 text-[11px] font-medium tracking-wide text-[#EFE1BE]">
                  <CheckSquare className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Kế hoạch chuẩn bị · Từng bước cùng nhau
                </span>
                <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-white/85">
                  {scopeLabel}
                </span>
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Danh Sách Công Việc
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Quản lý đầu việc theo hạn cố định hoặc tự động theo ngày cưới, theo dõi checklist con và công việc tiên quyết.
              </p>
            </div>

            {isOwner && (
              <button
                type="button"
                disabled={loading}
                onClick={() => setTaskModalTarget(null)}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors shrink-0 self-start"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Thêm công việc
              </button>
            )}
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/70">Tiến độ hoàn thành</span>
                <span className="font-semibold text-[#EFE1BE] tabular-nums">
                  {loading && scopedTasks.length === 0 ? '—' : `${summary.completionPercent}%`}
                </span>
              </div>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block">
                {loading && scopedTasks.length === 0
                  ? '—'
                  : `${summary.completed}/${summary.total} việc`}
              </span>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D4BF8F] transition-all duration-300"
                  style={{ width: `${summary.completionPercent}%` }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('in_progress')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Đang thực hiện</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && scopedTasks.length === 0 ? '—' : `${summary.inProgress} việc`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Nhấn để lọc việc đang làm
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('overdue')}
              className={`text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                summary.overdue > 0
                  ? 'bg-danger/30 border-[#FCA5A5] hover:bg-danger/40'
                  : 'bg-white/10 border-white/15 hover:bg-white/15'
              }`}
            >
              <span className="text-[11px] text-white/70 block">Quá hạn xử lý</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && scopedTasks.length === 0 ? '—' : `${summary.overdue} việc`}
              </span>
              <span className="text-[11px] text-white/75 block mt-0.5">
                {summary.overdue > 0 ? 'Cần ưu tiên hoàn tất ngay' : 'Đúng tiến độ'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('blocked')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Đang vướng</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && scopedTasks.length === 0 ? '—' : `${summary.blocked} việc`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Nhấn để xem các việc cần gỡ
              </span>
            </button>
          </div>
        </div>
      </section>

      {error && (
        <Alert
          variant="danger"
          action={{ label: 'Tải lại', onClick: () => setRevision((v) => v + 1) }}
        >
          {error}
        </Alert>
      )}

      {notice && (
        <Alert variant="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {/* Compact Filter Bar */}
      <section className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc trạng thái công việc">
          {(
            [
              { value: 'all', label: 'Tất cả' },
              { value: 'not_started', label: 'Chưa bắt đầu' },
              { value: 'in_progress', label: 'Đang thực hiện' },
              { value: 'blocked', label: 'Đang vướng' },
              { value: 'overdue', label: 'Quá hạn' },
              { value: 'completed', label: 'Đã hoàn thành' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.value}
              type="button"
              role="tab"
              aria-selected={statusFilter === pill.value}
              onClick={() => setStatusFilter(pill.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === pill.value
                  ? 'bg-[#173C33] text-white shadow-xs'
                  : 'bg-[#FAF8F4] text-text-main border border-border-subtle hover:border-border-control'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-border-subtle/70">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tiêu đề, nhóm việc hoặc người phụ trách..."
              aria-label="Tìm kiếm công việc"
              className="w-full min-h-10 pl-9 pr-3 py-1.5 rounded-control border border-border-control bg-surface text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Lọc theo mức ưu tiên"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              className="min-h-10 rounded-control border border-border-control bg-surface px-3 py-1.5 text-xs font-medium text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="all">Mọi mức ưu tiên</option>
              <option value="urgent">Khẩn cấp</option>
              <option value="high">Cao</option>
              <option value="normal">Bình thường</option>
              <option value="low">Thấp</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-control px-2.5 py-2 text-xs text-text-muted hover:text-text-main hover:bg-page"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Xóa lọc
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Tasks List */}
      {loading && tasks.length === 0 ? (
        <div
          role="status"
          aria-label="Đang tải công việc"
          className="space-y-3 animate-pulse"
        >
          <span className="sr-only">Đang tải công việc...</span>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-card bg-surface border border-border-subtle" />
          ))}
        </div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          type={hasFilters ? 'no_filter_match' : 'no_data'}
          icon={<CheckSquare className="w-7 h-7 text-[#BFA16E]" strokeWidth={1.4} aria-hidden="true" />}
          title={
            hasFilters
              ? 'Không tìm thấy công việc phù hợp'
              : 'Chăm chút từng việc, thong thả đón ngày vui'
          }
          description={
            hasFilters
              ? 'Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm.'
              : 'Tạo công việc, chọn hạn hoàn thành và theo dõi từng bước chuẩn bị cho đám cưới.'
          }
          action={
            hasFilters
              ? { label: 'Xem tất cả công việc', onClick: clearFilters, variant: 'secondary' }
              : isOwner
              ? { label: 'Tạo công việc đầu tiên', onClick: () => setTaskModalTarget(null) }
              : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          <ul className="space-y-2.5">
            {pagination.pagedItems.map((task) => {
              const isCompleted = task.status === 'completed';
              const isCancelled = task.status === 'cancelled';
              const due = formatTaskDueLabel(task);
              const priorityMeta = TASK_PRIORITY_META[task.priority];
              const isBusy = busyTaskId === task.id;
              const eventName = task.eventId ? eventMap.get(task.eventId) : null;

              return (
                <li
                  key={task.id}
                  data-testid={`task-${task.id}`}
                  className={`surface-card p-4 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 ${
                    due.tone === 'danger'
                      ? 'border-danger/35 bg-danger-bg/35'
                      : isCompleted || isCancelled
                      ? 'opacity-75 bg-page/50'
                      : 'hover:border-border-control'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {isOwner && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(
                            task,
                            isCompleted ? 'not_started' : 'completed'
                          )
                        }
                        aria-label={
                          isCompleted
                            ? `Đánh dấu "${task.title}" chưa xong`
                            : `Hoàn thành "${task.title}"`
                        }
                        className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                          isCompleted
                            ? 'bg-primary border-primary text-white'
                            : 'border-border-control bg-surface hover:border-primary'
                        }`}
                      >
                        {isCompleted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    )}

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(task.priority === 'urgent' || task.priority === 'high') && (
                          <StatusBadge
                            variant={priorityMeta.badgeVariant}
                            text={priorityMeta.label}
                            size="sm"
                          />
                        )}
                        {task.category && (
                          <span className="inline-flex items-center rounded-full bg-[#FAF8F4] border border-border-subtle px-2 py-0.5 text-[11px] font-medium text-text-main">
                            {task.category}
                          </span>
                        )}
                        {eventName && (
                          <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-medium">
                            {eventName}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border ${
                            due.tone === 'danger'
                              ? 'bg-danger-bg text-danger border-danger/25'
                              : due.tone === 'warning'
                              ? 'bg-warning-bg text-warning border-warning/25'
                              : 'bg-page text-text-muted border-border-subtle'
                          }`}
                        >
                          {due.tone === 'danger' ? (
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                          )}
                          {due.label}
                        </span>
                      </div>

                      <h3
                        className={`font-serif text-base sm:text-lg font-medium leading-snug break-words ${
                          isCompleted || isCancelled
                            ? 'line-through text-text-muted'
                            : 'text-primary-luxury'
                        }`}
                      >
                        {task.title}
                      </h3>

                      {(task.supportContacts.length > 0 || task.privateNotes) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                          {task.supportContacts.length > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                              <span>{task.supportContacts.join(', ')}</span>
                            </span>
                          )}
                          {task.privateNotes && (
                            <span className="text-[11px] italic">“{task.privateNotes}”</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Actions */}
                  {isOwner ? (
                    <div className="flex flex-wrap items-center gap-2 self-end lg:self-center shrink-0">
                      <select
                        aria-label={`Trạng thái ${task.title}`}
                        value={task.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleStatusChange(task, e.target.value as TaskStatus)
                        }
                        className="min-h-9 rounded-control border border-border-control bg-surface px-2.5 py-1 text-xs font-medium text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50"
                      >
                        {(Object.keys(TASK_STATUS_META) as TaskStatus[]).map((key) => (
                          <option key={key} value={key}>
                            {TASK_STATUS_META[key].label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDetailTaskId(task.id)}
                        className="inline-flex items-center gap-1 rounded-control border border-[#D4BF8F]/70 bg-[#FAF8F4] hover:bg-[#F3EEE0] px-2.5 py-1.5 text-xs font-medium text-[#173C33] transition-colors"
                      >
                        <ListChecks className="w-3.5 h-3.5 text-[#9A7222]" aria-hidden="true" />
                        Checklist
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setTaskModalTarget(task)}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-page hover:border-border-control transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Sửa công việc
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Xóa ${task.title}`}
                        onClick={() => setDeleteTarget(task)}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-bg hover:border-danger/30 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <StatusBadge
                      variant={TASK_STATUS_META[task.status].badgeVariant}
                      text={TASK_STATUS_META[task.status].label}
                      size="sm"
                    />
                  )}
                </li>
              );
            })}
          </ul>

          <Pagination
            currentPage={pagination.currentPage}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            onPageChange={pagination.setCurrentPage}
            onPageSizeChange={pagination.setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            unitLabel="công việc"
          />
        </div>
      )}

      {/* Create / Edit Modal */}
      <LiveTaskModal
        isOpen={taskModalTarget !== undefined}
        onClose={() => setTaskModalTarget(undefined)}
        task={taskModalTarget ?? null}
        availableEvents={availableEvents}
        defaultEventId={defaultEventIdForCreate}
        onSaved={handleSaved}
      />

      {/* Checklist & Prerequisites Detail Modal */}
      <LiveTaskDetailModal
        isOpen={Boolean(detailTaskId)}
        onClose={() => setDetailTaskId(null)}
        taskId={detailTaskId}
        allTasks={tasks}
        onUpdated={handleSaved}
      />

      {/* Prerequisite Override Reason Modal */}
      <ModalDialog
        isOpen={Boolean(overrideTarget)}
        onClose={() => !busyTaskId && setOverrideTarget(null)}
        title="Hoàn thành vượt công việc tiên quyết"
        description={overrideTarget?.message}
        maxWidth="sm"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={Boolean(busyTaskId)}
              onClick={() => setOverrideTarget(null)}
            >
              Đóng
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={Boolean(overrideTarget && busyTaskId === overrideTarget.task.id)}
              disabled={!overrideReason.trim()}
              onClick={() => {
                if (overrideTarget && overrideReason.trim()) {
                  void handleStatusChange(
                    overrideTarget.task,
                    overrideTarget.nextStatus,
                    overrideReason.trim()
                  );
                }
              }}
            >
              Xác nhận hoàn thành
            </Button>
          </>
        }
      >
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-text-main">Lý do hoàn thành trước hạn phụ thuộc *</span>
          <textarea
            rows={3}
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="Ví dụ: Đã xử lý song song hoặc đổi trình tự thực tế..."
            className="w-full rounded-control border border-border-control bg-surface px-3.5 py-2 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </label>
      </ModalDialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Xóa công việc"
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa công việc "${deleteTarget.title}" cùng toàn bộ checklist và liên kết phụ thuộc?`
            : ''
        }
        confirmLabel="Xóa công việc"
        cancelLabel="Giữ lại"
        variant="danger"
        isLoading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
