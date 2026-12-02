'use client';

import * as React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useEventScope } from '@/context/EventScopeContext';
import { allPages, api, jsonBody } from '@/lib/api/request';
import { formatVND } from '@/lib/utils';
import { Alert } from '@/components/ui/alert';
import { CurrencyInput } from '@/components/ui/currency-input';
import { ModalDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { PermissionDeniedView } from '@/components/layout/PermissionDeniedView';
import { useLoadState } from '@/components/common/useLoadState';
import { usePagination } from '@/components/common/usePagination';
import { useSaveAction } from '@/components/common/useSaveAction';
import {
  type BudgetCost,
  type BudgetPayment,
  localVietnamDateTime,
  scopeCosts,
} from './budgetHelpers';
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethodFilter,
  type PaymentTypeFilter,
  computePaymentsSummary,
  filterPayments,
  formatPaymentTimestamp,
} from './paymentHelpers';

type PaymentEditor =
  | { type: 'payment' }
  | { type: 'refund'; payment: BudgetPayment }
  | { type: 'void'; payment: BudgetPayment };

const TYPE_TABS: ReadonlyArray<{ value: PaymentTypeFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'outflow', label: 'Chi tiền' },
  { value: 'refund', label: 'Hoàn tiền' },
  { value: 'voided', label: 'Đã hủy' },
];

/**
 * Editorial ledger workspace for tracking real wedding disbursements, refunds, and voided entries.
 */
