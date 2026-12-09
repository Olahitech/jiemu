import { useEffect, useState } from 'react';
import { HardDrive, History, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { formatBytes, formatDateTime } from '@/lib/format';
import {
  projectRepository,
  type ProjectSnapshot,
  type StorageInfo,
} from '@/services/projectRepository';
import { useEditorStore } from '@/store/editorStore';
import { useUIStore } from '@/store/uiStore';

interface SnapshotDialogProps {
  open: boolean;
  projectId: string;
  onClose: () => void;
}

export function SnapshotDialog({ open, projectId, onClose }: SnapshotDialogProps) {
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const pushToast = useUIStore((state) => state.pushToast);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setLoading(true);
    void Promise.all([
      projectRepository.listSnapshots(projectId),
      projectRepository.storageInfo(),
    ])
      .then(([nextSnapshots, nextStorage]) => {
        if (cancelled) return;
        setSnapshots(nextSnapshots);
        setStorage(nextStorage);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        pushToast({
          title: '无法读取历史版本',
          description: error instanceof Error ? error.message : '本地数据库读取失败。',
          tone: 'error',
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, projectId, pushToast]);

  const restore = async (snapshot: ProjectSnapshot) => {
    setRestoringId(snapshot.id);
    try {
      // The editor may have unsaved changes inside the 700 ms autosave window.
      // Persist them first so restoreSnapshot can keep them as a safety copy.
      const current = useEditorStore.getState().project;
      if (current) await projectRepository.save(current);

      const restored = await projectRepository.restoreSnapshot(snapshot.id);
      if (!restored) throw new Error('这个快照已经不存在了。');
      useEditorStore.getState().loadProject(restored);
      pushToast({
        title: '已恢复历史版本',
        description: `${formatDateTime(snapshot.createdAt)} · ${snapshot.frameCount} 个框架`,
        tone: 'success',
      });
      onClose();
    } catch (error) {
      pushToast({
        title: '恢复失败',
        description: error instanceof Error ? error.message : '请稍后重试。',
        tone: 'error',
      });
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="历史版本"
      description="本地自动快照，最多保留最近 10 个版本。恢复前会先保存当前内容。"
      footer={
        <>
          {storage && storage.quota > 0 ? (
            <span className="snapshot-storage">
              <HardDrive size={13} />
              {formatBytes(storage.usage)} / {formatBytes(storage.quota)}
              {storage.persisted ? ' · 已持久化' : ''}
            </span>
          ) : (
            <span />
          )}
          <Button variant="ghost" onClick={onClose}>
            关闭
          </Button>
        </>
      }
    >
      {loading ? (
        <div className="snapshot-empty">
          <Loader2 size={20} className="spin" />
          <span>正在读取本地快照…</span>
        </div>
      ) : snapshots.length === 0 ? (
        <div className="snapshot-empty">
          <History size={22} />
          <strong>还没有历史版本</strong>
          <span>继续编辑并保存后，会自动保留最近 10 个本地快照。</span>
        </div>
      ) : (
        <div className="snapshot-list">
          {snapshots.map((snapshot) => (
            <div className="snapshot-row" key={snapshot.id}>
              <span className="snapshot-row__icon">
                <History size={15} />
              </span>
              <div className="snapshot-row__main">
                <strong>{formatDateTime(snapshot.createdAt)}</strong>
                <span>
                  {snapshot.frameCount} 个框架 · {snapshot.objectCount} 个对象
                </span>
              </div>
              <Button
                variant="soft"
                size="sm"
                loading={restoringId === snapshot.id}
                disabled={restoringId !== null}
                leadingIcon={<RotateCcw size={14} />}
                onClick={() => void restore(snapshot)}
              >
                恢复
              </Button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
