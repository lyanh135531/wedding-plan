'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  SUPPORT_ROLES,
  type SupportAssignmentDto,
  type SupportRole,
} from '@/schemas/support';
import { SUPPORT_ROLE_META } from './supportHelpers';

export interface LiveSupportFormValues {
  name: string;
  phone: string;
  roles: SupportRole[];
  arrivalTime: string | null;
  backupName: string | null;
  backupPhone: string | null;
  attireNotes: string | null;
  duties: string | null;
  isShared: boolean;
}

export interface LiveSupportModalProps {
  isOpen: boolean;
  editing: SupportAssignmentDto | null;
  onClose: () => void;
  onSubmit: (values: LiveSupportFormValues) => Promise<void>;
}

/**
 * Editorial modal dialog for creating or editing a wedding day support party member.
 */
export function LiveSupportModal({
  isOpen,
  editing,
  onClose,
  onSubmit,
}: LiveSupportModalProps) {
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [roles, setRoles] = React.useState<SupportRole[]>(['dieu_phoi']);
  const [arrivalTime, setArrivalTime] = React.useState('');
  const [duties, setDuties] = React.useState('');
  const [backupName, setBackupName] = React.useState('');
  const [backupPhone, setBackupPhone] = React.useState('');
  const [attireNotes, setAttireNotes] = React.useState('');
  const [isShared, setIsShared] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setName(editing.name);
      setPhone(editing.phone);
      setRoles(editing.roles.length > 0 ? editing.roles : ['dieu_phoi']);
      setArrivalTime(editing.arrivalTime ?? '');
      setDuties(editing.duties ?? '');
      setBackupName(editing.backupName ?? '');
      setBackupPhone(editing.backupPhone ?? '');
      setAttireNotes(editing.attireNotes ?? '');
      setIsShared(editing.isShared);
    } else {
      setName('');
      setPhone('');
      setRoles(['dieu_phoi']);
      setArrivalTime('');
      setDuties('');
      setBackupName('');
      setBackupPhone('');
      setAttireNotes('');
      setIsShared(true);
    }
    setError(null);
  }, [isOpen, editing]);

  const toggleRole = (role: SupportRole) => {
    setRoles((prev) =>
      prev.includes(role) ? prev.filter((item) => item !== role) : [...prev, role]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên thành viên hỗ trợ không được để trống.');
      return;
    }
    if (!phone.trim()) {
      setError('Vui lòng nhập số điện thoại liên hệ.');
      return;
    }
    if (roles.length === 0) {
      setError('Cần chọn ít nhất một vai trò trong đội hỗ trợ.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        phone: phone.trim(),
        roles,
        arrivalTime: arrivalTime.trim() || null,
        backupName: backupName.trim() || null,
        backupPhone: backupPhone.trim() || null,
        attireNotes: attireNotes.trim() || null,
        duties: duties.trim() || null,
        isShared,
      });
      onClose();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể lưu thành viên hỗ trợ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? 'Cập nhật thành viên hỗ trợ' : 'Thêm thành viên đội hỗ trợ'}
      maxWidth="lg"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="supp-name-input" className="block text-xs font-medium text-text-main">
              Họ và tên *
            </label>
            <input
              id="supp-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Lê Tuyết Mai"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="supp-phone-input" className="block text-xs font-medium text-text-main">
              Số điện thoại *
            </label>
            <input
              id="supp-phone-input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-text-main">
            Vai trò đảm nhận (chọn 1 hoặc nhiều) *
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SUPPORT_ROLES.map((role) => {
              const selected = roles.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => toggleRole(role)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                    selected
                      ? 'bg-[#173C33] text-[#EFE1BE] border-[#173C33]'
                      : 'bg-surface text-text-muted border-border-subtle hover:text-text-main hover:bg-page'
                  }`}
                >
                  {SUPPORT_ROLE_META[role].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="supp-arrival-input" className="block text-xs font-medium text-text-main">
              Giờ có mặt dự kiến
            </label>
            <input
              id="supp-arrival-input"
              type="text"
              value={arrivalTime}
              onChange={(e) => setArrivalTime(e.target.value)}
              placeholder="Ví dụ: 06:00 sáng tại nhà gái"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="supp-duties-input" className="block text-xs font-medium text-text-main">
              Nhiệm vụ phụ trách
            </label>
            <input
              id="supp-duties-input"
              type="text"
              value={duties}
              onChange={(e) => setDuties(e.target.value)}
              placeholder="Ví dụ: Giữ nhẫn cưới, đón khách sảnh..."
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="supp-backup-name" className="block text-xs font-medium text-text-main">
              Người dự phòng thay thế
            </label>
            <input
              id="supp-backup-name"
              type="text"
              value={backupName}
              onChange={(e) => setBackupName(e.target.value)}
              placeholder="Ví dụ: Anh Hoàng"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="supp-backup-phone" className="block text-xs font-medium text-text-main">
              SĐT người dự phòng
            </label>
            <input
              id="supp-backup-phone"
              type="tel"
              value={backupPhone}
              onChange={(e) => setBackupPhone(e.target.value)}
              placeholder="0909888777"
              className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="supp-attire-input" className="block text-xs font-medium text-text-main">
            Ghi chú trang phục / riêng tư (chỉ chủ sở hữu thấy)
          </label>
          <input
            id="supp-attire-input"
            type="text"
            value={attireNotes}
            onChange={(e) => setAttireNotes(e.target.value)}
            placeholder="Ví dụ: Áo dài be đồng phục đội phù dâu..."
            className="w-full h-11 px-3 text-sm bg-surface border border-border-control rounded-control focus:outline-none focus:border-primary"
          />
        </div>

        <div className="rounded-control bg-page border border-border-subtle px-3.5 py-2.5">
          <Switch
            label="Chia sẻ danh bạ với người nhà"
            description="Cho phép gia đình liên hệ thành viên này trong ngày lễ"
            checked={isShared}
            onChange={setIsShared}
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
            {submitting ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm thành viên'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
