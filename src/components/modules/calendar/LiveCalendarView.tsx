'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Download,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '@/lib/api/request';
import { weddingDateKey } from '@/lib/dates';
import { useRole } from '@/context/RoleContext';
import { useEventScope } from '@/context/EventScopeContext';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import { AppointmentModal } from './AppointmentModal';
import {
  CALENDAR_TYPE_META,
  type AppointmentDto,
  type CalendarFeedItem,
  type CalendarFeedItemType,
  computeCalendarSummary,
  formatAppointmentRange,
  formatVnTimeOnly,
  groupCalendarFeedByDate,
} from './calendarHelpers';

type QuickRangePreset = 'week' | 'month' | 'quarter' | 'custom';

function computePresetRange(preset: Exclude<QuickRangePreset, 'custom'>): {
  start: string;
  end: string;
} {
  const today = new Date();
  const days = preset === 'week' ? 7 : preset === 'month' ? 30 : 90;
  return {
    start: weddingDateKey(new Date(today.getTime() - 2 * 86400000)),
    end: weddingDateKey(new Date(today.getTime() + days * 86400000)),
  };
}

export function LiveCalendarView() {
  const { isOwner } = useRole();
  const { availableEvents } = useEventScope();

  const [preset, setPreset] = React.useState<QuickRangePreset>('month');
  const [start, setStart] = React.useState('');
  const [end, setEnd] = React.useState('');
  const [feed, setFeed] = React.useState<CalendarFeedItem[]>([]);
  const [appointments, setAppointments] = React.useState<AppointmentDto[]>([]);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [revision, setRevision] = React.useState(0);

  // Filters
  const [typeFilter, setTypeFilter] = React.useState<'all' | CalendarFeedItemType>('all');
  const [search, setSearch] = React.useState('');

  // Modals
  const [apptModalTarget, setApptModalTarget] = React.useState<AppointmentDto | null | undefined>(
    undefined
  );
  const [deleteTarget, setDeleteTarget] = React.useState<AppointmentDto | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    const initial = computePresetRange('month');
    setStart(initial.start);
    setEnd(initial.end);
  }, []);

  React.useEffect(() => {
    if (!start || !end) return;
    if (end < start) {
      setError('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.');
      return;
    }

    const controller = new AbortController();
    const key = `${start}:${end}:${revision}`;
    beginLoad(key);
    setError(null);

    const query = new URLSearchParams({
      startDate: `${start}T00:00:00+07:00`,
      endDate: `${end}T23:59:59.999+07:00`,
    });

    Promise.all([
      api<{ data: CalendarFeedItem[] }>(`/api/v1/calendar?${query}`, {
        signal: controller.signal,
      }),
      isOwner
        ? api<{ data: AppointmentDto[] }>('/api/v1/appointments', {
            signal: controller.signal,
          }).catch(() => ({ data: [] as AppointmentDto[] }))
        : Promise.resolve({ data: [] as AppointmentDto[] }),
    ])
      .then(([feedRes, apptsRes]) => {
        if (controller.signal.aborted) return;
        setFeed(feedRes.data);
        setAppointments(apptsRes.data);
        markLoaded(key);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError((failure as Error).message || 'Không thể tải lịch hẹn.');
          finishLoad();
        }
      });

    return () => controller.abort();
  }, [start, end, revision, isOwner, beginLoad, markLoaded, finishLoad]);

  const applyPreset = (nextPreset: Exclude<QuickRangePreset, 'custom'>) => {
    const range = computePresetRange(nextPreset);
    setPreset(nextPreset);
    setStart(range.start);
    setEnd(range.end);
  };

  const eventMap = React.useMemo(
    () => new Map(availableEvents.map((ev) => [ev.id, ev.name])),
    [availableEvents]
  );

  const summary = React.useMemo(
    () => computeCalendarSummary(feed, appointments),
    [feed, appointments]
  );

  const groupedDays = React.useMemo(
    () => groupCalendarFeedByDate(feed, { typeFilter, search }),
    [feed, typeFilter, search]
  );

  const sortedAppointments = React.useMemo(
    () =>
      [...appointments].sort(
        (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      ),
    [appointments]
  );

  const handleSaved = async (message: string) => {
    setNotice(message);
    setRevision((v) => v + 1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await api(
        `/api/v1/appointments/${encodeURIComponent(deleteTarget.id)}?version=${deleteTarget.version}`,
        { method: 'DELETE' }
      );
      const removedTitle = deleteTarget.title;
      setDeleteTarget(null);
      await handleSaved(`Đã xóa lịch hẹn "${removedTitle}".`);
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xóa lịch hẹn.');
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(typeFilter !== 'all' || search.trim());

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
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#D4BF8F]/30 px-3 py-0.5 text-[11px] font-medium tracking-wide text-[#EFE1BE]">
                <CalendarDays className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                Những cột mốc cùng nhau · Giờ Việt Nam
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Lịch Hẹn &amp; Ngày Quan Trọng
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Tổng hợp mọi buổi hẹn riêng, hạn công việc, lịch thanh toán và các buổi lễ trên cùng một dòng thời gian.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              <a
                href="/api/v1/export/calendar.ics"
                className="inline-flex items-center gap-1.5 rounded-control border border-white/20 bg-white/10 hover:bg-white/15 px-3.5 py-2.5 text-xs font-medium text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#D4BF8F]" aria-hidden="true" />
                Tải lịch .ics
              </a>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setApptModalTarget(null)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Thêm lịch hẹn
                </button>
              )}
            </div>
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Sự kiện trong kỳ</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && feed.length === 0 ? '—' : `${summary.totalFeedItems} mốc`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Nhấn để xem toàn bộ
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('appointment')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Cuộc hẹn riêng</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && appointments.length === 0 ? '—' : `${summary.appointmentCount} lịch`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Thử đồ, gặp gỡ, chốt hợp đồng
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('task')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Hạn công việc</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && feed.length === 0 ? '—' : `${summary.taskCount} việc`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Đồng bộ từ danh sách việc
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('payment_schedule')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Hạn thanh toán</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && feed.length === 0 ? '—' : `${summary.paymentScheduleCount} đợt`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Mốc cọc &amp; tất toán
              </span>
            </button>
          </div>
        </div>
      </section>

      {error && <Alert variant="danger">{error}</Alert>}
      {notice && (
        <Alert variant="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {/* Filter & Period Strip */}
      <section className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: 'week', label: '7 ngày tới' },
                { value: 'month', label: '30 ngày tới' },
                { value: 'quarter', label: '90 ngày tới' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => applyPreset(opt.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  preset === opt.value
                    ? 'bg-[#173C33] text-white'
                    : 'bg-[#FAF8F4] text-text-main border border-border-subtle hover:border-border-control'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-text-muted">
              <span>Từ</span>
              <input
                type="date"
                aria-label="Từ ngày"
                value={start}
                onChange={(e) => {
                  setPreset('custom');
                  setStart(e.target.value);
                }}
                className="min-h-9 rounded-control border border-border-control bg-surface px-2.5 py-1 text-xs text-text-main"
              />
            </label>
            <label className="flex items-center gap-1.5 text-text-muted">
              <span>Đến</span>
              <input
                type="date"
                aria-label="Đến ngày"
                value={end}
                onChange={(e) => {
                  setPreset('custom');
                  setEnd(e.target.value);
                }}
                className="min-h-9 rounded-control border border-border-control bg-surface px-2.5 py-1 text-xs text-text-main"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-border-subtle/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: 'all', label: 'Tất cả loại' },
                { value: 'appointment', label: 'Cuộc hẹn' },
                { value: 'task', label: 'Công việc' },
                { value: 'payment_schedule', label: 'Thanh toán' },
                { value: 'event', label: 'Buổi lễ' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.value}
                type="button"
                onClick={() => setTypeFilter(pill.value)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  typeFilter === pill.value
                    ? 'bg-primary text-white'
                    : 'bg-page text-text-muted hover:text-text-main'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm lịch hẹn, địa điểm..."
                aria-label="Tìm trong lịch"
                className="w-full min-h-9 pl-9 pr-3 py-1 rounded-control border border-border-control bg-surface text-xs text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setSearch('');
                }}
                className="inline-flex items-center gap-1 rounded-control px-2 py-1.5 text-xs text-text-muted hover:text-text-main"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Xóa
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-Column Editorial Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Unified Chronological Timeline (7 cols) */}
        <section className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-5 py-4 bg-[#FAF8F4] border-b border-border-subtle flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-primary-luxury">
                Dòng thời gian tổng hợp
              </h2>
              <p className="text-xs text-text-muted">
                Nhấn vào từng mục để mở nhanh chi tiết công việc, thanh toán hoặc buổi lễ.
              </p>
            </div>
          </div>

          <div className="p-5">
            {loading && feed.length === 0 ? (
              <div
                role="status"
                aria-label="Đang tải lịch"
                className="space-y-3 animate-pulse"
              >
                <span className="sr-only">Đang tải lịch...</span>
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-xl bg-page border border-border-subtle"
                  />
                ))}
              </div>
            ) : groupedDays.length === 0 ? (
              <EmptyState
                type={hasFilters ? 'no_filter_match' : 'no_data'}
                icon={
                  <CalendarDays
                    className="w-7 h-7 text-[#BFA16E]"
                    strokeWidth={1.4}
                    aria-hidden="true"
                  />
                }
                title={
                  hasFilters
                    ? 'Không có mốc nào khớp bộ lọc'
                    : 'Chưa có lịch hẹn hay mốc công việc nào trong khoảng này'
                }
                description={
                  hasFilters
                    ? 'Thử chọn loại sự kiện khác hoặc xóa từ khóa tìm kiếm.'
                    : 'Mở rộng khoảng ngày hoặc thêm lịch hẹn mới để quản lý cùng nhau.'
                }
              />
            ) : (
              <div className="space-y-5">
                {groupedDays.map((group) => (
                  <div key={group.dateKey} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          group.isToday
                            ? 'bg-primary text-white'
                            : 'bg-[#FAF8F4] border border-border-subtle text-primary-luxury'
                        }`}
                      >
                        {group.heading}
                      </span>
                      <div className="flex-1 h-px bg-border-subtle/70" />
                    </div>

                    <ul className="space-y-2">
                      {group.items.map((item) => {
                        const meta =
                          CALENDAR_TYPE_META[item.itemType] ?? CALENDAR_TYPE_META.appointment;
                        const timeLabel = formatVnTimeOnly(item.dateTime);

                        return (
                          <li key={item.id}>
                            <Link
                              href={meta.href}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface hover:border-border-control hover:bg-[#FAF8F4]/70 px-3.5 py-2.5 transition-colors group"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StatusBadge
                                    variant={meta.badgeVariant}
                                    text={meta.label}
                                    size="sm"
                                  />
                                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-text-muted tabular-nums">
                                    <Clock className="w-3 h-3 text-accent" aria-hidden="true" />
                                    {timeLabel}
                                  </span>
                                </div>
                                <p className="text-sm font-medium text-text-main break-words">
                                  {item.title}
                                </p>
                                {item.location && (
                                  <p className="text-[11px] text-text-muted flex items-center gap-1">
                                    <MapPin
                                      className="w-3 h-3 text-primary shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">{item.location}</span>
                                  </p>
                                )}
                              </div>
                              <ArrowRight
                                className="w-4 h-4 text-text-muted group-hover:text-primary shrink-0 transition-colors"
                                aria-hidden="true"
                              />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Manage Dedicated Appointments (5 cols) */}
        <section className="lg:col-span-5 surface-card overflow-hidden">
          <div className="px-5 py-4 bg-[#FAF8F4] border-b border-border-subtle flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-medium text-primary-luxury">
                Lịch hẹn của hai bạn ({appointments.length})
              </h2>
              <p className="text-xs text-text-muted">
                Chỉnh sửa hoặc xóa các buổi gặp trực tiếp.
              </p>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => setApptModalTarget(null)}
                className="inline-flex items-center gap-1 rounded-control bg-primary text-white hover:bg-primary-hover px-3 py-1.5 text-xs font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Thêm
              </button>
            )}
          </div>

          <div className="p-4">
            {sortedAppointments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-control bg-[#FAF8F4]/70 px-4 py-8 text-center space-y-2">
                <p className="text-sm font-medium text-text-main">Chưa có lịch hẹn riêng nào</p>
                <p className="text-xs text-text-muted">
                  Tạo cuộc hẹn thử váy, xem sảnh hoặc gặp nhiếp ảnh để không bị trùng lịch.
                </p>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setApptModalTarget(null)}
                    className="inline-flex items-center gap-1 rounded-control bg-primary text-white hover:bg-primary-hover px-3.5 py-2 text-xs font-medium mt-1"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Thêm lịch hẹn đầu tiên
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedAppointments.map((appt) => {
                  const range = formatAppointmentRange(appt.startTime, appt.endTime);
                  const eventName = appt.eventId ? eventMap.get(appt.eventId) : null;

                  return (
                    <article
                      key={appt.id}
                      className="rounded-xl border border-border-subtle bg-surface p-3.5 space-y-2 hover:border-border-control transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] border border-border-subtle px-2 py-0.5 font-medium text-primary-luxury tabular-nums">
                              {range.dateLabel} · {range.timeRange}
                            </span>
                            {eventName && (
                              <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 font-medium">
                                {eventName}
                              </span>
                            )}
                          </div>

                          <h3 className="font-serif text-base font-medium text-primary-luxury leading-snug">
                            {appt.title}
                          </h3>
                        </div>

                        {isOwner && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Sửa ${appt.title}`}
                              onClick={() => setApptModalTarget(appt)}
                              className="p-1.5 rounded-control border border-border-subtle text-primary hover:bg-page transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Xóa ${appt.title}`}
                              onClick={() => setDeleteTarget(appt)}
                              className="p-1.5 rounded-control border border-border-subtle text-danger hover:bg-danger-bg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      {(appt.location || appt.attendees || appt.notes) && (
                        <div className="text-xs text-text-muted space-y-1">
                          {appt.location && (
                            <p className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                              <span>{appt.location}</span>
                            </p>
                          )}
                          {appt.attendees && (
                            <p className="flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                              <span>{appt.attendees}</span>
                            </p>
                          )}
                          {appt.notes && <p className="text-[11px] italic">“{appt.notes}”</p>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Add / Edit Appointment Modal */}
      <AppointmentModal
        isOpen={apptModalTarget !== undefined}
        onClose={() => setApptModalTarget(undefined)}
        appointment={apptModalTarget ?? null}
        availableEvents={availableEvents}
        onSaved={handleSaved}
      />

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Xóa lịch hẹn"
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa lịch hẹn "${deleteTarget.title}" khỏi lịch chuẩn bị?`
            : ''
        }
        confirmLabel="Xóa lịch hẹn"
        cancelLabel="Giữ lại"
        variant="danger"
        isLoading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
