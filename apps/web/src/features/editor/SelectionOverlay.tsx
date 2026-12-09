import type { PointerEvent } from 'react';
import { boundsOfRects, type Project, type Rect, type ResizeHandle } from '@jiemu/core';
import type { Selection } from '@/store/editorStore';
import { cn } from '@/lib/cn';

interface SelectionOverlayProps {
  project: Project;
  selection: Selection;
  zoom: number;
  onStartResize: (
    kind: 'frame' | 'object',
    id: string,
    handle: ResizeHandle,
    event: PointerEvent<HTMLSpanElement>,
  ) => void;
}

const HANDLES: Array<{ handle: ResizeHandle; x: number; y: number; cursor: string }> = [
  { handle: 'nw', x: 0, y: 0, cursor: 'nwse-resize' },
  { handle: 'n', x: 0.5, y: 0, cursor: 'ns-resize' },
  { handle: 'ne', x: 1, y: 0, cursor: 'nesw-resize' },
  { handle: 'e', x: 1, y: 0.5, cursor: 'ew-resize' },
  { handle: 'se', x: 1, y: 1, cursor: 'nwse-resize' },
  { handle: 's', x: 0.5, y: 1, cursor: 'ns-resize' },
  { handle: 'sw', x: 0, y: 1, cursor: 'nesw-resize' },
  { handle: 'w', x: 0, y: 0.5, cursor: 'ew-resize' },
];

export function SelectionOverlay({ project, selection, zoom, onStartResize }: SelectionOverlayProps) {
  const targets: Array<{ id: string; rect: Rect }> =
    selection.type === 'frame'
      ? selection.ids.flatMap((id) => {
          const frame = project.frames.find((item) => item.id === id);
          return frame ? [{ id, rect: frame }] : [];
        })
      : selection.ids.flatMap((id) => {
          const object = project.objects.find((item) => item.id === id);
          return object && !object.hidden ? [{ id, rect: object }] : [];
        });

  if (targets.length === 0) return null;

  const bounds = boundsOfRects(targets.map((target) => target.rect));
  if (!bounds) return null;

  const single = selection.ids.length === 1 && targets.length === 1;
  const locked =
    selection.type === 'object' &&
    project.objects.some(
      (object) => selection.ids.includes(object.id) && object.locked,
    );
  const selectedFrame =
    selection.type === 'frame' && selection.ids.length === 1
      ? project.frames.find((frame) => frame.id === selection.id)
      : undefined;
  const selectedObject =
    selection.type === 'object' && selection.ids.length === 1
      ? project.objects.find((object) => object.id === selection.id)
      : undefined;
  const fixedSize = selectedObject?.type === 'mindmap';
  const label = selectedFrame
    ? selectedFrame.mode === 'camera'
      ? '取景框'
      : '框架'
    : selection.type === 'frame'
      ? '框架'
      : selectedObject?.type === 'mindmap'
        ? '脑图 · 自动尺寸'
        : '对象';
  const handleSize = 10 / zoom;
  const borderWidth = (single ? 1.5 : 1) / zoom;

  return (
    <>
      {targets.map(({ id, rect }) => (
        <div
          key={`${selection.type}-${id}`}
          className={cn(
            'selection-overlay',
            !single && 'selection-overlay--member',
            single && locked && 'is-locked',
          )}
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.width,
            height: rect.height,
            borderWidth,
          }}
          aria-hidden="true"
        >
          {single && !locked && !fixedSize
            ? HANDLES.map((handle) => (
                <span
                  key={handle.handle}
                  className={cn('selection-handle', `selection-handle--${handle.handle}`)}
                  data-selection-handle={handle.handle}
                  style={{
                    width: handleSize,
                    height: handleSize,
                    left: `${handle.x * 100}%`,
                    top: `${handle.y * 100}%`,
                    transform: 'translate(-50%, -50%)',
                    cursor: handle.cursor,
                  }}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    onStartResize(selection.type, id, handle.handle, event);
                  }}
                />
              ))
            : null}
        </div>
      ))}

      <div
        className={cn('selection-badge', !single && 'selection-badge--multi', locked && 'is-locked')}
        style={{
          left: bounds.x,
          top: bounds.y + bounds.height + 10 / zoom,
          transform: `scale(${1 / zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <span className="selection-badge__type">
          {single ? label : `${targets.length} 个${label}`}
          {locked ? ' · 已锁定' : ''}
        </span>
        <span>
          {Math.round(bounds.width)} × {Math.round(bounds.height)}
        </span>
      </div>
    </>
  );
}
