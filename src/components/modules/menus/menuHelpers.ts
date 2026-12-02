import type {
  CateringSnapshotDto,
  CourseType,
  GuestMealSelectionDto,
  MealSummaryDto,
  MealTier,
  MealType,
  MenuDto,
  MenuItemDto,
} from '@/schemas/catering';
import { removeVietnameseDiacritics } from '@/lib/utils';

export const MEAL_TYPE_META: Record<
  MealType,
  { label: string; badgeVariant: 'warning' | 'info' | 'neutral' }
> = {
  banquet: { label: 'Tiệc bàn', badgeVariant: 'warning' },
  buffet: { label: 'Buffet', badgeVariant: 'info' },
  cocktail: { label: 'Cocktail / Teabreak', badgeVariant: 'neutral' },
};

export const COURSE_TYPE_ORDER: CourseType[] = ['appetizer', 'main', 'dessert', 'beverage'];

export const COURSE_TYPE_META: Record<
  CourseType,
  { label: string; shortLabel: string; accentClass: string }
> = {
  appetizer: {
    label: 'Khai vị',
    shortLabel: 'Khai vị',
    accentClass: 'bg-[#FAF6EC] text-[#8A6D3B] border-[#E6D7B6]',
  },
  main: {
    label: 'Món chính',
    shortLabel: 'Món chính',
    accentClass: 'bg-primary/10 text-primary border-primary/20',
  },
  dessert: {
    label: 'Tráng miệng',
    shortLabel: 'Tráng miệng',
    accentClass: 'bg-info-bg text-info border-info/20',
  },
  beverage: {
    label: 'Đồ uống',
    shortLabel: 'Đồ uống',
    accentClass: 'bg-page text-text-muted border-border-subtle',
  },
};

export const MEAL_TIER_META: Record<
  MealTier,
  { label: string; pillClass: string }
> = {
  standard: {
    label: 'Tiêu chuẩn',
    pillClass: 'bg-page text-text-main border-border-subtle',
  },
  vegetarian: {
    label: 'Ăn chay',
    pillClass: 'bg-success-bg text-success border-success/25',
  },
  child: {
    label: 'Trẻ em',
    pillClass: 'bg-info-bg text-info border-info/25',
  },
  special: {
    label: 'Ăn kiêng / Đặc biệt',
    pillClass: 'bg-warning-bg text-warning border-warning/25',
  },
};

export const DIETARY_FLAG_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'vegetarian', label: 'Món chay' },
  { value: 'seafood', label: 'Hải sản' },
  { value: 'gluten_free', label: 'Không gluten' },
  { value: 'kids', label: 'Phù hợp trẻ em' },
  { value: 'halal', label: 'Halal' },
  { value: 'nut_free', label: 'Không hạt' },
];

export interface MenuCourseGroup {
  courseType: CourseType;
  label: string;
  items: MenuItemDto[];
}

/**
 * Group and sort menu dishes by canonical course progression and course order.
 */
export function groupCoursesByType(items: MenuItemDto[]): MenuCourseGroup[] {
  return COURSE_TYPE_ORDER.map((courseType) => {
    const grouped = items
      .filter((item) => item.courseType === courseType)
      .sort((a, b) => a.courseOrder - b.courseOrder || a.name.localeCompare(b.name, 'vi'));

    return {
      courseType,
      label: COURSE_TYPE_META[courseType].label,
      items: grouped,
    };
  }).filter((group) => group.items.length > 0);
}

/**
 * Format an ISO timestamp deterministically in Ho Chi Minh timezone as DD/MM/YYYY HH:mm.
 */
export function formatSnapshotTimestamp(iso: string | null | undefined): string {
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
 * Compute unified menu and catering KPI summary across live records.
 */
export function computeMenuWorkspaceSummary(
  menus: MenuDto[],
  itemsByMenu: Record<string, MenuItemDto[]>,
  summary: MealSummaryDto | null,
  snapshots: CateringSnapshotDto[]
) {
  const activeMenusCount = menus.filter((menu) => menu.isActive).length;
  const totalDishesCount = menus.reduce(
    (sum, menu) => sum + (itemsByMenu[menu.id]?.length ?? 0),
    0
  );
  const specialDietaryMeals =
    (summary?.vegetarianMeals ?? 0) +
    (summary?.childMeals ?? 0) +
    (summary?.specialMeals ?? 0);
  const latestSnapshot = snapshots[0] ?? null;

  return {
    totalMenusCount: menus.length,
    activeMenusCount,
    totalDishesCount,
    totalMeals: summary?.totalMeals ?? 0,
    confirmedGuestsCount: summary?.confirmedGuestsCount ?? 0,
    bufferMeals: summary?.bufferMeals ?? 0,
    specialDietaryMeals,
    missingMealSelectionCount: summary?.missingMealSelectionCount ?? 0,
    latestSnapshot,
  };
}

export interface GuestMealRow {
  guestId: string;
  guestName: string;
  sideLabel: string;
  ageTier: 'adult' | 'child' | 'baby';
  selection: GuestMealSelectionDto | null;
}

/**
 * Filter confirmed guest meal allocation rows by diacritic-insensitive query and tier filter.
 */
export function filterGuestMealRows(
  rows: GuestMealRow[],
  search: string,
  tierFilter: MealTier | 'all' | 'unselected'
): GuestMealRow[] {
  const normSearch = removeVietnameseDiacritics(search.trim());

  return rows.filter((row) => {
    if (tierFilter === 'unselected' && row.selection !== null) return false;
    if (tierFilter !== 'all' && tierFilter !== 'unselected') {
      if ((row.selection?.mealTier ?? 'standard') !== tierFilter) return false;
    }

    if (normSearch) {
      const target = removeVietnameseDiacritics(
        `${row.guestName} ${row.selection?.dietaryNotes ?? ''} ${row.selection?.allergyNotes ?? ''}`
      );
      if (!target.includes(normSearch)) return false;
    }

    return true;
  });
}
