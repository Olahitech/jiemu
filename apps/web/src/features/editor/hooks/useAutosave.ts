import { useCallback, useEffect, useRef, useState } from 'react';
import type { Project } from '@jiemu/core';
import { projectRepository } from '@/services/projectRepository';
import { useUIStore } from '@/store/uiStore';
import type { SaveStatus } from '@/store/editorStore';

interface AutosaveResult {
  status: SaveStatus;
  saveNow: () => Promise<boolean>;
}

const PRESSURE_RATIO = 0.8;

export function useAutosave(project: Project | null, revision: number): AutosaveResult {
  const [status, setStatus] = useState<SaveStatus>('saved');
  const latestProject = useRef(project);
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const saveSequence = useRef(0);
  const pressureWarned = useRef(false);
  const pushToast = useUIStore((state) => state.pushToast);

  // Update during render, not in an effect: a route change can unmount this
  // hook before passive effects run, and the cleanup must save the newest edit.
  latestProject.current = project;

  const checkPressure = useCallback(async () => {
    if (pressureWarned.current) return;
    const info = await projectRepository.storageInfo();
    if (!info || info.quota <= 0) return;
    if (info.usage / info.quota < PRESSURE_RATIO) return;

    pressureWarned.current = true;
    pushToast({
      title: '本地存储空间不足 20%',
      description: '建议先导出 .jiemu.json 备份，再删除不再需要的项目或图片。',
      tone: 'error',
    });
  }, [pushToast]);

  const persist = useCallback(
    async (current: Project): Promise<boolean> => {
      const sequence = saveSequence.current + 1;
      saveSequence.current = sequence;
      setStatus('saving');

      const task = saveChain.current.then(() => projectRepository.save(current));
      saveChain.current = task.then(
        () => undefined,
        () => undefined,
      );

      try {
        await task;
        if (saveSequence.current === sequence) setStatus('saved');
        void checkPressure();
        return true;
      } catch (error) {
        if (saveSequence.current === sequence) {
          setStatus('error');
          pushToast({
            title: '保存失败',
            description:
              error instanceof Error ? error.message : '浏览器本地存储空间可能已满。',
            tone: 'error',
          });
        }
        return false;
      }
    },
    [checkPressure, pushToast],
  );

  const saveNow = useCallback(async (): Promise<boolean> => {
    const current = latestProject.current;
    if (!current) return false;
    return persist(current);
  }, [persist]);

  useEffect(() => {
    if (!project) return;

    setStatus('saving');
    const timer = window.setTimeout(() => {
      void persist(project);
    }, 700);

    return () => window.clearTimeout(timer);
  }, [project, revision, persist]);

  useEffect(() => {
    const saveLatest = () => {
      const current = latestProject.current;
      if (current) void persist(current);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') saveLatest();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', saveLatest);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', saveLatest);
      saveLatest();
    };
  }, [persist]);

  return { status, saveNow };
}
