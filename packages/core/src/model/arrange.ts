import { nowIso } from '../ids';
import type { Rect } from '../geometry';
import { boundsOfRects } from '../geometry';
import type { Project } from './schema';

export const ALIGN_MODES = [
  'left',
  'hcenter',
  'right',
  'top',
  'vcenter',
  'bottom',
] as const;
export type AlignMode = (typeof ALIGN_MODES)[number];

export const DISTRIBUTE_AXES = ['horizontal', 'vertical'] as const;
export type DistributeAxis = (typeof DISTRIBUTE_AXES)[number];

export type ArrangeKind = 'frame' | 'object';

interface ArrangeTarget {
  id: string;
  rect: Rect;
}

interface Offset {
  dx: number;
  dy: number;
}

function targetsFor(project: Project, kind: ArrangeKind, ids: string[]): ArrangeTarget[] {
  const wanted = new Set(ids);
  if (kind === 'frame') {
    return project.frames
      .filter((frame) => wanted.has(frame.id))
      .map((frame) => ({ id: frame.id, rect: frame }));
  }
  return project.objects
    .filter((object) => wanted.has(object.id))
    .map((object) => ({ id: object.id, rect: object }));
}

function applyOffsets(
  project: Project,
  kind: ArrangeKind,
  offsets: Map<string, Offset>,
): Project {
  if (offsets.size === 0) return project;

  if (kind === 'frame') {
    const frames = project.frames.map((frame) => {
      const offset = offsets.get(frame.id);
      return offset ? { ...frame, x: frame.x + offset.dx, y: frame.y + offset.dy } : frame;
    });
    const objects = project.objects.map((object) => {
      if (!object.frameId) return object;
      const offset = offsets.get(object.frameId);
      return offset ? { ...object, x: object.x + offset.dx, y: object.y + offset.dy } : object;
    });
    return { ...project, frames, objects, updatedAt: nowIso() };
  }

  const objects = project.objects.map((object) => {
    const offset = offsets.get(object.id);
    return offset ? { ...object, x: object.x + offset.dx, y: object.y + offset.dy } : object;
  });
  return { ...project, objects, updatedAt: nowIso() };
}

/**
 * Align selected objects or frames to the edges or center of their shared
 * bounding box. Frames carry their child objects with them.
 */
export function alignSelection(
  project: Project,
  kind: ArrangeKind,
  ids: string[],
  mode: AlignMode,
): Project {
  const targets = targetsFor(project, kind, ids);
  if (targets.length < 2) return project;

  const bounds = boundsOfRects(targets.map((target) => target.rect));
  if (!bounds) return project;

  const offsets = new Map<string, Offset>();
  for (const { id, rect } of targets) {
    let dx = 0;
    let dy = 0;

    if (mode === 'left') dx = bounds.x - rect.x;
    if (mode === 'hcenter') dx = bounds.x + bounds.width / 2 - (rect.x + rect.width / 2);
    if (mode === 'right') dx = bounds.x + bounds.width - (rect.x + rect.width);
    if (mode === 'top') dy = bounds.y - rect.y;
    if (mode === 'vcenter') dy = bounds.y + bounds.height / 2 - (rect.y + rect.height / 2);
    if (mode === 'bottom') dy = bounds.y + bounds.height - (rect.y + rect.height);

    if (dx !== 0 || dy !== 0) offsets.set(id, { dx, dy });
  }

  return applyOffsets(project, kind, offsets);
}

/**
 * Place selected objects or frames in their existing order with an exact gap.
 * The first target (leftmost/topmost) stays anchored, and frames carry their
 * child objects with them.
 */
export function spaceSelection(
  project: Project,
  kind: ArrangeKind,
  ids: string[],
  axis: DistributeAxis,
  gap: number,
): Project {
  const targets = targetsFor(project, kind, ids);
  if (targets.length < 2) return project;

  const horizontal = axis === 'horizontal';
  const startOf = (rect: Rect) => (horizontal ? rect.x : rect.y);
  const sizeOf = (rect: Rect) => (horizontal ? rect.width : rect.height);
  const spacing = Math.max(0, gap);

  const sorted = [...targets].sort((a, b) => {
    const delta = startOf(a.rect) - startOf(b.rect);
    return delta !== 0 ? delta : a.id.localeCompare(b.id);
  });

  const offsets = new Map<string, Offset>();
  let cursor = startOf(sorted[0]!.rect);
  for (const { id, rect } of sorted) {
    const delta = cursor - startOf(rect);
    if (delta !== 0) {
      offsets.set(id, horizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
    }
    cursor += sizeOf(rect) + spacing;
  }

  return applyOffsets(project, kind, offsets);
}

/**
 * Distribute selected objects or frames so the gaps between them are equal.
 * The outermost items stay in place. Requires at least three targets.
 */
export function distributeSelection(
  project: Project,
  kind: ArrangeKind,
  ids: string[],
  axis: DistributeAxis,
): Project {
  const targets = targetsFor(project, kind, ids);
  if (targets.length < 3) return project;

  const horizontal = axis === 'horizontal';
  const startOf = (rect: Rect) => (horizontal ? rect.x : rect.y);
  const sizeOf = (rect: Rect) => (horizontal ? rect.width : rect.height);

  const sorted = [...targets].sort((a, b) => {
    const delta = startOf(a.rect) - startOf(b.rect);
    return delta !== 0 ? delta : a.id.localeCompare(b.id);
  });

  const start = Math.min(...sorted.map((target) => startOf(target.rect)));
  const end = Math.max(...sorted.map((target) => startOf(target.rect) + sizeOf(target.rect)));
  const totalSize = sorted.reduce((sum, target) => sum + sizeOf(target.rect), 0);
  const gap = (end - start - totalSize) / (sorted.length - 1);

  const offsets = new Map<string, Offset>();
  let cursor = start;
  for (const { id, rect } of sorted) {
    const delta = cursor - startOf(rect);
    if (delta !== 0) {
      offsets.set(id, horizontal ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
    }
    cursor += sizeOf(rect) + gap;
  }

  return applyOffsets(project, kind, offsets);
}
