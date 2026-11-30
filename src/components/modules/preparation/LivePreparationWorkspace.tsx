'use client';

import * as React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  Package,
  Plus,
  Search,
  Send,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useEventScope } from '@/context/EventScopeContext';
import { useRole } from '@/context/RoleContext';
import { api, jsonBody } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import type { PreparationItemDto } from '@/schemas/preparation';
import { LivePrepItemModal } from './LivePrepItemModal';
import { LivePhotoShotModal } from './LivePhotoShotModal';
import { LiveShotHandoverModal } from './LiveShotHandoverModal';
import {
  PREP_ITEM_STATUS_META,
  PREP_PHOTO_PRIORITY_META,
  type LivePhotoShot,
  type LivePrepItem,
  type LivePrepTab,
  type PrepItemFilter,
  type PrepShotFilter,
  computePrepSummary,
  evaluateRentalUrgency,
  filterAndSortPhotoShots,
  filterAndSortPrepItems,
  formatVnShortDate,
  parseLivePhotoShot,
  parseLivePrepItem,
} from './preparationHelpers';

export function LivePreparationWorkspace() {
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

  const [activeTab, setActiveTab] = React.useState<LivePrepTab>('items');
  const [items, setItems] = React.useState<LivePrepItem[]>([]);
  const [shots, setShots] = React.useState<LivePhotoShot[]>([]);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Filters
  const [itemFilter, setItemFilter] = React.useState<PrepItemFilter>('all');
  const [itemSearch, setItemSearch] = React.useState('');
  const [shotFilter, setShotFilter] = React.useState<PrepShotFilter>('all');
  const [shotSearch, setShotSearch] = React.useState('');

  // Mutations / Modals
  const [itemModalTarget, setItemModalTarget] = React.useState<LivePrepItem | null | undefined>(
    undefined
  );
  const [shotModalTarget, setShotModalTarget] = React.useState<LivePhotoShot | null | undefined>(
    undefined
  );
  const [handoverModalState, setHandoverModalState] = React.useState<{
    open: boolean;
    shot: LivePhotoShot | null;
  }>({ open: false, shot: null });

  const [deleteTarget, setDeleteTarget] = React.useState<{
    kind: LivePrepTab;
    id: string;
    title: string;
    version: number;
  } | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [busyRecordId, setBusyRecordId] = React.useState<string | null>(null);

  const generation = React.useRef(0);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const requested = new URLSearchParams(window.location.search).get('tab');
    if (requested === 'shots') setActiveTab('shots');
  }, []);

  const load = React.useCallback(async () => {
    if (!eventId) {
      finishLoad();
      return;
    }
    const requestId = ++generation.current;
    beginLoad(eventId);
    setError(null);
    try {
      const encoded = encodeURIComponent(eventId);
      const [itemsRes, shotsRes] = await Promise.all([
        api<{ data: PreparationItemDto[] }>(`/api/v1/preparation/items?eventId=${encoded}`),
        api<{ data: PreparationItemDto[] }>(`/api/v1/preparation/shots?eventId=${encoded}`),
      ]);
      if (requestId !== generation.current) return;
      setItems(itemsRes.data.map(parseLivePrepItem));
      setShots(shotsRes.data.map(parseLivePhotoShot));
      markLoaded(eventId);
    } catch (failure) {
      if (requestId === generation.current) {
        setError((failure as Error).message || 'Không thể tải dữ liệu chuẩn bị.');
        finishLoad();
      }
    }
  }, [eventId, beginLoad, markLoaded, finishLoad]);

  React.useEffect(() => {
    void load();
    setItemModalTarget(undefined);
    setShotModalTarget(undefined);
    setHandoverModalState({ open: false, shot: null });
    setDeleteTarget(null);
    return () => {
      generation.current++;
    };
  }, [load]);

  const summary = React.useMemo(() => computePrepSummary(items, shots), [items, shots]);

  const visibleItems = React.useMemo(
    () => filterAndSortPrepItems(items, itemFilter, itemSearch),
    [items, itemFilter, itemSearch]
  );

  const visibleShots = React.useMemo(
    () => filterAndSortPhotoShots(shots, shotFilter, shotSearch),
    [shots, shotFilter, shotSearch]
  );

  const handleSaved = async (message: string) => {
    setNotice(message);
    await load();
  };

  const handleAdvanceItemStatus = async (item: LivePrepItem) => {
    const nextStatus = PREP_ITEM_STATUS_META[item.status].nextStatus;
    if (!isOwner || !nextStatus || busyRecordId === item.id) return;

    setBusyRecordId(item.id);
    setError(null);
    try {
      await api(`/api/v1/preparation/items/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: jsonBody({
          status: nextStatus,
          version: item.version,
        }),
      });
      await handleSaved(
        `Đã chuyển "${item.title}" sang ${PREP_ITEM_STATUS_META[nextStatus].label.toLowerCase()}.`
      );
    } catch (failure) {
      setError((failure as Error).message || 'Không thể cập nhật trạng thái đồ dùng.');
    } finally {
      setBusyRecordId(null);
    }
  };

  const handleToggleShotExecuted = async (shot: LivePhotoShot) => {
    if (!isOwner || busyRecordId === shot.id) return;
    setBusyRecordId(shot.id);
    setError(null);
    try {
      const nextExecuted = !shot.isExecuted;
      await api(`/api/v1/preparation/shots/${encodeURIComponent(shot.id)}`, {
        method: 'PATCH',
        body: jsonBody({
          isExecuted: nextExecuted,
          version: shot.version,
        }),
      });
      await handleSaved(
        nextExecuted
          ? `Đã đánh dấu hoàn thành "${shot.title}".`
          : `Đã chuyển "${shot.title}" về chờ chụp.`
      );
    } catch (failure) {
      setError((failure as Error).message || 'Không thể cập nhật cảnh chụp.');
    } finally {
      setBusyRecordId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const endpoint =
        deleteTarget.kind === 'items'
          ? `/api/v1/preparation/items/${encodeURIComponent(deleteTarget.id)}?version=${deleteTarget.version}`
          : `/api/v1/preparation/shots/${encodeURIComponent(deleteTarget.id)}?version=${deleteTarget.version}`;
      await api(endpoint, { method: 'DELETE' });
      const title = deleteTarget.title;
      setDeleteTarget(null);
      await handleSaved(`Đã xóa "${title}".`);
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xóa mục đã chọn.');
    } finally {
      setDeleting(false);
    }
  };

  if (activeEvents.length === 0) {
    return (
      <div className="max-w-7xl mx-auto">
        <EmptyState
          icon={<Package className="w-7 h-7 text-[#BFA16E]" strokeWidth={1.5} aria-hidden="true" />}
          title="Chưa có buổi lễ nào"
          description="Vui lòng tạo ít nhất một buổi lễ trong Cài đặt chung để quản lý đồ dùng và danh sách cảnh chụp."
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

  const itemsReadyPercent =
    summary.totalItems > 0 ? Math.round((summary.readyItems / summary.totalItems) * 100) : 0;

  const hasItemFilters = Boolean(itemSearch.trim() || itemFilter !== 'all');
  const hasShotFilters = Boolean(shotSearch.trim() || shotFilter !== 'all');

  return (
    <div className="max-w-7xl mx-auto space-y-5" aria-busy={refreshing || Boolean(busyRecordId)}>
      {/* Luxury Forest Emerald Hero */}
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
                  <Package className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Hậu cần ngày cưới &amp; Ekip ảnh
                </span>

                {activeEvents.length > 1 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 text-[11px] text-white/90">
                    <span className="text-white/65">Buổi lễ:</span>
                    <select
                      aria-label="Chọn buổi lễ chuẩn bị"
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

              <h2 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Đồ Dùng &amp; Cảnh Chụp
              </h2>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Kiểm soát đồ dùng mang theo, hạn trả đồ thuê mượn và danh sách khung hình cần bàn giao ekip chụp ảnh.
              </p>
            </div>

            {isOwner && (
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  activeTab === 'items'
                    ? setItemModalTarget(null)
                    : setShotModalTarget(null)
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors shrink-0 self-start"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {activeTab === 'items' ? 'Thêm đồ dùng' : 'Thêm cảnh chụp'}
              </button>
            )}
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('items');
                setItemFilter('all');
              }}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/70">Tiến độ đồ dùng</span>
                <span className="font-semibold text-[#EFE1BE] tabular-nums">
                  {loading && items.length === 0 ? '—' : `${itemsReadyPercent}%`}
                </span>
              </div>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block">
                {loading && items.length === 0
                  ? '—'
                  : `${summary.readyItems}/${summary.totalItems} món`}
              </span>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D4BF8F] transition-all duration-300"
                  style={{ width: `${itemsReadyPercent}%` }}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('items');
                setItemFilter('not_prepared');
              }}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Chờ chuẩn bị</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && items.length === 0 ? '—' : `${summary.notPreparedItems} món`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                {summary.notPreparedItems > 0 ? 'Nhấn để lọc đồ chưa xong' : 'Đã sẵn sàng'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('items');
                setItemFilter('rental');
              }}
              className={`text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                summary.urgentRentalCount > 0
                  ? 'bg-[#D4BF8F]/20 border-[#D4BF8F]/50 hover:bg-[#D4BF8F]/25'
                  : 'bg-white/10 border-white/15 hover:bg-white/15'
              }`}
            >
              <span className="text-[11px] text-white/70 block">Đồ thuê / mượn</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && items.length === 0 ? '—' : `${summary.rentalCount} món`}
              </span>
              <span className="text-[11px] text-[#EFE1BE] block mt-0.5">
                {summary.urgentRentalCount > 0
                  ? `${summary.urgentRentalCount} món sắp / quá hạn trả`
                  : 'Theo dõi hạn hoàn trả'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('shots')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Danh sách ảnh</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && shots.length === 0
                  ? '—'
                  : `${summary.executedShots}/${summary.totalShots} cảnh`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                {summary.mustHaveRemaining > 0
                  ? `Còn ${summary.mustHaveRemaining} cảnh bắt buộc`
                  : 'Tất cả cảnh chính sẵn sàng'}
              </span>
            </button>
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

      {/* Clean 2-Tab Bar + Active Filter Controls */}
      <section className="surface-card overflow-hidden">
        <div
          className="px-4 sm:px-5 pt-3 bg-[#FAF8F4] border-b border-border-subtle flex flex-wrap items-center justify-between gap-3"
          role="tablist"
          aria-label="Phân khu chuẩn bị"
        >
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'items'}
              onClick={() => setActiveTab('items')}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 border-b-2 text-xs sm:text-sm font-medium transition-colors ${
                activeTab === 'items'
                  ? 'border-primary text-primary-luxury font-semibold'
                  : 'border-transparent text-text-muted hover:text-text-main'
              }`}
            >
              <Package className="w-4 h-4" aria-hidden="true" />
              <span>Đồ dùng cần chuẩn bị</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                  activeTab === 'items'
                    ? 'bg-primary text-white'
                    : 'bg-surface border border-border-subtle text-text-muted'
                }`}
              >
                {items.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'shots'}
              onClick={() => setActiveTab('shots')}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 border-b-2 text-xs sm:text-sm font-medium transition-colors ${
                activeTab === 'shots'
                  ? 'border-primary text-primary-luxury font-semibold'
                  : 'border-transparent text-text-muted hover:text-text-main'
              }`}
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Danh sách ảnh (Shot list)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                  activeTab === 'shots'
                    ? 'bg-primary text-white'
                    : 'bg-surface border border-border-subtle text-text-muted'
                }`}
              >
                {shots.length}
              </span>
            </button>
          </div>

          {activeTab === 'shots' && isOwner && summary.unhandedShots > 0 && (
            <button
              type="button"
              onClick={() => setHandoverModalState({ open: true, shot: null })}
              className="mb-2 inline-flex items-center gap-1.5 rounded-control border border-[#D4BF8F] bg-surface hover:bg-page px-3 py-1.5 text-xs font-medium text-[#173C33] transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-[#9A7222]" aria-hidden="true" />
              Bàn giao tất cả ({summary.unhandedShots})
            </button>
          )}
        </div>

        {/* Sub-filters for active tab */}
        <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {activeTab === 'items' ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { value: 'all', label: 'Tất cả' },
                    { value: 'not_prepared', label: 'Chưa chuẩn bị' },
                    { value: 'packed', label: 'Đã đóng gói' },
                    { value: 'brought', label: 'Đã mang đến' },
                    { value: 'returned', label: 'Đã trả' },
                    { value: 'rental', label: 'Đồ thuê' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.value}
                    type="button"
                    onClick={() => setItemFilter(pill.value)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      itemFilter === pill.value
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
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Tìm đồ dùng, người giữ..."
                    aria-label="Tìm đồ dùng"
                    className="w-full min-h-10 pl-9 pr-3 py-1.5 rounded-control border border-border-control bg-surface text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
                {hasItemFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setItemFilter('all');
                      setItemSearch('');
                    }}
                    className="inline-flex items-center gap-1 rounded-control px-2.5 py-2 text-xs text-text-muted hover:text-text-main hover:bg-page"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Xóa lọc
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { value: 'all', label: 'Tất cả' },
                    { value: 'pending', label: 'Chờ chụp' },
                    { value: 'completed', label: 'Đã chụp' },
                    { value: 'must_have', label: 'Bắt buộc' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.value}
                    type="button"
                    onClick={() => setShotFilter(pill.value)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      shotFilter === pill.value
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
                    value={shotSearch}
                    onChange={(e) => setShotSearch(e.target.value)}
                    placeholder="Tìm cảnh chụp, buổi chụp..."
                    aria-label="Tìm cảnh chụp"
                    className="w-full min-h-10 pl-9 pr-3 py-1.5 rounded-control border border-border-control bg-surface text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
                {hasShotFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setShotFilter('all');
                      setShotSearch('');
                    }}
                    className="inline-flex items-center gap-1 rounded-control px-2.5 py-2 text-xs text-text-muted hover:text-text-main hover:bg-page"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Xóa lọc
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Main Content List */}
      {loading && items.length === 0 && shots.length === 0 ? (
        <div
          role="status"
          aria-label="Đang tải danh sách chuẩn bị"
          className="space-y-3 animate-pulse"
        >
          <span className="sr-only">Đang tải danh sách chuẩn bị...</span>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-card bg-surface border border-border-subtle"
            />
          ))}
        </div>
      ) : activeTab === 'items' ? (
        visibleItems.length === 0 ? (
          <EmptyState
            type={hasItemFilters ? 'no_filter_match' : 'no_data'}
            icon={<Package className="w-7 h-7 text-[#BFA16E]" strokeWidth={1.5} aria-hidden="true" />}
            title={
              hasItemFilters
                ? 'Không có đồ dùng phù hợp bộ lọc'
                : 'Chưa có đồ dùng nào cho buổi lễ này'
            }
            description={
              hasItemFilters
                ? 'Thử đổi trạng thái hoặc xóa từ khóa tìm kiếm.'
                : 'Thêm nhẫn cưới, áo dài, phong bì, phụ kiện hoặc đồ thuê cần hoàn trả để kiểm soát trọn vẹn.'
            }
            action={
              hasItemFilters
                ? {
                    label: 'Xem tất cả đồ dùng',
                    onClick: () => {
                      setItemFilter('all');
                      setItemSearch('');
                    },
                    variant: 'secondary',
                  }
                : isOwner
                ? {
                    label: 'Thêm đồ dùng đầu tiên',
                    onClick: () => setItemModalTarget(null),
                  }
                : undefined
            }
          />
        ) : (
          <div className="space-y-2.5">
            {visibleItems.map((item) => {
              const statusMeta = PREP_ITEM_STATUS_META[item.status];
              const rentalUrgency = evaluateRentalUrgency(item);
              const isBusy = busyRecordId === item.id;

              return (
                <article
                  key={item.id}
                  className={`surface-card p-4 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3.5 ${
                    rentalUrgency?.isOverdue
                      ? 'border-danger/35 bg-danger-bg/35'
                      : rentalUrgency?.isDueSoon
                      ? 'border-warning/40 bg-warning-bg/35'
                      : item.status === 'returned'
                      ? 'opacity-75'
                      : 'hover:border-border-control'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        variant={statusMeta.badgeVariant}
                        text={statusMeta.label}
                        size="sm"
                      />
                      <span className="inline-flex items-center rounded-full bg-[#FAF8F4] border border-border-subtle px-2 py-0.5 text-[11px] font-semibold text-primary-luxury tabular-nums">
                        SL: {item.quantity}
                      </span>
                      {item.category && (
                        <span className="inline-flex items-center rounded-full bg-page border border-border-subtle px-2 py-0.5 text-[11px] text-text-muted">
                          {item.category}
                        </span>
                      )}
                      {item.priority === 'high' && (
                        <StatusBadge variant="danger" text="Ưu tiên cao" size="sm" />
                      )}
                      {item.isRental && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border ${
                            rentalUrgency?.isOverdue
                              ? 'bg-danger-bg text-danger border-danger/25'
                              : rentalUrgency?.isDueSoon
                              ? 'bg-warning-bg text-warning border-warning/25'
                              : 'bg-[#FAF8F4] text-text-muted border-border-subtle'
                          }`}
                        >
                          {rentalUrgency && (rentalUrgency.isOverdue || rentalUrgency.isDueSoon) ? (
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                          )}
                          {rentalUrgency
                            ? `Đồ thuê · ${rentalUrgency.dueLabel}`
                            : 'Đồ thuê · Đã hoàn trả'}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-serif text-base sm:text-lg font-medium leading-snug ${
                        item.status === 'returned'
                          ? 'text-text-muted line-through'
                          : 'text-primary-luxury'
                      }`}
                    >
                      {item.title}
                    </h3>

                    {(item.keeper || item.bringTime || item.location || item.notes) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                        {item.keeper && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            <span>
                              Giữ: <strong className="font-medium text-text-main">{item.keeper}</strong>
                            </span>
                          </span>
                        )}
                        {item.bringTime && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                            <span>{item.bringTime}</span>
                          </span>
                        )}
                        {item.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                            <span>{item.location}</span>
                          </span>
                        )}
                        {item.notes && (
                          <span className="text-[11px] italic text-text-muted">
                            “{item.notes}”
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {isOwner && (
                    <div className="flex flex-wrap items-center gap-2 self-end md:self-center shrink-0">
                      {statusMeta.nextStatus && statusMeta.nextActionLabel && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAdvanceItemStatus(item)}
                          className="inline-flex items-center gap-1 rounded-control bg-[#173C33]/10 hover:bg-[#173C33] text-[#173C33] hover:text-white px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          {statusMeta.nextActionLabel}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setItemModalTarget(item)}
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-page hover:border-border-control transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Sửa
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Xóa ${item.title}`}
                        onClick={() =>
                          setDeleteTarget({
                            kind: 'items',
                            id: item.id,
                            title: item.title,
                            version: item.version,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-bg hover:border-danger/30 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : visibleShots.length === 0 ? (
        <EmptyState
          type={hasShotFilters ? 'no_filter_match' : 'no_data'}
          icon={<Camera className="w-7 h-7 text-[#BFA16E]" strokeWidth={1.5} aria-hidden="true" />}
          title={
            hasShotFilters
              ? 'Không có cảnh chụp phù hợp bộ lọc'
              : 'Chưa có cảnh chụp nào trong shot list'
          }
          description={
            hasShotFilters
              ? 'Thử chọn nhóm khác hoặc xóa từ khóa tìm kiếm.'
              : 'Lên danh sách các khung hình quan trọng với gia đình, bạn bè để bàn giao cho nhiếp ảnh gia.'
          }
          action={
            hasShotFilters
              ? {
                  label: 'Xem tất cả cảnh chụp',
                  onClick: () => {
                    setShotFilter('all');
                    setShotSearch('');
                  },
                  variant: 'secondary',
                }
              : isOwner
              ? {
                  label: 'Thêm cảnh chụp đầu tiên',
                  onClick: () => setShotModalTarget(null),
                }
              : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {visibleShots.map((shot) => {
            const priorityMeta = PREP_PHOTO_PRIORITY_META[shot.priority];
            const isBusy = busyRecordId === shot.id;
            const handedOverDate = formatVnShortDate(shot.handedOverAt);

            return (
              <article
                key={shot.id}
                className={`surface-card p-4 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3.5 ${
                  shot.isExecuted ? 'opacity-75 bg-page/50' : 'hover:border-border-control'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={!isOwner || isBusy}
                    onClick={() => void handleToggleShotExecuted(shot)}
                    aria-label={
                      shot.isExecuted
                        ? `Đánh dấu "${shot.title}" chưa chụp`
                        : `Đánh dấu "${shot.title}" đã chụp`
                    }
                    className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      shot.isExecuted
                        ? 'bg-primary border-primary text-white'
                        : 'border-border-control bg-surface hover:border-primary'
                    }`}
                  >
                    {shot.isExecuted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        variant={priorityMeta.badgeVariant}
                        text={priorityMeta.label}
                        size="sm"
                      />
                      {shot.sessionName && (
                        <span className="inline-flex items-center rounded-full bg-[#FAF8F4] border border-border-subtle px-2 py-0.5 text-[11px] font-medium text-text-main">
                          {shot.sessionName}
                        </span>
                      )}
                      {handedOverDate && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success-bg border border-success/20 px-2 py-0.5 text-[11px] font-medium text-success">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Đã bàn giao{shot.recipient ? ` · ${shot.recipient}` : ''} ({handedOverDate})
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-serif text-base sm:text-lg font-medium leading-snug ${
                        shot.isExecuted ? 'line-through text-text-muted' : 'text-primary-luxury'
                      }`}
                    >
                      {shot.title}
                    </h3>

                    {(shot.subjectGroup || shot.gatheringLead || shot.timeLocation || shot.notes) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                        {shot.subjectGroup && (
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            <span>{shot.subjectGroup}</span>
                          </span>
                        )}
                        {shot.gatheringLead && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                            <span>
                              Tập hợp: <strong className="font-medium text-text-main">{shot.gatheringLead}</strong>
                            </span>
                          </span>
                        )}
                        {shot.timeLocation && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                            <span>{shot.timeLocation}</span>
                          </span>
                        )}
                        {shot.notes && (
                          <span className="text-[11px] italic">“{shot.notes}”</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isOwner && (
                  <div className="flex flex-wrap items-center gap-2 self-end md:self-center shrink-0">
                    {!shot.handedOverAt && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setHandoverModalState({ open: true, shot })}
                        className="inline-flex items-center gap-1 rounded-control border border-[#D4BF8F] bg-[#FAF8F4] hover:bg-[#F2ECDC] px-2.5 py-1.5 text-xs font-medium text-[#173C33] transition-colors"
                      >
                        <Send className="w-3.5 h-3.5 text-[#9A7222]" aria-hidden="true" />
                        Bàn giao ekip
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setShotModalTarget(shot)}
                      className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-page hover:border-border-control transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Sửa
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Xóa ${shot.title}`}
                      onClick={() =>
                        setDeleteTarget({
                          kind: 'shots',
                          id: shot.id,
                          title: shot.title,
                          version: shot.version,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-bg hover:border-danger/30 transition-colors"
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

      {/* Modals */}
      {eventId && (
        <>
          <LivePrepItemModal
            isOpen={itemModalTarget !== undefined}
            onClose={() => setItemModalTarget(undefined)}
            eventId={eventId}
            item={itemModalTarget ?? null}
            onSaved={handleSaved}
          />
          <LivePhotoShotModal
            isOpen={shotModalTarget !== undefined}
            onClose={() => setShotModalTarget(undefined)}
            eventId={eventId}
            shot={shotModalTarget ?? null}
            onSaved={handleSaved}
          />
          <LiveShotHandoverModal
            isOpen={handoverModalState.open}
            onClose={() => setHandoverModalState({ open: false, shot: null })}
            eventId={eventId}
            shot={handoverModalState.shot}
            unhandedCount={summary.unhandedShots}
            onHandedOver={handleSaved}
          />
        </>
      )}

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'items' ? 'Xóa đồ dùng' : 'Xóa cảnh chụp'}
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa "${deleteTarget.title}" khỏi danh sách chuẩn bị của buổi lễ này?`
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
