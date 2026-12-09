import type { Rect } from '../geometry';

export type GapAxis = 'x' | 'y';

export interface GapGuide {
  axis: GapAxis;
  /** Start of the measured gap along the axis. */
  start: number;
  /** End of the measured gap along the axis. */
  end: number;
  /** Center of the measured gap on the perpendicular axis. */
  cross: number;
  /** Gap distance in world units. */
  value: number;
}

export interface SnapResult {
  dx: number;
  dy: number;
  guideX: number | null;
  guideY: number | null;
  gaps: GapGuide[];
}

interface AxisMatch {
  delta: number;
  line: number;
}

interface GapMatch {
  delta: number;
  gaps: GapGuide[];
}

const EPSILON = 0.01;

function axisStart(rect: Rect, axis: GapAxis): number {
  return axis === 'x' ? rect.x : rect.y;
}

function axisSize(rect: Rect, axis: GapAxis): number {
  return axis === 'x' ? rect.width : rect.height;
}

function axisEnd(rect: Rect, axis: GapAxis): number {
  return axisStart(rect, axis) + axisSize(rect, axis);
}

function crossStart(rect: Rect, axis: GapAxis): number {
  return axis === 'x' ? rect.y : rect.x;
}

function crossSize(rect: Rect, axis: GapAxis): number {
  return axis === 'x' ? rect.height : rect.width;
}

function crossCenter(rect: Rect, axis: GapAxis): number {
  return crossStart(rect, axis) + crossSize(rect, axis) / 2;
}

function crossOverlap(a: Rect, b: Rect, axis: GapAxis): number {
  const aStart = crossStart(a, axis);
  const bStart = crossStart(b, axis);
  return (
    Math.min(aStart + crossSize(a, axis), bStart + crossSize(b, axis)) -
    Math.max(aStart, bStart)
  );
}

function shiftTo(rect: Rect, axis: GapAxis, position: number): Rect {
  return axis === 'x' ? { ...rect, x: position } : { ...rect, y: position };
}

function bestMatch(moving: number[], targets: number[], threshold: number): AxisMatch | null {
  let best: AxisMatch | null = null;
  for (const target of targets) {
    for (const value of moving) {
      const delta = target - value;
      if (Math.abs(delta) > threshold) continue;
      if (!best || Math.abs(delta) < Math.abs(best.delta)) {
        best = { delta, line: target };
      }
    }
  }
  return best;
}

function gapGuideBetween(a: Rect, b: Rect, axis: GapAxis): GapGuide | null {
  const aBefore = axisStart(a, axis) <= axisStart(b, axis);
  const first = aBefore ? a : b;
  const second = aBefore ? b : a;
  const start = axisEnd(first, axis);
  const end = axisStart(second, axis);
  if (end - start <= 0.5) return null;

  return {
    axis,
    start,
    end,
    cross: (crossCenter(a, axis) + crossCenter(b, axis)) / 2,
    value: end - start,
  };
}

function addGap(list: GapGuide[], gap: GapGuide | null): void {
  if (!gap) return;
  if (
    list.some(
      (item) =>
        item.axis === gap.axis &&
        Math.abs(item.start - gap.start) < EPSILON &&
        Math.abs(item.end - gap.end) < EPSILON,
    )
  ) {
    return;
  }
  list.push(gap);
}

/**
 * Find the nearest position where the moving rectangle repeats an existing
 * gap on the same row/column, or sits centered between two neighbors.
 */
