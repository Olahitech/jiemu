import type { ReactNode } from 'react';
import type { Frame } from '@jiemu/core';
import { cn } from '@/lib/cn';

interface FrameClipProps {
  frame: Frame;
  children: ReactNode;
  /** Let canvas objects keep pointer events while the clipping shell stays inert. */
  interactive?: boolean;
}

/**
 * Clip world-positioned content to a page frame without changing its
 * coordinates. The inner layer is shifted by the inverse frame origin so
 * children can keep using world-space `left` / `top` values.
 */
export function FrameClip({ frame, children, interactive = false }: FrameClipProps) {
  return (
    <div
      className={cn('frame-clip', interactive && 'frame-clip--interactive')}
      data-clip-frame-id={frame.id}
      style={{
        left: frame.x,
        top: frame.y,
        width: frame.width,
        height: frame.height,
        borderRadius: frame.radius,
      }}
    >
      <div className="frame-clip__offset" style={{ left: -frame.x, top: -frame.y }}>
        {children}
      </div>
    </div>
  );
}
