import { useId, useMemo, type CSSProperties } from 'react';
import {
  boundsOfRects,
  expandRect,
  getFrameContents,
  rectsOverlap,
  type Frame,
  type Project,
  type Rect,
  type SceneObject,
} from '@jiemu/core';
import { cn } from '@/lib/cn';
import { MindmapDiagram } from './MindmapDiagram';
import { ShapeLabel } from './ShapeGlyph';
import { buildShapeParts } from './shapeGeometry';

interface ScenePreviewProps {
  project: Project;
  frame?: Frame;
  /** Explicit world-space viewport, used by object/rect path targets. */
  view?: Rect;
  label?: string;
  className?: string;
}

const fontFamilies: Record<string, string> = {
  sans: 'var(--font-sans)',
  serif: 'var(--font-serif)',
  mono: 'var(--font-mono)',
};

function textStyleFor(object: Extract<SceneObject, { type: 'text' }>): CSSProperties {
  return {
    fontFamily: fontFamilies[object.style.fontFamily] ?? fontFamilies.sans,
    fontSize: object.style.fontSize,
    fontWeight: object.style.fontWeight,
    lineHeight: object.style.lineHeight,
    letterSpacing: object.style.letterSpacing,
    color: object.style.color,
    textAlign: object.style.align,
    fontStyle: object.style.italic ? 'italic' : 'normal',
    display: 'flex',
    alignItems:
      object.style.verticalAlign === 'middle'
        ? 'center'
        : object.style.verticalAlign === 'bottom'
          ? 'flex-end'
          : 'flex-start',
    padding: object.style.padding,
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
  };
}

function previewTextBody(object: Extract<SceneObject, { type: 'text' }>) {
  if (object.style.listStyle === 'none') return object.text || ' ';

  return object.text.split('\n').map((line, index) => (
    <span className="scene-text__line" key={index}>
      <span className="scene-text__marker" aria-hidden="true">
        {object.style.listStyle === 'bullet' ? '•' : `${index + 1}.`}
      </span>
      <span className="scene-text__line-text">{line || '\u00a0'}</span>
    </span>
  ));
}

function focusAlignment(focusX: number, focusY: number): string {
  const x = focusX < 1 / 3 ? 'xMin' : focusX > 2 / 3 ? 'xMax' : 'xMid';
  const y = focusY < 1 / 3 ? 'YMin' : focusY > 2 / 3 ? 'YMax' : 'YMid';
  return `${x}${y}`;
}