export function LivePaymentsWorkspace() {
  const { isOwner } = useRole();
  const { currentScope, availableEvents } = useEventScope();

  const activeEvents = availableEvents;
  const activeEventIds = React.useMemo(() => activeEvents.map((e) => e.id), [activeEvents]);
  const eventMap = React.useMemo(
    () => new Map(activeEvents.map((e) => [e.id, e.name])),
    [activeEvents]
  );

  const [costs, setCosts] = React.useState<BudgetCost[]>([]);
  const [payments, setPayments] = React.useState<BudgetPayment[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();

  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<PaymentTypeFilter>('all');
  const [methodFilter, setMethodFilter] = React.useState<PaymentMethodFilter>('all');
  const [editor, setEditor] = React.useState<PaymentEditor | null>(null);

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    const request = ++generation.current;
    beginLoad('payments');
    setError(null);
    try {
      const [costRows, paymentRows] = await Promise.all([
        allPages<BudgetCost>('/api/v1/finance/costs'),
        allPages<BudgetPayment>('/api/v1/finance/payments'),
      ]);
      if (request === generation.current) {
        setCosts(costRows);
        setPayments(paymentRows);
        markLoaded('payments');
      }
    } catch (failure) {
      if (request === generation.current) {
        setError((failure as Error).message || 'Không thể tải sổ thanh toán.');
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

  const scopedCostList = React.useMemo(
    () => scopeCosts(costs, currentScope, activeEventIds),
    [costs, currentScope, activeEventIds]
  );

  const scopedCostIds = React.useMemo(
    () => new Set(scopedCostList.map((c) => c.id)),
    [scopedCostList]
  );

  const scopedPayments = React.useMemo(() => {
    const costNameById = new Map(costs.map((c) => [c.id, c.name]));
    return payments
      .filter((p) => scopedCostIds.has(p.costItemId))
      .map((p) => ({
        ...p,
        costItemName: p.costItemName || costNameById.get(p.costItemId) || 'Khoản chi',
      }));
  }, [payments, scopedCostIds, costs]);

  const summary = React.useMemo(
    () => computePaymentsSummary(scopedPayments),
    [scopedPayments]
  );

  const shownPayments = React.useMemo(
    () =>
      filterPayments(scopedPayments, {
        search,
        typeFilter,
        methodFilter,
      }),
    [scopedPayments, search, typeFilter, methodFilter]
  );

  const pagination = usePagination(shownPayments, {
    defaultPageSize: 20,
    resetKey: `payments:${currentScope}:${search}:${typeFilter}:${methodFilter}`,
  });

  if (!isOwner) {
    return (
      <PermissionDeniedView
        title="Sổ thanh toán thuộc quyền riêng tư"
        message="Chỉ hai chủ sở hữu mới có quyền xem và ghi nhận chi tiêu thực tế hoặc hoàn tiền."
      />
    );
  }

  const scopeLabel =
    currentScope === 'common'
      ? 'Chi phí chung'
      : activeEventIds.includes(currentScope)
      ? eventMap.get(currentScope) || 'Buổi lễ'
      : 'Tất cả buổi';

  const hasFilters = Boolean(search.trim() || typeFilter !== 'all' || methodFilter !== 'all');
  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setMethodFilter('all');
  };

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
                  <Receipt className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Sổ chi tiêu &amp; Đối chiếu thực tế
                </span>
                <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-0.5 text-[11px] text-white/85">
                  {scopeLabel}
                </span>
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Thanh Toán &amp; Chi Tiêu
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Ghi nhận từng đợt thanh toán cọc, tất toán hợp đồng, hoàn tiền từ nhà cung cấp và theo dõi lịch sử giao dịch đã hủy.
              </p>
            </div>

            <button
              type="button"
              disabled={loading || scopedCostList.length === 0}
              onClick={() => setEditor({ type: 'payment' })}
              className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors shrink-0 self-start"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Ghi nhận chi tiền
            </button>
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              data-testid="net-paid"
              onClick={() => setTypeFilter('all')}
              className="text-left rounded-xl bg-white/10 border border-[#D4BF8F]/35 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/75 block">Đã chi ròng thực tế</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading || error ? '—' : formatVND(summary.netPaid)}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/65 mt-0.5">
                <Wallet className="w-3 h-3" aria-hidden="true" />
                Thực chi sau hoàn tiền
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('outflow')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tổng tiền đã chi</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading || error ? '—' : formatVND(summary.totalOutflow)}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5 tabular-nums">
                {summary.outflowCount} bút toán chi
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('refund')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tiền hoàn đã nhận</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading || error ? '—' : formatVND(summary.totalRefund)}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5 tabular-nums">
                {summary.refundCount} giao dịch hoàn
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter('voided')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Giao dịch đã hủy</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading || error ? '—' : `${summary.voidedCount} bút toán`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Lưu nguyên dấu vết đối chiếu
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

      {/* Filter Bar */}
      <div className="surface-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tìm giao dịch thanh toán"
            placeholder="Tìm theo khoản chi, phương thức hoặc lý do..."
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
          {TYPE_TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTypeFilter(item.value)}
              className={`h-9 px-3 rounded-full text-xs font-medium border transition-colors ${
                typeFilter === item.value
                  ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                  : 'bg-surface text-text-muted border-border-subtle hover:text-text-main'
              }`}
            >
              {item.label}
            </button>
          ))}

          <select
            aria-label="Lọc phương thức thanh toán"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as PaymentMethodFilter)}
            className="h-9 px-2.5 text-xs bg-surface border border-border-control rounded-control text-text-main focus:outline-none focus:border-primary"
          >
            <option value="all">Mọi phương thức</option>
            <option value="bank_transfer">Chuyển khoản</option>
            <option value="cash">Tiền mặt</option>
            <option value="other">Khác</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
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
          <span className="sr-only">Đang tải sổ thanh toán…</span>
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-52 bg-border-subtle rounded" />
                <div className="h-3 w-36 bg-border-subtle/70 rounded" />
              </div>
              <div className="h-6 w-28 bg-border-subtle rounded-full" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && shownPayments.length === 0 && (
        <EmptyState
          type={hasFilters ? 'no_filter_match' : 'no_data'}
          title={
            hasFilters
              ? 'Không tìm thấy giao dịch phù hợp'
              : 'Chưa có giao dịch trong sổ chi tiêu'
          }
          description={
            hasFilters
              ? 'Thử xóa từ khóa hoặc chuyển bộ lọc để xem toàn bộ giao dịch đã ghi nhận.'
              : 'Các khoản chi và tiền hoàn sẽ được lưu tại đây để gia đình dễ dàng cùng đối chiếu.'
          }
          icon={<Receipt className="w-7 h-7 text-accent" strokeWidth={1.4} />}
          action={
            hasFilters
              ? { label: 'Xóa bộ lọc', onClick: clearFilters }
              : scopedCostList.length > 0
              ? { label: 'Ghi nhận chi đầu tiên', onClick: () => setEditor({ type: 'payment' }) }
              : undefined
          }
        />
      )}

      {/* Payments Ledger List */}
      {!loading && !error && shownPayments.length > 0 && (
        <>
          <div className="surface-card divide-y divide-border-subtle overflow-hidden">
            {pagination.pagedItems.map((payment) => {
              const isRefund = payment.paymentType === 'refund';
              const methodLabel =
                PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod;
              const formattedAmt = formatVND(BigInt(payment.amount || '0'));

              return (
                <article
                  key={payment.id}
                  data-testid={`payment-${payment.id}`}
                  className={`px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    payment.isVoided ? 'bg-page/60 opacity-75' : 'bg-surface hover:bg-page/40'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        payment.isVoided
                          ? 'bg-danger-bg text-danger'
                          : isRefund
                          ? 'bg-success-bg text-success'
                          : 'bg-[#173C33]/10 text-[#173C33]'
                      }`}
                    >
                      {payment.isVoided ? (
                        <Ban className="w-4 h-4" aria-hidden="true" />
                      ) : isRefund ? (
                        <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={`text-sm font-semibold text-text-main truncate ${
                            payment.isVoided ? 'line-through text-text-muted' : ''
                          }`}
                        >
                          {payment.costItemName || 'Khoản chi'}
                        </h2>
                        <StatusBadge
                          size="sm"
                          variant={
                            payment.isVoided ? 'danger' : isRefund ? 'success' : 'info'
                          }
                          text={
                            payment.isVoided
                              ? 'Đã hủy'
                              : isRefund
                              ? 'Hoàn tiền'
                              : 'Chi tiền'
                          }
                        />
                        <span className="px-2 py-0.5 rounded-full bg-page border border-border-subtle text-[11px] text-text-muted">
                          {methodLabel}
                        </span>
                      </div>

                      <p className="text-xs text-text-muted tabular-nums">
                        {formatPaymentTimestamp(payment.transactionTime)}
                      </p>

                      {payment.isVoided && payment.voidedReason && (
                        <p className="text-xs text-danger">
                          Lý do hủy: {payment.voidedReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
                    <span
                      className={`text-base font-semibold tabular-nums ${
                        payment.isVoided
                          ? 'line-through text-text-muted'
                          : isRefund
                          ? 'text-success'
                          : 'text-text-main'
                      }`}
                    >
                      {isRefund ? `+${formattedAmt}` : formattedAmt}
                    </span>

                    {!payment.isVoided && (
                      <div className="flex items-center gap-1.5">
                        {!isRefund && (
                          <button
                            type="button"
                            onClick={() => setEditor({ type: 'refund', payment })}
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-control border border-border-control bg-surface hover:bg-page text-xs font-medium text-text-main transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            Hoàn tiền
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditor({ type: 'void', payment })}
                          className="h-8 px-2.5 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 text-xs font-medium transition-colors"
                        >
                          Hủy
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            currentPage={pagination.currentPage}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            onPageChange={pagination.setCurrentPage}
            onPageSizeChange={pagination.setPageSize}
            pageSizeOptions={[10, 20, 50, 100]}
            unitLabel="giao dịch"
          />
        </>
      )}

      {editor && (
        <PaymentActionModal
          editor={editor}
          costs={scopedCostList}
          onClose={() => setEditor(null)}
          onSaved={async (msg) => {
            setNotice(msg);
            await load();
          }}
        />
      )}
    </section>
  );
}

function PaymentActionModal({
  editor,
  costs,
  onClose,
  onSaved,
}: {
  editor: PaymentEditor;
  costs: BudgetCost[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const { saving, saveError, runSave } = useSaveAction();
  const [costId, setCostId] = React.useState(
    'payment' in editor ? editor.payment.costItemId : costs[0]?.id || ''
  );
  const [amount, setAmount] = React.useState<bigint | null>(
    editor.type === 'refund' ? BigInt(editor.payment.amount || '0') : null
  );
  const [time, setTime] = React.useState(localVietnamDateTime);
  const [method, setMethod] = React.useState('bank_transfer');
  const [reason, setReason] = React.useState('');
  const requestKey = React.useRef({ body: '', key: '' });

  const titles: Record<PaymentEditor['type'], string> = {
    payment: 'Ghi nhận chi tiền mới',
    refund: 'Ghi nhận hoàn tiền',
    void: 'Hủy giao dịch đã ghi',
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSave(async () => {
      if (editor.type === 'void') {
        if (!reason.trim()) {
          throw new Error('Vui lòng nhập lý do hủy giao dịch.');
        }
        await api(`/api/v1/finance/payments/${editor.payment.id}/void`, {
          method: 'POST',
          body: jsonBody({
            voided_reason: reason.trim(),
            version: editor.payment.version,
          }),
        });
        await onSaved('Đã đánh dấu hủy giao dịch và lưu lịch sử đối chiếu.');
        onClose();
        return;
      }

      if (!amount || amount <= 0n) {
        throw new Error('Số tiền giao dịch phải lớn hơn 0 VND.');
      }

      const payload = {
        cost_item_id: costId,
        payment_type: editor.type === 'refund' ? 'refund' : 'outflow',
        amount: amount.toString(),
        transaction_time: `${time}:00+07:00`,
        payment_method: method,
        notes: reason.trim() || null,
        ...(editor.type === 'refund' ? { parent_payment_id: editor.payment.id } : {}),
      };

      const body = jsonBody(payload);
      if (requestKey.current.body !== body) {
        requestKey.current = { body, key: crypto.randomUUID() };
      }

      await api('/api/v1/finance/payments', {
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': requestKey.current.key },
      });

      await onSaved(
        editor.type === 'refund'
          ? `Đã ghi nhận hoàn tiền ${formatVND(amount)}.`
          : `Đã ghi nhận chi ${formatVND(amount)}.`
      );
      onClose();
    });
  };

  return (
    <ModalDialog isOpen title={titles[editor.type]} onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {saveError && (
          <div
            role="alert"
            className="rounded-control bg-danger-bg border border-danger/25 px-3 py-2 text-xs text-danger"
          >
            {saveError}
          </div>
        )}

        {editor.type === 'payment' && (
          <div className="space-y-1.5">
            <label htmlFor="pay-cost-select" className="block text-xs font-medium text-text-main">
              Khoản chi liên kết *
            </label>
            <select
              id="pay-cost-select"
              required
              value={costId}
              onChange={(e) => setCostId(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            >
              {costs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {editor.type === 'refund' && (
          <div className="rounded-xl bg-[#FAF6EC] border border-[#E5D7B8] p-3 text-xs text-[#6B5329]">
            Hoàn tiền cho khoản: <strong>{editor.payment.costItemName}</strong> · Số đã chi gốc:{' '}
            <strong className="tabular-nums">
              {formatVND(BigInt(editor.payment.amount || '0'))}
            </strong>
          </div>
        )}

        {editor.type !== 'void' && (
          <>
            <CurrencyInput
              label="Số tiền giao dịch (VND)"
              required
              value={amount}
              onChange={setAmount}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="pay-time-input" className="block text-xs font-medium text-text-main">
                  Thời điểm (giờ VN)
                </label>
                <input
                  id="pay-time-input"
                  type="datetime-local"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-method-select" className="block text-xs font-medium text-text-main">
                  Phương thức
                </label>
                <select
                  id="pay-method-select"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                >
                  <option value="bank_transfer">Chuyển khoản</option>
                  <option value="cash">Tiền mặt</option>
                  <option value="other">Khác</option>
                </select>
              </div>
            </div>
          </>
        )}

        {editor.type === 'void' && (
          <div className="rounded-xl bg-danger-bg border border-danger/20 p-3 text-xs text-danger">
            Giao dịch{' '}
            <strong className="tabular-nums">
              {formatVND(BigInt(editor.payment.amount || '0'))}
            </strong>{' '}
            của khoản <strong>{editor.payment.costItemName}</strong> sẽ được đánh dấu hủy nhưng vẫn giữ nguyên dấu vết lịch sử.
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="pay-reason-input" className="block text-xs font-medium text-text-main">
            {editor.type === 'payment' ? 'Ghi chú (tùy chọn)' : 'Lý do *'}
          </label>
          <input
            id="pay-reason-input"
            type="text"
            required={editor.type !== 'payment'}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              editor.type === 'void'
                ? 'Ví dụ: Nhập nhầm số tiền hoặc chuyển khoản lặp...'
                : 'Ví dụ: Chuyển khoản đặt cọc đợt 1...'
            }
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
            className={`h-10 px-4 rounded-control text-xs font-semibold transition-colors disabled:opacity-50 ${
              editor.type === 'void'
                ? 'bg-danger text-white hover:bg-danger/90'
                : 'bg-[#173C33] text-white hover:bg-[#1E4C41]'
            }`}
          >
            {saving ? 'Đang lưu...' : editor.type === 'void' ? 'Xác nhận hủy' : 'Lưu giao dịch'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
