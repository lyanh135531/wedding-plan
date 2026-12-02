import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import {
  LiveFundWorkspace,
  computeFundingBreakdown,
  filterFundingEntries,
  type FundingEntryRecord,
} from '@/components/modules/finance';

const h = React.createElement;

describe('LiveFundWorkspace helpers and luxury UI', () => {
  const sampleEntries: FundingEntryRecord[] = [
    {
      id: 'f1',
      contributorName: 'Bố mẹ chú rể',
      entryType: 'cash_fund',
      amount: '100000000',
      contributionDate: '2026-11-25T02:00:00.000Z',
      notes: 'Hỗ trợ tiền tiệc',
      isVoided: false,
    },
    {
      id: 'f2',
      contributorName: 'Bố mẹ cô dâu',
      entryType: 'pledged_unreceived',
      amount: '50000000',
      contributionDate: '2026-11-26T04:00:00.000Z',
      isVoided: false,
    },
    {
      id: 'f3',
      contributorName: 'Chú Ba',
      entryType: 'direct_vendor_payment',
      amount: '20000000',
      contributionDate: '2026-11-27T05:00:00.000Z',
      isVoided: false,
    },
    {
      id: 'f4',
      contributorName: 'Khoản hủy mẫu',
      entryType: 'cash_fund',
      amount: '10000000',
      contributionDate: '2026-11-27T06:00:00.000Z',
      isVoided: true,
      voidedReason: 'Ghi nhầm',
    },
  ];

  it('computes exact BigInt breakdown by entry type excluding voided entries', () => {
    const breakdown = computeFundingBreakdown(sampleEntries);
    expect(breakdown).toEqual({
      receivedCashFund: 100000000n,
      pledgedTotal: 50000000n,
      directVendorTotal: 20000000n,
      activeCount: 3,
      voidedCount: 1,
    });
  });

  it('filters funding entries diacritic-insensitively by contributor, note, and type', () => {
    expect(
      filterFundingEntries(sampleEntries, { search: 'chu re', typeFilter: 'cash_fund' }).map(
        (e) => e.id
      )
    ).toEqual(['f1']);

    expect(
      filterFundingEntries(sampleEntries, { search: 'ghi nham', typeFilter: 'voided' }).map(
        (e) => e.id
      )
    ).toEqual(['f4']);
  });

  it('renders LiveFundWorkspace Forest Emerald hero for owner and denies family_view', () => {
    const ownerHtml = renderToStaticMarkup(
      h(RoleProvider, { initialRole: 'owner' }, h(LiveFundWorkspace))
    );

    expect(ownerHtml).toContain('bg-[#173C33]');
    expect(ownerHtml).toContain('Sổ Quỹ &amp; Nguồn Tiền');
    expect(ownerHtml).toContain('Mốc mở sổ quỹ');
    expect(ownerHtml).toContain('Ghi nhận nguồn tiền');

    const familyHtml = renderToStaticMarkup(
      h(RoleProvider, { initialRole: 'family_view' }, h(LiveFundWorkspace))
    );

    expect(familyHtml).toContain('Sổ quỹ thuộc quyền riêng tư');
    expect(familyHtml).not.toContain('Ghi nhận nguồn tiền');
  });
});