export function ScenePreview({ project, frame, view, label, className }: ScenePreviewProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const viewBox = useMemo(() => {
    if (view) return view;
    if (frame) {
      return { x: frame.x, y: frame.y, width: frame.width, height: frame.height };
    }
    const bounds = boundsOfRects(project.frames);
    if (!bounds) return { x: 0, y: 0, width: 1600, height: 900 };
    return expandRect(bounds, Math.max(80, Math.min(bounds.width, bounds.height) * 0.08));
  }, [frame, project.frames, view]);

  const objects = useMemo(() => {
    if (view) {
      return project.objects.filter(
        (object) => !object.hidden && rectsOverlap(object, view),
      );
    }
    const pool = frame ? getFrameContents(project, frame) : project.objects;
    return pool.filter((object) => !object.hidden);
  }, [frame, project.objects, view]);

  const frames = useMemo(() => {
    if (view) {
      return project.frames.filter((item) => rectsOverlap(item, view));
    }
    if (!frame) return project.frames;
    if (frame.mode === 'camera') {
      return project.frames.filter(
        (item) => item.mode === 'page' && rectsOverlap(item, frame),
      );
    }
    return [frame];
  }, [frame, project.frames, view]);

  const clippedFrames = project.frames.filter(
    (item) => item.mode === 'page' && item.clipContent,
  );
  const frameClipIds = new Map<string, string>(
    clippedFrames.map((item, index) => [item.id, `${rawId}-frame-clip-${index}`]),
  );

  return (
    <svg
      className={cn('scene-preview', className)}
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={label ?? (frame ? frame.name : project.title)}
    >
      {clippedFrames.length > 0 ? (
        <defs>
          {clippedFrames.map((item) => {
            const clipId = frameClipIds.get(item.id)!;
            return (
              <clipPath key={item.id} id={clipId}>
                <rect
                  x={item.x}
                  y={item.y}
                  width={item.width}
                  height={item.height}
                  rx={Math.min(item.radius, Math.min(item.width, item.height) / 2)}
                />
              </clipPath>
            );
          })}
        </defs>
      ) : null}

      <rect
        x={viewBox.x}
        y={viewBox.y}
        width={viewBox.width}
        height={viewBox.height}
        fill={project.canvas.background}
      />

      {frames.map((item) =>
        item.mode === 'camera' ? (
          <rect
            key={item.id}
            x={item.x}
            y={item.y}
            width={item.width}
            height={item.height}
            rx={Math.min(item.radius, Math.min(item.width, item.height) / 2)}
            fill="none"
            stroke={item.borderColor}
            strokeWidth={Math.max(1.5, item.borderWidth)}
            strokeDasharray="10 7"
            opacity={0.8}
          />
        ) : (
          <rect
            key={item.id}
            x={item.x}
            y={item.y}
            width={item.width}
            height={item.height}
            rx={Math.min(item.radius, Math.min(item.width, item.height) / 2)}
            fill={item.background}
            stroke={item.borderColor}
            strokeWidth={Math.max(1.5, item.borderWidth)}
          />
        ),
      )}

      {objects.map((object, index) => {
        const clipId = `${rawId}-clip-${index}`;
        const frameClipId = object.frameId ? frameClipIds.get(object.frameId) : undefined;
        return (
          <g
            key={object.id}
            opacity={object.opacity}
            clipPath={frameClipId ? `url(#${frameClipId})` : undefined}
          >
            <clipPath id={clipId}>
              <rect
                x={object.x}
                y={object.y}
                width={object.width}
                height={object.height}
                rx={object.type === 'shape' && object.shape === 'ellipse' ? object.width / 2 : 0}
              />
            </clipPath>

            {object.type === 'shape' ? (
              <g transform={`translate(${object.x} ${object.y})`}>
                {buildShapeParts({
                  shape: object.shape,
                  width: object.width,
                  height: object.height,
                  radius: object.style.radius,
                  direction: object.direction,
                  fill: object.style.fill,
                  stroke: object.style.stroke,
                  strokeWidth: object.style.strokeWidth,
                }).map((part, partIndex) => (
                  <path
                    key={partIndex}
                    d={part.d}
                    fill={part.fill ?? 'none'}
                    stroke={part.stroke ?? 'none'}
                    strokeWidth={part.strokeWidth ?? 0}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {object.label.trim() ? (
                  <foreignObject
                    x={0}
                    y={0}
                    width={object.width}
                    height={object.height}
                  >
                    <div className="scene-shape-label-frame">
                      <ShapeLabel object={object} />
                    </div>
                  </foreignObject>
                ) : null}
              </g>
            ) : null}

            {object.type === 'image' && object.src ? (
              <image
                href={object.src}
                x={object.x}
                y={object.y}
                width={object.width}
                height={object.height}
                preserveAspectRatio={`${focusAlignment(object.focusX, object.focusY)} ${
                  object.fit === 'cover' ? 'slice' : 'meet'
                }`}
                clipPath={`url(#${clipId})`}
              />
            ) : null}

            {object.type === 'mindmap' ? (
              <foreignObject
                x={object.x}
                y={object.y}
                width={object.width}
                height={object.height}
              >
                <MindmapDiagram object={object} />
              </foreignObject>
            ) : null}

            {object.type === 'text' ? (
              <foreignObject
                x={object.x}
                y={object.y}
                width={object.width}
                height={object.height}
              >
                <div
                  style={textStyleFor(object)}
                >
                  <div style={{ width: '100%' }}>{previewTextBody(object)}</div>
                </div>
              </foreignObject>
            ) : null}
          </g>
        );
      })}

      {frame?.mode === 'camera' ? (
        <rect
          x={frame.x}
          y={frame.y}
          width={frame.width}
          height={frame.height}
          rx={Math.min(frame.radius, Math.min(frame.width, frame.height) / 2)}
          fill="none"
          stroke={frame.borderColor}
          strokeWidth={2}
          strokeDasharray="10 7"
        />
      ) : null}

      {project.frames.length === 0 ? (
        <text
          x={viewBox.x + viewBox.width / 2}
          y={viewBox.y + viewBox.height / 2}
          textAnchor="middle"
          fill="rgba(30, 24, 18, 0.35)"
          fontSize={Math.max(24, viewBox.width * 0.03)}
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          空白画布
        </text>
      ) : null}
    </svg>
  );
}
