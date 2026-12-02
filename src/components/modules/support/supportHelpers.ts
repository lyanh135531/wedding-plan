import {
  SUPPORT_ROLES,
  type SupportAssignmentDto,
  type SupportAssignmentFamilyDto,
  type SupportRole,
} from '@/schemas/support';
import { removeVietnameseDiacritics } from '@/lib/utils';

export type AnySupportMember = SupportAssignmentDto | SupportAssignmentFamilyDto;

export const SUPPORT_ROLE_META: Record<
  SupportRole,
  { label: string; badgeClass: string }
> = {
  co_dau: {
    label: 'Cô dâu',
    badgeClass: 'bg-[#FAF6EC] text-[#8A6D3B] border-[#E6D7B6]',
  },
  chu_re: {
    label: 'Chú rể',
    badgeClass: 'bg-[#173C33]/10 text-[#173C33] border-[#173C33]/25',
  },
  phu_dau: {
    label: 'Phù dâu',
    badgeClass: 'bg-[#FAF6EC] text-[#8A6D3B] border-[#E6D7B6]',
  },
  phu_re: {
    label: 'Phù rể',
    badgeClass: 'bg-info-bg text-info border-info/25',
  },
  mc: {
    label: 'MC / Dẫn lễ',
    badgeClass: 'bg-primary/10 text-primary border-primary/20',
  },
  dieu_phoi: {
    label: 'Điều phối / Planner',
    badgeClass: 'bg-success-bg text-success border-success/25',
  },
  nguoi_than: {
    label: 'Người thân hỗ trợ',
    badgeClass: 'bg-page text-text-main border-border-subtle',
  },
  nha_cung_cap: {
    label: 'Đại diện NCC',
    badgeClass: 'bg-warning-bg text-warning border-warning/25',
  },
  khac: {
    label: 'Vai trò khác',
    badgeClass: 'bg-page text-text-muted border-border-subtle',
  },
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Compute aggregate summary counters for the support directory.
 */
export function computeSupportSummary(members: AnySupportMember[]) {
  let sharedCount = 0;
  let coordinatorsCount = 0;
  let withBackupCount = 0;

  for (const m of members) {
    if (m.isShared) sharedCount++;
    if (m.roles.some((r) => r === 'dieu_phoi' || r === 'mc')) coordinatorsCount++;
    if (m.backupName || m.backupPhone) withBackupCount++;
  }

  return {
    totalMembers: members.length,
    sharedCount,
    coordinatorsCount,
    withBackupCount,
  };
}

/**
 * Filter wedding support party members diacritic-insensitively by keyword and role filter.
 */
export function filterSupportMembers(
  members: AnySupportMember[],
  filters: {
    search: string;
    roleFilter: SupportRole | 'all';
  }
): AnySupportMember[] {
  const norm = removeVietnameseDiacritics(filters.search.trim());

  return members.filter((member) => {
    if (filters.roleFilter !== 'all' && !member.roles.includes(filters.roleFilter)) {
      return false;
    }

    if (norm) {
      const roleLabels = member.roles
        .map((r) => SUPPORT_ROLE_META[r]?.label ?? r)
        .join(' ');
      const haystack = removeVietnameseDiacritics(
        `${member.name} ${member.phone} ${member.duties ?? ''} ${member.backupName ?? ''} ${member.arrivalTime ?? ''} ${member.attireNotes ?? ''} ${roleLabels}`
      );
      if (!haystack.includes(norm)) return false;
    }

    return true;
  });
}

export { SUPPORT_ROLES };
