import { PanelRightClose } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { useEditorStore } from '@/store/editorStore';
import { useUIStore } from '@/store/uiStore';
import { DocumentInspector } from './DocumentInspector';
import { FrameInspector } from './FrameInspector';
import { MultiInspector } from './MultiInspector';
import { ObjectInspector } from './ObjectInspector';
import { PathStepInspector } from './PathStepInspector';

export function Inspector() {
  const open = useUIStore((state) => state.inspectorOpen);
  const setInspectorOpen = useUIStore((state) => state.setInspectorOpen);
  const selection = useEditorStore((state) => state.selection);
  const activePathStepId = useEditorStore((state) => state.activePathStepId);

  if (!open) return null;

  return (
    <aside className="inspector" aria-label="属性面板">
      <div className="inspector__bar">
        <span className="inspector__bar-label">属性</span>
        <IconButton
          label="关闭属性面板"
          tooltip="关闭属性面板"
          size="sm"
          onClick={() => setInspectorOpen(false)}
        >
          <PanelRightClose size={16} />
        </IconButton>
      </div>

      <div className="inspector__scroll">
        {selection && selection.ids.length > 1 ? (
          <MultiInspector selection={selection} />
        ) : selection?.type === 'frame' ? (
          <FrameInspector frameId={selection.id} />
        ) : selection?.type === 'object' ? (
          <ObjectInspector objectId={selection.id} />
        ) : activePathStepId ? (
          <PathStepInspector stepId={activePathStepId} />
        ) : (
          <DocumentInspector />
        )}
      </div>
    </aside>
  );
}
