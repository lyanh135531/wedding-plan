'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  FastForward,
  MapPin,
  Phone,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useEventScope } from '@/context/EventScopeContext';
import { api, jsonBody } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import {
  TIMELINE_CATEGORIES,
  type TimelineCategory,
  type TimelineItemDto,
  type TimelineStatus,
} from '@/schemas/timeline';
import { LiveTimelineModal, type LiveTimelineFormValues } from './LiveTimelineModal';
import { LiveTimelineShiftModal } from './LiveTimelineShiftModal';
import {
  TIMELINE_CATEGORY_META,
  TIMELINE_STATUS_META,
  type AnyTimelineItem,
  computeTimelineSummary,
  filterAndSortTimeline,
  formatTimelineClock,
  formatTimelineDate,
} from './timelineHelpers';

/**
 * Editorial wedding-day run-sheet workspace with live actual tracking and cascading delay adjustment.
 */
export function LiveTimelineWorkspace() {
  const { isOwner } = useRole();
  const { currentScope, availableEvents, setScope } = useEventScope();

  const activeEvents = availableEvents;
  const eventId = activeEvents.some((ev) => ev.id === currentScope)
    ? currentScope
    : activeEvents[0]?.id || '';
  const activeEvent = activeEvents.find((ev) => ev.id === eventId) ?? null;

  const [items, setItems] = React.useState<AnyTimelineItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<TimelineStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<TimelineCategory | 'all'>('all');

  const [modalTarget, setModalTarget] = React.useState<TimelineItemDto | null | undefined>(
    undefined
  );
  const [shiftOpen, setShiftOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<AnyTimelineItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    const request = ++generation.current;
    const scopeKey = eventId || 'none';
    setError(null);
    beginLoad(scopeKey);
    try {
      if (!eventId) {
        setItems([]);
        markLoaded(scopeKey);
        return;
      }
      const res = await api<{ data: AnyTimelineItem[] }>(`/api/v1/timeline?eventId=${eventId}`);
      if (request === generation.current) {
        setItems(res.data ?? []);
        markLoaded(scopeKey);
      }
    } catch (failure) {
      if (request === generation.current) {
        setError((failure as Error).message || 'Không thể tải kịch bản lịch trình ngày cưới.');
        finishLoad();
      }
    }
  }, [eventId, beginLoad, markLoaded, finishLoad]);

  React.useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load]);

  const summary = React.useMemo(() => computeTimelineSummary(items), [items]);
  const shown = React.useMemo(
    () => filterAndSortTimeline(items, { search, statusFilter, categoryFilter }),
    [items, search, statusFilter, categoryFilter]
  );

  const handleSaveItem = async (values: LiveTimelineFormValues) => {
    if (!eventId) throw new Error('Vui lòng chọn buổi lễ.');
    if (modalTarget) {
      await api(`/api/v1/timeline/${modalTarget.id}`, {
        method: 'PATCH',
        body: jsonBody({ ...values, version: modalTarget.version }),
      });
      setNotice(`Đã cập nhật mốc "${values.title}".`);
    } else {
      await api('/api/v1/timeline', {
        method: 'POST',
        body: jsonBody({
          eventId,
          ...values,
          sortOrder: items.length,
        }),
      });
      setNotice(`Đã thêm mốc "${values.title}" vào kịch bản.`);
    }
    await load();
  };

  const handleMarkActual = async (
    item: AnyTimelineItem,
    nextStatus: 'in_progress' | 'completed'
  ) => {
    if (!isOwner) return;
    setError(null);
    const nowIso = new Date().toISOString();
    try {
      await api(`/api/v1/timeline/${item.id}/actual`, {
        method: 'POST',
        body: jsonBody(
          nextStatus === 'in_progress'
            ? {
                actualStartTime: nowIso,
                status: 'in_progress',
                version: item.version,
              }
            : {
                actualEndTime: nowIso,
                status: 'completed',
                version: item.version,
              }
        ),
      });
      setNotice(
        nextStatus === 'in_progress'
          ? `Đang diễn ra: "${item.title}"`
          : `Đã hoàn tất: "${item.title}"`
      );
      await load();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể cập nhật trạng thái thực tế.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/v1/timeline/${deleteTarget.id}?version=${deleteTarget.version}`, {
        method: 'DELETE',
      });
      setNotice(`Đã xóa mốc "${deleteTarget.title}".`);
      setDeleteTarget(null);
      await load();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xóa mốc lịch trình.');
    } finally {
      setDeleting(false);
    }
  };

  if (activeEvents.length === 0) {
    return (
      <EmptyState
        type="no_data"
        title="Chưa có buổi lễ nào"
        description="Vui lòng thiết lập buổi lễ trong Cài đặt chung trước khi lập kịch bản ngày cưới."
        icon={<Clock className="w-7 h-7 text-accent" strokeWidth={1.4} />}
        action={{
          label: 'Đi tới Cài đặt chung',
          onClick: () => {
            window.location.assign('/settings');
          },
        }}
      />
    );
  }

  const hasFilters = Boolean(
    search.trim() || statusFilter !== 'all' || categoryFilter !== 'all'
  );
  const completionPct =
    summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-5" aria-busy={refreshing}>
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
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#D4BF8F]/30 px-3 py-0.5 text-[11px] font-medium tracking-wide text-[#EFE1BE]">
                  <Clock className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Kịch bản giờ giấc (Run-sheet)
                </span>

                {activeEvents.length > 1 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 text-[11px] text-white/90">
                    <span className="text-white/65">Buổi lễ:</span>
                    <select
                      aria-label="Chọn buổi lễ cho lịch trình"
                      value={eventId}
                      onChange={(e) => setScope(e.target.value)}
                      className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
                    >
                      {activeEvents.map((ev) => (
                        <option key={ev.id} value={ev.id} className="text-text-main bg-surface">
                          {ev.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : activeEvent ? (
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-0.5 text-[11px] text-white/85">
                    {activeEvent.name}
                  </span>
                ) : null}
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Lịch Trình Ngày Cưới
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Điều phối từng nghi lễ từ trang điểm, đón dâu đến khai tiệc, bấm giờ thực tế và dời lịch dây chuyền khi có phát sinh.
              </p>
            </div>

            {isOwner && (
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                <button
                  type="button"
                  disabled={loading || items.length === 0}
                  onClick={() => setShiftOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-white/10 text-white border border-white/20 hover:bg-white/15 disabled:opacity-45 px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
                >
                  <FastForward className="w-4 h-4 text-[#D4BF8F]" aria-hidden="true" />
                  Dời lịch dây chuyền
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setModalTarget(null)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Thêm mốc lịch trình
                </button>
              </div>
            )}
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tổng mốc kịch bản</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && items.length === 0 ? '—' : `${summary.total} mốc`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Sắp xếp theo giờ bắt đầu
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('completed')}
              className="text-left rounded-xl bg-white/10 border border-[#D4BF8F]/35 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/75 block">Đã hoàn tất</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && items.length === 0 ? '—' : `${summary.completed} mốc`}
              </span>
              <span className="text-[11px] text-white/70 block mt-0.5 tabular-nums">
                Đạt {completionPct}% kịch bản buổi lễ
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('in_progress')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Đang diễn ra</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && items.length === 0 ? '—' : `${summary.inProgress} mốc`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5 tabular-nums">
                {summary.notStarted} mốc chờ tiếp theo
              </span>
            </button>

            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
              <span className="text-[11px] text-white/70 block">Mốc trễ giờ</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && items.length === 0 ? '—' : `${summary.delayedCount} mốc`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5 tabular-nums">
                {summary.skipped} mốc tạm bỏ qua
              </span>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <Alert variant="danger" action={{ label: 'Thử lại', onClick: () => void load() }}>
          {error}
        </Alert>
      )}

      {notice && (
        <Alert variant="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {/* Search & Filter Card */}
      <section className="surface-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tìm mốc lịch trình"
            placeholder="Tìm tên nghi lễ, địa điểm, người phụ trách..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-10 pr-8 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-text-muted hover:text-text-main"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: 'all', label: 'Tất cả' },
              { value: 'in_progress', label: 'Đang diễn ra' },
              { value: 'not_started', label: 'Chưa bắt đầu' },
              { value: 'completed', label: 'Hoàn thành' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.value}
              type="button"
              onClick={() => setStatusFilter(pill.value)}
              className={`h-9 px-3 rounded-full text-xs font-medium border transition-colors ${
                statusFilter === pill.value
                  ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                  : 'bg-surface text-text-muted border-border-subtle hover:text-text-main'
              }`}
            >
              {pill.label}
            </button>
          ))}

          <select
            aria-label="Lọc theo giai đoạn"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as TimelineCategory | 'all')}
            className="h-9 px-2.5 text-xs bg-surface border border-border-control rounded-control text-text-main focus:outline-none focus:border-primary"
          >
            <option value="all">Mọi giai đoạn</option>
            {TIMELINE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {TIMELINE_CATEGORY_META[cat].label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setCategoryFilter('all');
              }}
              className="h-9 px-2.5 text-xs font-medium text-danger hover:bg-danger-bg/60 rounded-control border border-danger/20 whitespace-nowrap transition-colors"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </section>

      {/* Loading Skeleton */}
      {loading && items.length === 0 && (
        <div role="status" className="surface-card divide-y divide-border-subtle animate-pulse">
          <span className="sr-only">Đang tải lịch trình ngày cưới...</span>
          {[1, 2, 3].map((row) => (
            <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-56 bg-border-subtle rounded" />
                <div className="h-3 w-36 bg-border-subtle/70 rounded" />
              </div>
              <div className="h-6 w-24 bg-border-subtle rounded-full" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && shown.length === 0 && (
        <EmptyState
          type={hasFilters ? 'no_filter_match' : 'no_data'}
          title={
            hasFilters
              ? 'Không có mốc lịch trình khớp bộ lọc'
              : 'Kịch bản ngày cưới chưa có mốc thời gian nào'
          }
          description={
            hasFilters
              ? 'Thử xóa từ khóa hoặc chuyển bộ lọc để xem lại toàn bộ kịch bản.'
              : 'Lên lịch chi tiết từng khung giờ cho đội hỗ trợ, MC, trang điểm và hai họ dễ dàng phối hợp.'
          }
          icon={<Sparkles className="w-7 h-7 text-accent" strokeWidth={1.4} />}
          action={
            hasFilters
              ? {
                  label: 'Xóa bộ lọc',
                  onClick: () => {
                    setSearch('');
                    setStatusFilter('all');
                    setCategoryFilter('all');
                  },
                }
              : isOwner
              ? { label: 'Thêm mốc đầu tiên', onClick: () => setModalTarget(null) }
              : undefined
          }
        />
      )}

      {/* Vertical Run-Sheet Feed */}
      {!loading && shown.length > 0 && (
        <div className="space-y-3">
          {shown.map((item) => {
            const catMeta = TIMELINE_CATEGORY_META[item.category] ?? TIMELINE_CATEGORY_META.other;
            const statusMeta =
              TIMELINE_STATUS_META[item.status] ?? TIMELINE_STATUS_META.not_started;
            const notes = 'operationalNotes' in item ? item.operationalNotes : null;

            return (
              <article
                key={item.id}
                className="surface-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors hover:border-[#D4BF8F]/60"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5 min-w-0">
                  {/* Left Time Column */}
                  <div className="sm:w-36 shrink-0 rounded-xl bg-page border border-border-subtle px-3 py-2 text-left sm:text-center space-y-0.5">
                    <span className="text-sm font-semibold text-[#173C33] tabular-nums block">
                      {formatTimelineClock(item.scheduledStartTime)} –{' '}
                      {formatTimelineClock(item.scheduledEndTime)}
                    </span>
                    <span className="text-[11px] text-text-muted tabular-nums block">
                      {formatTimelineDate(item.scheduledStartTime)}
                    </span>
                  </div>

                  {/* Right Details */}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                      <StatusBadge
                        size="sm"
                        variant={statusMeta.badgeVariant}
                        text={statusMeta.label}
                      />
                      {(item.delayMinutes ?? 0) > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-warning-bg text-warning text-[11px] font-semibold tabular-nums">
                          Trễ +{item.delayMinutes}p
                        </span>
                      )}
                    </div>

                    <h2 className="font-serif text-base sm:text-lg font-medium text-text-main leading-snug">
                      {item.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                      {item.locationName && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                          {item.locationName}
                        </span>
                      )}
                      {item.personInCharge && (
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                          {item.personInCharge}
                          {item.backupPerson ? ` (Dự phòng: ${item.backupPerson})` : ''}
                        </span>
                      )}
                      {item.inChargePhone && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                          {item.inChargePhone}
                        </span>
                      )}
                    </div>

                    {(item.actualStartTime || item.actualEndTime) && (
                      <p className="text-[11px] text-primary tabular-nums">
                        Thực tế: {item.actualStartTime ? formatTimelineClock(item.actualStartTime) : '—'}
                        {item.actualEndTime ? ` → ${formatTimelineClock(item.actualEndTime)}` : ''}
                      </p>
                    )}

                    {isOwner && notes && (
                      <p className="text-xs text-text-muted pt-0.5">{notes}</p>
                    )}
                  </div>
                </div>

                {isOwner && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {item.status === 'not_started' && (
                      <button
                        type="button"
                        onClick={() => void handleMarkActual(item, 'in_progress')}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] text-xs font-medium transition-colors"
                      >
                        <Play className="w-3 h-3" aria-hidden="true" />
                        Bắt đầu
                      </button>
                    )}
                    {item.status !== 'completed' && item.status !== 'skipped' && (
                      <button
                        type="button"
                        onClick={() => void handleMarkActual(item, 'completed')}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-control bg-success-bg text-success border border-success/25 hover:bg-success/15 text-xs font-medium transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Hoàn tất
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setModalTarget(item as TimelineItemDto)}
                      aria-label={`Sửa ${item.title}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-control border border-border-control bg-surface hover:bg-page text-text-main transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Xóa ${item.title}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {isOwner && (
        <>
          <LiveTimelineModal
            isOpen={modalTarget !== undefined}
            editing={modalTarget ?? null}
            onClose={() => setModalTarget(undefined)}
            onSubmit={handleSaveItem}
          />

          <LiveTimelineShiftModal
            isOpen={shiftOpen}
            eventId={eventId}
            onClose={() => setShiftOpen(false)}
            onApplied={async (mins) => {
              setNotice(`Đã dời lịch các mốc chưa diễn ra ${mins > 0 ? `+${mins}` : mins} phút.`);
              await load();
            }}
          />

          <ConfirmDialog
            isOpen={deleteTarget !== null}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={() => void handleConfirmDelete()}
            title="Xóa mốc lịch trình?"
            description={`Bạn có chắc muốn xóa "${deleteTarget?.title ?? ''}" khỏi kịch bản ngày cưới?`}
            confirmLabel="Xóa mốc"
            variant="danger"
            isLoading={deleting}
          />
        </>
      )}
    </div>
  );
}
