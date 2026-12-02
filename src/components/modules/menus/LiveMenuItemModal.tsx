'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import type { CourseType, MenuItemDto } from '@/schemas/catering';
import {
  COURSE_TYPE_META,
  COURSE_TYPE_ORDER,
  DIETARY_FLAG_OPTIONS,
} from './menuHelpers';

export interface LiveMenuItemFormValues {
  courseType: CourseType;
  courseOrder: number;
  name: string;
  dietaryFlags: string[];
  allergens: string | null;
  notes: string | null;
}

export interface LiveMenuItemModalProps {
  isOpen: boolean;
  editingItem: MenuItemDto | null;
  defaultCourseOrder: number;
  onClose: () => void;
  onSubmit: (values: LiveMenuItemFormValues) => Promise<void>;
}

/**
 * Editorial modal dialog for adding or editing a dish inside a wedding menu.
 */
export function LiveMenuItemModal({
  isOpen,
  editingItem,
  defaultCourseOrder,
  onClose,
  onSubmit,
}: LiveMenuItemModalProps) {
  const [courseType, setCourseType] = React.useState<CourseType>('main');
  const [courseOrder, setCourseOrder] = React.useState<number>(1);
  const [name, setName] = React.useState('');
  const [dietaryFlags, setDietaryFlags] = React.useState<string[]>([]);
  const [allergens, setAllergens] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setCourseType(editingItem.courseType);
      setCourseOrder(editingItem.courseOrder);
      setName(editingItem.name);
      setDietaryFlags(editingItem.dietaryFlags ?? []);
      setAllergens(editingItem.allergens ?? '');
      setNotes(editingItem.notes ?? '');
    } else {
      setCourseType('main');
      setCourseOrder(defaultCourseOrder);
      setName('');
      setDietaryFlags([]);
      setAllergens('');
      setNotes('');
    }
    setError(null);
  }, [isOpen, editingItem, defaultCourseOrder]);

  const toggleFlag = (flag: string) => {
    setDietaryFlags((prev) =>
      prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên món ăn không được để trống.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        courseType,
        courseOrder: Number.isFinite(courseOrder) ? courseOrder : 1,
        name: name.trim(),
        dietaryFlags,
        allergens: allergens.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu món ăn.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={editingItem ? 'Chỉnh sửa món ăn' : 'Thêm món ăn vào thực đơn'}
      maxWidth="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-control bg-danger-bg border border-danger/25 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="dish-name-input" className="block text-xs font-medium text-text-main">
            Tên món ăn / Đồ uống *
          </label>
          <input
            id="dish-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Súp bào ngư vi cá hoặc Bò Wagyu sốt tiêu đen"
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="dish-course-select" className="block text-xs font-medium text-text-main">
              Nhóm món
            </label>
            <select
              id="dish-course-select"
              value={courseType}
              onChange={(e) => setCourseType(e.target.value as CourseType)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            >
              {COURSE_TYPE_ORDER.map((type) => (
                <option key={type} value={type}>
                  {COURSE_TYPE_META[type].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dish-order-input" className="block text-xs font-medium text-text-main">
              Thứ tự phục vụ
            </label>
            <input
              id="dish-order-input"
              type="number"
              min={1}
              max={50}
              value={courseOrder}
              onChange={(e) => setCourseOrder(Number(e.target.value) || 1)}
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-text-main">
            Nhãn chế độ ăn &amp; lưu ý phục vụ
          </span>
          <div className="flex flex-wrap gap-1.5">
            {DIETARY_FLAG_OPTIONS.map((opt) => {
              const selected = dietaryFlags.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleFlag(opt.value)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                    selected
                      ? 'bg-[#173C33] text-[#EFE1BE] border-[#173C33]'
                      : 'bg-surface text-text-muted border-border-subtle hover:text-text-main hover:bg-page'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="dish-allergens-input" className="block text-xs font-medium text-text-main">
            Thành phần dễ dị ứng (nếu có)
          </label>
          <input
            id="dish-allergens-input"
            type="text"
            value={allergens}
            onChange={(e) => setAllergens(e.target.value)}
            placeholder="Ví dụ: Hải sản có vỏ, đậu phộng, sữa..."
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="dish-notes-input" className="block text-xs font-medium text-text-main">
            Ghi chú cho bếp / nhà hàng
          </label>
          <input
            id="dish-notes-input"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ví dụ: Lên món sau phần phát biểu khai tiệc..."
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-10 px-4 rounded-control border border-border-control bg-surface text-xs font-medium text-text-main hover:bg-page transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-4 rounded-control bg-[#173C33] text-white hover:bg-[#1E4C41] disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            {submitting ? 'Đang lưu...' : editingItem ? 'Lưu thay đổi' : 'Thêm món ăn'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
