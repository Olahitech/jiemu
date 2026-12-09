import type { CSSProperties } from 'react';
import type { GapGuide } from '@jiemu/core';
import { cn } from '@/lib/cn';

interface GapGuidesProps {
  gaps: GapGuide[];
  zoom: number;
  accent: string;
}

/** Equal-spacing measurements drawn inside the transformed world layer. */
export function GapGuides({ gaps, zoom, accent }: GapGuidesProps) {
  if (gaps.length === 0) return null;

  return (
    <div className="canvas-gap-guides" aria-hidden="true">
      {gaps.map((gap, index) => {
        const horizontal = gap.axis === 'x';
        const length = Math.max(1, gap.end - gap.start);
        const style: CSSProperties = {
          background: accent,
          ...(horizontal
            ? { left: gap.start, top: gap.cross, width: length, height: 1 / zoom }
            : { left: gap.cross, top: gap.start, width: 1 / zoom, height: length }),
        };

        return (
          <div
            key={`${gap.axis}-${index}-${Math.round(gap.start * 10)}`}
            className={cn(
              'canvas-gap-guide',
              horizontal ? 'canvas-gap-guide--x' : 'canvas-gap-guide--y',
            )}
            style={style}
          >
            <span
              className="canvas-gap-guide__label"
              style={{ transform: `translate(-50%, -50%) scale(${1 / zoom})` }}
            >
              {Math.round(gap.value)} px
            </span>
          </div>
        );
      })}
    </div>
  );
}
