import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  computeTaskSummary,
  filterAndSortTasks,
  formatTaskDueLabel,
  parseLiveTask,
} from '@/components/modules/tasks/taskHelpers';
import { LiveTasksManager } from '@/components/modules/tasks/LiveTasksManager';

describe('Live Tasks Helpers & Streamlined Workspace', () => {
  it('normalizes both camelCase and snake_case task payloads', () => {
    const task = parseLiveTask({
      id: 't-1',
      title: 'Đặt nhẫn cưới',
      category: 'Nghi lễ',
      eventId: 'ev-1',
      supportContacts: ['Anh A', 'Chị B'],
      priority: 'urgent',
      status: 'in_progress',
      deadlineType: 'fixed_date',
      fixedDate: '2026-12-10',
      computed_due_date: '2026-12-10T16:59:59.000Z',
      is_waiting_official_date: false,
      is_overdue: false,
      version: 2,
    });

    expect(task.eventId).toBe('ev-1');
    expect(task.supportContacts).toEqual(['Anh A', 'Chị B']);
    expect(task.priority).toBe('urgent');
    expect(task.version).toBe(2);
  });

  it('formats Vietnam due dates and urgent/overdue badges cleanly', () => {
    const now = new Date('2026-12-02T03:00:00.000Z'); // 10:00 ICT 2026-12-02

    const waiting = parseLiveTask({
      id: 't-wait',
      title: 'Chờ ngày',
      status: 'not_started',
      is_waiting_official_date: true,
    });
    expect(formatTaskDueLabel(waiting, now)).toEqual({
      label: 'Chờ chốt ngày buổi lễ',
      tone: 'muted',
    });

    const overdue = parseLiveTask({
      id: 't-late',
      title: 'Việc trễ',
      status: 'in_progress',
      computed_due_date: '2026-11-30T10:00:00.000Z',
    });
    expect(formatTaskDueLabel(overdue, now).tone).toBe('danger');
    expect(formatTaskDueLabel(overdue, now).label).toContain('Quá hạn 2 ngày');

    const today = parseLiveTask({
      id: 't-today',
      title: 'Việc hôm nay',
      status: 'not_started',
      computed_due_date: '2026-12-02T05:00:00.000Z',
    });
    expect(formatTaskDueLabel(today, now)).toEqual({ label: 'Hôm nay', tone: 'warning' });
  });

  it('computes progress summary, filters by status/priority/search and orders urgent first', () => {
    const now = new Date('2026-12-02T03:00:00.000Z');
    const tasks = [
      parseLiveTask({
        id: 't-done',
        title: 'Đã chốt nhà hàng',
        status: 'completed',
        priority: 'high',
        eventId: 'ev-1',
        computed_due_date: '2026-12-05T05:00:00.000Z',
      }),
      parseLiveTask({
        id: 't-urgent',
        title: 'Gửi thiệp mời VIP',
        status: 'in_progress',
        priority: 'urgent',
        eventId: 'ev-1',
        computed_due_date: '2026-11-29T05:00:00.000Z',
      }),
      parseLiveTask({
        id: 't-blocked',
        title: 'Thử váy cưới',
        status: 'blocked',
        priority: 'normal',
        eventId: null,
        computed_due_date: '2026-12-10T05:00:00.000Z',
      }),
    ];

    const summary = computeTaskSummary(tasks, now);
    expect(summary).toEqual({
      total: 3,
      completed: 1,
      inProgress: 1,
      blocked: 1,
      overdue: 1,
      completionPercent: 33,
    });

    const filtered = filterAndSortTasks(
      tasks,
      {
        scope: 'all',
        statusFilter: 'all',
        priorityFilter: 'all',
        search: 'thiep',
      },
      now
    );
    expect(filtered.map((t) => t.id)).toEqual(['t-urgent']);

    const sortedAll = filterAndSortTasks(
      tasks,
      { scope: 'all', statusFilter: 'all', priorityFilter: 'all', search: '' },
      now
    );
    expect(sortedAll.map((t) => t.id)).toEqual(['t-urgent', 't-blocked', 't-done']);
  });

  it('renders LiveTasksManager hero header and loading skeleton cleanly', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        RoleProvider,
        { initialRole: 'owner' },
        React.createElement(
          EventScopeProvider,
          {
            initialEvents: [{ id: 'ev-1', name: 'Tiệc Cưới Chính', isRepresentative: true }],
          },
          React.createElement(LiveTasksManager)
        )
      )
    );

    expect(html).toContain('Danh Sách Công Việc');
    expect(html).toContain('Thêm công việc');
    expect(html).toContain('Đang tải công việc...');
    expect(html).not.toContain('Chia sẻ công việc này với người nhà');
  });
});