function bestGapMatch(
  moving: Rect,
  targets: Rect[],
  threshold: number,
  axis: GapAxis,
): GapMatch | null {
  if (threshold <= 0) return null;

  const band = targets.filter((target) => crossOverlap(target, moving, axis) > 0.5);
  if (band.length < 2) return null;

  const sorted = [...band].sort((a, b) => {
    const delta = axisStart(a, axis) - axisStart(b, axis);
    if (delta !== 0) return delta;
    return crossStart(a, axis) - crossStart(b, axis);
  });

  let best: GapMatch | null = null;
  const consider = (position: number, gaps: GapGuide[]) => {
    const delta = position - axisStart(moving, axis);
    if (Math.abs(delta) > threshold) return;
    if (!best || Math.abs(delta) < Math.abs(best.delta) - EPSILON) {
      best = { delta, gaps };
    }
  };

  for (let index = 0; index < sorted.length - 1; index += 1) {
    const first = sorted[index]!;
    const second = sorted[index + 1]!;
    const reference = gapGuideBetween(first, second, axis);
    if (!reference) continue;

    // Center the moving rectangle between the pair when there is room.
    const available = axisStart(second, axis) - axisEnd(first, axis);
    if (available > axisSize(moving, axis) + 1) {
      const centered = shiftTo(
        moving,
        axis,
        axisEnd(first, axis) + (available - axisSize(moving, axis)) / 2,
      );
      const gaps: GapGuide[] = [];
      addGap(gaps, gapGuideBetween(first, centered, axis));
      addGap(gaps, gapGuideBetween(centered, second, axis));
      consider(axisStart(centered, axis), gaps);
    }

    // Repeat the reference gap to the right of the pair.
    const after = shiftTo(moving, axis, axisEnd(second, axis) + reference.value);
    const afterGaps: GapGuide[] = [];
    addGap(afterGaps, reference);
    addGap(afterGaps, gapGuideBetween(second, after, axis));
    consider(axisStart(after, axis), afterGaps);

    // Repeat the reference gap to the left of the pair.
    const before = shiftTo(
      moving,
      axis,
      axisStart(first, axis) - reference.value - axisSize(moving, axis),
    );
    const beforeGaps: GapGuide[] = [];
    addGap(beforeGaps, gapGuideBetween(before, first, axis));
    addGap(beforeGaps, reference);
    consider(axisStart(before, axis), beforeGaps);
  }

  return best;
}

/**
 * Snap a moving rectangle to the edges and centers of other rectangles, and
 * to equal-spacing positions in the same row or column. `threshold` is
 * expressed in world units, so callers should pass
 * `screenPixels / camera.zoom` to keep the feel stable at every zoom level.
 */
export function computeSnap(moving: Rect, targets: Rect[], threshold: number): SnapResult {
  if (threshold <= 0 || targets.length === 0) {
    return { dx: 0, dy: 0, guideX: null, guideY: null, gaps: [] };
  }

  const movingX = [moving.x, moving.x + moving.width / 2, moving.x + moving.width];
  const movingY = [moving.y, moving.y + moving.height / 2, moving.y + moving.height];
  const targetX: number[] = [];
  const targetY: number[] = [];

  for (const target of targets) {
    targetX.push(target.x, target.x + target.width / 2, target.x + target.width);
    targetY.push(target.y, target.y + target.height / 2, target.y + target.height);
  }

  const edgeX = bestMatch(movingX, targetX, threshold);
  const edgeY = bestMatch(movingY, targetY, threshold);
  const gapX = bestGapMatch(moving, targets, threshold, 'x');
  const gapY = bestGapMatch(moving, targets, threshold, 'y');

  const useGapX =
    gapX !== null && (!edgeX || Math.abs(gapX.delta) < Math.abs(edgeX.delta) - EPSILON);
  const useGapY =
    gapY !== null && (!edgeY || Math.abs(gapY.delta) < Math.abs(edgeY.delta) - EPSILON);
  const chosenGapX = useGapX ? gapX : null;
  const chosenGapY = useGapY ? gapY : null;

  return {
    dx: chosenGapX ? chosenGapX.delta : (edgeX?.delta ?? 0),
    dy: chosenGapY ? chosenGapY.delta : (edgeY?.delta ?? 0),
    guideX: chosenGapX ? null : (edgeX?.line ?? null),
    guideY: chosenGapY ? null : (edgeY?.line ?? null),
    gaps: [...(chosenGapX ? chosenGapX.gaps : []), ...(chosenGapY ? chosenGapY.gaps : [])],
  };
}
