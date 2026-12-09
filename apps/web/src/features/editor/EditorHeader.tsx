import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Download,
  FileJson,
  History,
  Home,
  Keyboard,
  PanelLeft,
  PanelRight,
  Play,
  Redo2,
  Undo2,
  Upload,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, type MenuItem } from '@/components/ui/Menu';
import { TextInput } from '@/components/ui/TextInput';
import { readFileAsText } from '@/lib/dom';
import { cn } from '@/lib/cn';
import { exportProjectFile } from '@/services/projectFiles';
import { projectRepository } from '@/services/projectRepository';
import { useEditorStore, type SaveStatus } from '@/store/editorStore';
import { useUIStore } from '@/store/uiStore';
import { SnapshotDialog } from './SnapshotDialog';

interface EditorHeaderProps {
  saveStatus: SaveStatus;
  onSave: () => void;
  onPresent: () => void;
  onExit: () => void;
}

const SAVE_LABELS: Record<SaveStatus, string> = {
  saved: '已保存到本地',
  saving: '保存中…',
  error: '保存失败',
};

export function EditorHeader({ saveStatus, onSave, onPresent, onExit }: EditorHeaderProps) {
  const navigate = useNavigate();
  const project = useEditorStore((state) => state.project);
  const pastCount = useEditorStore((state) => state.past.length);
  const futureCount = useEditorStore((state) => state.future.length);
  const updateTitle = useEditorStore((state) => state.updateTitle);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const framesOpen = useUIStore((state) => state.framesOpen);
  const inspectorOpen = useUIStore((state) => state.inspectorOpen);
  const toggleFrames = useUIStore((state) => state.toggleFrames);
  const toggleInspector = useUIStore((state) => state.toggleInspector);
  const setShortcutsOpen = useUIStore((state) => state.setShortcutsOpen);
  const pushToast = useUIStore((state) => state.pushToast);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);

  if (!project) return null;

  const importFile = async (file: File) => {
    setImporting(true);
    try {
      const json = await readFileAsText(file);
      const imported = await projectRepository.importJson(json);
      pushToast({
        title: '导入成功',
        description: `“${imported.title}”已作为新项目打开。`,
        tone: 'success',
      });
      navigate(`/editor/${imported.id}`);
    } catch (error) {
      pushToast({
        title: '导入失败',
        description: error instanceof Error ? error.message : '文件格式不正确。',
        tone: 'error',
      });
    } finally {
      setImporting(false);
    }
  };

  const fileItems: MenuItem[] = [
    {
      label: '导出 .jiemu.json',
      icon: <Download size={15} />,
      onSelect: () => {
        try {
          exportProjectFile(project);
          pushToast({ title: '项目已导出', tone: 'success' });
        } catch (error) {
          pushToast({
            title: '导出失败',
            description: error instanceof Error ? error.message : '请稍后重试。',
            tone: 'error',
          });
        }
      },
    },
    {
      label: importing ? '正在导入…' : '导入为新项目',
      icon: <Upload size={15} />,
      disabled: importing,
      onSelect: () => importInputRef.current?.click(),
    },
    { type: 'separator' },
    {
      label: '立即保存',
      icon: <FileJson size={15} />,
      shortcut: 'Ctrl S',
      onSelect: onSave,
    },
    {
      label: '历史版本',
      icon: <History size={15} />,
      onSelect: () => setSnapshotsOpen(true),
    },
    {
      label: '返回工作台',
      icon: <Home size={15} />,
      onSelect: onExit,
    },
  ];

  return (
    <>
      <header className="editor-header">
        <div className="editor-header__left">
          <Link
            to="/"
            className="editor-header__home"
            aria-label="返回解幕工作台"
            onClick={(event) => {
              event.preventDefault();
              onExit();
            }}
          >
            <Logo size={26} showWordmark={false} />
          </Link>
          <span className="editor-header__divider" />
          <div className="editor-header__document">
            <TextInput
              label="演示标题"
              value={project.title}
              maxLength={160}
              className="editor-header__title"
              onCommit={updateTitle}
            />
            <span className={cn('save-state', `save-state--${saveStatus}`)}>
              <span className="save-state__dot" />
              {SAVE_LABELS[saveStatus]}
            </span>
          </div>
        </div>

        <div className="editor-header__right">
          <div className="editor-header__group">
            <IconButton
              label="撤销"
              tooltip="撤销 (Ctrl+Z)"
              size="sm"
              disabled={pastCount === 0}
              onClick={undo}
            >
              <Undo2 size={16} />
            </IconButton>
            <IconButton
              label="重做"
              tooltip="重做 (Ctrl+Shift+Z)"
              size="sm"
              disabled={futureCount === 0}
              onClick={redo}
            >
              <Redo2 size={16} />
            </IconButton>
          </div>

          <span className="editor-header__divider" />

          <div className="editor-header__group">
            <IconButton
              label="切换镜头路径面板"
              tooltip="镜头路径"
              size="sm"
              active={framesOpen}
              onClick={toggleFrames}
            >
              <PanelLeft size={16} />
            </IconButton>
            <IconButton
              label="切换属性面板"
              tooltip="属性面板"
              size="sm"
              active={inspectorOpen}
              onClick={toggleInspector}
            >
              <PanelRight size={16} />
            </IconButton>
            <IconButton
              label="键盘快捷键"
              tooltip="快捷键 (?)"
              size="sm"
              onClick={() => setShortcutsOpen(true)}
            >
              <Keyboard size={16} />
            </IconButton>
          </div>

          <span className="editor-header__divider" />

          <Menu
            label="文件"
            variant="soft"
            icon={<FileJson size={15} />}
            items={fileItems}
          />
          <Button
            variant="primary"
            size="sm"
            leadingIcon={<Play size={15} fill="currentColor" />}
            onClick={onPresent}
          >
            演示
          </Button>
        </div>

        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          className="visually-hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importFile(file);
            event.target.value = '';
          }}
        />
      </header>

      <SnapshotDialog
        open={snapshotsOpen}
        projectId={project.id}
        onClose={() => setSnapshotsOpen(false)}
      />
    </>
  );
}
