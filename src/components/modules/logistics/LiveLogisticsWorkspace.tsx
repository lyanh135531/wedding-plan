'use client';

import * as React from 'react';
import {
  BedDouble,
  Bus,
  CalendarClock,
  Edit3,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useEventScope } from '@/context/EventScopeContext';
import { allPages, api, jsonBody } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import type { GuestFamilyDto, GuestOwnerDto } from '@/schemas/guests';
import type {
  AccommodationDto,
  RoomAssignmentDto,
  TransportTripDto,
  TripPassengerDto,
} from '@/schemas/logistics';
import {
  LiveAccommodationModal,
  type LiveAccommodationFormValues,
} from './LiveAccommodationModal';
import { LiveRoomAssignModal, type LiveRoomAssignValues } from './LiveRoomAssignModal';
import { LiveTransportModal, type LiveTransportFormValues } from './LiveTransportModal';
import { LivePassengerModal, type LivePassengerAssignValues } from './LivePassengerModal';
import {
  VEHICLE_TYPE_META,
  computeLogisticsSummary,
  filterAccommodations,
  filterTransportTrips,
  formatShortYmdDate,
  formatVietnamDateTime,
} from './logisticsHelpers';

type LogisticsTab = 'accommodations' | 'transport';

type DeleteTarget =
  | { type: 'accommodation'; item: AccommodationDto }
  | { type: 'room'; accId: string; assignment: RoomAssignmentDto; guestName: string }
  | { type: 'trip'; item: TransportTripDto }
  | { type: 'passenger'; tripId: string; guestId: string; guestName: string };

/**
 * Editorial wedding accommodation rooming and shuttle transport coordination workspace.
 */
