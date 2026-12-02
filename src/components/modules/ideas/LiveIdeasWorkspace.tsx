'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  CheckSquare,
  Edit3,
  ExternalLink,
  Lightbulb,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useEventScope } from '@/context/EventScopeContext';
import { useRole } from '@/context/RoleContext';
import { api } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import type { IdeaStatus, PreparationItemDto } from '@/schemas/preparation';
import { LiveIdeaModal } from './LiveIdeaModal';
import { LiveIdeaPromoteModal } from './LiveIdeaPromoteModal';
import {
  IDEA_STATUS_META,
  type LiveIdeaRecord,
  computeIdeaSummary,
  filterAndSortIdeas,
  parseIdeaRecord,
} from './ideaHelpers';

export function LiveIdeasWorkspace() {
  const { isOwner } = useRole();
  const { currentScope, availableEvents, setScope } = useEventScope();

  const activeEvents = React.useMemo(
    () => availableEvents.filter((ev) => !ev.isCancelled),
    [availableEvents]
  );

  const eventId = React.useMemo(() => {
    if (activeEvents.some((ev) => ev.id === currentScope)) return currentScope;
    return activeEvents.find((ev) => ev.isRepresentative)?.id || activeEvents[0]?.id || '';
  }, [activeEvents, currentScope]);

  const activeEvent = activeEvents.find((ev) => ev.id === eventId);

  const [ideas, setIdeas] = React.useState<LiveIdeaRecord[]>([]);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [statusFilter, setStatusFilter] = React.useState<'all' | IdeaStatus>('all');
  const [search, setSearch] = React.useState('');

  const [modalTarget, setModalTarget] = React.useState<LiveIdeaRecord | null | undefined>(
    undefined
  );
  const [promoteState, setPromoteState] = React.useState<{
    idea: LiveIdeaRecord;
    kind: 'task' | 'cost';
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<LiveIdeaRecord | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    if (!eventId) {
      finishLoad();
      return;
    }
    const requestId = ++generation.current;
    beginLoad(eventId);
    setError(null);
    try {
      const res = await api<{ data: PreparationItemDto[] }>(
        `/api/v1/preparation/ideas?eventId=${encodeURIComponent(eventId)}`
      );
      if (requestId !== generation.current) return;
      setIdeas(res.data.map(parseIdeaRecord));
      markLoaded(eventId);
    } catch (failure) {
      if (requestId === generation.current) {
        setError((failure as Error).message || 'Không thể tải danh sách ý tưởng.');
        finishLoad();
      }
    }
  }, [eventId, beginLoad, markLoaded, finishLoad]);

  React.useEffect(() => {
    void load();
    setModalTarget(undefined);
    setPromoteState(null);
    setDeleteTarget(null);
    return () => {
      generation.current++;
    };
  }, [load]);

  const summary = React.useMemo(() => computeIdeaSummary(ideas), [ideas]);
  const visibleIdeas = React.useMemo(
    () => filterAndSortIdeas(ideas, { statusFilter, search }),
    [ideas, statusFilter, search]
  );

  const handleSaved = async (msg: string) => {
    setNotice(msg);
    await load();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await api(
        `/api/v1/preparation/ideas/${encodeURIComponent(deleteTarget.id)}?version=${deleteTarget.version}`,
        { method: 'DELETE' }
      );
      const removedTitle = deleteTarget.title;
      setDeleteTarget(null);
      await handleSaved(`Đã xóa ý tưởng "${removedTitle}".`);
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xóa ý tưởng.');
    } finally {
      setDeleting(false);
    }
  };

  if (activeEvents.length === 0) {
    return (
      <div className="max-w-7xl mx-auto">
        <EmptyState
          icon={<Lightbulb className="w-7 h-7 text-[#BFA16E]" strokeWidth={1.5} aria-hidden="true" />}
          title="Chưa có buổi lễ nào"
          description="Vui lòng tạo ít nhất một buổi lễ trong Cài đặt chung trước khi lưu ý tưởng cưới."
          action={{
            label: 'Mở Cài đặt chung',
            onClick: () => {
              window.location.assign('/settings');
            },
          }}
        />
      </div>
    );
  }

  const hasFilters = Boolean(statusFilter !== 'all' || search.trim());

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
                  <Palette className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Cảm hứng &amp; Bảng màu cưới
                </span>

                {activeEvents.length > 1 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 text-[11px] text-white/90">
                    <span className="text-white/65">Buổi lễ:</span>
                    <select
                      aria-label="Chọn buổi lễ cho ý tưởng"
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
                Ý Tưởng &amp; Cảm Hứng Cưới
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Gom góp concept trang trí, bảng màu, trang phục và biến nhanh các ý tưởng đã chốt thành Công việc hoặc Khoản chi thực tế.
              </p>
            </div>

            {isOwner && (
              <button
                type="button"
                disabled={loading}
                onClick={() => setModalTarget(null)}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors shrink-0 self-start"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Thêm ý tưởng
              </button>
            )}
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tổng ý tưởng</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && ideas.length === 0 ? '—' : `${summary.total} mẫu`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Tất cả concept ghi nhận
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('decided')}
              className="text-left rounded-xl bg-white/10 border border-[#D4BF8F]/35 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Đã chốt chọn</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && ideas.length === 0 ? '—' : `${summary.decided} mẫu`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Sẵn sàng triển khai
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('considering')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Đang cân nhắc</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && ideas.length === 0 ? '—' : `${summary.considering} mẫu`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                {summary.reference} mẫu tham khảo thêm
              </span>
            </button>

            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
              <span className="text-[11px] text-white/70 block">Đã chuyển thực thi</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && ideas.length === 0 ? '—' : `${summary.promotedCount} ý tưởng`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Gắn vào Công việc / Ngân sách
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

      {/* Filter Bar */}
      <section className="surface-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc trạng thái ý tưởng">
          {(
            [
              { value: 'all', label: 'Tất cả' },
              { value: 'decided', label: 'Đã chọn' },
              { value: 'considering', label: 'Đang cân nhắc' },
              { value: 'reference', label: 'Tham khảo' },
              { value: 'discarded', label: 'Không chọn' },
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
                  ? 'bg-[#173C33] text-white'
                  : 'bg-[#FAF8F4] text-text-main border border-border-subtle hover:border-border-control'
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
              placeholder="Tìm tên ý tưởng, nhóm..."
              aria-label="Tìm ý tưởng"
              className="w-full min-h-10 pl-9 pr-3 py-1.5 rounded-control border border-border-control bg-surface text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearch('');
              }}
              className="inline-flex items-center gap-1 rounded-control px-2.5 py-2 text-xs text-text-muted hover:text-text-main hover:bg-page"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Xóa lọc
            </button>
          )}
        </div>
      </section>

      {/* Editorial Moodboard Grid */}
      {loading && ideas.length === 0 ? (
        <div
          role="status"
          aria-label="Đang tải ý tưởng"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse"
        >
          <span className="sr-only">Đang tải ý tưởng...</span>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-card bg-surface border border-border-subtle" />
          ))}
        </div>
      ) : visibleIdeas.length === 0 ? (
        <EmptyState
          type={hasFilters ? 'no_filter_match' : 'no_data'}
          icon={<Sparkles className="w-7 h-7 text-[#BFA16E]" strokeWidth={1.4} aria-hidden="true" />}
          title={
            hasFilters
              ? 'Không có ý tưởng phù hợp bộ lọc'
              : 'Chưa lưu ý tưởng cưới nào'
          }
          description={
            hasFilters
              ? 'Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm.'
              : 'Lưu lại concept, tone màu và link mẫu đẹp để hai bạn cùng chọn lọc.'
          }
          action={
            hasFilters
              ? {
                  label: 'Xem tất cả ý tưởng',
                  onClick: () => {
                    setStatusFilter('all');
                    setSearch('');
                  },
                  variant: 'secondary',
                }
              : isOwner
              ? { label: 'Thêm ý tưởng đầu tiên', onClick: () => setModalTarget(null) }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleIdeas.map((idea) => {
            const meta = IDEA_STATUS_META[idea.status];
            const isDiscarded = idea.status === 'discarded';

            return (
              <article
                key={idea.id}
                className={`surface-card p-5 flex flex-col justify-between gap-4 transition-colors ${
                  idea.status === 'decided'
                    ? 'border-[#D4BF8F] bg-[#FAF8F4]/70'
                    : isDiscarded
                    ? 'opacity-70'
                    : 'hover:border-border-control'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge variant={meta.badgeVariant} text={meta.label} size="sm" />
                      {idea.category && (
                        <span className="inline-flex items-center rounded-full bg-surface border border-border-subtle px-2 py-0.5 text-[11px] font-medium text-text-muted">
                          {idea.category}
                        </span>
                      )}
                    </div>

                    {isOwner && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Sửa ${idea.title}`}
                          onClick={() => setModalTarget(idea)}
                          className="p-1.5 rounded-control border border-border-subtle bg-surface text-primary hover:bg-page transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa ${idea.title}`}
                          onClick={() => setDeleteTarget(idea)}
                          className="p-1.5 rounded-control border border-border-subtle bg-surface text-danger hover:bg-danger-bg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  <h3
                    className={`font-serif text-lg font-medium leading-snug ${
                      isDiscarded ? 'line-through text-text-muted' : 'text-primary-luxury'
                    }`}
                  >
                    {idea.title}
                  </h3>

                  {idea.colorSwatches.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {idea.colorSwatches.map((hex) => (
                        <span
                          key={hex}
                          className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-border-subtle px-2 py-0.5 text-[11px] font-mono text-text-main"
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                            aria-hidden="true"
                          />
                          {hex}
                        </span>
                      ))}
                    </div>
                  )}

                  {idea.notes && (
                    <p className="text-xs text-text-muted leading-relaxed">{idea.notes}</p>
                  )}

                  {idea.externalUrl && (
                    <a
                      href={idea.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      Mở mẫu tham khảo
                    </a>
                  )}
                </div>

                {/* Promotion Actions Strip */}
                {isOwner && (
                  <div className="pt-3 border-t border-border-subtle/80 flex flex-wrap items-center gap-2">
                    {idea.linkedTaskId ? (
                      <Link
                        href="/tasks"
                        className="inline-flex items-center gap-1 rounded-control bg-success-bg border border-success/20 px-2.5 py-1.5 text-[11px] font-medium text-success"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Đã tạo công việc
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPromoteState({ idea, kind: 'task' })}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface hover:bg-page px-2.5 py-1.5 text-[11px] font-medium text-primary transition-colors"
                      >
                        <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        Tạo công việc
                      </button>
                    )}

                    {idea.linkedCostItemId ? (
                      <Link
                        href="/budget"
                        className="inline-flex items-center gap-1 rounded-control bg-success-bg border border-success/20 px-2.5 py-1.5 text-[11px] font-medium text-success"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Đã tạo khoản chi
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPromoteState({ idea, kind: 'cost' })}
                        className="inline-flex items-center gap-1 rounded-control border border-[#D4BF8F] bg-[#FAF8F4] hover:bg-[#F1EAD8] px-2.5 py-1.5 text-[11px] font-medium text-[#173C33] transition-colors"
                      >
                        <Wallet className="w-3.5 h-3.5 text-[#9A7222]" aria-hidden="true" />
                        Tạo khoản chi
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modals */}
      {eventId && (
        <LiveIdeaModal
          isOpen={modalTarget !== undefined}
          onClose={() => setModalTarget(undefined)}
          eventId={eventId}
          idea={modalTarget ?? null}
          onSaved={handleSaved}
        />
      )}

      <LiveIdeaPromoteModal
        isOpen={Boolean(promoteState)}
        onClose={() => setPromoteState(null)}
        idea={promoteState?.idea ?? null}
        kind={promoteState?.kind ?? 'task'}
        onPromoted={handleSaved}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Xóa ý tưởng cưới"
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa ý tưởng "${deleteTarget.title}" khỏi bảng cảm hứng?`
            : ''
        }
        confirmLabel="Xóa"
        cancelLabel="Giữ lại"
        variant="danger"
        isLoading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
