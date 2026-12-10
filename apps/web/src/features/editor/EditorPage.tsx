import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FileQuestion, Loader2 } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Toaster } from '@/components/ui/Toaster';
import { beginPresentation } from '@/lib/orientation';
import { projectRepository } from '@/services/projectRepository';
import { useEditorStore } from '@/store/editorStore';
import { useUIStore } from '@/store/uiStore';
import { CanvasStage } from './CanvasStage';
import { EditorHeader } from './EditorHeader';
import { EditorPreviewBar } from './EditorPreviewBar';
import { LeftPanel } from './LeftPanel';
import { MindmapEditor } from './MindmapEditor';
import { ShortcutsDialog } from './ShortcutsDialog';
import { ToolRail } from './ToolRail';
import { useAutosave } from './hooks/useAutosave';
import { useEditorKeyboard } from './hooks/useEditorKeyboard';
import { Inspector } from './inspector/Inspector';

type LoadState = 'loading' | 'ready' | 'missing';

export function EditorPage() {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const project = useEditorStore((state) => state.project);
  const revision = useEditorStore((state) => state.revision);
  const setShortcutsOpen = useUIStore((state) => state.setShortcutsOpen);
  const pushToast = useUIStore((state) => state.pushToast);
  const { status, saveNow } = useAutosave(project, revision);

  useEffect(() => {
    let cancelled = false;

    if (!projectId) {
      setLoadState('missing');
      return;
    }

    setLoadState('loading');
    void projectRepository
      .get(projectId)
      .then((stored) => {
        if (cancelled) return;
        if (!stored) {
          useEditorStore.getState().reset();
          setLoadState('missing');
          return;
        }

        useEditorStore.getState().loadProject(stored);
        setLoadState('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        useEditorStore.getState().reset();
        setLoadState('missing');
        pushToast({
          title: '无法打开演示',
          description: error instanceof Error ? error.message : '浏览器本地数据库不可用。',
          tone: 'error',
        });
      });

    return () => {
      cancelled = true;
      useEditorStore.getState().reset();
    };
  }, [projectId, pushToast]);

  useEffect(() => {
    if (project) {
      document.title = `${project.title.trim() || '未命名演示'} — 解幕`;
    }
  }, [project?.title]);

  const handlePresent = useCallback(() => {
    if (!projectId) return;
    // Fullscreen and orientation locking need the user gesture, so start them
    // before the asynchronous save flush.
    beginPresentation();
    void (async () => {
      // IndexedDB saves are asynchronous. Flush the pending 700 ms autosave
      // before the presenter reads the project back from storage.
      await saveNow();
      navigate(`/present/${projectId}`);
    })();
  }, [navigate, projectId, saveNow]);

  const handleExit = useCallback(() => {
    void (async () => {
      // Workspace cards read from IndexedDB too; persist before navigating so
      // the list does not show the previous title or frame count.
      await saveNow();
      navigate('/');
    })();
  }, [navigate, saveNow]);

  const handleSave = useCallback(async () => {
    const saved = await saveNow();
    if (saved) pushToast({ title: '已保存到本地数据库', tone: 'success' });
  }, [pushToast, saveNow]);

  const handleHelp = useCallback(() => {
    setShortcutsOpen(true);
  }, [setShortcutsOpen]);

  useEditorKeyboard({ onPresent: handlePresent, onSave: handleSave, onHelp: handleHelp });

  if (loadState === 'missing') {
    return (
      <div className="editor-state">
        <Logo size={34} />
        <span className="editor-state__icon">
          <FileQuestion size={26} />
        </span>
        <h1>找不到这个演示</h1>
        <p>它可能已被删除，或者链接不完整。回到工作台重新打开一个项目吧。</p>
        <div className="editor-state__actions">
          <Button variant="primary" onClick={() => navigate('/')}>
            返回工作台
          </Button>
          <Link to="/" className="editor-state__link">
            或者查看示例
          </Link>
        </div>
      </div>
    );
  }

  if (loadState === 'loading' || !project) {
    return (
      <div className="editor-state">
        <Logo size={34} />
        <span className="editor-state__spinner">
          <Loader2 size={24} className="spin" />
        </span>
        <h1>正在打开画布</h1>
        <p>从浏览器本地数据库读取项目…</p>
      </div>
    );
  }

  return (
    <div className="editor">
      <EditorHeader
        saveStatus={status}
        onSave={handleSave}
        onPresent={handlePresent}
        onExit={handleExit}
      />
      <EditorPreviewBar />
      <div className="editor-body">
        <LeftPanel />
        <div className="editor-canvas">
          <CanvasStage />
          <ToolRail />
        </div>
        <Inspector />
      </div>
      <MindmapEditor />
      <ShortcutsDialog />
      <Toaster />
    </div>
  );
}
