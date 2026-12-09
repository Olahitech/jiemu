import { useEffect } from 'react';
import { isTypingTarget } from '@/lib/dom';
import { useEditorStore } from '@/store/editorStore';

interface ShortcutOptions {
  onPresent: () => void;
  onSave: () => void;
  onHelp: () => void;
}

export function useEditorKeyboard({ onPresent, onSave, onHelp }: ShortcutOptions) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const typing = isTypingTarget(event.target);
      const modifier = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const store = useEditorStore.getState();

      if (modifier && key === 's') {
        event.preventDefault();
        onSave();
        return;
      }

      if (typing) return;

      if (modifier && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) store.redo();
        else store.undo();
        return;
      }

      if (modifier && key === 'y') {
        event.preventDefault();
        store.redo();
        return;
      }

      // The full-screen mind map editor owns navigation and node shortcuts.
      if (store.mindmapObjectId) return;

      if (modifier && key === 'd') {
        event.preventDefault();
        store.duplicateSelection();
        return;
      }

      if (modifier && key === 'a') {
        event.preventDefault();
        store.selectAll();
        return;
      }

      if (modifier) return;

      if (key === 'escape' && store.previewStepIndex !== null) {
        event.preventDefault();
        store.exitPreview();
        return;
      }

      if (key === 'enter') {
        const current = store.selection;
        if (current?.type === 'object' && current.ids.length === 1) {
          const object = store.project?.objects.find((item) => item.id === current.id);
          if (object?.type === 'text') {
            event.preventDefault();
            store.setEditingText(object.id);
          }
        }
        return;
      }

      switch (key) {
        case 'v':
          store.setTool('select');
          break;
        case 'h':
          store.setTool('hand');
          break;
        case 't':
          event.preventDefault();
          store.addText();
          break;
        case 'r':
          event.preventDefault();
          store.addShape();
          break;
        case 'm':
          event.preventDefault();
          store.addMindmap({ direction: 'both' });
          break;
        case 'f':
          event.preventDefault();
          if (event.shiftKey) store.addFrame();
          else store.setTool('frame');
          break;
        case 'c':
          event.preventDefault();
          store.addCameraFrameFromSelection();
          break;
        case 'p':
          event.preventDefault();
          onPresent();
          break;
        case '?':
          event.preventDefault();
          onHelp();
          break;
        case 'escape':
          if (store.tool === 'frame') store.setTool('select');
          store.setEditingText(null);
          store.setSelection(null);
          break;
        case 'delete':
        case 'backspace':
          event.preventDefault();
          store.deleteSelection();
          break;
        case '0':
          event.preventDefault();
          store.fitAll();
          break;
        case '1':
          event.preventDefault();
          store.actualSize();
          break;
        case '+':
        case '=':
          event.preventDefault();
          store.zoomBy(1.2);
          break;
        case '-':
        case '_':
          event.preventDefault();
          store.zoomBy(1 / 1.2);
          break;
        case 'arrowleft':
        case 'arrowright':
        case 'arrowup':
        case 'arrowdown': {
          if (!store.selection) return;
          event.preventDefault();
          const step = event.shiftKey ? 10 : 1;
          const dx =
            event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
          const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
          store.nudgeSelection(dx, dy);
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onHelp, onPresent, onSave]);
}
