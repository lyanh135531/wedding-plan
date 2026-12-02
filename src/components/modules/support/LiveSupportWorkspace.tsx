'use client';

import * as React from 'react';
import {
  Clock,
  Edit3,
  Phone,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useRole } from '@/context/RoleContext';
import { useEventScope } from '@/context/EventScopeContext';
import { api, jsonBody } from '@/lib/api/request';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useLoadState } from '@/components/common/useLoadState';
import {
  SUPPORT_ROLES,
  type SupportAssignmentDto,
  type SupportRole,
} from '@/schemas/support';
import { LiveSupportModal, type LiveSupportFormValues } from './LiveSupportModal';
import {
  SUPPORT_ROLE_META,
  type AnySupportMember,
  computeSupportSummary,
  filterSupportMembers,
  getInitials,
} from './supportHelpers';

const QUICK_ROLE_TABS: ReadonlyArray<{ value: SupportRole | 'all'; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'dieu_phoi', label: 'Điều phối' },
  { value: 'mc', label: 'MC' },
  { value: 'phu_dau', label: 'Phù dâu' },
  { value: 'phu_re', label: 'Phù rể' },
  { value: 'nguoi_than', label: 'Người thân' },
];

/**
 * Editorial wedding day support party directory, roles, contacts, and backup coordinators.
 */
