import { useMemo, type CSSProperties } from 'react';
import { layoutMindmap, type MindmapObject } from '@jiemu/core';
import { cn } from '@/lib/cn';

interface MindmapDiagramProps {
  object: MindmapObject;
  className?: string;
}

function connectorPath(
  parent: { x: number; y: number; width: number; height: number },
  child: { x: number; y: number; width: number; height: number; side: 'root' | 'left' | 'right' },
): string {
  const parentY = parent.y + parent.height / 2;
  const childY = child.y + child.height / 2;
  const left = child.side === 'left';
  const startX = left ? parent.x : parent.x + parent.width;
  const endX = left ? child.x + child.width : child.x;
  const distance = Math.max(28, Math.abs(endX - startX) * 0.48);
  const curve = left ? -distance : distance;
  return `M ${startX} ${parentY} C ${startX + curve} ${parentY}, ${endX - curve} ${childY}, ${endX} ${childY}`;
}

/**
 * Static mind map renderer used by the canvas, presenter, thumbnails and
 * previews. The full-screen editor renders its own interactive node layer but
 * shares the exact same pure layout.
 */
export function MindmapDiagram({ object, className }: MindmapDiagramProps) {
  const layout = useMemo(() => layoutMindmap(object.map), [object.map]);

  return (
    <div
      className={cn('scene-mindmap', className)}
      style={{ width: object.width, height: object.height }}
      aria-label={`脑图：${object.name}`}
      role="img"
    >
      <svg
        className="scene-mindmap__links"
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        aria-hidden="true"
      >
        {layout.nodes.map((node) => {
          if (node.isRoot || !node.parentId) return null;
          const parent = layout.nodeById.get(node.parentId);
          if (!parent) return null;
          return (
            <path
              key={`${node.parentId}-${node.id}`}
              d={connectorPath(parent, node)}
              fill="none"
              stroke={node.color}
              strokeWidth={1.8}
              strokeLinecap="round"
              opacity={0.62}
            />
          );
        })}
      </svg>

      <div className="scene-mindmap__nodes">
        {layout.nodes.map((node) => {
          const style = {
            left: node.x,
            top: node.y,
            width: node.width,
            height: node.height,
            '--mm-node-color': node.color,
          } as CSSProperties;

          return (
            <div
              key={node.id}
              className={cn(
                'scene-mindmap__node',
                node.isRoot && 'is-root',
                node.collapsed && 'is-collapsed',
              )}
              style={style}
              title={node.note || node.text}
              data-mindmap-node-id={node.id}
            >
              <span className="scene-mindmap__text">{node.text.trim() || '未命名主题'}</span>
              {node.note.trim() ? (
                <span className="scene-mindmap__note-dot" aria-label="含备注" />
              ) : null}
              {node.collapsed ? (
                <span className="scene-mindmap__collapsed">
                  +{node.hiddenDescendants}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