export function LiveLogisticsWorkspace() {
  const { isOwner } = useRole();
  const { currentScope, availableEvents, setScope } = useEventScope();

  const activeEvents = availableEvents;
  const eventId = activeEvents.some((ev) => ev.id === currentScope)
    ? currentScope
    : activeEvents[0]?.id || '';
  const activeEvent = activeEvents.find((ev) => ev.id === eventId) ?? null;

  const [tab, setTab] = React.useState<LogisticsTab>('accommodations');
  const [search, setSearch] = React.useState('');

  const [accommodations, setAccommodations] = React.useState<AccommodationDto[]>([]);
  const [roomsByAcc, setRoomsByAcc] = React.useState<Record<string, RoomAssignmentDto[]>>({});
  const [trips, setTrips] = React.useState<TransportTripDto[]>([]);
  const [passengersByTrip, setPassengersByTrip] = React.useState<
    Record<string, TripPassengerDto[]>
  >({});
  const [guests, setGuests] = React.useState<(GuestOwnerDto | GuestFamilyDto)[]>([]);

  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();

  const [accModalTarget, setAccModalTarget] = React.useState<
    AccommodationDto | null | undefined
  >(undefined);
  const [roomModalAcc, setRoomModalAcc] = React.useState<AccommodationDto | null>(null);
  const [tripModalTarget, setTripModalTarget] = React.useState<
    TransportTripDto | null | undefined
  >(undefined);
  const [passengerModalTrip, setPassengerModalTrip] = React.useState<TransportTripDto | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    const request = ++generation.current;
    const scopeKey = eventId || 'none';
    setError(null);
    beginLoad(scopeKey);
    try {
      if (!eventId) {
        setAccommodations([]);
        setRoomsByAcc({});
        setTrips([]);
        setPassengersByTrip({});
        setGuests([]);
        markLoaded(scopeKey);
        return;
      }

      const [accRes, tripsRes, guestList] = await Promise.all([
        api<{ data: AccommodationDto[] }>(`/api/v1/accommodations?eventId=${eventId}`),
        api<{ data: TransportTripDto[] }>(`/api/v1/transport?eventId=${eventId}`),
        allPages<GuestOwnerDto | GuestFamilyDto>('/api/v1/guests'),
      ]);

      if (request !== generation.current) return;

      const accList = accRes.data ?? [];
      const tripList = tripsRes.data ?? [];

      const [roomEntries, passengerEntries] = await Promise.all([
        Promise.all(
          accList.map(async (acc) => {
            try {
              const res = await api<{ data: RoomAssignmentDto[] }>(
                `/api/v1/accommodations/${acc.id}/rooms`
              );
              return [acc.id, res.data ?? []] as const;
            } catch {
              return [acc.id, [] as RoomAssignmentDto[]] as const;
            }
          })
        ),
        Promise.all(
          tripList.map(async (trip) => {
            try {
              const res = await api<{ data: TripPassengerDto[] }>(
                `/api/v1/transport/${trip.id}/passengers`
              );
              return [trip.id, res.data ?? []] as const;
            } catch {
              return [trip.id, [] as TripPassengerDto[]] as const;
            }
          })
        ),
      ]);

      if (request !== generation.current) return;

      const nextRooms: Record<string, RoomAssignmentDto[]> = {};
      for (const [id, list] of roomEntries) nextRooms[id] = list;

      const nextPassengers: Record<string, TripPassengerDto[]> = {};
      for (const [id, list] of passengerEntries) nextPassengers[id] = list;

      setAccommodations(accList);
      setRoomsByAcc(nextRooms);
      setTrips(tripList);
      setPassengersByTrip(nextPassengers);
      setGuests(guestList);
      markLoaded(scopeKey);
    } catch (failure) {
      if (request === generation.current) {
        setError((failure as Error).message || 'Không thể tải dữ liệu lưu trú và phương tiện.');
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

  const guestNameMap = React.useMemo(
    () => new Map(guests.map((g) => [g.id, g.display_name])),
    [guests]
  );

  const summary = React.useMemo(
    () => computeLogisticsSummary(accommodations, roomsByAcc, trips, passengersByTrip),
    [accommodations, roomsByAcc, trips, passengersByTrip]
  );

  const filteredAccommodations = React.useMemo(
    () => filterAccommodations(accommodations, roomsByAcc, guestNameMap, search),
    [accommodations, roomsByAcc, guestNameMap, search]
  );

  const filteredTrips = React.useMemo(
    () => filterTransportTrips(trips, passengersByTrip, guestNameMap, search),
    [trips, passengersByTrip, guestNameMap, search]
  );

  const handleSaveAccommodation = async (values: LiveAccommodationFormValues) => {
    if (!eventId) throw new Error('Vui lòng chọn buổi lễ.');
    if (accModalTarget) {
      await api(`/api/v1/accommodations/${accModalTarget.id}`, {
        method: 'PATCH',
        body: jsonBody({ ...values, version: accModalTarget.version }),
      });
      setNotice(`Đã cập nhật nơi lưu trú "${values.name}".`);
    } else {
      await api('/api/v1/accommodations', {
        method: 'POST',
        body: jsonBody({ eventId, ...values }),
      });
      setNotice(`Đã thêm nơi lưu trú "${values.name}".`);
      setTab('accommodations');
    }
    await load();
  };

  const handleAssignRoom = async (values: LiveRoomAssignValues) => {
    if (!roomModalAcc || !eventId) throw new Error('Chưa chọn nơi lưu trú.');
    await api(`/api/v1/accommodations/${roomModalAcc.id}/rooms`, {
      method: 'POST',
      body: jsonBody({ eventId, ...values }),
    });
    const guestLabel = guestNameMap.get(values.guestId) || 'khách mời';
    setNotice(`Đã xếp phòng ${values.roomNumber} cho ${guestLabel}.`);
    await load();
  };

  const handleSaveTrip = async (values: LiveTransportFormValues) => {
    if (!eventId) throw new Error('Vui lòng chọn buổi lễ.');
    if (tripModalTarget) {
      await api(`/api/v1/transport/${tripModalTarget.id}`, {
        method: 'PATCH',
        body: jsonBody({ ...values, version: tripModalTarget.version }),
      });
      setNotice(`Đã cập nhật chuyến xe "${values.name}".`);
    } else {
      await api('/api/v1/transport', {
        method: 'POST',
        body: jsonBody({ eventId, ...values }),
      });
      setNotice(`Đã thêm chuyến xe "${values.name}".`);
      setTab('transport');
    }
    await load();
  };

  const handleAssignPassenger = async (values: LivePassengerAssignValues) => {
    if (!passengerModalTrip || !eventId) throw new Error('Chưa chọn chuyến xe.');
    await api(`/api/v1/transport/${passengerModalTrip.id}/passengers`, {
      method: 'POST',
      body: jsonBody({ eventId, ...values }),
    });
    const guestLabel = guestNameMap.get(values.guestId) || 'khách mời';
    setNotice(`Đã xếp ${guestLabel} lên chuyến "${passengerModalTrip.name}".`);
    await load();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'accommodation') {
        await api(`/api/v1/accommodations/${deleteTarget.item.id}`, { method: 'DELETE' });
        setNotice(`Đã xóa nơi lưu trú "${deleteTarget.item.name}".`);
      } else if (deleteTarget.type === 'room') {
        await api(
          `/api/v1/accommodations/${deleteTarget.accId}/rooms/${deleteTarget.assignment.id}`,
          { method: 'DELETE' }
        );
        setNotice(`Đã hủy xếp phòng ${deleteTarget.assignment.roomNumber} (${deleteTarget.guestName}).`);
      } else if (deleteTarget.type === 'trip') {
        await api(`/api/v1/transport/${deleteTarget.item.id}`, { method: 'DELETE' });
        setNotice(`Đã xóa chuyến xe "${deleteTarget.item.name}".`);
      } else {
        await api(
          `/api/v1/transport/${deleteTarget.tripId}/passengers/${deleteTarget.guestId}`,
          { method: 'DELETE' }
        );
        setNotice(`Đã gỡ ${deleteTarget.guestName} khỏi chuyến xe.`);
      }
      setDeleteTarget(null);
      await load();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể thực hiện thao tác xóa.');
    } finally {
      setDeleting(false);
    }
  };

  if (activeEvents.length === 0) {
    return (
      <EmptyState
        type="no_data"
        title="Chưa có buổi lễ nào"
        description="Vui lòng thiết lập buổi lễ trong Cài đặt chung trước khi sắp xếp lưu trú và xe đưa đón."
        icon={<Bus className="w-7 h-7 text-accent" strokeWidth={1.4} />}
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
                  <Bus className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Điều phối Lưu trú &amp; Đưa đón
                </span>

                {activeEvents.length > 1 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 text-[11px] text-white/90">
                    <span className="text-white/65">Buổi lễ:</span>
                    <select
                      aria-label="Chọn buổi lễ cho lưu trú và xe"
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
                Lưu Trú &amp; Phương Tiện Đưa Đón
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Quản lý phòng nghỉ khách sạn cho người thân ở xa và lịch trình xe đón tiễn theo từng điểm tập kết.
              </p>
            </div>

            {isOwner && (
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    tab === 'accommodations'
                      ? setAccModalTarget(null)
                      : setTripModalTarget(null)
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {tab === 'accommodations' ? 'Thêm nơi lưu trú' : 'Thêm chuyến xe'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    tab === 'accommodations'
                      ? setTripModalTarget(null)
                      : setAccModalTarget(null)
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-white/10 text-white border border-white/20 hover:bg-white/15 disabled:opacity-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {tab === 'accommodations' ? 'Thêm chuyến xe' : 'Thêm nơi lưu trú'}
                </button>
              </div>
            )}
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setTab('accommodations')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Điểm lưu trú</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && accommodations.length === 0
                  ? '—'
                  : `${summary.totalLocations} địa điểm`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Tổng {summary.totalRooms} phòng đã giữ
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('accommodations')}
              className="text-left rounded-xl bg-white/10 border border-[#D4BF8F]/35 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Phòng đã xếp khách</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && accommodations.length === 0
                  ? '—'
                  : `${summary.assignedRoomsCount} phòng`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Còn {Math.max(summary.totalRooms - summary.assignedRoomsCount, 0)} phòng dự phòng
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('transport')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Chuyến xe điều phối</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && trips.length === 0 ? '—' : `${summary.totalTrips} chuyến`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Tổng sức chứa {summary.totalSeats} chỗ ngồi
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('transport')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Khách đã lên danh sách xe</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && trips.length === 0
                  ? '—'
                  : `${summary.assignedPassengersCount} khách`}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/65 mt-0.5">
                <Users className="w-3 h-3" aria-hidden="true" />
                Còn {Math.max(summary.totalSeats - summary.assignedPassengersCount, 0)} chỗ trống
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

      {/* Navigation Tabs + Unified Search Bar */}
      <section className="surface-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Phân mục lưu trú và phương tiện"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'accommodations'}
            onClick={() => setTab('accommodations')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'accommodations'
                ? 'bg-[#173C33] text-[#F6F3E9]'
                : 'bg-page text-text-muted hover:text-text-main hover:bg-[#EFECE5]'
            }`}
          >
            <BedDouble className="w-3.5 h-3.5" aria-hidden="true" />
            Lưu trú &amp; Xếp phòng ({accommodations.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'transport'}
            onClick={() => setTab('transport')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'transport'
                ? 'bg-[#173C33] text-[#F6F3E9]'
                : 'bg-page text-text-muted hover:text-text-main hover:bg-[#EFECE5]'
            }`}
          >
            <Bus className="w-3.5 h-3.5" aria-hidden="true" />
            Xe đưa đón ({trips.length})
          </button>
        </div>

        <div className="relative w-full lg:w-80">
          <Search
            className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tìm nơi lưu trú, chuyến xe hoặc tên khách"
            placeholder="Tìm khách sạn, chuyến xe, số phòng, tên khách..."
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
      </section>

      {/* Loading Skeleton */}
      {loading && accommodations.length === 0 && trips.length === 0 && (
        <div role="status" className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <span className="sr-only">Đang tải dữ liệu lưu trú và phương tiện...</span>
          {[1, 2].map((card) => (
            <div key={card} className="surface-card p-5 space-y-3">
              <div className="h-5 w-48 bg-border-subtle rounded" />
              <div className="h-4 w-full bg-border-subtle/60 rounded" />
              <div className="h-20 w-full bg-border-subtle/50 rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: ACCOMMODATIONS & ROOM ASSIGNMENTS */}
      {!loading && tab === 'accommodations' && (
        <>
          {filteredAccommodations.length === 0 ? (
            <EmptyState
              type={accommodations.length > 0 ? 'no_filter_match' : 'no_data'}
              title={
                accommodations.length > 0
                  ? 'Không tìm thấy nơi lưu trú phù hợp'
                  : 'Chưa có địa điểm lưu trú nào'
              }
              description={
                accommodations.length > 0
                  ? 'Thử xóa từ khóa tìm kiếm để xem lại toàn bộ danh sách khách sạn và phòng đã xếp.'
                  : 'Thêm khách sạn hoặc nhà khách để sắp xếp phòng nghỉ cho họ hàng và bạn bè ở xa.'
              }
              icon={<BedDouble className="w-7 h-7 text-accent" strokeWidth={1.4} />}
              action={
                accommodations.length > 0
                  ? { label: 'Xóa bộ lọc', onClick: () => setSearch('') }
                  : isOwner
                  ? { label: 'Thêm nơi lưu trú đầu tiên', onClick: () => setAccModalTarget(null) }
                  : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              {filteredAccommodations.map((acc) => {
                const rooms = roomsByAcc[acc.id] ?? [];
                const occupancyPct = Math.min(
                  Math.round((rooms.length / Math.max(acc.totalRooms, 1)) * 100),
                  100
                );

                return (
                  <article key={acc.id} className="surface-card p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            size="sm"
                            variant={rooms.length >= acc.totalRooms ? 'warning' : 'success'}
                            text={`${rooms.length}/${acc.totalRooms} phòng đã xếp`}
                          />
                        </div>
                        <h2 className="font-serif text-lg sm:text-xl font-medium text-text-main leading-snug">
                          {acc.name}
                        </h2>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                          {acc.locationAddress && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                              {acc.locationAddress}
                            </span>
                          )}
                          {isOwner && acc.contactPhone && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Phone className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                              {acc.contactPhone}
                            </span>
                          )}
                        </div>
                        {isOwner && acc.notes && (
                          <p className="text-xs text-text-muted pt-0.5">{acc.notes}</p>
                        )}
                      </div>

                      {isOwner && (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRoomModalAcc(acc)}
                            className="inline-flex items-center gap-1 h-9 px-3 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] text-xs font-medium transition-colors"
                          >
                            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            Xếp phòng
                          </button>
                          <button
                            type="button"
                            onClick={() => setAccModalTarget(acc)}
                            aria-label={`Sửa nơi lưu trú ${acc.name}`}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-control border border-border-control bg-surface hover:bg-page text-text-main transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ type: 'accommodation', item: acc })}
                            aria-label={`Xóa nơi lưu trú ${acc.name}`}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Hairline Occupancy Progress */}
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-page overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#173C33] to-[#BFA16E] transition-all"
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Assigned Rooms List */}
                    {rooms.length === 0 ? (
                      <div className="rounded-xl bg-page/70 border border-dashed border-border-subtle px-4 py-3 text-xs text-text-muted">
                        Chưa có khách được xếp phòng tại đây.
                      </div>
                    ) : (
                      <div className="divide-y divide-border-subtle/70 rounded-xl border border-border-subtle overflow-hidden bg-page/30">
                        {rooms.map((room) => {
                          const guestName = guestNameMap.get(room.guestId) || 'Khách mời';
                          return (
                            <div
                              key={room.id}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-surface hover:bg-page/40 transition-colors"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#173C33]/10 text-[#173C33] text-[11px] font-semibold">
                                    {room.roomNumber}
                                  </span>
                                  <span className="text-sm font-medium text-text-main truncate">
                                    {guestName}
                                  </span>
                                </div>
                                {(room.checkInDate || room.checkOutDate || (isOwner && room.notes)) && (
                                  <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-text-muted">
                                    {(room.checkInDate || room.checkOutDate) && (
                                      <span>
                                        {formatShortYmdDate(room.checkInDate) || '—'} →{' '}
                                        {formatShortYmdDate(room.checkOutDate) || '—'}
                                      </span>
                                    )}
                                    {isOwner && room.notes && <span>{room.notes}</span>}
                                  </div>
                                )}
                              </div>

                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: 'room',
                                      accId: acc.id,
                                      assignment: room,
                                      guestName,
                                    })
                                  }
                                  aria-label={`Hủy phòng ${room.roomNumber} của ${guestName}`}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-control text-text-muted hover:text-danger hover:bg-danger-bg/60 transition-colors shrink-0"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: TRANSPORT TRIPS & PASSENGERS */}
      {!loading && tab === 'transport' && (
        <>
          {filteredTrips.length === 0 ? (
            <EmptyState
              type={trips.length > 0 ? 'no_filter_match' : 'no_data'}
              title={
                trips.length > 0
                  ? 'Không tìm thấy chuyến xe phù hợp'
                  : 'Chưa có chuyến xe đưa đón nào'
              }
              description={
                trips.length > 0
                  ? 'Thử xóa từ khóa tìm kiếm để xem toàn bộ lịch trình xe đưa đón.'
                  : 'Lên lịch xe đưa đón hai họ và khách mời để hành trình di chuyển đúng giờ.'
              }
              icon={<Bus className="w-7 h-7 text-accent" strokeWidth={1.4} />}
              action={
                trips.length > 0
                  ? { label: 'Xóa bộ lọc', onClick: () => setSearch('') }
                  : isOwner
                  ? { label: 'Thêm chuyến xe đầu tiên', onClick: () => setTripModalTarget(null) }
                  : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              {filteredTrips.map((trip) => {
                const passengers = passengersByTrip[trip.id] ?? [];
                const vehicleMeta = VEHICLE_TYPE_META[trip.vehicleType] ?? VEHICLE_TYPE_META.shuttle_bus;
                const fillPct = Math.min(
                  Math.round((passengers.length / Math.max(trip.capacity, 1)) * 100),
                  100
                );

                return (
                  <article key={trip.id} className="surface-card p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            size="sm"
                            variant={vehicleMeta.badgeVariant}
                            text={vehicleMeta.label}
                          />
                          <StatusBadge
                            size="sm"
                            variant={passengers.length >= trip.capacity ? 'warning' : 'success'}
                            text={`${passengers.length}/${trip.capacity} chỗ`}
                          />
                        </div>

                        <h2 className="font-serif text-lg sm:text-xl font-medium text-text-main leading-snug">
                          {trip.name}
                        </h2>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                          {trip.departureTime && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <CalendarClock className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                              {formatVietnamDateTime(trip.departureTime)}
                            </span>
                          )}
                          {(trip.departureLocation || trip.arrivalLocation) && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                              {trip.departureLocation || 'Điểm đón'} →{' '}
                              {trip.arrivalLocation || 'Điểm đến'}
                            </span>
                          )}
                        </div>

                        {isOwner && (trip.driverContact || trip.notes) && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-text-muted">
                            {trip.driverContact && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                                {trip.driverContact}
                              </span>
                            )}
                            {trip.notes && <span>{trip.notes}</span>}
                          </div>
                        )}
                      </div>

                      {isOwner && (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={passengers.length >= trip.capacity}
                            onClick={() => setPassengerModalTrip(trip)}
                            className="inline-flex items-center gap-1 h-9 px-3 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-45 text-xs font-medium transition-colors"
                          >
                            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            Xếp khách
                          </button>
                          <button
                            type="button"
                            onClick={() => setTripModalTarget(trip)}
                            aria-label={`Sửa chuyến xe ${trip.name}`}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-control border border-border-control bg-surface hover:bg-page text-text-main transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ type: 'trip', item: trip })}
                            aria-label={`Xóa chuyến xe ${trip.name}`}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-page overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#173C33] to-[#BFA16E] transition-all"
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>

                    {passengers.length === 0 ? (
                      <div className="rounded-xl bg-page/70 border border-dashed border-border-subtle px-4 py-3 text-xs text-text-muted">
                        Chưa có hành khách nào được gán lên chuyến xe này.
                      </div>
                    ) : (
                      <div className="divide-y divide-border-subtle/70 rounded-xl border border-border-subtle overflow-hidden bg-page/30">
                        {passengers.map((pax) => {
                          const guestName = guestNameMap.get(pax.guestId) || 'Khách mời';
                          return (
                            <div
                              key={pax.id}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-surface hover:bg-page/40 transition-colors"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <span className="text-sm font-medium text-text-main block truncate">
                                  {guestName}
                                </span>
                                {(pax.pickupPoint || (isOwner && pax.notes)) && (
                                  <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-text-muted">
                                    {pax.pickupPoint && <span>Đón tại: {pax.pickupPoint}</span>}
                                    {isOwner && pax.notes && <span>{pax.notes}</span>}
                                  </div>
                                )}
                              </div>

                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: 'passenger',
                                      tripId: trip.id,
                                      guestId: pax.guestId,
                                      guestName,
                                    })
                                  }
                                  aria-label={`Gỡ ${guestName} khỏi chuyến xe`}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-control text-text-muted hover:text-danger hover:bg-danger-bg/60 transition-colors shrink-0"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Owner Modals */}
      {isOwner && (
        <>
          <LiveAccommodationModal
            isOpen={accModalTarget !== undefined}
            editing={accModalTarget ?? null}
            onClose={() => setAccModalTarget(undefined)}
            onSubmit={handleSaveAccommodation}
          />

          <LiveRoomAssignModal
            isOpen={roomModalAcc !== null}
            accommodation={roomModalAcc}
            guests={guests}
            onClose={() => setRoomModalAcc(null)}
            onSubmit={handleAssignRoom}
          />

          <LiveTransportModal
            isOpen={tripModalTarget !== undefined}
            editing={tripModalTarget ?? null}
            onClose={() => setTripModalTarget(undefined)}
            onSubmit={handleSaveTrip}
          />

          <LivePassengerModal
            isOpen={passengerModalTrip !== null}
            trip={passengerModalTrip}
            guests={guests}
            assignedGuestIds={
              passengerModalTrip
                ? (passengersByTrip[passengerModalTrip.id] ?? []).map((p) => p.guestId)
                : []
            }
            onClose={() => setPassengerModalTrip(null)}
            onSubmit={handleAssignPassenger}
          />

          <ConfirmDialog
            isOpen={deleteTarget !== null}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={() => void handleConfirmDelete()}
            title={
              deleteTarget?.type === 'accommodation'
                ? 'Xóa địa điểm lưu trú?'
                : deleteTarget?.type === 'room'
                ? 'Hủy xếp phòng này?'
                : deleteTarget?.type === 'trip'
                ? 'Xóa chuyến xe đưa đón?'
                : 'Gỡ hành khách khỏi xe?'
            }
            description={
              deleteTarget?.type === 'accommodation'
                ? `Bạn có chắc muốn xóa "${deleteTarget.item.name}" và các phân bổ phòng bên trong?`
                : deleteTarget?.type === 'room'
                ? `Hủy phòng ${deleteTarget.assignment.roomNumber} của khách ${deleteTarget.guestName}?`
                : deleteTarget?.type === 'trip'
                ? `Xóa chuyến xe "${deleteTarget.item.name}" cùng danh sách hành khách?`
                : `Gỡ khách ${deleteTarget?.guestName ?? ''} khỏi chuyến xe này?`
            }
            confirmLabel="Xác nhận xóa"
            variant="danger"
            isLoading={deleting}
          />
        </>
      )}
    </div>
  );
}
