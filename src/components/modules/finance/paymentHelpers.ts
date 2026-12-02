import { removeVietnameseDiacritics } from '@/lib/utils';
import type { BudgetPayment } from './budgetHelpers';

export type PaymentTypeFilter = 'all' | 'outflow' | 'refund' | 'voided';
export type PaymentMethodFilter = 'all' | 'bank_transfer' | 'cash' | 'other';

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  bank_transfer: 'Chuyển khoản',
  cash: 'Tiền mặt',
  other: 'Khác',
};

/**
 * Format an ISO transaction timestamp deterministically in Ho Chi Minh timezone as DD/MM/YYYY · HH:mm.
 */
export function formatPaymentTimestamp(iso: string | null | undefined): string {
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
  const [datePart, timePart] = sv.split(' ');
  if (!datePart) return '';
  const [y, m, d] = datePart.split('-');
  if (!y || !m || !d) return '';
  return timePart ? `${d}/${m}/${y} · ${timePart}` : `${d}/${m}/${y}`;
}

export interface PaymentsSummary {
  totalOutflow: bigint;
  totalRefund: bigint;
  netPaid: bigint;
  outflowCount: number;
  refundCount: number;
  voidedCount: number;
}

/**
 * Compute aggregate cash outflow, refunds, and net paid totals using exact BigInt math.
 */
export function computePaymentsSummary(payments: BudgetPayment[]): PaymentsSummary {
  let totalOutflow = 0n;
  let totalRefund = 0n;
  let outflowCount = 0;
  let refundCount = 0;
  let voidedCount = 0;

  for (const p of payments) {
    if (p.isVoided) {
      voidedCount++;
      continue;
    }
    const amt = BigInt(p.amount || '0');
    if (p.paymentType === 'refund') {
      totalRefund += amt;
      refundCount++;
    } else {
      totalOutflow += amt;
      outflowCount++;
    }
  }

  return {
    totalOutflow,
    totalRefund,
    netPaid: totalOutflow - totalRefund,
    outflowCount,
    refundCount,
    voidedCount,
  };
}

/**
 * Filter payment ledger rows diacritic-insensitively by cost name, reason, type, and method.
 */
export function filterPayments(
  payments: BudgetPayment[],
  filters: {
    search: string;
    typeFilter: PaymentTypeFilter;
    methodFilter: PaymentMethodFilter;
  }
): BudgetPayment[] {
  const norm = removeVietnameseDiacritics(filters.search.trim());

  return payments.filter((p) => {
    if (filters.typeFilter === 'voided') {
      if (!p.isVoided) return false;
    } else if (filters.typeFilter === 'outflow') {
      if (p.isVoided || p.paymentType !== 'outflow') return false;
    } else if (filters.typeFilter === 'refund') {
      if (p.isVoided || p.paymentType !== 'refund') return false;
    }

    if (filters.methodFilter !== 'all' && p.paymentMethod !== filters.methodFilter) {
      return false;
    }

    if (norm) {
      const methodLabel = PAYMENT_METHOD_LABELS[p.paymentMethod] || p.paymentMethod;
      const haystack = removeVietnameseDiacritics(
        `${p.costItemName || ''} ${p.voidedReason || ''} ${methodLabel}`
      );
      if (!haystack.includes(norm)) return false;
    }

    return true;
  });
}
