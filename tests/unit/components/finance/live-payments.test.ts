import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import { EventScopeProvider } from '@/context/EventScopeContext';
import {
  LivePaymentsWorkspace,
  computePaymentsSummary,
  filterPayments,
  formatPaymentTimestamp,
  type BudgetPayment,
} from '@/components/modules/finance';

const h = React.createElement;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';

describe('LivePaymentsWorkspace helpers and luxury UI', () => {
  const samplePayments: BudgetPayment[] = [
    {
      id: 'p1',
      costItemId: 'c1',
      costItemName: 'Đặt cọc sảnh tiệc White Palace',
      paymentType: 'outflow',
      amount: '50000000',
      transactionTime: '2026-11-28T03:30:00.000Z',
      paymentMethod: 'bank_transfer',
      isVoided: false,
      version: 1,
    },
    {
      id: 'p2',
      costItemId: 'c1',
      costItemName: 'Đặt cọc sảnh tiệc White Palace',
      paymentType: 'refund',
      amount: '5000000',
      transactionTime: '2026-11-29T04:15:00.000Z',
      paymentMethod: 'bank_transfer',
      isVoided: false,
      version: 1,
    },
    {
      id: 'p3',
      costItemId: 'c2',
      costItemName: 'Thuê xe hoa',
      paymentType: 'outflow',
      amount: '3000000',
      transactionTime: '2026-11-30T08:00:00.000Z',
      paymentMethod: 'cash',
      isVoided: true,
      voidedReason: 'Nhập trùng',
      version: 1,
    },
  ];

  it('computes net paid excluding voided rows and formats VN timestamp consistently', () => {
    const summary = computePaymentsSummary(samplePayments);
    expect(summary).toEqual({
      totalOutflow: 50000000n,
      totalRefund: 5000000n,
      netPaid: 45000000n,
      outflowCount: 1,
      refundCount: 1,
      voidedCount: 1,
    });

    expect(formatPaymentTimestamp('2026-11-28T03:30:00.000Z')).toBe('28/11/2026 · 10:30');
  });

  it('filters ledger entries by search text, type, and method', () => {
    expect(
      filterPayments(samplePayments, {
        search: 'white palace',
        typeFilter: 'refund',
        methodFilter: 'bank_transfer',
      }).map((p) => p.id)
    ).toEqual(['p2']);

    expect(
      filterPayments(samplePayments, {
        search: 'nhap trung',
        typeFilter: 'voided',
        methodFilter: 'all',
      }).map((p) => p.id)
    ).toEqual(['p3']);
  });

  it('renders LivePaymentsWorkspace Forest Emerald hero for owner and denies family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'owner' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Tiệc Cưới Chính', isRepresentative: true }] },
          h(LivePaymentsWorkspace)
        )
      )
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Thanh Toán &amp; Chi Tiêu');
    expect(ownerHtml).toContain('data-testid="net-paid"');
    expect(ownerHtml).toContain('Ghi nhận chi tiền');

    const familyHtml = renderToStaticMarkup(
      h(
        RoleProvider,
        { initialRole: 'family_view' },
        h(
          EventScopeProvider,
          { initialEvents: [{ id: EVENT_ID, name: 'Tiệc Cưới Chính', isRepresentative: true }] },
          h(LivePaymentsWorkspace)
        )
      )
    );

    expect(familyHtml).toContain('Sổ thanh toán thuộc quyền riêng tư');
    expect(familyHtml).not.toContain('Ghi nhận chi tiền');
  });
});
