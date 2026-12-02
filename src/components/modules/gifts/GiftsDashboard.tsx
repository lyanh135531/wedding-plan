'use client';

import * as React from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useMutationFetch } from '@/components/common/useMutationFetch';
import { usePagination } from '@/components/common/usePagination';
import { PermissionDeniedView } from '@/components/layout/PermissionDeniedView';
import { Alert } from '@/components/ui/alert';
import { ModalDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { useEventScope } from '@/context/EventScopeContext';
import { useRole } from '@/context/RoleContext';
import { formatVND, removeVietnameseDiacritics } from '@/lib/utils';

export interface GiftItem {
  id: string;
  eventId: string;
  giftType: 'cash' | 'physical';
  amount: string | null;
  description: string | null;
  receivedByUserId: string | null;
  receivedByProxy: string | null;
  envelopeCode: string | null;
  isSenderIdentified: boolean;
  unidentifiedNotes: string | null;
  reconciliationStatus: string;
  isThanked: boolean;
  thankedAt: string | null;
  thankYouChannel: string | null;
  isVoided: boolean;
  voidedReason: string | null;
  notes: string | null;
  version: number;
  contributors: Array<{
    id: string;
    contributorName: string;
    relationship: string | null;
  }>;
  returns: Array<{
    id: string;
    amount: string;
    returnReason: string;
    returnedAt: string;
  }>;
  netAmount: string;
  receivedAt?: string;
}

export interface GiftSummary {
  totalReceivedCash: string;
  totalReturnedCash: string;
  netReceivedCash: string;
  totalGiftsCount: number;
  cashGiftsCount: number;
  physicalGiftsCount: number;
  unthankedCount: number;
  unidentifiedCount: number;
  needsReconciliationCount: number;
}

export interface GiftsDashboardProps {
  eventId?: string;
  events?: Array<{ id: string; name: string }>;
  onSelectEvent?: (eventId: string) => void;
}

type GiftTab = 'all' | 'cash' | 'physical' | 'unthanked' | 'unidentified';

function formatGiftDateTime(iso: string | undefined): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  const sv = parsed.toLocaleString('sv-SE', {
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

/**
 * Editorial wedding gifts registry, joint envelope ledger, gratitude log, and safe cash reconciliation.
 */
export const GiftsDashboard: React.FC<GiftsDashboardProps> = ({
  eventId = '',
  events = [],
  onSelectEvent,
}) => {
  const { isOwner } = useRole();

  const [gifts, setGifts] = React.useState<GiftItem[]>([]);
  const [summary, setSummary] = React.useState<GiftSummary | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<GiftTab>('all');
  const [search, setSearch] = React.useState('');

  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = React.useState(false);
  const [isVoidModalOpen, setIsVoidModalOpen] = React.useState(false);
  const [isThankModalOpen, setIsThankModalOpen] = React.useState(false);
  const [isReconcileModalOpen, setIsReconcileModalOpen] = React.useState(false);
  const [selectedGift, setSelectedGift] = React.useState<GiftItem | null>(null);

  const mutationFetch = useMutationFetch();
  const writeLock = React.useRef(false);

  const [giftType, setGiftType] = React.useState<'cash' | 'physical'>('cash');
  const [receivedAt, setReceivedAt] = React.useState('');
  const [amountInput, setAmountInput] = React.useState('');
  const [descriptionInput, setDescriptionInput] = React.useState('');
  const [proxyInput, setProxyInput] = React.useState('');
  const [envelopeCodeInput, setEnvelopeCodeInput] = React.useState('');
  const [isSenderIdentified, setIsSenderIdentified] = React.useState(true);
  const [contributors, setContributors] = React.useState<
    Array<{ contributorName: string; relationship: string }>
  >([{ contributorName: '', relationship: '' }]);
  const [notesInput, setNotesInput] = React.useState('');

  const [returnAmount, setReturnAmount] = React.useState('');
  const [returnReason, setReturnReason] = React.useState('');
  const [voidReason, setVoidReason] = React.useState('');

  const [thankChannel, setThankChannel] = React.useState<
    'in_person' | 'call' | 'sms' | 'zalo' | 'card' | 'other'
  >('in_person');
  const [thankNotes, setThankNotes] = React.useState('');
  const [copiedTemplate, setCopiedTemplate] = React.useState(false);

  const [countedCash, setCountedCash] = React.useState('');
  const [reconcileResult, setReconcileResult] = React.useState<{
    variance: string;
    isBalanced: boolean;
  } | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const fetchGifts = React.useCallback(async () => {
    if (!isOwner || !eventId) return;
    setLoading(true);
    try {
      const res = await mutationFetch(`/api/v1/gifts?eventId=${eventId}`);
      if (res.ok) {
        const json = await res.json();
        setGifts(json.data || []);
        setSummary(json.summary || null);
      } else {
        const failure = await res.json();
        setErrorMsg(failure.message || 'Không thể tải sổ quà mừng.');
      }
    } catch {
      setErrorMsg('Không thể tải sổ quà mừng. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  }, [isOwner, eventId, mutationFetch]);

  React.useEffect(() => {
    void fetchGifts();
  }, [fetchGifts]);

  const filteredGifts = React.useMemo(() => {
    const norm = removeVietnameseDiacritics(search.trim());
    return gifts.filter((g) => {
      if (activeTab === 'cash' && (g.giftType !== 'cash' || g.isVoided)) return false;
      if (activeTab === 'physical' && (g.giftType !== 'physical' || g.isVoided)) return false;
      if (activeTab === 'unthanked' && (g.isThanked || g.isVoided)) return false;
      if (activeTab === 'unidentified' && (g.isSenderIdentified || g.isVoided)) return false;

      if (norm) {
        const names = g.contributors.map((c) => `${c.contributorName} ${c.relationship || ''}`).join(' ');
        const haystack = removeVietnameseDiacritics(
          `${names} ${g.description || ''} ${g.envelopeCode || ''} ${g.receivedByProxy || ''} ${g.notes || ''}`
        );
        if (!haystack.includes(norm)) return false;
      }

      return true;
    });
  }, [gifts, activeTab, search]);

  const giftPagination = usePagination(filteredGifts, {
    defaultPageSize: 25,
    resetKey: `${eventId}:${activeTab}:${search}`,
  });

  // Strict Privacy Boundary (AT03, AT25)
  if (!isOwner) {
    return (
      <PermissionDeniedView
        title="Sổ quà mừng & Đối soát tài chính"
        message="Người nhà (family_view) không có quyền xem thông tin quà mừng và đối soát tài chính của đám cưới."
      />
    );
  }

  const addContributorRow = () => {
    setContributors([...contributors, { contributorName: '', relationship: '' }]);
  };

  const removeContributorRow = (index: number) => {
    setContributors(contributors.filter((_, i) => i !== index));
  };

  const updateContributor = (
    index: number,
    field: 'contributorName' | 'relationship',
    value: string
  ) => {
    const updated = [...contributors];
    updated[index][field] = value;
    setContributors(updated);
  };

  const handleCreateGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (writeLock.current) return;
    writeLock.current = true;
    try {
      const payload: Record<string, unknown> = {
        eventId,
        giftType,
        receivedAt: receivedAt ? new Date(`${receivedAt}:00+07:00`).toISOString() : undefined,
        receivedByProxy: proxyInput.trim() || undefined,
        envelopeCode: envelopeCodeInput.trim() || undefined,
        isSenderIdentified,
        notes: notesInput.trim() || undefined,
      };

      if (giftType === 'cash') {
        payload.amount = amountInput.trim();
      } else {
        payload.description = descriptionInput.trim();
      }

      if (isSenderIdentified) {
        payload.contributors = contributors
          .filter((c) => c.contributorName.trim().length > 0)
          .map((c) => ({
            contributorName: c.contributorName.trim(),
            relationship: c.relationship.trim() || undefined,
          }));
      }

      const res = await mutationFetch('/api/v1/gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsAddModalOpen(false);
        setAmountInput('');
        setDescriptionInput('');
        setProxyInput('');
        setEnvelopeCodeInput('');
        setContributors([{ contributorName: '', relationship: '' }]);
        setNotesInput('');
        setIsSenderIdentified(true);
        void fetchGifts();
      } else {
        const errJson = await res.json();
        setErrorMsg(errJson.message || 'Lỗi khi ghi nhận quà mừng');
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ');
    } finally {
      writeLock.current = false;
    }
  };

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGift || writeLock.current) return;
    writeLock.current = true;
    try {
      const res = await mutationFetch(`/api/v1/gifts/${selectedGift.id}/returns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: returnAmount.trim(),
          returnReason: returnReason.trim(),
        }),
      });

      if (res.ok) {
        setIsReturnModalOpen(false);
        setSelectedGift(null);
        setReturnAmount('');
        setReturnReason('');
        void fetchGifts();
      } else {
        const errJson = await res.json();
        setErrorMsg(errJson.message || 'Lỗi khi ghi nhận trả quà');
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ');
    } finally {
      writeLock.current = false;
    }
  };

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGift || writeLock.current) return;
    writeLock.current = true;
    try {
      const res = await mutationFetch(`/api/v1/gifts/${selectedGift.id}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voidedReason: voidReason.trim(),
          version: selectedGift.version,
        }),
      });

      if (res.ok) {
        setIsVoidModalOpen(false);
        setSelectedGift(null);
        setVoidReason('');
        void fetchGifts();
      } else {
        const errJson = await res.json();
        setErrorMsg(errJson.message || 'Lỗi khi hủy quà');
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ');
    } finally {
      writeLock.current = false;
    }
  };

  const handleThank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGift || writeLock.current) return;
    writeLock.current = true;
    try {
      const res = await mutationFetch(`/api/v1/gifts/${selectedGift.id}/thank`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isThanked: true,
          channel: thankChannel,
          notes: thankNotes.trim() || undefined,
        }),
      });

      if (res.ok) {
        setIsThankModalOpen(false);
        setSelectedGift(null);
        setThankNotes('');
        void fetchGifts();
      } else {
        const errJson = await res.json();
        setErrorMsg(errJson.message || 'Lỗi ghi nhận cảm ơn');
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ');
    } finally {
      writeLock.current = false;
    }
  };

  const handleReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (writeLock.current) return;
    writeLock.current = true;
    try {
      const res = await mutationFetch('/api/v1/gifts/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          countedCashAmount: countedCash.trim(),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setReconcileResult(json.data);
      } else {
        const errJson = await res.json();
        setErrorMsg(errJson.message || 'Lỗi đối soát két tiền');
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ');
    } finally {
      writeLock.current = false;
    }
  };

  const etiquetteTemplate = selectedGift
    ? `Vợ chồng chúng con/em xin chân thành cảm ơn ${
        selectedGift.contributors.map((c) => c.contributorName).join(' & ') || 'Quý khách'
      } đã đến chung vui và gửi món quà ý nghĩa chúc phúc cho ngày cưới của chúng con/em!`
    : '';

  const copyTemplate = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(etiquetteTemplate);
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2000);
    }
  };

  const activeEventName = events.find((ev) => ev.id === eventId)?.name;

  return (
    <div className="max-w-7xl mx-auto space-y-5" aria-busy={loading}>
      {/* Hero Forest Emerald Header */}
      <section className="relative overflow-hidden rounded-2xl bg-[#173C33] text-white px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_34px_-16px_rgba(23,60,51,0.38)]">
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
                  <Gift className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Sổ quà mừng &amp; Tri ân
                </span>

                {events.length > 1 && onSelectEvent ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 text-[11px] text-white/90">
                    <span className="text-white/65">Buổi lễ:</span>
                    <select
                      aria-label="Chọn buổi lễ cho quà mừng"
                      value={eventId}
                      onChange={(e) => onSelectEvent(e.target.value)}
                      className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
                    >
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id} className="text-text-main bg-surface">
                          {ev.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : activeEventName ? (
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-0.5 text-[11px] text-white/85">
                    {activeEventName}
                  </span>
                ) : null}
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Sổ Quà Mừng &amp; Đối Soát Tài Chính
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Ghi chép tiền mừng, phong bì chung (AT25), theo dõi hoàn trả, cảm ơn khách mời và đối soát két tiền mặt.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              <button
                type="button"
                onClick={() => setIsReconcileModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-white/10 text-white border border-white/20 hover:bg-white/15 px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
              >
                <Scale className="w-4 h-4 text-[#D4BF8F]" aria-hidden="true" />
                Đối soát két tiền
              </button>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                + Ghi nhận quà mừng
              </button>
            </div>
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-white/10 border border-[#D4BF8F]/35 px-3.5 py-2.5">
              <span className="text-[11px] text-white/75 block">Thực nhận (Đang giữ)</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {summary ? formatVND(BigInt(summary.netReceivedCash)) : '—'}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/65 mt-0.5">
                <Wallet className="w-3 h-3" aria-hidden="true" />
                Sau khi trừ tiền đã hoàn trả
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('cash')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tổng tiền mừng nhận</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {summary ? formatVND(BigInt(summary.totalReceivedCash)) : '—'}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5 tabular-nums">
                {summary ? `${summary.cashGiftsCount} phong bì tiền mặt` : 'Đang tổng hợp'}
              </span>
            </button>

            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
              <span className="text-[11px] text-white/70 block">Tiền đã hoàn trả</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {summary ? formatVND(BigInt(summary.totalReturnedCash)) : '—'}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Đã gửi trả lại khách
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('unthanked')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Hiện vật &amp; Chưa cảm ơn</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {summary ? `${summary.physicalGiftsCount} hiện vật` : '—'}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5 tabular-nums">
                {summary ? `${summary.unthankedCount} món chưa gửi cảm ơn` : 'Theo dõi tri ân'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {errorMsg && (
        <Alert variant="danger" onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </Alert>
      )}

      {/* Search & Pill Tab Switcher */}
      <div className="surface-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tìm quà mừng"
            placeholder="Tìm theo tên người gửi, mã phong bì, món quà..."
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

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc danh mục quà mừng">
          {(
            [
              { key: 'all', label: 'Tất cả quà' },
              { key: 'cash', label: 'Quà tiền mặt' },
              { key: 'physical', label: 'Hiện vật' },
              { key: 'unthanked', label: 'Chưa cảm ơn' },
              { key: 'unidentified', label: 'Chưa rõ người gửi' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={activeTab === t.key}
              onClick={() => setActiveTab(t.key)}
              className={`h-9 px-3 rounded-full text-xs font-medium border transition-colors whitespace-nowrap ${
                activeTab === t.key
                  ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                  : 'bg-surface text-text-muted border-border-subtle hover:text-text-main'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gifts Feed */}
      {loading && gifts.length === 0 ? (
        <div role="status" className="surface-card divide-y divide-border-subtle animate-pulse">
          <span className="sr-only">Đang tải danh sách quà mừng...</span>
          {[1, 2, 3].map((row) => (
            <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 bg-border-subtle rounded" />
                <div className="h-3 w-32 bg-border-subtle/70 rounded" />
              </div>
              <div className="h-6 w-24 bg-border-subtle rounded-full" />
            </div>
          ))}
        </div>
      ) : filteredGifts.length === 0 ? (
        <EmptyState
          type={search.trim() || activeTab !== 'all' ? 'no_filter_match' : 'no_data'}
          title={
            search.trim() || activeTab !== 'all'
              ? 'Không có quà mừng phù hợp bộ lọc'
              : 'Chưa có quà mừng nào được ghi nhận'
          }
          description={
            search.trim() || activeTab !== 'all'
              ? 'Thử xóa từ khóa hoặc chuyển sang mục Tất cả quà để xem lại.'
              : 'Ghi chép tiền mừng, phong bì đi chung hoặc quà tặng hiện vật để đối soát và cảm ơn chu đáo.'
          }
          icon={<Sparkles className="w-7 h-7 text-accent" strokeWidth={1.4} />}
          action={
            search.trim() || activeTab !== 'all'
              ? {
                  label: 'Xem tất cả quà',
                  onClick: () => {
                    setSearch('');
                    setActiveTab('all');
                  },
                }
              : { label: '+ Ghi nhận quà mừng', onClick: () => setIsAddModalOpen(true) }
          }
        />
      ) : (
        <div className="surface-card divide-y divide-border-subtle overflow-hidden">
          {giftPagination.pagedItems.map((g) => (
            <article
              key={g.id}
              className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                g.isVoided ? 'bg-page/60 opacity-70' : 'bg-surface hover:bg-page/40'
              }`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {g.giftType === 'cash' ? (
                    <span
                      className={`text-base font-semibold tabular-nums ${
                        g.isVoided ? 'line-through text-text-muted' : 'text-[#173C33]'
                      }`}
                    >
                      {formatVND(BigInt(g.amount || '0'))}
                    </span>
                  ) : (
                    <span className="text-base font-semibold text-primary">{g.description}</span>
                  )}

                  {g.isVoided && <StatusBadge size="sm" variant="danger" text="ĐÃ HỦY" />}
                  {!g.isSenderIdentified && (
                    <StatusBadge size="sm" variant="warning" text="CHƯA RÕ NGƯỜI GỬI" />
                  )}
                  {g.envelopeCode && (
                    <span className="px-2 py-0.5 rounded-full bg-page border border-border-subtle text-[11px] font-mono text-text-muted">
                      Mã: {g.envelopeCode}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap text-xs text-text-muted">
                  <span className="font-medium text-text-main">Người gửi:</span>
                  {g.contributors.length > 0 ? (
                    g.contributors.map((c) => (
                      <span
                        key={c.id}
                        className="bg-[#FAF6EC] border border-[#E5D7B8] text-[#6B5329] px-2 py-0.5 rounded-full text-[11px]"
                      >
                        {c.contributorName}
                        {c.relationship ? ` (${c.relationship})` : ''}
                      </span>
                    ))
                  ) : (
                    <span className="italic text-warning">Chưa xác định</span>
                  )}
                  {g.receivedByProxy && <span>· Gửi qua {g.receivedByProxy}</span>}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-text-muted">
                  {g.receivedAt && (
                    <span className="tabular-nums">
                      Nhận lúc {formatGiftDateTime(g.receivedAt)}
                    </span>
                  )}
                  {g.returns.length > 0 && (
                    <span className="text-warning font-medium tabular-nums">
                      · Đã hoàn lại:{' '}
                      {formatVND(
                        g.returns.reduce((s, r) => s + BigInt(r.amount || '0'), 0n)
                      )}{' '}
                      (Còn giữ {formatVND(BigInt(g.netAmount || '0'))})
                    </span>
                  )}
                  {g.notes && <span>· {g.notes}</span>}
                </div>
              </div>

              {!g.isVoided && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {g.isThanked ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-success bg-success-bg px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Đã cảm ơn
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGift(g);
                        setIsThankModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-control border border-border-control bg-surface hover:bg-page text-xs font-medium text-text-main transition-colors"
                    >
                      Ghi nhận cảm ơn
                    </button>
                  )}

                  {g.giftType === 'cash' && BigInt(g.netAmount || '0') > 0n && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGift(g);
                        setIsReturnModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-control border border-border-control bg-surface hover:bg-page text-xs font-medium text-text-main transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      Trả lại quà
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGift(g);
                      setIsVoidModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 text-xs font-medium transition-colors"
                  >
                    <Ban className="w-3 h-3" aria-hidden="true" />
                    Hủy
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {filteredGifts.length > 0 && (
        <Pagination
          currentPage={giftPagination.currentPage}
          pageSize={giftPagination.pageSize}
          totalItems={giftPagination.totalItems}
          onPageChange={giftPagination.setCurrentPage}
          onPageSizeChange={giftPagination.setPageSize}
          pageSizeOptions={[10, 25, 50, 100]}
          unitLabel="quà mừng"
        />
      )}

      {/* Modal: Add Gift */}
      {isAddModalOpen && (
        <ModalDialog
          isOpen
          title="Ghi Nhận Quà Mừng Mới"
          onClose={() => setIsAddModalOpen(false)}
        >
          <form onSubmit={(e) => void handleCreateGift(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="gift-time-input" className="block text-xs font-medium text-text-main">
                Thời điểm nhận (giờ VN, để trống = hiện tại)
              </label>
              <input
                id="gift-time-input"
                type="datetime-local"
                value={receivedAt}
                onChange={(e) => setReceivedAt(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setGiftType('cash')}
                className={`flex-1 h-9 rounded-full text-xs font-semibold border transition-colors ${
                  giftType === 'cash'
                    ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                    : 'bg-surface text-text-muted border-border-subtle'
                }`}
              >
                Tiền mừng (VND)
              </button>
              <button
                type="button"
                onClick={() => setGiftType('physical')}
                className={`flex-1 h-9 rounded-full text-xs font-semibold border transition-colors ${
                  giftType === 'physical'
                    ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                    : 'bg-surface text-text-muted border-border-subtle'
                }`}
              >
                Hiện vật
              </button>
            </div>

            {giftType === 'cash' ? (
              <div className="space-y-1.5">
                <label htmlFor="gift-amount-input" className="block text-xs font-medium text-text-main">
                  Số tiền mừng (VND) *
                </label>
                <input
                  id="gift-amount-input"
                  type="text"
                  required
                  value={amountInput}
                  inputMode="numeric"
                  pattern="[0-9]+"
                  title="Nhập số tiền nguyên bằng chữ số, ví dụ 500000"
                  aria-label="Số tiền mừng (VND)"
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="Ví dụ: 1000000"
                  className="w-full h-11 px-3 font-mono text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="gift-desc-input" className="block text-xs font-medium text-text-main">
                  Mô tả quà hiện vật *
                </label>
                <input
                  id="gift-desc-input"
                  type="text"
                  required
                  value={descriptionInput}
                  aria-label="Mô tả quà"
                  onChange={(e) => setDescriptionInput(e.target.value)}
                  placeholder="Ví dụ: Bộ ấm chén gốm Bát Tràng"
                  className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="gift-code-input" className="block text-xs font-medium text-text-main">
                  Mã phong bì (nếu có)
                </label>
                <input
                  id="gift-code-input"
                  type="text"
                  value={envelopeCodeInput}
                  onChange={(e) => setEnvelopeCodeInput(e.target.value)}
                  placeholder="PB-012"
                  className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="gift-proxy-input" className="block text-xs font-medium text-text-main">
                  Người gửi hộ / đi thay
                </label>
                <input
                  id="gift-proxy-input"
                  type="text"
                  value={proxyInput}
                  onChange={(e) => setProxyInput(e.target.value)}
                  placeholder="Gửi qua Anh Tuấn..."
                  className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-border-subtle pt-3">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-text-main">
                  <input
                    type="checkbox"
                    checked={isSenderIdentified}
                    onChange={(e) => setIsSenderIdentified(e.target.checked)}
                    className="rounded border-border-control"
                  />
                  Đã biết tên người gửi
                </label>

                {isSenderIdentified && (
                  <button
                    type="button"
                    onClick={addContributorRow}
                    className="text-xs text-primary font-semibold hover:underline"
                  >
                    + Thêm người chung phong bì
                  </button>
                )}
              </div>

              {isSenderIdentified &&
                contributors.map((c, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      value={c.contributorName}
                      aria-label="Tên người gửi"
                      onChange={(e) => updateContributor(idx, 'contributorName', e.target.value)}
                      placeholder={`Tên người gửi ${idx + 1} *`}
                      className="flex-1 h-10 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                    />
                    <input
                      type="text"
                      value={c.relationship}
                      onChange={(e) => updateContributor(idx, 'relationship', e.target.value)}
                      placeholder="Quan hệ"
                      className="w-28 h-10 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
                    />
                    {contributors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeContributorRow(idx)}
                        aria-label="Xóa người gửi này"
                        className="h-10 w-8 inline-flex items-center justify-center text-danger"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gift-notes-input" className="block text-xs font-medium text-text-main">
                Ghi chú thêm
              </label>
              <input
                id="gift-notes-input"
                type="text"
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Ghi chú đặc biệt về phong bì hoặc món quà..."
                className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] text-xs font-semibold"
              >
                Lưu quà mừng
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* Modal: Return Gift */}
      {isReturnModalOpen && selectedGift && (
        <ModalDialog
          isOpen
          title="Ghi Nhận Trả Lại Tiền Mừng"
          onClose={() => setIsReturnModalOpen(false)}
          maxWidth="sm"
        >
          <form onSubmit={(e) => void handleReturn(e)} className="space-y-4">
            <p className="text-xs text-text-muted">
              Số tiền tối đa có thể trả lại:{' '}
              <strong className="tabular-nums text-text-main">
                {formatVND(BigInt(selectedGift.netAmount || '0'))}
              </strong>
            </p>

            <div className="space-y-1.5">
              <label htmlFor="gift-ret-amount" className="block text-xs font-medium text-text-main">
                Số tiền trả lại (VND) *
              </label>
              <input
                id="gift-ret-amount"
                type="text"
                required
                value={returnAmount}
                inputMode="numeric"
                pattern="[0-9]+"
                aria-label="Số tiền trả lại"
                onChange={(e) => setReturnAmount(e.target.value)}
                placeholder="Số tiền..."
                className="w-full h-11 px-3 font-mono text-sm bg-surface border border-border-control rounded-control"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gift-ret-reason" className="block text-xs font-medium text-text-main">
                Lý do trả lại *
              </label>
              <textarea
                id="gift-ret-reason"
                rows={2}
                required
                value={returnReason}
                aria-label="Lý do trả lại"
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Ví dụ: Không nhận tiền mừng từ họ hàng gần..."
                className="w-full p-3 text-sm bg-surface border border-border-control rounded-control resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => setIsReturnModalOpen(false)}
                className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-control bg-[#173C33] text-white text-xs font-semibold"
              >
                Xác nhận trả lại
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* Modal: Void Gift */}
      {isVoidModalOpen && selectedGift && (
        <ModalDialog
          isOpen
          title="Hủy Bỏ Quà Mừng"
          onClose={() => setIsVoidModalOpen(false)}
          maxWidth="sm"
        >
          <form onSubmit={(e) => void handleVoid(e)} className="space-y-4">
            <p className="text-xs text-text-muted">
              Quà bị hủy sẽ được gắn nhãn và loại trừ hoàn toàn khỏi tổng kết tài chính.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="gift-void-reason" className="block text-xs font-medium text-text-main">
                Lý do hủy quà *
              </label>
              <textarea
                id="gift-void-reason"
                rows={3}
                required
                value={voidReason}
                aria-label="Lý do hủy quà"
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Ví dụ: Nhập trùng phong bì, sai thông tin khách..."
                className="w-full p-3 text-sm bg-surface border border-border-control rounded-control resize-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => setIsVoidModalOpen(false)}
                className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-control bg-danger text-white text-xs font-semibold"
              >
                Xác nhận hủy
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* Modal: Thank You */}
      {isThankModalOpen && selectedGift && (
        <ModalDialog
          isOpen
          title="Ghi Nhận Lời Cảm Ơn"
          onClose={() => setIsThankModalOpen(false)}
        >
          <form onSubmit={(e) => void handleThank(e)} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#FAF6EC] border border-[#E5D7B8] text-xs space-y-2">
              <p className="font-semibold text-[#6B5329]">Mẫu tin nhắn cảm ơn (Copy-ready):</p>
              <p className="italic text-[#6B5329]/90 leading-relaxed">{etiquetteTemplate}</p>
              <button
                type="button"
                onClick={copyTemplate}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-control bg-surface border border-[#D4BF8F] text-xs font-medium text-text-main"
              >
                {copiedTemplate ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedTemplate ? 'Đã sao chép!' : 'Sao chép mẫu tin nhắn'}
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gift-thank-channel" className="block text-xs font-medium text-text-main">
                Kênh cảm ơn *
              </label>
              <select
                id="gift-thank-channel"
                value={thankChannel}
                onChange={(e) => setThankChannel(e.target.value as typeof thankChannel)}
                className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control"
              >
                <option value="in_person">Trực tiếp tại tiệc</option>
                <option value="call">Gọi điện thoại</option>
                <option value="zalo">Nhắn tin qua Zalo</option>
                <option value="sms">Nhắn tin SMS</option>
                <option value="card">Gửi thiệp cảm ơn</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gift-thank-notes" className="block text-xs font-medium text-text-main">
                Ghi chú
              </label>
              <input
                id="gift-thank-notes"
                type="text"
                value={thankNotes}
                onChange={(e) => setThankNotes(e.target.value)}
                placeholder="Đã nhắn Zalo chúc sức khỏe..."
                className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => setIsThankModalOpen(false)}
                className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-control bg-[#173C33] text-white text-xs font-semibold"
              >
                Ghi nhận đã cảm ơn
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* Modal: Reconcile Safe Cash */}
      {isReconcileModalOpen && (
        <ModalDialog
          isOpen
          title="Đối Soát Két Tiền Thực Tế"
          onClose={() => setIsReconcileModalOpen(false)}
          maxWidth="sm"
        >
          <form onSubmit={(e) => void handleReconcile(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="gift-reconcile-input" className="block text-xs font-medium text-text-main">
                Số tiền đếm được trong két (VND) *
              </label>
              <input
                id="gift-reconcile-input"
                type="text"
                required
                value={countedCash}
                inputMode="numeric"
                pattern="[0-9]+"
                aria-label="Tiền thực đếm"
                onChange={(e) => setCountedCash(e.target.value)}
                placeholder="Nhập số tiền đếm thực tế..."
                className="w-full h-11 px-3 font-mono text-sm bg-surface border border-border-control rounded-control"
              />
            </div>

            {reconcileResult && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border ${
                  reconcileResult.isBalanced
                    ? 'bg-success-bg text-success border-success/25'
                    : 'bg-warning-bg text-warning border-warning/25'
                }`}
              >
                {reconcileResult.isBalanced
                  ? '✓ Khớp hoàn toàn 100% với số dư sổ quà!'
                  : `Chênh lệch: ${formatVND(BigInt(reconcileResult.variance))} so với sổ quà.`}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => setIsReconcileModalOpen(false)}
                className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-control bg-[#173C33] text-white text-xs font-semibold"
              >
                Kiểm tra đối soát
              </button>
            </div>
          </form>
        </ModalDialog>
      )}
    </div>
  );
};

/**
 * Scope-aware wrapper integrating active wedding event selection directly inside GiftsDashboard's Hero.
 */
export function LiveGiftsWorkspace() {
  const { currentScope, availableEvents, setScope } = useEventScope();
  const activeEvents = availableEvents;
  const eventId = activeEvents.some((e) => e.id === currentScope)
    ? currentScope
    : activeEvents[0]?.id || '';

  return (
    <GiftsDashboard
      eventId={eventId}
      events={activeEvents}
      onSelectEvent={setScope}
    />
  );
}
