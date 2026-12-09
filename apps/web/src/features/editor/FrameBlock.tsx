import type { PointerEvent } from 'react';
import type { Frame } from '@jiemu/core';
import { cn } from '@/lib/cn';

interface FrameBlockProps {
  frame: Frame;
  accent: string;
  pathIndex: number;
  selected: boolean;
  zoom: number;
  onPointerDown: (frame: Frame, event: PointerEvent<HTMLDivElement>) => void;
}

export function FrameBlock({
  frame,
  accent,
  pathIndex,
  selected,
  zoom,
  onPointerDown,
}: FrameBlockProps) {
  const camera = frame.mode === 'camera';

  return (
    <div
      className={cn(
        'frame-block',
        camera && 'frame-block--camera',
        selected && 'is-selected',
      )}
      data-frame-id={frame.id}
      data-frame-mode={frame.mode}
      style={{
        left: frame.x,
        top: frame.y,
        width: frame.width,
        height: frame.height,
        background: camera
          ? `color-mix(in srgb, ${accent} 5%, transparent)`
          : frame.background,
        borderColor: camera ? accent : frame.borderColor,
        borderWidth: camera ? frame.borderWidth / zoom : frame.borderWidth,
        borderRadius: frame.radius,
        boxShadow: camera
          ? 'none'
          : frame.shadow
            ? '0 30px 90px rgba(36, 27, 18, 0.14)'
            : 'none',
      }}
      onPointerDown={(event) => onPointerDown(frame, event)}
      role="group"
      aria-label={`${camera ? '取景框' : '框架'} ${frame.name}`}
    >
      <div
        className="frame-block__label"
        style={{
          top: -34 / zoom,
          transform: `scale(${1 / zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <span className={cn('frame-block__index', pathIndex < 0 && 'is-off-path')}>
          {pathIndex >= 0 ? pathIndex + 1 : '—'}
        </span>
        {camera ? (
          <span
            className="frame-block__mode"
            style={{
              color: accent,
              background: `color-mix(in srgb, ${accent} 15%, transparent)`,
            }}
          >
            取景
          </span>
        ) : null}
        <span className="frame-block__name">{frame.name}</span>
      </div>
    </div>
  );
}
