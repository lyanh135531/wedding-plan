'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import type { MealType, MenuDto } from '@/schemas/catering';
import { MEAL_TYPE_META } from './menuHelpers';

export interface LiveMenuFormValues {
  name: string;
  mealType: MealType;
  description: string | null;
  isActive: boolean;
}

export interface LiveMenuModalProps {
  isOpen: boolean;
  editingMenu: MenuDto | null;
  onClose: () => void;
  onSubmit: (values: LiveMenuFormValues) => Promise<void>;
}

/**
 * Editorial modal dialog for creating or editing a banquet/buffet menu.
 */
export function LiveMenuModal({
  isOpen,
  editingMenu,
  onClose,
  onSubmit,
}: LiveMenuModalProps) {
  const [name, setName] = React.useState('');
  const [mealType, setMealType] = React.useState<MealType>('banquet');
  const [description, setDescription] = React.useState('');
  const [isActive, setIsActive] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    if (editingMenu) {
      setName(editingMenu.name);
      setMealType(editingMenu.mealType);
      setDescription(editingMenu.description ?? '');
      setIsActive(editingMenu.isActive);
    } else {
      setName('');
      setMealType('banquet');
      setDescription('');
      setIsActive(true);
    }
    setError(null);
  }, [isOpen, editingMenu]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên thực đơn không được để trống.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        mealType,
        description: description.trim() || null,
        isActive,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu thực đơn.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={editingMenu ? 'Chỉnh sửa thực đơn' : 'Tạo thực đơn mới'}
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
          <label htmlFor="menu-name-input" className="block text-xs font-medium text-text-main">
            Tên thực đơn *
          </label>
          <input
            id="menu-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Thực đơn Tiệc Tối Sảnh Ngọc"
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="menu-type-select" className="block text-xs font-medium text-text-main">
            Hình thức phục vụ
          </label>
          <select
            id="menu-type-select"
            value={mealType}
            onChange={(e) => setMealType(e.target.value as MealType)}
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          >
            {(Object.keys(MEAL_TYPE_META) as MealType[]).map((key) => (
              <option key={key} value={key}>
                {MEAL_TYPE_META[key].label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="menu-desc-input" className="block text-xs font-medium text-text-main">
            Ghi chú &amp; phong cách bàn tiệc
          </label>
          <textarea
            id="menu-desc-input"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ví dụ: Thực đơn 7 món kết hợp Á - Âu, phục vụ riêng món chay..."
            className="w-full p-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary resize-none"
          />
        </div>

        <div className="rounded-control bg-page border border-border-subtle px-3.5 py-2.5">
          <Switch
            label="Kích hoạt thực đơn chính"
            description="Hiển thị ưu tiên khi tổng hợp suất ăn và bàn giao nhà hàng"
            checked={isActive}
            onChange={setIsActive}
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
            {submitting ? 'Đang lưu...' : editingMenu ? 'Cập nhật thực đơn' : 'Tạo thực đơn'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