export function LiveSupportWorkspace() {
  const { isOwner } = useRole();
  const { currentScope, availableEvents, setScope } = useEventScope();

  const activeEvents = availableEvents;
  const eventId = activeEvents.some((ev) => ev.id === currentScope)
    ? currentScope
    : activeEvents[0]?.id || '';
  const activeEvent = activeEvents.find((ev) => ev.id === eventId) ?? null;

  const [members, setMembers] = React.useState<AnySupportMember[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const { loading, refreshing, beginLoad, markLoaded, finishLoad } = useLoadState();

  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<SupportRole | 'all'>('all');

  const [modalTarget, setModalTarget] = React.useState<SupportAssignmentDto | null | undefined>(
    undefined
  );
  const [deleteTarget, setDeleteTarget] = React.useState<AnySupportMember | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const generation = React.useRef(0);

  const load = React.useCallback(async () => {
    const request = ++generation.current;
    const scopeKey = eventId || 'none';
    setError(null);
    beginLoad(scopeKey);
    try {
      if (!eventId) {
        setMembers([]);
        markLoaded(scopeKey);
        return;
      }
      const res = await api<{ data: AnySupportMember[] }>(
        `/api/v1/support/members?eventId=${eventId}`
      );
      if (request === generation.current) {
        setMembers(res.data ?? []);
        markLoaded(scopeKey);
      }
    } catch (failure) {
      if (request === generation.current) {
        setError((failure as Error).message || 'Không thể tải danh sách đội hỗ trợ.');
        finishLoad();
      }
    }
  }, [eventId, beginLoad, markLoaded, finishLoad]);

  React.useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [load]);

  const summary = React.useMemo(() => computeSupportSummary(members), [members]);
  const shown = React.useMemo(
    () => filterSupportMembers(members, { search, roleFilter }),
    [members, search, roleFilter]
  );

  const handleSave = async (values: LiveSupportFormValues) => {
    if (!eventId) throw new Error('Vui lòng chọn buổi lễ.');
    if (modalTarget) {
      await api(`/api/v1/support/members/${modalTarget.id}`, {
        method: 'PATCH',
        body: jsonBody({ ...values, version: modalTarget.version }),
      });
      setNotice(`Đã cập nhật thông tin "${values.name}".`);
    } else {
      await api('/api/v1/support/members', {
        method: 'POST',
        body: jsonBody({ eventId, ...values }),
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      });
      setNotice(`Đã thêm "${values.name}" vào đội hỗ trợ.`);
    }
    await load();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/v1/support/members/${deleteTarget.id}?version=${deleteTarget.version}`, {
        method: 'DELETE',
      });
      setNotice(`Đã xóa "${deleteTarget.name}" khỏi đội hỗ trợ.`);
      setDeleteTarget(null);
      await load();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể xóa thành viên.');
    } finally {
      setDeleting(false);
    }
  };

  if (activeEvents.length === 0) {
    return (
      <EmptyState
        type="no_data"
        title="Chưa có buổi lễ nào"
        description="Vui lòng thiết lập buổi lễ trong Cài đặt chung trước khi phân công đội hỗ trợ."
        icon={<Shield className="w-7 h-7 text-accent" strokeWidth={1.4} />}
        action={{
          label: 'Đi tới Cài đặt chung',
          onClick: () => {
            window.location.assign('/settings');
          },
        }}
      />
    );
  }

  const hasFilters = Boolean(search.trim() || roleFilter !== 'all');

  return (
    <div className="max-w-7xl mx-auto space-y-5" aria-busy={refreshing}>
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
                  <Shield className="w-3 h-3 text-[#D4BF8F]" aria-hidden="true" />
                  Nhân sự vận hành ngày cưới
                </span>

                {activeEvents.length > 1 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-0.5 text-[11px] text-white/90">
                    <span className="text-white/65">Buổi lễ:</span>
                    <select
                      aria-label="Chọn buổi lễ cho đội hỗ trợ"
                      value={eventId}
                      onChange={(e) => setScope(e.target.value)}
                      className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
                    >
                      {activeEvents.map((ev) => (
                        <option key={ev.id} value={ev.id} className="text-text-main bg-surface">
                          {ev.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : activeEvent ? (
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-0.5 text-[11px] text-white/85">
                    {activeEvent.name}
                  </span>
                ) : null}
              </div>

              <h1 className="font-serif text-2xl sm:text-[30px] font-medium tracking-tight text-white leading-tight">
                Đội Hỗ Trợ &amp; Phù Dâu Rể
              </h1>
              <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                Quản lý danh bạ liên hệ nhanh cho MC, điều phối viên, phù dâu rể và các thành viên phụ trách trực tiếp trong buổi lễ.
              </p>
            </div>

            {isOwner && (
              <button
                type="button"
                disabled={loading}
                onClick={() => setModalTarget(null)}
                className="inline-flex items-center justify-center gap-1.5 rounded-control bg-[#D4BF8F] text-[#173C33] hover:bg-[#DFCE9F] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors shrink-0 self-start"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Thêm thành viên
              </button>
            )}
          </div>

          {/* 4 Glass KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className="text-left rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/70 block">Tổng thành viên</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && members.length === 0 ? '—' : `${summary.totalMembers} người`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Đội ngũ vận hành buổi lễ
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRoleFilter('dieu_phoi')}
              className="text-left rounded-xl bg-white/10 border border-[#D4BF8F]/35 hover:bg-white/15 px-3.5 py-2.5 transition-colors"
            >
              <span className="text-[11px] text-white/75 block">Điều phối &amp; MC</span>
              <span className="text-lg sm:text-xl font-semibold text-[#EFE1BE] tabular-nums block mt-0.5">
                {loading && members.length === 0 ? '—' : `${summary.coordinatorsCount} người`}
              </span>
              <span className="text-[11px] text-white/70 block mt-0.5">
                Chủ chốt giữ nhịp kịch bản
              </span>
            </button>

            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
              <span className="text-[11px] text-white/70 block">Đã chia sẻ gia đình</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && members.length === 0 ? '—' : `${summary.sharedCount} người`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Hiển thị cho người nhà liên hệ
              </span>
            </div>

            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5">
              <span className="text-[11px] text-white/70 block">Có phương án dự phòng</span>
              <span className="text-lg sm:text-xl font-semibold text-white tabular-nums block mt-0.5">
                {loading && members.length === 0 ? '—' : `${summary.withBackupCount} người`}
              </span>
              <span className="text-[11px] text-white/65 block mt-0.5">
                Sẵn sàng người thay thế
              </span>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <Alert variant="danger" action={{ label: 'Thử lại', onClick: () => void load() }}>
          {error}
        </Alert>
      )}

      {notice && (
        <Alert variant="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {/* Search & Role Filter Strip */}
      <section className="surface-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tìm thành viên hỗ trợ"
            placeholder="Tìm theo tên, số điện thoại, vai trò hoặc nhiệm vụ..."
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
          {QUICK_ROLE_TABS.map((pill) => (
            <button
              key={pill.value}
              type="button"
              onClick={() => setRoleFilter(pill.value)}
              className={`h-9 px-3 rounded-full text-xs font-medium border transition-colors ${
                roleFilter === pill.value
                  ? 'bg-[#173C33] text-[#F6F3E9] border-[#173C33]'
                  : 'bg-surface text-text-muted border-border-subtle hover:text-text-main'
              }`}
            >
              {pill.label}
            </button>
          ))}

          <select
            aria-label="Lọc theo vai trò"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as SupportRole | 'all')}
            className="h-9 px-2.5 text-xs bg-surface border border-border-control rounded-control text-text-main focus:outline-none focus:border-primary"
          >
            <option value="all">Mọi vai trò</option>
            {SUPPORT_ROLES.map((role) => (
              <option key={role} value={role}>
                {SUPPORT_ROLE_META[role].label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setRoleFilter('all');
              }}
              className="h-9 px-2.5 text-xs font-medium text-danger hover:bg-danger-bg/60 rounded-control border border-danger/20 whitespace-nowrap transition-colors"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </section>

      {/* Loading Skeleton */}
      {loading && members.length === 0 && (
        <div role="status" className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <span className="sr-only">Đang tải danh sách đội hỗ trợ...</span>
          {[1, 2, 3, 4].map((card) => (
            <div key={card} className="surface-card p-5 space-y-3">
              <div className="h-5 w-40 bg-border-subtle rounded" />
              <div className="h-4 w-56 bg-border-subtle/60 rounded" />
              <div className="h-10 w-full bg-border-subtle/50 rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && shown.length === 0 && (
        <EmptyState
          type={hasFilters ? 'no_filter_match' : 'no_data'}
          title={
            hasFilters
              ? 'Không tìm thấy thành viên khớp bộ lọc'
              : 'Chưa có thành viên nào trong đội hỗ trợ'
          }
          description={
            hasFilters
              ? 'Thử xóa từ khóa hoặc chuyển vai trò để xem lại toàn bộ đội ngũ.'
              : 'Thêm phù dâu, phù rể, MC và điều phối viên để dễ dàng liên hệ khẩn cấp trong ngày cưới.'
          }
          icon={<Sparkles className="w-7 h-7 text-accent" strokeWidth={1.4} />}
          action={
            hasFilters
              ? {
                  label: 'Xóa bộ lọc',
                  onClick: () => {
                    setSearch('');
                    setRoleFilter('all');
                  },
                }
              : isOwner
              ? { label: 'Thêm thành viên đầu tiên', onClick: () => setModalTarget(null) }
              : undefined
          }
        />
      )}

      {/* Support Members Directory Grid */}
      {!loading && shown.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shown.map((member) => (
            <article key={member.id} className="surface-card p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#173C33] text-[#EFE1BE] flex items-center justify-center text-xs font-semibold tracking-wider shrink-0">
                    {getInitials(member.name)}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-lg font-medium text-text-main leading-snug truncate">
                        {member.name}
                      </h2>
                      {isOwner && (
                        <StatusBadge
                          size="sm"
                          variant={member.isShared ? 'success' : 'neutral'}
                          text={member.isShared ? 'Chia sẻ gia đình' : 'Riêng tư'}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {member.roles.map((r) => {
                        const meta = SUPPORT_ROLE_META[r] ?? SUPPORT_ROLE_META.khac;
                        return (
                          <span
                            key={r}
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {isOwner && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setModalTarget(member as SupportAssignmentDto)}
                      aria-label={`Sửa ${member.name}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-control border border-border-control bg-surface hover:bg-page text-text-main transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(member)}
                      aria-label={`Xóa ${member.name}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-control border border-danger/25 text-danger hover:bg-danger-bg/60 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-text-muted pt-1 border-t border-border-subtle/70">
                <a
                  href={`tel:${member.phone}`}
                  className="inline-flex items-center gap-1 text-primary font-semibold hover:underline tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  {member.phone}
                </a>

                {member.arrivalTime && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    Có mặt: {member.arrivalTime}
                  </span>
                )}
              </div>

              {member.duties && (
                <p className="rounded-xl bg-page/80 border border-border-subtle px-3.5 py-2.5 text-xs text-text-main leading-relaxed">
                  {member.duties}
                </p>
              )}

              {(member.backupName || member.backupPhone || (isOwner && member.attireNotes)) && (
                <div className="flex flex-col gap-1 text-xs text-text-muted">
                  {(member.backupName || member.backupPhone) && (
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                      Dự phòng:{' '}
                      <strong className="font-medium text-text-main">
                        {member.backupName || 'Người thay thế'}
                      </strong>
                      {member.backupPhone && (
                        <span className="tabular-nums">({member.backupPhone})</span>
                      )}
                    </span>
                  )}
                  {isOwner && member.attireNotes && (
                    <span className="text-[11px] text-[#8A6D3B]">
                      Ghi chú riêng: {member.attireNotes}
                    </span>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {isOwner && (
        <>
          <LiveSupportModal
            isOpen={modalTarget !== undefined}
            editing={modalTarget ?? null}
            onClose={() => setModalTarget(undefined)}
            onSubmit={handleSave}
          />

          <ConfirmDialog
            isOpen={deleteTarget !== null}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={() => void handleConfirmDelete()}
            title="Xóa thành viên đội hỗ trợ?"
            description={`Bạn có chắc muốn gỡ "${deleteTarget?.name ?? ''}" khỏi danh sách hỗ trợ của buổi lễ?`}
            confirmLabel="Xóa thành viên"
            variant="danger"
            isLoading={deleting}
          />
        </>
      )}
    </div>
  );
}
