'use client';

import * as React from 'react';
import {
  CheckCircle2,
  ChefHat,
  Edit3,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useEventScope } from '@/context/EventScopeContext';
import { allPages, api, jsonBody } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import type {
  CateringSnapshotDto,
  GuestMealSelectionDto,
  MealSummaryDto,
  MealTier,
  MenuDto,
  MenuItemDto,
} from '@/schemas/catering';
import type { AttendanceOwnerDto, GuestFamilyDto, GuestOwnerDto } from '@/schemas/guests';
import { LiveMenuModal, type LiveMenuFormValues } from './LiveMenuModal';
import { LiveMenuItemModal, type LiveMenuItemFormValues } from './LiveMenuItemModal';
import {
  COURSE_TYPE_META,
  DIETARY_FLAG_OPTIONS,
  MEAL_TIER_META,
  MEAL_TYPE_META,
  computeMenuWorkspaceSummary,
  filterGuestMealRows,
  formatSnapshotTimestamp,
  groupCoursesByType,
  type GuestMealRow,
} from './menuHelpers';

type MenusTab = 'courses' | 'guests' | 'snapshots';

const SIDE_LABELS: Record<string, string> = {
  groom: 'Nhà trai',
  bride: 'Nhà gái',
  mutual: 'Bạn chung',
  unassigned: 'Chưa phân',
};

const BUFFER_PRESETS = [0, 5, 10, 15];

/**
 * Editorial wedding menu, dish course, guest meal allocation, and catering lock workspace.
 */
