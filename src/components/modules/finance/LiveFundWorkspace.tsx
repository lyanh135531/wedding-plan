'use client';

import * as React from 'react';
import {
  Ban,
  CheckCircle2,
  Landmark,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { allPages, api, jsonBody } from '@/lib/api/request';
import { formatVND } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { CurrencyInput } from '@/components/ui/currency-input';
import { ModalDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { Switch } from '@/components/ui/switch';
import { PermissionDeniedView } from '@/components/layout/PermissionDeniedView';
import { useLoadState } from '@/components/common/useLoadState';
import { useSaveAction } from '@/components/common/useSaveAction';
import { type BudgetCost, localVietnamDateTime } from './budgetHelpers';
import { formatPaymentTimestamp } from './paymentHelpers';
import {
  FUNDING_TYPE_META,
  type CashLedgerOverview,
  type FundSettingsRecord,
  type FundingEntryRecord,
  type FundingEntryType,
  type FundingFilterType,
  computeFundingBreakdown,
  filterFundingEntries,
} from './fundHelpers';

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return localVietnamDateTime(date);
}

/**
 * Editorial wedding cash ledger, opening anchor configuration, and family contribution tracker.
 */
export function LiveFundWorkspace() {
  const { isOwner } = useRole();

  const [ledger, setLedger] = React.useState<CashLedgerOverview | null>(null);
  const [settings, setSettings] = React.useState<FundSettingsRecord | null>(null);
  const [entries, setEntries] = React.useState<FundingEntryRecord[]>([]);
  const [costs, setCosts] = React.useState<BudgetCost[]>([]);

  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<FundingFilterType>('all');

  const [anchorOpen, setAnchorOpen] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);
  const [voidTarget, setVoidTarget] = React.useState<FundingEntryRecord | null>(null);

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    const request = ++generation.current;
    beginLoad('fund');
    setError(null);
    try {
      const [settingsRes, overviewRes, entriesRes, costList] = await Promise.all([
        api<{ data: FundSettingsRecord | null }>('/api/v1/finance/fund-settings'),
        api<{ data: { cashLedger: CashLedgerOverview } }>('/api/v1/finance/overview'),
        api<{ data: FundingEntryRecord[] }>('/api/v1/finance/funding-entries'),
        allPages<BudgetCost>('/api/v1/finance/costs'),
      ]);

      if (request !== generation.current) return;
      setSettings(settingsRes.data);
      setLedger(overviewRes.data.cashLedger);
      setEntries(entriesRes.data ?? []);
      setCosts(costList);
      markLoaded('fund');
    } catch (failure) {
      if (request === generation.current) {
        setError((failure as Error).message || 'Không thể tải dữ liệu sổ quỹ.');
        finishLoad();
      }
    }
  }, [beginLoad, markLoaded, finishLoad]);

  React.useEffect(() => {
    if (isOwner) {
      void load();
    }
    return () => {
      generation.current++;
    };
  }, [load, isOwner]);

  const breakdown = React.useMemo(() => computeFundingBreakdown(entries), [entries]);
  const shownEntries = React.useMemo(
    () => filterFundingEntries(entries, { search, typeFilter }),
    [entries, search, typeFilter]
  );

  if (!isOwner) {
    return (
      <PermissionDeniedView
        title="Sổ quỹ thuộc quyền riêng tư"
        message="Chỉ hai chủ sở hữu mới có quyền xem số dư tiền mặt và danh sách đóng góp tài chính."
      />
    );
  }

  const availableDisplay =
    ledger?.isConfigured && ledger.availableCash !== null
      ? formatVND(BigInt(ledger.availableCash))
      : 'Chưa xác nhận mốc';

  const hasFilters = Boolean(search.trim() || typeFilter !== 'all');

  return (
    <section className="max-w-7xl mx-auto space-y-5" aria-busy={refreshing}>
      {/* Hero Forest Emerald Header */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173C33] text-white px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_34px_-16px_rgba(23,60,51,0.38)]">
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
                  <Landmark className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Sổ quỹ &amp; Nguồn vốn cưới
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] ${
                    ledger?.isConfigured
                      ? 'bg-white/10 text-[#EFE1BE]'
                      : 'bg-[#D4BF8F]/20 border border-[#D4BF8F]/40 text-[#EFE1BE]'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  {ledger?.isConfigured ? 'Đã chốt mốc mở sổ' : 'Chưa thiết lập mốc mở sổ'}
                </span>
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Sổ Quỹ &amp; Nguồn Tiền
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Đối chiếu tiền mặt hiện có sau khi trừ các khoản chi phát sinh từ ngày mở sổ, theo dõi đóng góp gia đình và khoản trả hộ nhà cung cấp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              <button
                type="button"
                disabled={loading}
                onClick={() => setAnchorOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-white/10 text-white border border-white/20 hover:bg-white/15 disabled:opacity-50 px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
              >
                <Settings2 className="w-4 h-4 text-[#D4BF8F]" aria-hidden="true" />
                Mốc mở sổ quỹ
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Ghi nhận nguồn tiền
              </button>
            </div>
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-white/10 border border-[#D4BF8F]/35 px-3.5 py-2.5">
              <span className="text-[11px] text-white/75 block">Số dư quỹ hiện có</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && !ledger ? '—' : availableDisplay}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/65 mt-0.5">
                <Wallet className="w-3 h-3" aria-hidden="true" />
                {ledger?.disbursedPostOpening
                  ? `Đã chi sau mở sổ: ${formatVND(BigInt(ledger.disbursedPostOpening))}`
                  : 'Tiền mặt khả dụng thực tế'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setTypeFilter('cash_fund')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Đã nhận vào quỹ</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && entries.length === 0 ? '—' : formatVND(breakdown.receivedCashFund)}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5 tabular-nums">
                {ledger?.postOpeningGiftReceipts && BigInt(ledger.postOpeningGiftReceipts) > 0n
                  ? `+${formatVND(BigInt(ledger.postOpeningGiftReceipts))} mừng tiền mặt`
                  : 'Vào thẳng sổ tiền mặt'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('pledged_unreceived')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Cam kết chưa nhận</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && entries.length === 0 ? '—' : formatVND(breakdown.pledgedTotal)}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Chưa cộng vào số dư khả dụng
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('direct_vendor_payment')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Trả trực tiếp NCC</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && entries.length === 0 ? '—' : formatVND(breakdown.directVendorTotal)}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Theo dõi tách biệt tiền mặt quỹ
              </span>
            </button>
          </div>
        </div>
      </div>

      {notice && (
        <Alert variant="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" action={{ label: 'Tải lại', onClick: () => void load() }}>
          {error}
        </Alert>
      )}

      {/* Opening Anchor Summary Card */}
      <section className="surface-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-base sm:text-lg font-medium text-text-main">
              Cấu hình mốc mở sổ quỹ
            </h2>
            {settings?.fundScopeConfirmed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-bg text-success px-2.5 py-0.5 text-[11px] font-medium">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Đã đối chiếu
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-warning-bg text-warning px-2.5 py-0.5 text-[11px] font-medium">
                Cần xác nhận
              </span>
            )}
          </div>
          <p className="text-xs text-text-muted leading-relaxed">
            Số dư đầu kỳ:{' '}
            <strong className="text-text-main tabular-nums">
              {settings ? formatVND(BigInt(settings.initialBalance || '0')) : '0 ₫'}
            </strong>
            {settings?.openingAsOf && (
              <>
                {' '}
                · Tính giao dịch từ{' '}
                <strong className="text-text-main tabular-nums">
                  {formatPaymentTimestamp(settings.openingAsOf)}
                </strong>
              </>
            )}
            {settings?.notes && <> · {settings.notes}</>}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAnchorOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-control border border-border-control bg-surface hover:bg-page text-xs font-medium text-text-main transition-colors shrink-0"
        >
          <Settings2 className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          Chỉnh sửa mốc mở sổ
        </button>
      </section>

      {/* Funding Entries Filter Bar */}
      <div className="surface-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tìm nguồn tiền đóng góp"
            placeholder="Tìm theo người đóng góp, ghi chú hoặc loại..."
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

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: 'all', label: 'Tất cả' },
              { value: 'cash_fund', label: 'Đã nhận quỹ' },
              { value: 'pledged_unreceived', label: 'Cam kết' },
              { value: 'direct_vendor_payment', label: 'Trả hộ NCC' },
              { value: 'voided', label: 'Đã hủy' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.value}
              type="button"
              onClick={() => setTypeFilter(pill.value)}
              className={`h-9 px-3 rounded-full text-xs font-medium border transition-colors ${
                typeFilter === pill.value
                  ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                  : 'bg-surface text-text-muted border-border-subtle hover:text-text-main'
              }`}
            >
              {pill.label}
            </button>
          ))}

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
              }}
              className="h-9 px-2.5 text-xs font-medium text-danger hover:bg-danger-bg/60 rounded-control border border-danger/20 whitespace-nowrap transition-colors"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div role="status" className="surface-card divide-y divide-border-subtle animate-pulse">
          <span className="sr-only">Đang tải sổ quỹ...</span>
          {[1, 2, 3].map((row) => (
            <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 bg-border-subtle rounded" />
                <div className="h-3 w-32 bg-border-subtle/70 rounded" />
              </div>
              <div className="h-6 w-28 bg-border-subtle rounded-full" />
            </div>
          ))}
        </div>
      )}

      {/* Funding Entries List */}
      {!loading && !error && shownEntries.length === 0 && (
        <EmptyState
          type={hasFilters ? 'no_filter_match' : 'no_data'}
          title={
            hasFilters
              ? 'Không có khoản đóng góp khớp bộ lọc'
              : 'Chưa có nguồn tiền đóng góp nào'
          }
          description={
            hasFilters
              ? 'Thử xóa bộ lọc để xem toàn bộ lịch sử nguồn tiền.'
              : 'Ghi nhận tiền góp từ gia đình, cam kết hỗ trợ hoặc khoản người thân trả hộ trực tiếp nhà cung cấp.'
          }
          icon={<Landmark className="w-7 h-7 text-accent" strokeWidth={1.4} />}
          action={
            hasFilters
              ? {
                  label: 'Xóa bộ lọc',
                  onClick: () => {
                    setSearch('');
                    setTypeFilter('all');
                  },
                }
              : { label: 'Ghi nhận nguồn tiền đầu tiên', onClick: () => setAddOpen(true) }
          }
        />
      )}

      {!loading && !error && shownEntries.length > 0 && (
        <div className="surface-card divide-y divide-border-subtle overflow-hidden">
          {shownEntries.map((entry) => {
            const typeMeta = FUNDING_TYPE_META[entry.entryType] ?? FUNDING_TYPE_META.cash_fund;
            return (
              <article
                key={entry.id}
                className={`px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  entry.isVoided ? 'bg-page/60 opacity-75' : 'bg-surface hover:bg-page/40'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      className={`text-sm font-semibold text-text-main truncate ${
                        entry.isVoided ? 'line-through text-text-muted' : ''
                      }`}
                    >
                      {entry.contributorName || 'Gia đình đóng góp'}
                    </h3>
                    <StatusBadge
                      size="sm"
                      variant={entry.isVoided ? 'danger' : typeMeta.badgeVariant}
                      text={entry.isVoided ? 'Đã hủy' : typeMeta.label}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted">
                    <span className="tabular-nums">
                      {formatPaymentTimestamp(entry.contributionDate)}
                    </span>
                    {entry.notes && <span>· {entry.notes}</span>}
                    {entry.isVoided && entry.voidedReason && (
                      <span className="text-danger">Lý do hủy: {entry.voidedReason}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span
                    className={`text-base font-semibold tabular-nums ${
                      entry.isVoided ? 'line-through text-text-muted' : 'text-[#173C33]'
                    }`}
                  >
                    {formatVND(BigInt(entry.amount || '0'))}
                  </span>

                  {!entry.isVoided && (
                    <button
                      type="button"
                      onClick={() => setVoidTarget(entry)}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 text-xs font-medium transition-colors"
                    >
                      <Ban className="w-3 h-3" aria-hidden="true" />
                      Hủy ghi nhận
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modals */}
      {anchorOpen && (
        <FundAnchorModal
          settings={settings}
          onClose={() => setAnchorOpen(false)}
          onSaved={async () => {
            setNotice('Đã cập nhật mốc mở sổ quỹ.');
            await load();
          }}
        />
      )}

      {addOpen && (
        <AddFundingEntryModal
          costs={costs}
          onClose={() => setAddOpen(false)}
          onSaved={async (msg) => {
            setNotice(msg);
            await load();
          }}
        />
      )}

      {voidTarget && (
        <VoidFundingModal
          entry={voidTarget}
          onClose={() => setVoidTarget(null)}
          onSaved={async () => {
            setNotice('Đã hủy khoản đóng góp và giữ nguyên lịch sử.');
            await load();
          }}
        />
      )}
    </section>
  );
}

function FundAnchorModal({
  settings,
  onClose,
  onSaved,
}: {
  settings: FundSettingsRecord | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { saving, saveError, runSave } = useSaveAction();
  const [balance, setBalance] = React.useState<bigint | null>(
    settings ? BigInt(settings.initialBalance || '0') : 0n
  );
  const [opening, setOpening] = React.useState(() => toLocalInput(settings?.openingAsOf));
  const [confirmed, setConfirmed] = React.useState(settings?.fundScopeConfirmed ?? false);
  const [notes, setNotes] = React.useState(settings?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSave(async () => {
      await api('/api/v1/finance/fund-settings', {
        method: 'PUT',
        body: jsonBody({
          initial_balance: (balance ?? 0n).toString(),
          opening_as_of: opening ? new Date(`${opening}:00+07:00`).toISOString() : null,
          fund_scope_confirmed: confirmed,
          version: settings?.version ?? 1,
          notes: notes.trim() || null,
        }),
      });
      await onSaved();
      onClose();
    });
  };

  return (
    <ModalDialog isOpen title="Thiết lập mốc mở sổ quỹ" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {saveError && (
          <div
            role="alert"
            className="rounded-control bg-danger-bg border border-danger/25 px-3 py-2 text-xs text-danger"
          >
            {saveError}
          </div>
        )}

        <CurrencyInput
          label="Số dư tiền mặt ban đầu (VND)"
          required
          value={balance}
          onChange={setBalance}
        />

        <div className="space-y-1.5">
          <label htmlFor="anchor-opening-input" className="block text-xs font-medium text-text-main">
            Thời điểm mở sổ (giờ VN)
          </label>
          <input
            id="anchor-opening-input"
            type="datetime-local"
            required={confirmed}
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
          <p className="text-[11px] text-text-muted">
            Các khoản chi trước mốc này vẫn được thống kê ở Ngân sách nhưng không trừ lại vào tiền mặt mở sổ.
          </p>
        </div>

        <div className="rounded-control bg-page border border-border-subtle px-3.5 py-2.5">
          <Switch
            label="Đã đối chiếu số dư và phạm vi quỹ"
            description="Bật công tắc để kích hoạt tính toán số dư khả dụng"
            checked={confirmed}
            onChange={setConfirmed}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="anchor-notes-input" className="block text-xs font-medium text-text-main">
            Ghi chú sổ quỹ
          </label>
          <input
            id="anchor-notes-input"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ví dụ: Quỹ chung mở tại tài khoản Vietcombank..."
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-4 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {saving ? 'Đang lưu...' : 'Lưu mốc mở sổ'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

function AddFundingEntryModal({
  costs,
  onClose,
  onSaved,
}: {
  costs: BudgetCost[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const { saving, saveError, runSave } = useSaveAction();
  const [contributorName, setContributorName] = React.useState('');
  const [entryType, setEntryType] = React.useState<FundingEntryType>('cash_fund');
  const [amount, setAmount] = React.useState<bigint | null>(null);
  const [contributionDate, setContributionDate] = React.useState(localVietnamDateTime);
  const [linkedCostItemId, setLinkedCostItemId] = React.useState(costs[0]?.id ?? '');
  const [notes, setNotes] = React.useState('');
  const requestKey = React.useRef({ body: '', key: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSave(async () => {
      if (!amount || amount <= 0n) {
        throw new Error('Số tiền đóng góp phải lớn hơn 0 VND.');
      }
      if (entryType === 'direct_vendor_payment' && !linkedCostItemId) {
        throw new Error('Khoản trả hộ trực tiếp bắt buộc chọn khoản chi liên kết.');
      }

      const payload = {
        contributor_name: contributorName.trim() || null,
        entry_type: entryType,
        amount: amount.toString(),
        contribution_date: `${contributionDate}:00+07:00`,
        linked_cost_item_id: entryType === 'direct_vendor_payment' ? linkedCostItemId : null,
        notes: notes.trim() || null,
      };
      const body = jsonBody(payload);
      if (requestKey.current.body !== body) {
        requestKey.current = { body, key: crypto.randomUUID() };
      }

      await api('/api/v1/finance/funding-entries', {
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': requestKey.current.key },
      });
      await onSaved(`Đã ghi nhận nguồn tiền ${formatVND(amount)}.`);
      onClose();
    });
  };

  return (
    <ModalDialog isOpen title="Ghi nhận nguồn tiền đóng góp" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {saveError && (
          <div
            role="alert"
            className="rounded-control bg-danger-bg border border-danger/25 px-3 py-2 text-xs text-danger"
          >
            {saveError}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="fund-contributor-input" className="block text-xs font-medium text-text-main">
            Người đóng góp *
          </label>
          <input
            id="fund-contributor-input"
            type="text"
            required
            value={contributorName}
            onChange={(e) => setContributorName(e.target.value)}
            placeholder="Ví dụ: Bố mẹ hai bên, Chú Tư, Quỹ chung hai vợ chồng..."
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="fund-type-select" className="block text-xs font-medium text-text-main">
            Hình thức đóng góp
          </label>
          <select
            id="fund-type-select"
            value={entryType}
            onChange={(e) => setEntryType(e.target.value as FundingEntryType)}
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          >
            {(Object.keys(FUNDING_TYPE_META) as FundingEntryType[]).map((key) => (
              <option key={key} value={key}>
                {FUNDING_TYPE_META[key].label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-text-muted">
            {FUNDING_TYPE_META[entryType].description}
          </p>
        </div>

        {entryType === 'direct_vendor_payment' && (
          <div className="space-y-1.5">
            <label htmlFor="fund-cost-select" className="block text-xs font-medium text-text-main">
              Khoản chi được trả hộ *
            </label>
            <select
              id="fund-cost-select"
              required
              value={linkedCostItemId}
              onChange={(e) => setLinkedCostItemId(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            >
              <option value="">— Chọn khoản chi —</option>
              {costs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <CurrencyInput label="Số tiền (VND)" required value={amount} onChange={setAmount} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="fund-date-input" className="block text-xs font-medium text-text-main">
              Thời điểm (giờ VN)
            </label>
            <input
              id="fund-date-input"
              type="datetime-local"
              required
              value={contributionDate}
              onChange={(e) => setContributionDate(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fund-notes-input" className="block text-xs font-medium text-text-main">
              Ghi chú thêm
            </label>
            <input
              id="fund-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ví dụ: Chuyển khoản sáng thứ Bảy..."
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-4 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {saving ? 'Đang lưu...' : 'Lưu nguồn tiền'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

function VoidFundingModal({
  entry,
  onClose,
  onSaved,
}: {
  entry: FundingEntryRecord;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { saving, saveError, runSave } = useSaveAction();
  const [reason, setReason] = React.useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSave(async () => {
      if (!reason.trim()) {
        throw new Error('Vui lòng nhập lý do hủy ghi nhận.');
      }
      await api(`/api/v1/finance/funding-entries/${entry.id}/void`, {
        method: 'POST',
        body: jsonBody({ voided_reason: reason.trim() }),
      });
      await onSaved();
      onClose();
    });
  };

  return (
    <ModalDialog isOpen title="Hủy khoản đóng góp" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {saveError && (
          <div
            role="alert"
            className="rounded-control bg-danger-bg border border-danger/25 px-3 py-2 text-xs text-danger"
          >
            {saveError}
          </div>
        )}

        <div className="rounded-xl bg-danger-bg border border-danger/20 p-3 text-xs text-danger">
          Khoản{' '}
          <strong className="tabular-nums">{formatVND(BigInt(entry.amount || '0'))}</strong> của{' '}
          <strong>{entry.contributorName || 'Gia đình'}</strong> sẽ được đánh dấu hủy và giữ lại trong lịch sử.
        </div>

        <div className="space-y-1.5">
          <label htmlFor="void-fund-reason" className="block text-xs font-medium text-text-main">
            Lý do hủy *
          </label>
          <input
            id="void-fund-reason"
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ví dụ: Ghi trùng hoặc thay đổi phương thức hỗ trợ..."
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-4 rounded-control bg-danger text-white hover:bg-danger/90 disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {saving ? 'Đang xử lý...' : 'Xác nhận hủy'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
