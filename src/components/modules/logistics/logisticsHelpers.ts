import type {
  AccommodationDto,
  RoomAssignmentDto,
  TransportTripDto,
  TripPassengerDto,
  VehicleType,
} from '@/schemas/logistics';
import { removeVietnameseDiacritics } from '@/lib/utils';

export const VEHICLE_TYPE_META: Record<
  VehicleType,
  { label: string; badgeVariant: 'warning' | 'info' | 'neutral' }
> = {
  shuttle_bus: { label: 'Xe khách (Shuttle)', badgeVariant: 'warning' },
  van: { label: 'Xe du lịch (Van)', badgeVariant: 'info' },
  car: { label: 'Xe con (4–7 chỗ)', badgeVariant: 'neutral' },
};

/**
 * Format an ISO timestamp in Ho Chi Minh timezone for HTML datetime-local input (YYYY-MM-DDTHH:mm).
 */
export function toVietnamDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const sv = date.toLocaleString('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return sv.replace(' ', 'T');
}

/**
 * Convert HTML datetime-local value (YYYY-MM-DDTHH:mm) into ISO 8601 string with +07:00 offset.
 */
export function fromVietnamDateTimeInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00+07:00`;
  }
  return trimmed;
}

/**
 * Format an ISO timestamp deterministically in Ho Chi Minh timezone as DD/MM/YYYY · HH:mm.
 */
export function formatVietnamDateTime(iso: string | null | undefined): string {
  const input = toVietnamDateTimeInput(iso);
  if (!input) return '';
  const [datePart, timePart] = input.split('T');
  if (!datePart) return '';
  const [y, m, d] = datePart.split('-');
  if (!y || !m || !d) return '';
  return timePart ? `${d}/${m}/${y} · ${timePart}` : `${d}/${m}/${y}`;
}

/**
 * Format YYYY-MM-DD into DD/MM/YYYY.
 */
export function formatShortYmdDate(ymd: string | null | undefined): string {
  if (!ymd) return '';
  const [y, m, d] = ymd.slice(0, 10).split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

/**
 * Compute aggregate room and shuttle occupancy KPIs.
 */
export function computeLogisticsSummary(
  accommodations: AccommodationDto[],
  roomsByAcc: Record<string, RoomAssignmentDto[]>,
  trips: TransportTripDto[],
  passengersByTrip: Record<string, TripPassengerDto[]>
) {
  const totalLocations = accommodations.length;
  const totalRooms = accommodations.reduce((sum, item) => sum + item.totalRooms, 0);
  const assignedRoomsCount = accommodations.reduce(
    (sum, item) => sum + (roomsByAcc[item.id]?.length ?? 0),
    0
  );
  const totalTrips = trips.length;
  const totalSeats = trips.reduce((sum, trip) => sum + trip.capacity, 0);
  const assignedPassengersCount = trips.reduce(
    (sum, trip) => sum + (passengersByTrip[trip.id]?.length ?? 0),
    0
  );

  return {
    totalLocations,
    totalRooms,
    assignedRoomsCount,
    totalTrips,
    totalSeats,
    assignedPassengersCount,
  };
}

/**
 * Filter accommodations by Vietnamese diacritic-insensitive query across hotel, address, room numbers, and guest names.
 */
export function filterAccommodations(
  accommodations: AccommodationDto[],
  roomsByAcc: Record<string, RoomAssignmentDto[]>,
  guestNameMap: Map<string, string>,
  search: string
): AccommodationDto[] {
  const norm = removeVietnameseDiacritics(search.trim());
  if (!norm) return accommodations;

  return accommodations.filter((acc) => {
    const rooms = roomsByAcc[acc.id] ?? [];
    const roomTokens = rooms
      .map((r) => `${r.roomNumber} ${guestNameMap.get(r.guestId) ?? ''}`)
      .join(' ');
    const target = removeVietnameseDiacritics(
      `${acc.name} ${acc.locationAddress ?? ''} ${roomTokens}`
    );
    return target.includes(norm);
  });
}

/**
 * Filter transport trips by diacritic-insensitive query across route, pickup locations, and passenger names.
 */
export function filterTransportTrips(
  trips: TransportTripDto[],
  passengersByTrip: Record<string, TripPassengerDto[]>,
  guestNameMap: Map<string, string>,
  search: string
): TransportTripDto[] {
  const norm = removeVietnameseDiacritics(search.trim());
  if (!norm) return trips;

  return trips.filter((trip) => {
    const passengers = passengersByTrip[trip.id] ?? [];
    const passengerTokens = passengers
      .map((p) => `${p.pickupPoint ?? ''} ${guestNameMap.get(p.guestId) ?? ''}`)
      .join(' ');
    const target = removeVietnameseDiacritics(
      `${trip.name} ${trip.departureLocation ?? ''} ${trip.arrivalLocation ?? ''} ${passengerTokens}`
    );
    return target.includes(norm);
  });
}
