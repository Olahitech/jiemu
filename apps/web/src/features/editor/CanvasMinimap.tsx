import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  boundsOfRects,
  expandRect,
  type Project,
  type Rect,
} from '@jiemu/core';
import { cn } from '@/lib/cn';
import { useEditorStore } from '@/store/editorStore';

interface CanvasMinimapProps {
  project: Project;
}

function projectBounds(project: Project): Rect {
  const visible = project.objects.filter((object) => !object.hidden);
  const bounds = boundsOfRects([...project.frames, ...visible]);
  if (!bounds) return { x: -800, y: -450, width: 1600, height: 900 };
  return expandRect(bounds, Math.max(60, Math.min(bounds.width, bounds.height) * 0.05));
}

export function CanvasMinimap({ project }: CanvasMinimapProps) {
  const camera = useEditorStore((state) => state.camera);
  const viewport = useEditorStore((state) => state.viewport);
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);
  const [collapsed, setCollapsed] = useState(false);

  const bounds = useMemo(() => projectBounds(project), [project]);
  const viewRect = useMemo(
    () => ({
      x: camera.x - viewport.width / 2 / camera.zoom,
      y: camera.y - viewport.height / 2 / camera.zoom,
      width: viewport.width / camera.zoom,
      height: viewport.height / camera.zoom,
    }),
    [camera, viewport],
  );

  const navigateTo = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const world = point.matrixTransform(matrix.inverse());
    const state = useEditorStore.getState();
    state.setCamera({ ...state.camera, x: world.x, y: world.y });
  };

  return (
    <aside
      className={cn('canvas-minimap', collapsed && 'is-collapsed')}
      data-hud
      aria-label="画布小地图"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="canvas-minimap__bar">
        {!collapsed ? <span className="canvas-minimap__label">导航</span> : null}
        <button
          type="button"
          className="canvas-minimap__toggle"
          aria-label={collapsed ? '展开小地图' : '收起小地图'}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {!collapsed ? (
        <svg
          ref={svgRef}
          className="canvas-minimap__map"
          viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
          preserveAspectRatio="xMidYMid meet"
          role="application"
          aria-label="小地图导航，点击或拖拽定位"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            draggingRef.current = true;
            navigateTo(event);
          }}
          onPointerMove={(event) => {
            if (draggingRef.current) navigateTo(event);
          }}
          onPointerUp={(event) => {
            draggingRef.current = false;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          }}
          onPointerCancel={(event) => {
            draggingRef.current = false;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          }}
        >
          <rect
            className="canvas-minimap__backdrop"
            x={bounds.x}
            y={bounds.y}
            width={bounds.width}
            height={bounds.height}
          />

          {project.frames.map((frame) => (
            <rect
              key={frame.id}
              className={cn(
                'canvas-minimap__frame',
                frame.mode === 'camera' && 'canvas-minimap__frame--camera',
              )}
              x={frame.x}
              y={frame.y}
              width={frame.width}
              height={frame.height}
              rx={Math.min(frame.radius, Math.min(frame.width, frame.height) / 2)}
              fill={frame.mode === 'camera' ? 'transparent' : frame.background}
              stroke={frame.mode === 'camera' ? project.settings.accent : frame.borderColor}
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {project.objects.map((object) =>
            object.hidden ? null : (
              <rect
                key={object.id}
                className="canvas-minimap__object"
                x={object.x}
                y={object.y}
                width={object.width}
                height={object.height}
                rx={Math.min(8, object.width / 2, object.height / 2)}
              />
            ),
          )}

          <rect
            className="canvas-minimap__viewport"
            x={viewRect.x}
            y={viewRect.y}
            width={viewRect.width}
            height={viewRect.height}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
    </aside>
  );
}
