import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  LiveLogisticsWorkspace,
  computeLogisticsSummary,
  filterAccommodations,
  filterTransportTrips,
  formatShortYmdDate,
  formatVietnamDateTime,
  fromVietnamDateTimeInput,
  toVietnamDateTimeInput,
} from '@/components/modules/logistics';
import type {
  AccommodationDto,
  RoomAssignmentDto,
  TransportTripDto,
  TripPassengerDto,
} from '@/schemas/logistics';

const h = React.createElement;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ACC_ID = '22222222-2222-4222-8222-222222222222';
const TRIP_ID = '33333333-3333-4333-8333-333333333333';
const TS = '2026-12-01T01:30:00.000Z';

describe('LiveLogisticsWorkspace helpers and luxury UI', () => {
  const sampleAcc: AccommodationDto[] = [
    {
      id: ACC_ID,
      eventId: EVENT_ID,
      name: 'Khách sạn Grand Plaza',
      locationAddress: '117 Trần Duy Hưng',
      checkInTime: null,
      checkOutTime: null,
      totalRooms: 8,
      contactPhone: '0901234567',
      notes: null,
      version: 1,
      createdAt: TS,
      updatedAt: TS,
    },
  ];

  const sampleRooms: Record<string, RoomAssignmentDto[]> = {
    [ACC_ID]: [
      {
        id: '44444444-4444-4444-8444-444444444441',
        accommodationId: ACC_ID,
        eventId: EVENT_ID,
        roomNumber: 'P.305',
        guestId: 'g1',
        checkInDate: '2026-12-10',
        checkOutDate: '2026-12-12',
        notes: null,
        version: 1,
        createdAt: TS,
        updatedAt: TS,
      },
    ],
  };

  const sampleTrips: TransportTripDto[] = [
    {
      id: TRIP_ID,
      eventId: EVENT_ID,
      name: 'Xe đón đoàn Nội Bài',
      vehicleType: 'shuttle_bus',
      departureTime: TS,
      departureLocation: 'Sảnh T1 Nội Bài',
      arrivalLocation: 'Khách sạn Grand Plaza',
      capacity: 16,
      driverContact: 'Anh Hùng',
      notes: null,
      version: 1,
      createdAt: TS,
      updatedAt: TS,
    },
  ];

  const samplePassengers: Record<string, TripPassengerDto[]> = {
    [TRIP_ID]: [
      {
        id: '55555555-5555-4555-8555-555555555551',
        tripId: TRIP_ID,
        eventId: EVENT_ID,
        guestId: 'g1',
        pickupPoint: 'Cổng số 2',
        notes: null,
        version: 1,
        createdAt: TS,
        updatedAt: TS,
      },
    ],
  };

  const guestMap = new Map([['g1', 'Bác Thành']]);

  it('computes logistics summary and filters accommodations & trips diacritic-insensitively', () => {
    const summary = computeLogisticsSummary(sampleAcc, sampleRooms, sampleTrips, samplePassengers);
    expect(summary).toEqual({
      totalLocations: 1,
      totalRooms: 8,
      assignedRoomsCount: 1,
      totalTrips: 1,
      totalSeats: 16,
      assignedPassengersCount: 1,
    });

    expect(filterAccommodations(sampleAcc, sampleRooms, guestMap, 'bac thanh')).toHaveLength(1);
    expect(filterAccommodations(sampleAcc, sampleRooms, guestMap, 'khong co')).toHaveLength(0);
    expect(filterTransportTrips(sampleTrips, samplePassengers, guestMap, 'noi bai')).toHaveLength(1);
    expect(formatShortYmdDate('2026-12-10')).toBe('10/12/2026');
    expect(formatVietnamDateTime('2026-12-10T08:30:00+07:00')).toBe('10/12/2026 · 08:30');
    expect(toVietnamDateTimeInput('2026-12-10T08:30:00+07:00')).toBe('2026-12-10T08:30');
    expect(fromVietnamDateTimeInput('2026-12-10T08:30')).toBe('2026-12-10T08:30:00+07:00');
  });

  it('renders LiveLogisticsWorkspace hero for owner and hides write actions in family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'owner' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Lễ Thành Hôn', isRepresentative: true }] },
          h(LiveLogisticsWorkspace)
        )
      )
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Lưu Trú &amp; Phương Tiện Đưa Đón');
    expect(ownerHtml).toContain('Lễ Thành Hôn');
    expect(ownerHtml).toContain('Thêm nơi lưu trú');
    expect(ownerHtml).toContain('Thêm chuyến xe');

    const familyHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'family_view' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Lễ Thành Hôn', isRepresentative: true }] },
          h(LiveLogisticsWorkspace)
        )
      )
    );

    expect(familyHtml).toContain('Lưu Trú &amp; Phương Tiện Đưa Đón');
    expect(familyHtml).not.toContain('Thêm nơi lưu trú');
    expect(familyHtml).not.toContain('Thêm chuyến xe');
  });
});
