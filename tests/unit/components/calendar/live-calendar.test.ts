import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  type AppointmentDto,
  type CalendarFeedItem,
  computeCalendarSummary,
  formatAppointmentRange,
  fromVnDatetimeLocal,
  groupCalendarFeedByDate,
  toVnDatetimeLocal,
} from '@/components/modules/calendar/calendarHelpers';
import { LiveCalendarView } from '@/components/modules/calendar/LiveCalendarView';

describe('Live Calendar Helpers & Streamlined View', () => {
  it('converts Vietnam datetime-local strings accurately and formats appointment ranges', () => {
    const iso = '2026-12-10T03:00:00.000Z'; // 10:00 ICT
    expect(toVnDatetimeLocal(iso)).toBe('2026-12-10T10:00');
    expect(fromVnDatetimeLocal('2026-12-10T10:00')).toBe(iso);

    const range = formatAppointmentRange(iso, '2026-12-10T04:30:00.000Z');
    expect(range.dateLabel).toContain('10/12/2026');
    expect(range.timeRange).toBe('10:00 – 11:30');
  });

  it('computes summary stats and groups feed items chronologically by Vietnam day', () => {
    const now = new Date('2026-12-02T03:00:00.000Z'); // 10:00 ICT on 2026-12-02

    const feed: CalendarFeedItem[] = [
      {
        id: 'task-1',
        itemType: 'task',
        title: 'Việc: Chốt danh sách khách',
        dateTime: '2026-12-03T04:00:00.000Z',
        dateString: '2026-12-03',
      },
      {
        id: 'appt-1',
        itemType: 'appointment',
        title: 'Hẹn: Thử váy cưới',
        dateTime: '2026-12-02T07:00:00.000Z',
        dateString: '2026-12-02',
        location: 'Studio Bridal',
      },
      {
        id: 'pay-1',
        itemType: 'payment_schedule',
        title: 'Chi: Đặt cọc lần 2',
        dateTime: '2026-12-05T12:00:00.000Z',
        dateString: '2026-12-05',
      },
    ];

    const appointments: AppointmentDto[] = [
      {
        id: 'a-1',
        title: 'Thử váy cưới',
        startTime: '2026-12-02T07:00:00.000Z',
        endTime: '2026-12-02T08:00:00.000Z',
        eventId: null,
        location: 'Studio Bridal',
        attendees: 'Cô dâu',
        notes: null,
        version: 1,
      },
    ];

    expect(computeCalendarSummary(feed, appointments)).toEqual({
      totalFeedItems: 3,
      appointmentCount: 1,
      taskCount: 1,
      paymentScheduleCount: 1,
      eventCount: 0,
    });

    const grouped = groupCalendarFeedByDate(
      feed,
      { typeFilter: 'all', search: '' },
      now
    );
    expect(grouped).toHaveLength(3);
    expect(grouped[0].heading).toContain('Hôm nay');
    expect(grouped[0].isToday).toBe(true);
    expect(grouped[1].heading).toContain('Ngày mai');

    const studioOnly = groupCalendarFeedByDate(
      feed,
      { typeFilter: 'all', search: 'studio' },
      now
    );
    expect(studioOnly).toHaveLength(1);
    expect(studioOnly[0].items[0].id).toBe('appt-1');
  });

  it('renders LiveCalendarView hero and loading state cleanly', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        RoleProvider,
        { initialRole: 'owner' },
        React.createElement(
          EventScopeProvider,
          { initialEvents: [] },
          React.createElement(LiveCalendarView)
        )
      )
    );

    expect(html).toContain('Lịch Hẹn &amp; Ngày Quan Trọng');
    expect(html).toContain('Thêm lịch hẹn');
    expect(html).toContain('Tải lịch .ics');
    expect(html).not.toContain('Chia sẻ với người nhà');
  });
});