export function LiveMenusWorkspace() {
  const { isOwner } = useRole();
  const { currentScope, availableEvents, setScope } = useEventScope();

  const activeEvents = availableEvents;
  const eventId = activeEvents.some((ev) => ev.id === currentScope)
    ? currentScope
    : activeEvents[0]?.id || '';
  const activeEvent = activeEvents.find((ev) => ev.id === eventId) ?? null;

  const [tab, setTab] = React.useState<MenusTab>('courses');
  const [bufferPct, setBufferPct] = React.useState<number>(5);
  const [menus, setMenus] = React.useState<MenuDto[]>([]);
  const [itemsByMenu, setItemsByMenu] = React.useState<Record<string, MenuItemDto[]>>({});
  const [selectedMenuId, setSelectedMenuId] = React.useState<string>('');
  const [summary, setSummary] = React.useState<MealSummaryDto | null>(null);
  const [snapshots, setSnapshots] = React.useState<CateringSnapshotDto[]>([]);
  const [selections, setSelections] = React.useState<GuestMealSelectionDto[]>([]);
  const [attendance, setAttendance] = React.useState<AttendanceOwnerDto[]>([]);
  const [guests, setGuests] = React.useState<(GuestOwnerDto | GuestFamilyDto)[]>([]);

  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();

  const [menuModalTarget, setMenuModalTarget] = React.useState<MenuDto | null | undefined>(undefined);
  const [dishModalTarget, setDishModalTarget] = React.useState<MenuItemDto | null | undefined>(
    undefined
  );
  const [deleteTarget, setDeleteTarget] = React.useState<
    { type: 'menu'; item: MenuDto } | { type: 'dish'; item: MenuItemDto } | null
  >(null);
  const [deleting, setDeleting] = React.useState(false);

  const [lockModalOpen, setLockModalOpen] = React.useState(false);
  const [lockNotes, setLockNotes] = React.useState('');
  const [locking, setLocking] = React.useState(false);

  const [guestSearch, setGuestSearch] = React.useState('');
  const [tierFilter, setTierFilter] = React.useState<MealTier | 'all' | 'unselected'>('all');
  const [savingGuestId, setSavingGuestId] = React.useState<string | null>(null);
  const [draftNotes, setDraftNotes] = React.useState<Record<string, string>>({});

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    const request = ++generation.current;
    const scopeKey = `${eventId || 'none'}:${bufferPct}`;
    setError(null);
    beginLoad(scopeKey);
    try {
      if (!eventId) {
        setMenus([]);
        setItemsByMenu({});
        setSummary(null);
        setSnapshots([]);
        setSelections([]);
        setAttendance([]);
        setGuests([]);
        markLoaded(scopeKey);
        return;
      }

      const [menusRes, summaryRes, snapshotsRes, selectionsRes, attendanceRes, guestsList] =
        await Promise.all([
          api<{ data: MenuDto[] }>(`/api/v1/menus?eventId=${eventId}`),
          api<{ data: MealSummaryDto }>(
            `/api/v1/menus/summary?eventId=${eventId}&bufferPercentage=${bufferPct}`
          ),
          api<{ data: CateringSnapshotDto[] }>(`/api/v1/menus/snapshots?eventId=${eventId}`),
          api<{ data: GuestMealSelectionDto[] }>(`/api/v1/menus/selections?eventId=${eventId}`),
          api<{ data: AttendanceOwnerDto[] }>(
            `/api/v1/attendance?eventId=${eventId}&rsvpStatus=accepted`
          ),
          allPages<GuestOwnerDto | GuestFamilyDto>('/api/v1/guests'),
        ]);

      if (request !== generation.current) return;

      const menuList = menusRes.data ?? [];
      const itemResponses = await Promise.all(
        menuList.map(async (menu) => {
          try {
            const res = await api<{ data: MenuItemDto[] }>(`/api/v1/menus/${menu.id}/items`);
            return [menu.id, res.data ?? []] as const;
          } catch {
            return [menu.id, [] as MenuItemDto[]] as const;
          }
        })
      );

      if (request !== generation.current) return;

      const nextItemsMap: Record<string, MenuItemDto[]> = {};
      for (const [id, items] of itemResponses) {
        nextItemsMap[id] = items;
      }

      setMenus(menuList);
      setItemsByMenu(nextItemsMap);
      setSummary(summaryRes.data ?? null);
      setSnapshots(snapshotsRes.data ?? []);
      setSelections(selectionsRes.data ?? []);
      setAttendance(attendanceRes.data ?? []);
      setGuests(guestsList);
      setSelectedMenuId((prev) =>
        menuList.some((m) => m.id === prev)
          ? prev
          : menuList.find((m) => m.isActive)?.id || menuList[0]?.id || ''
      );
      markLoaded(scopeKey);
    } catch (failure) {
      if (request === generation.current) {
        setError((failure as Error).message || 'Không thể tải dữ liệu thực đơn.');
        finishLoad();
      }
    }
  }, [eventId, bufferPct, beginLoad, markLoaded, finishLoad]);

  React.useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load]);

  const activeMenu = menus.find((m) => m.id === selectedMenuId) ?? menus[0] ?? null;
  const activeMenuItems = activeMenu ? itemsByMenu[activeMenu.id] ?? [] : [];
  const courseGroups = React.useMemo(
    () => groupCoursesByType(activeMenuItems),
    [activeMenuItems]
  );

  const stats = React.useMemo(
    () => computeMenuWorkspaceSummary(menus, itemsByMenu, summary, snapshots),
    [menus, itemsByMenu, summary, snapshots]
  );

  const guestMealRows = React.useMemo<GuestMealRow[]>(() => {
    const guestMap = new Map(guests.map((g) => [g.id, g]));
    const selectionMap = new Map(selections.map((s) => [s.guestId, s]));

    return attendance
      .filter((row) => row.rsvp_status === 'accepted' && row.needs_meal)
      .flatMap((row) => {
        const guest = guestMap.get(row.guest_id);
        if (!guest) return [];
        return [
          {
            guestId: guest.id,
            guestName: guest.display_name,
            sideLabel: SIDE_LABELS[guest.side] || 'Khách mời',
            ageTier: guest.age_tier,
            selection: selectionMap.get(guest.id) ?? null,
          },
        ];
      })
      .sort((a, b) => a.guestName.localeCompare(b.guestName, 'vi'));
  }, [guests, attendance, selections]);

  const filteredGuestRows = React.useMemo(
    () => filterGuestMealRows(guestMealRows, guestSearch, tierFilter),
    [guestMealRows, guestSearch, tierFilter]
  );

  const handleSaveMenu = async (values: LiveMenuFormValues) => {
    if (!eventId) throw new Error('Vui lòng chọn buổi lễ.');
    if (menuModalTarget) {
      await api(`/api/v1/menus/${menuModalTarget.id}`, {
        method: 'PATCH',
        body: jsonBody({
          ...values,
          version: menuModalTarget.version,
        }),
      });
      setNotice(`Đã cập nhật thực đơn "${values.name}".`);
    } else {
      const res = await api<{ data: MenuDto }>('/api/v1/menus', {
        method: 'POST',
        body: jsonBody({
          eventId,
          ...values,
        }),
      });
      if (res.data?.id) {
        setSelectedMenuId(res.data.id);
      }
      setNotice(`Đã tạo thực đơn "${values.name}".`);
    }
    await load();
  };

  const handleSaveDish = async (values: LiveMenuItemFormValues) => {
    if (!activeMenu || !eventId) throw new Error('Chưa chọn thực đơn.');
    if (dishModalTarget) {
      await api(`/api/v1/menus/${activeMenu.id}/items/${dishModalTarget.id}`, {
        method: 'PATCH',
        body: jsonBody(values),
      });
      setNotice(`Đã cập nhật món "${values.name}".`);
    } else {
      await api(`/api/v1/menus/${activeMenu.id}/items`, {
        method: 'POST',
        body: jsonBody({
          eventId,
          ...values,
        }),
      });
      setNotice(`Đã thêm món "${values.name}" vào thực đơn.`);
    }
    await load();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'menu') {
        await api(`/api/v1/menus/${deleteTarget.item.id}`, { method: 'DELETE' });
        setNotice(`Đã xóa thực đơn "${deleteTarget.item.name}".`);
      } else if (activeMenu) {
        await api(`/api/v1/menus/${activeMenu.id}/items/${deleteTarget.item.id}`, {
          method: 'DELETE',
        });
        setNotice(`Đã xóa món "${deleteTarget.item.name}".`);
      }
      setDeleteTarget(null);
      await load();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xóa mục đã chọn.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveGuestMeal = async (
    row: GuestMealRow,
    mealTier: MealTier,
    dietaryNotes?: string | null
  ) => {
    if (!eventId || !isOwner) return;
    setSavingGuestId(row.guestId);
    setError(null);
    try {
      await api('/api/v1/menus/selections', {
        method: 'POST',
        body: jsonBody({
          eventId,
          guestId: row.guestId,
          mealTier,
          dietaryNotes:
            dietaryNotes !== undefined ? dietaryNotes : row.selection?.dietaryNotes ?? null,
          allergyNotes: row.selection?.allergyNotes ?? null,
        }),
      });
      setNotice(`Đã lưu suất ăn cho khách ${row.guestName}.`);
      await load();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu chế độ ăn của khách.');
    } finally {
      setSavingGuestId(null);
    }
  };

  const handleConfirmLockSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMenu || !eventId) return;
    setLocking(true);
    setError(null);
    try {
      const res = await api<{ data: CateringSnapshotDto }>(`/api/v1/menus/${activeMenu.id}/lock`, {
        method: 'POST',
        body: jsonBody({
          eventId,
          bufferPercentage: bufferPct,
          notes: lockNotes.trim() || null,
        }),
      });
      setLockModalOpen(false);
      setLockNotes('');
      setNotice(
        `Đã chốt bản bàn giao v${res.data?.snapshotVersion ?? ''} với tổng ${res.data?.totalMeals ?? summary?.totalMeals ?? 0} suất ăn.`
      );
      setTab('snapshots');
      await load();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể chốt bản bàn giao suất ăn.');
    } finally {
      setLocking(false);
    }
  };

  if (activeEvents.length === 0) {
    return (
      <EmptyState
        type="no_data"
        title="Chưa có buổi lễ nào"
        description="Vui lòng thiết lập buổi lễ trong Cài đặt chung trước khi lên thực đơn và tính suất ăn."
        icon={<UtensilsCrossed className="w-7 h-7 text-accent" strokeWidth={1.4} />}
        action={{
          label: 'Đi tới Cài đặt chung',
          onClick: () => {
            window.location.assign('/settings');
          },
        }}
      />
    );
  }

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
                  <UtensilsCrossed className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Ẩm thực &amp; Suất ăn cưới
                </span>

                {activeEvents.length > 1 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 text-[11px] text-white/90">
                    <span className="text-white/65">Buổi lễ:</span>
                    <select
                      aria-label="Chọn buổi lễ cho thực đơn"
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
                Thực Đơn &amp; Quản Lý Suất Ăn
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Thiết kế các món khai vị đến tráng miệng, phân bổ suất ăn chay hoặc dị ứng cho từng khách và chốt số lượng bàn giao nhà hàng.
              </p>
            </div>

            {isOwner && (
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setMenuModalTarget(null)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Thêm thực đơn
                </button>
                <button
                  type="button"
                  disabled={!activeMenu || loading}
                  onClick={() => setLockModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-white/10 text-white border border-white/20 hover:bg-white/15 disabled:opacity-45 px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
                >
                  <Lock className="w-4 h-4 text-[#D4BF8F]" aria-hidden="true" />
                  Chốt suất bàn giao
                </button>
              </div>
            )}
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setTab('snapshots')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tổng suất ăn dự kiến</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && !summary ? '—' : `${stats.totalMeals} suất`}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/65 mt-0.5">
                <Users className="w-3 h-3" aria-hidden="true" />
                {stats.confirmedGuestsCount} khách RSVP (+{stats.bufferMeals} dự phòng)
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('courses')}
              className="text-left rounded-xl bg-white/10 border border-[#D4BF8F]/35 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Thực đơn đã thiết kế</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && menus.length === 0 ? '—' : `${stats.totalMenusCount} thực đơn`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                {stats.totalDishesCount} món · {stats.activeMenusCount} đang kích hoạt
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('guests')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Suất chay / Trẻ em / Riêng</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && !summary ? '—' : `${stats.specialDietaryMeals} suất`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                {summary?.vegetarianMeals ?? 0} chay · {summary?.childMeals ?? 0} trẻ · {summary?.specialMeals ?? 0} kiêng
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('snapshots')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Phiên bản chốt nhà hàng</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && snapshots.length === 0 && !summary
                  ? '—'
                  : stats.latestSnapshot
                  ? `Bản v${stats.latestSnapshot.snapshotVersion}`
                  : 'Chưa chốt'}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                {stats.missingMealSelectionCount > 0
                  ? `${stats.missingMealSelectionCount} khách chưa gán khẩu phần`
                  : 'Đã đồng bộ khẩu phần khách'}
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

      {/* Navigation Tabs + Buffer Control Strip */}
      <section className="surface-card p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Phân mục quản lý thực đơn"
        >
          {(
            [
              { id: 'courses', label: 'Thực đơn & Món ăn' },
              { id: 'guests', label: `Suất ăn từng khách (${guestMealRows.length})` },
              { id: 'snapshots', label: `Bản chốt nhà hàng (${snapshots.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#173C33] text-[#F6F3E9]'
                    : 'bg-page text-text-muted hover:text-text-main hover:bg-[#EFECE5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span className="whitespace-nowrap">Dự phòng bàn tiệc:</span>
          <div className="inline-flex items-center rounded-full bg-page border border-border-subtle p-0.5">
            {BUFFER_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setBufferPct(pct)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium tabular-nums transition-colors ${
                  bufferPct === pct
                    ? 'bg-[#173C33] text-[#EFE1BE]'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Loading Skeleton */}
      {loading && menus.length === 0 && (
        <div role="status" className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <span className="sr-only">Đang tải dữ liệu thực đơn...</span>
          {[1, 2].map((card) => (
            <div key={card} className="surface-card p-5 space-y-3">
              <div className="h-5 w-48 bg-border-subtle rounded" />
              <div className="h-4 w-full bg-border-subtle/60 rounded" />
              <div className="h-16 w-full bg-border-subtle/50 rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: MENUS & COURSES */}
      {!loading && tab === 'courses' && (
        <>
          {menus.length === 0 ? (
            <EmptyState
              type="no_data"
              title="Chưa có thực đơn nào cho buổi lễ này"
              description="Tạo thực đơn đầu tiên và thêm các món khai vị, món chính, tráng miệng để chuẩn bị bàn giao cho nhà hàng."
              icon={<ChefHat className="w-7 h-7 text-accent" strokeWidth={1.4} />}
              action={
                isOwner
                  ? { label: 'Tạo thực đơn đầu tiên', onClick: () => setMenuModalTarget(null) }
                  : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 items-start">
              {/* Left Rail: Menu Selector List */}
              <aside className="surface-card p-3 space-y-2">
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Danh sách thực đơn ({menus.length})
                  </span>
                </div>

                {menus.map((menu) => {
                  const selected = menu.id === activeMenu?.id;
                  const typeMeta = MEAL_TYPE_META[menu.mealType] ?? MEAL_TYPE_META.banquet;
                  const dishCount = itemsByMenu[menu.id]?.length ?? 0;

                  return (
                    <button
                      key={menu.id}
                      type="button"
                      onClick={() => setSelectedMenuId(menu.id)}
                      className={`w-full text-left rounded-xl p-3 border transition-colors space-y-1.5 ${
                        selected
                          ? 'bg-[#173C33]/5 border-[#173C33]/35 shadow-2xs'
                          : 'bg-surface border-border-subtle hover:bg-page/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-text-main leading-snug line-clamp-2">
                          {menu.name}
                        </p>
                        {menu.isActive && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success-bg text-success px-2 py-0.5 text-[10px] font-semibold shrink-0">
                            <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                            Chính
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-text-muted">
                        <span>{typeMeta.label}</span>
                        <span className="tabular-nums font-medium">{dishCount} món</span>
                      </div>
                    </button>
                  );
                })}
              </aside>

              {/* Right Content: Selected Menu Details & Dishes */}
              {activeMenu && (
                <section className="surface-card p-4 sm:p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-border-subtle">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          size="sm"
                          variant={MEAL_TYPE_META[activeMenu.mealType].badgeVariant}
                          text={MEAL_TYPE_META[activeMenu.mealType].label}
                        />
                        {activeMenu.isActive ? (
                          <StatusBadge size="sm" variant="success" text="Đang áp dụng" />
                        ) : (
                          <StatusBadge size="sm" variant="neutral" text="Phương án phụ" />
                        )}
                      </div>
                      <h2 className="font-serif text-xl sm:text-2xl font-medium text-text-main leading-snug">
                        {activeMenu.name}
                      </h2>
                      {activeMenu.description && (
                        <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
                          {activeMenu.description}
                        </p>
                      )}
                    </div>

                    {isOwner && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDishModalTarget(null)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] text-xs font-medium transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          Thêm món ăn
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuModalTarget(activeMenu)}
                          aria-label={`Sửa thực đơn ${activeMenu.name}`}
                          className="inline-flex items-center gap-1 h-9 px-3 rounded-control border border-border-control bg-surface hover:bg-page text-xs font-medium text-text-main transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'menu', item: activeMenu })}
                          aria-label={`Xóa thực đơn ${activeMenu.name}`}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  {activeMenuItems.length === 0 ? (
                    <EmptyState
                      type="no_data"
                      title="Thực đơn này chưa có món ăn nào"
                      description="Thêm các món khai vị, món chính, tráng miệng và đồ uống để hoàn thiện bảng thực đơn."
                      icon={<Sparkles className="w-6 h-6 text-accent" strokeWidth={1.4} />}
                      action={
                        isOwner
                          ? { label: 'Thêm món đầu tiên', onClick: () => setDishModalTarget(null) }
                          : undefined
                      }
                    />
                  ) : (
                    <div className="space-y-4">
                      {courseGroups.map((group) => {
                        const courseMeta = COURSE_TYPE_META[group.courseType];
                        return (
                          <div key={group.courseType} className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${courseMeta.accentClass}`}
                              >
                                {group.label} ({group.items.length})
                              </span>
                              <div className="h-px flex-1 bg-border-subtle/70" />
                            </div>

                            <div className="divide-y divide-border-subtle/70 rounded-xl border border-border-subtle bg-page/40 overflow-hidden">
                              {group.items.map((item) => (
                                <article
                                  key={item.id}
                                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-surface hover:bg-page/40 transition-colors"
                                >
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-page border border-border-subtle text-[11px] font-semibold text-text-muted tabular-nums shrink-0">
                                        {item.courseOrder}
                                      </span>
                                      <h3 className="text-sm font-medium text-text-main">
                                        {item.name}
                                      </h3>
                                      {(item.dietaryFlags ?? []).map((flag) => {
                                        const label =
                                          DIETARY_FLAG_OPTIONS.find((opt) => opt.value === flag)
                                            ?.label ?? flag;
                                        return (
                                          <span
                                            key={flag}
                                            className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FAF6EC] border border-[#E6D7B6] text-[10px] font-medium text-[#8A6D3B]"
                                          >
                                            {label}
                                          </span>
                                        );
                                      })}
                                    </div>

                                    {(item.allergens || item.notes) && (
                                      <div className="pl-8 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted">
                                        {item.allergens && (
                                          <span className="text-warning font-medium">
                                            Dị ứng: {item.allergens}
                                          </span>
                                        )}
                                        {item.notes && <span>Ghi chú: {item.notes}</span>}
                                      </div>
                                    )}
                                  </div>

                                  {isOwner && (
                                    <div className="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setDishModalTarget(item)}
                                        aria-label={`Sửa món ${item.name}`}
                                        className="h-8 px-2.5 rounded-control border border-border-control bg-surface hover:bg-page text-xs text-text-main transition-colors"
                                      >
                                        Sửa
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeleteTarget({ type: 'dish', item })}
                                        aria-label={`Xóa món ${item.name}`}
                                        className="h-8 w-8 inline-flex items-center justify-center rounded-control border border-danger/20 text-danger hover:bg-danger-bg/60 transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      </button>
                                    </div>
                                  )}
                                </article>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </>
      )}

      {/* TAB 2: GUEST MEAL SELECTIONS */}
      {!loading && tab === 'guests' && (
        <section className="space-y-4">
          <div className="surface-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Tìm khách đặt suất ăn"
                placeholder="Tìm theo tên khách, ghi chú ăn chay hoặc dị ứng..."
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
                className="w-full h-10 pl-10 pr-8 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
              />
              {guestSearch && (
                <button
                  type="button"
                  onClick={() => setGuestSearch('')}
                  aria-label="Xóa từ khóa tìm khách"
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
                  { value: 'standard', label: 'Tiêu chuẩn' },
                  { value: 'vegetarian', label: 'Ăn chay' },
                  { value: 'child', label: 'Trẻ em' },
                  { value: 'special', label: 'Ăn kiêng' },
                  { value: 'unselected', label: 'Chưa chọn' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => setTierFilter(pill.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                    tierFilter === pill.value
                      ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                      : 'bg-surface text-text-muted border-border-subtle hover:text-text-main'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {filteredGuestRows.length === 0 ? (
            <EmptyState
              type={guestMealRows.length > 0 ? 'no_filter_match' : 'no_data'}
              title={
                guestMealRows.length > 0
                  ? 'Không có khách mời khớp bộ lọc khẩu phần'
                  : 'Chưa có khách xác nhận cần suất ăn'
              }
              description={
                guestMealRows.length > 0
                  ? 'Thử xóa từ khóa hoặc chuyển nhóm khẩu phần để xem lại.'
                  : 'Khi khách mời xác nhận tham dự (RSVP) có nhu cầu dùng tiệc, danh sách phân bổ suất ăn sẽ tự động hiện tại đây.'
              }
              icon={<Users className="w-7 h-7 text-accent" strokeWidth={1.4} />}
            />
          ) : (
            <div className="surface-card divide-y divide-border-subtle overflow-hidden">
              {filteredGuestRows.map((row) => {
                const currentTier = row.selection?.mealTier ?? 'standard';
                const tierMeta = MEAL_TIER_META[currentTier];
                const noteDraft =
                  draftNotes[row.guestId] !== undefined
                    ? draftNotes[row.guestId]
                    : row.selection?.dietaryNotes ?? '';

                return (
                  <div
                    key={row.guestId}
                    className="px-4 py-3.5 grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_180px_minmax(0,1.2fr)] items-start lg:items-center gap-3 hover:bg-page/40 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-text-main truncate">
                          {row.guestName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-page border border-border-subtle text-[11px] text-text-muted">
                          {row.sideLabel}
                        </span>
                        {!row.selection && (
                          <span className="px-2 py-0.5 rounded-full bg-warning-bg text-warning text-[10px] font-medium">
                            Mặc định theo hồ sơ
                          </span>
                        )}
                      </div>
                      {row.selection?.allergyNotes && (
                        <p className="text-xs text-warning">Dị ứng: {row.selection.allergyNotes}</p>
                      )}
                    </div>

                    <div>
                      {isOwner ? (
                        <select
                          aria-label={`Khẩu phần của ${row.guestName}`}
                          disabled={savingGuestId === row.guestId}
                          value={currentTier}
                          onChange={(e) =>
                            void handleSaveGuestMeal(row, e.target.value as MealTier)
                          }
                          className="w-full h-9 px-2.5 text-xs bg-surface border border-border-control rounded-control text-text-main focus:outline-none focus:border-primary"
                        >
                          {(Object.keys(MEAL_TIER_META) as MealTier[]).map((tier) => (
                            <option key={tier} value={tier}>
                              {MEAL_TIER_META[tier].label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-medium ${tierMeta.pillClass}`}
                        >
                          {tierMeta.label}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {isOwner ? (
                        <>
                          <input
                            type="text"
                            aria-label={`Ghi chú ăn uống của ${row.guestName}`}
                            placeholder="Ghi chú riêng cho bếp..."
                            value={noteDraft}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({
                                ...prev,
                                [row.guestId]: e.target.value,
                              }))
                            }
                            className="flex-1 h-9 px-3 text-xs bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                          />
                          {draftNotes[row.guestId] !== undefined &&
                            draftNotes[row.guestId] !== (row.selection?.dietaryNotes ?? '') && (
                              <button
                                type="button"
                                disabled={savingGuestId === row.guestId}
                                onClick={() =>
                                  void handleSaveGuestMeal(
                                    row,
                                    currentTier,
                                    draftNotes[row.guestId].trim() || null
                                  )
                                }
                                className="h-9 px-3 rounded-control bg-[#173C33] text-white text-xs font-medium hover:bg-[#1E4C41] shrink-0"
                              >
                                Lưu
                              </button>
                            )}
                        </>
                      ) : (
                        <span className="text-xs text-text-muted">
                          {row.selection?.dietaryNotes || 'Không có ghi chú thêm'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: SNAPSHOT LOCKING & SUMMARY */}
      {!loading && tab === 'snapshots' && (
        <section className="space-y-4">
          <div className="surface-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-medium text-text-main">
                  Bảng tổng hợp suất ăn hiện tại
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  Tự động tính từ danh sách khách xác nhận tham dự (RSVP) cộng tỷ lệ dự phòng {bufferPct}%.
                </p>
              </div>
              {isOwner && (
                <button
                  type="button"
                  disabled={!activeMenu}
                  onClick={() => setLockModalOpen(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-control bg-[#173C33] text-[#EFE1BE] hover:bg-[#1E4C41] disabled:opacity-45 text-xs font-semibold transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Chốt bản bàn giao mới
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Người lớn tiêu chuẩn', value: summary?.adultMeals ?? 0 },
                { label: 'Suất trẻ em', value: summary?.childMeals ?? 0 },
                { label: 'Suất ăn chay', value: summary?.vegetarianMeals ?? 0 },
                { label: 'Ăn kiêng / Đặc biệt', value: summary?.specialMeals ?? 0 },
                { label: `Dự phòng (${bufferPct}%)`, value: summary?.bufferMeals ?? 0 },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-page border border-border-subtle px-3.5 py-3"
                >
                  <span className="text-[11px] text-text-muted block">{stat.label}</span>
                  <span className="text-lg font-semibold text-text-main tabular-nums block mt-0.5">
                    {stat.value} suất
                  </span>
                </div>
              ))}
            </div>
          </div>

          {snapshots.length === 0 ? (
            <EmptyState
              type="no_data"
              title="Chưa có phiên bản chốt nào với nhà hàng"
              description="Khi số lượng khách mời đã ổn định, hãy nhấn Chốt suất bàn giao để lưu lại mốc số liệu làm phụ lục với nhà hàng."
              icon={<Lock className="w-7 h-7 text-accent" strokeWidth={1.4} />}
              action={
                isOwner && activeMenu
                  ? { label: 'Chốt bản đầu tiên', onClick: () => setLockModalOpen(true) }
                  : undefined
              }
            />
          ) : (
            <div className="surface-card divide-y divide-border-subtle overflow-hidden">
              {snapshots.map((snap) => (
                <article
                  key={snap.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#173C33] text-[#EFE1BE] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        Phiên bản v{snap.snapshotVersion}
                      </span>
                      <span className="text-xs font-semibold text-text-main tabular-nums">
                        Tổng {snap.totalMeals} suất
                      </span>
                      <span className="text-xs text-text-muted">
                        ({snap.adultMeals} lớn · {snap.childMeals} trẻ · {snap.vegetarianMeals} chay ·{' '}
                        {snap.specialMeals} đặc biệt · +{snap.bufferMeals} dự phòng)
                      </span>
                    </div>
                    {snap.notes && <p className="text-xs text-text-muted">{snap.notes}</p>}
                  </div>

                  <span className="text-xs text-text-muted tabular-nums shrink-0">
                    {formatSnapshotTimestamp(snap.lockedAt || snap.createdAt)}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      {isOwner && (
        <>
          <LiveMenuModal
            isOpen={menuModalTarget !== undefined}
            editingMenu={menuModalTarget ?? null}
            onClose={() => setMenuModalTarget(undefined)}
            onSubmit={handleSaveMenu}
          />

          <LiveMenuItemModal
            isOpen={dishModalTarget !== undefined}
            editingItem={dishModalTarget ?? null}
            defaultCourseOrder={activeMenuItems.length + 1}
            onClose={() => setDishModalTarget(undefined)}
            onSubmit={handleSaveDish}
          />

          <Dialog
            isOpen={lockModalOpen}
            onClose={() => setLockModalOpen(false)}
            title="Chốt & lưu bản bàn giao nhà hàng"
            maxWidth="md"
          >
            <form onSubmit={(e) => void handleConfirmLockSnapshot(e)} className="space-y-4">
              <div className="rounded-xl bg-[#FAF6EC] border border-[#E5D7B8] p-3.5 text-xs text-[#6B5329] space-y-1.5">
                <p className="font-semibold">
                  Thực đơn áp dụng: {activeMenu?.name || 'Chưa chọn'}
                </p>
                <p>
                  Tổng bàn giao dự kiến:{' '}
                  <strong className="tabular-nums">{summary?.totalMeals ?? 0} suất</strong> (gồm{' '}
                  {summary?.adultMeals ?? 0} lớn, {summary?.childMeals ?? 0} trẻ em,{' '}
                  {summary?.vegetarianMeals ?? 0} chay, {summary?.specialMeals ?? 0} đặc biệt và +
                  {summary?.bufferMeals ?? 0} suất dự phòng {bufferPct}%).
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="lock-notes-input" className="block text-xs font-medium text-text-main">
                  Ghi chú bàn giao cho nhà hàng / bếp
                </label>
                <textarea
                  id="lock-notes-input"
                  rows={3}
                  value={lockNotes}
                  onChange={(e) => setLockNotes(e.target.value)}
                  placeholder="Ví dụ: Đã đối chiếu nhà hàng đợt cuối trước lễ 7 ngày..."
                  className="w-full p-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setLockModalOpen(false)}
                  disabled={locking}
                  className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={locking}
                  className="h-10 px-4 rounded-control bg-[#173C33] text-[#EFE1BE] hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
                >
                  {locking ? 'Đang chốt...' : 'Xác nhận chốt bản giao'}
                </button>
              </div>
            </form>
          </Dialog>

          <ConfirmDialog
            isOpen={deleteTarget !== null}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={() => void handleConfirmDelete()}
            title={
              deleteTarget?.type === 'menu' ? 'Xóa thực đơn này?' : 'Xóa món ăn khỏi thực đơn?'
            }
            description={
              deleteTarget?.type === 'menu'
                ? `Bạn có chắc muốn xóa thực đơn "${deleteTarget.item.name}" cùng toàn bộ món bên trong?`
                : `Bạn có chắc muốn gỡ món "${deleteTarget?.item.name ?? ''}" khỏi thực đơn?`
            }
            confirmLabel="Xóa bỏ"
            variant="danger"
            isLoading={deleting}
          />
        </>
      )}
    </div>
  );
}
