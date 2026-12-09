import { useEffect } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import type { SceneObject } from '@jiemu/core';
import { SceneObjectVisual } from '@/components/scene/SceneObjectVisual';
import { useEditorStore } from '@/store/editorStore';
import { cn } from '@/lib/cn';

const TEXT_PLACEHOLDER = '输入文本';

interface CanvasObjectProps {
  object: SceneObject;
  editing: boolean;
  pathIndex?: number;
  onPointerDown: (object: SceneObject, event: PointerEvent<HTMLDivElement>) => void;
  onDoubleClick: (object: SceneObject, event: MouseEvent<HTMLDivElement>) => void;
}

export function CanvasObject({
  object,
  editing,
  pathIndex,
  onPointerDown,
  onDoubleClick,
}: CanvasObjectProps) {
  const updateObject = useEditorStore((state) => state.updateObject);
  const setEditingText = useEditorStore((state) => state.setEditingText);

  const commitText = (text: string) => {
    const current = useEditorStore.getState().project?.objects.find((item) => item.id === object.id);
    if (current && current.type === 'text' && current.text !== text) {
      updateObject(object.id, { text }, `text:${object.id}`);
    }
    setEditingText(null);
  };

  useEffect(() => {
    if (object.type !== 'text' || !object.style.autoHeight || editing) return;
    const element = document.querySelector<HTMLElement>(
      `[data-object-id="${object.id}"] .scene-text__content`,
    );
    if (!element) return;
    const nextHeight = Math.max(
      24,
      Math.ceil(element.scrollHeight + object.style.padding * 2),
    );
    if (Math.abs(nextHeight - object.height) <= 1) return;
    updateObject(object.id, { height: nextHeight }, `autoheight:${object.id}`);
  }, [editing, object, updateObject]);

  return (
    <SceneObjectVisual
      object={object}
      editing={editing}
      selectAllOnEdit={object.type === 'text' && object.text === TEXT_PLACEHOLDER}
      onTextCommit={commitText}
      pathIndex={pathIndex}
      className={cn('canvas-object', editing && 'is-text-editing')}
      onPointerDown={(event) => {
        if (editing) {
          const target = event.target as HTMLElement;
          if (target.closest('[contenteditable="true"]')) {
            event.stopPropagation();
            return;
          }
        }
        onPointerDown(object, event);
      }}
      onDoubleClick={(event) => {
        if (editing) return;
        onDoubleClick(object, event);
      }}
    />
  );
}
