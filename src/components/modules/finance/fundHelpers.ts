import { removeVietnameseDiacritics } from '@/lib/utils';

export type FundingEntryType = 'cash_fund' | 'pledged_unreceived' | 'direct_vendor_payment';
export type FundingFilterType = 'all' | FundingEntryType | 'voided';

export interface FundSettingsRecord {
  initialBalance: string;
  openingAsOf: string | null;
  fundScopeConfirmed: boolean;
  version: number;
  notes: string | null;
}

export interface CashLedgerOverview {
  isConfigured: boolean;
  availableCash: string | null;
  initialBalance?: string | null;
  openingAsOf?: string | null;
  disbursedPostOpening: string;
  directThirdPartyDisbursements: string;
  postOpeningGiftReceipts?: string;
  postOpeningGiftReturns?: string;
}

export interface FundingEntryRecord {
  id: string;
  contributorName: string | null;
  entryType: FundingEntryType;
  amount: string;
  contributionDate: string;
  linkedCostItemId?: string | null;
  notes?: string | null;
  isVoided: boolean;
  voidedReason?: string | null;
  version?: number;
}

export const FUNDING_TYPE_META: Record<
  FundingEntryType,
  { label: string; badgeVariant: 'success' | 'warning' | 'info'; description: string }
> = {
  cash_fund: {
    label: 'Đã nhận vào quỹ',
    badgeVariant: 'success',
    description: 'Tiền mặt / chuyển khoản nhập thẳng vào quỹ cưới',
  },
  pledged_unreceived: {
    label: 'Cam kết chưa nhận',
    badgeVariant: 'warning',
    description: 'Khoản người thân hẹn hỗ trợ, chưa về quỹ thực tế',
  },
  direct_vendor_payment: {
    label: 'Trả trực tiếp NCC',
    badgeVariant: 'info',
    description: 'Người thân trả hộ thẳng cho nhà cung cấp',
  },
};

export interface FundingBreakdown {
  receivedCashFund: bigint;
  pledgedTotal: bigint;
  directVendorTotal: bigint;
  activeCount: number;
  voidedCount: number;
}

/**
 * Aggregate cash fund inflows, unreceived pledges, and direct third-party payments with BigInt accuracy.
 */
export function computeFundingBreakdown(entries: FundingEntryRecord[]): FundingBreakdown {
  let receivedCashFund = 0n;
  let pledgedTotal = 0n;
  let directVendorTotal = 0n;
  let activeCount = 0;
  let voidedCount = 0;

  for (const item of entries) {
    if (item.isVoided) {
      voidedCount++;
      continue;
    }
    activeCount++;
    const amt = BigInt(item.amount || '0');
    if (item.entryType === 'cash_fund') {
      receivedCashFund += amt;
    } else if (item.entryType === 'pledged_unreceived') {
      pledgedTotal += amt;
    } else if (item.entryType === 'direct_vendor_payment') {
      directVendorTotal += amt;
    }
  }

  return {
    receivedCashFund,
    pledgedTotal,
    directVendorTotal,
    activeCount,
    voidedCount,
  };
}

/**
 * Filter funding entries by diacritic-insensitive query and entry classification.
 */
export function filterFundingEntries(
  entries: FundingEntryRecord[],
  filters: {
    search: string;
    typeFilter: FundingFilterType;
  }
): FundingEntryRecord[] {
  const norm = removeVietnameseDiacritics(filters.search.trim());

  return entries.filter((entry) => {
    if (filters.typeFilter === 'voided') {
      if (!entry.isVoided) return false;
    } else if (filters.typeFilter !== 'all') {
      if (entry.isVoided || entry.entryType !== filters.typeFilter) return false;
    }

    if (norm) {
      const typeLabel = FUNDING_TYPE_META[entry.entryType]?.label ?? '';
      const haystack = removeVietnameseDiacritics(
        `${entry.contributorName || ''} ${entry.notes || ''} ${entry.voidedReason || ''} ${typeLabel}`
      );
      if (!haystack.includes(norm)) return false;
    }

    return true;
  });
}
