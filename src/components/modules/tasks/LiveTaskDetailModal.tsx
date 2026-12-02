'use client';

import * as React from 'react';
import { CheckSquare, GitBranch, Plus, Trash2 } from 'lucide-react';
import { ModalDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { api, jsonBody } from '@/lib/api/request';
import type { LiveTaskDetail, LiveTaskRecord } from './taskHelpers';

export interface LiveTaskDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskId: string | null;
  allTasks: LiveTaskRecord[];
  onUpdated: () => Promise<void>;
}

const selectClass =
  'w-full min-h-10 rounded-control border border-border-control bg-surface px-3 py-1.5 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50';

export const LiveTaskDetailModal: React.FC<LiveTaskDetailModalProps> = ({
  isOpen,
  onClose,
  taskId,
  allTasks,
  onUpdated,
}) => {
  const [detail, setDetail] = React.useState<LiveTaskDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [newCheckTitle, setNewCheckTitle] = React.useState('');
  const [selectedPrereqId, setSelectedPrereqId] = React.useState('');

  const fetchDetail = React.useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ data: LiveTaskDetail }>(
        `/api/v1/tasks/${encodeURIComponent(taskId)}`
      );
      setDetail(res.data);
    } catch (failure) {
      setError((failure as Error).message || 'Không thể tải chi tiết công việc.');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  React.useEffect(() => {
    if (!isOpen || !taskId) return;
    setNewCheckTitle('');
    setSelectedPrereqId('');
    void fetchDetail();
  }, [isOpen, taskId, fetchDetail]);

  const handleToggleChecklist = async (itemId: string, checked: boolean) => {
    if (!taskId || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/tasks/${encodeURIComponent(taskId)}/checklist`, {
        method: 'PATCH',
        body: jsonBody({ item_id: itemId, is_completed: checked }),
      });
      await fetchDetail();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể cập nhật mục checklist.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCheckTitle.trim();
    if (!taskId || !trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/tasks/${encodeURIComponent(taskId)}/checklist`, {
        method: 'POST',
        body: jsonBody({ title: trimmed }),
      });
      setNewCheckTitle('');
      await fetchDetail();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể thêm mục checklist.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDependency = async () => {
    if (!taskId || !selectedPrereqId || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/tasks/${encodeURIComponent(taskId)}/dependencies`, {
        method: 'POST',
        body: jsonBody({ prerequisite_task_id: selectedPrereqId }),
      });
      setSelectedPrereqId('');
      await fetchDetail();
      await onUpdated();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể thêm công việc tiên quyết.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveDependency = async (dependencyId: string) => {
    if (!taskId || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(
        `/api/v1/tasks/${encodeURIComponent(taskId)}/dependencies?dependencyId=${encodeURIComponent(dependencyId)}`,
        { method: 'DELETE' }
      );
      await fetchDetail();
      await onUpdated();
    } catch (failure) {
      setError((failure as Error).message || 'Không thể gỡ phụ thuộc.');
    } finally {
      setBusy(false);
    }
  };

  const availablePrerequisites = React.useMemo(() => {
    const existingIds = new Set(
      (detail?.dependencies || []).map((d) => d.prerequisiteTaskId).filter(Boolean)
    );
    return allTasks.filter((t) => t.id !== taskId && !existingIds.has(t.id));
  }, [allTasks, taskId, detail]);

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title={detail?.title || 'Checklist & Việc tiên quyết'}
      description="Chia nhỏ đầu việc con và liên kết các việc cần làm trước."
      maxWidth="md"
      footer={
        <Button type="button" variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      {loading && !detail ? (
        <div className="py-8 text-center text-sm text-text-muted">Đang tải chi tiết...</div>
      ) : (
        <div className="space-y-5">
          {error && <Alert variant="danger">{error}</Alert>}

          {/* Checklist Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-primary-luxury">
                Checklist con ({detail?.checklist.length || 0})
              </h3>
            </div>

            {detail?.checklist.length ? (
              <ul className="space-y-1.5">
                {detail.checklist.map((item) => (
                  <li key={item.id}>
                    <label className="flex items-center gap-2.5 rounded-control border border-border-subtle bg-[#FAF8F4] px-3 py-2 text-sm cursor-pointer hover:border-border-control">
                      <input
                        type="checkbox"
                        checked={item.isCompleted}
                        disabled={busy}
                        onChange={(e) => void handleToggleChecklist(item.id, e.target.checked)}
                        className="h-4 w-4 rounded border-border-control text-primary focus:ring-primary"
                      />
                      <span
                        className={
                          item.isCompleted ? 'line-through text-text-muted' : 'text-text-main'
                        }
                      >
                        {item.title}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-text-muted">Chưa có mục checklist nào.</p>
            )}

            <form onSubmit={handleAddChecklist} className="flex items-center gap-2">
              <input
                type="text"
                value={newCheckTitle}
                disabled={busy}
                onChange={(e) => setNewCheckTitle(e.target.value)}
                placeholder="Thêm việc nhỏ cần kiểm tra..."
                className="flex-1 min-h-10 rounded-control border border-border-control bg-surface px-3 py-1.5 text-sm text-text-main focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={busy || !newCheckTitle.trim()}
                leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Thêm
              </Button>
            </form>
          </div>

          {/* Prerequisites Section */}
          <div className="pt-4 border-t border-border-subtle space-y-3">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#B68B2D]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-primary-luxury">
                Việc cần xong trước ({detail?.dependencies.length || 0})
              </h3>
            </div>

            {detail?.dependencies.length ? (
              <ul className="space-y-1.5">
                {detail.dependencies.map((dep) => (
                  <li
                    key={dep.id}
                    className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-text-main truncate">
                      {dep.prerequisiteTitle}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRemoveDependency(dep.id)}
                      className="inline-flex items-center gap-1 text-danger hover:underline shrink-0"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      Gỡ
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-text-muted">Chưa phụ thuộc công việc nào.</p>
            )}

            <div className="flex items-center gap-2">
              <select
                className={selectClass}
                value={selectedPrereqId}
                disabled={busy}
                onChange={(e) => setSelectedPrereqId(e.target.value)}
                aria-label="Chọn việc tiên quyết"
              >
                <option value="">Chọn việc cần hoàn thành trước...</option>
                {availablePrerequisites.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy || !selectedPrereqId}
                onClick={() => void handleAddDependency()}
              >
                Liên kết
              </Button>
            </div>
          </div>
        </div>
      )}
    </ModalDialog>
  );
};
