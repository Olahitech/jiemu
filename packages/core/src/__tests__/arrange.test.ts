import { describe, expect, it } from 'vitest';
import {
  createFrame,
  createProject,
  createShapeObject,
} from '../model/factories';
import type { SceneObject } from '../model/schema';
import {
  addFrame,
  addObject,
} from '../model/operations';
import { alignSelection, distributeSelection, spaceSelection } from '../model/arrange';
import { computeSnap } from '../model/snap';

function blankProject() {
  return createProject({ withStarterFrame: false });
}

function withObjects(
  rects: Array<{ x: number; y: number; width: number; height: number }>,
): { project: ReturnType<typeof blankProject>; objects: SceneObject[] } {
  let project = blankProject();
  const objects = rects.map((rect, index) =>
    createShapeObject({ name: `对象 ${index + 1}`, ...rect }),
  );
  for (const object of objects) project = addObject(project, object);
  return { project, objects };
}

describe('alignSelection', () => {
  it('aligns left edges and keeps the selection bounds', () => {
    const { project, objects } = withObjects([
      { x: 10, y: 0, width: 20, height: 10 },
      { x: 100, y: 40, width: 30, height: 10 },
      { x: 50, y: 80, width: 10, height: 10 },
    ]);
    const ids = objects.map((object) => object.id);

    const next = alignSelection(project, 'object', ids, 'left');
    const xs = next.objects.map((object) => object.x);
    expect(xs).toEqual([10, 10, 10]);
    expect(next.objects.map((object) => object.y)).toEqual([0, 40, 80]);
  });

  it('aligns horizontal centers', () => {
    const { project, objects } = withObjects([
      { x: 0, y: 0, width: 40, height: 10 },
      { x: 100, y: 0, width: 20, height: 10 },
    ]);
    const ids = objects.map((object) => object.id);

    const next = alignSelection(project, 'object', ids, 'hcenter');
    const boundsCenter = 60;
    for (const object of next.objects) {
      expect(object.x + object.width / 2).toBeCloseTo(boundsCenter);
    }
  });

  it('moves frame children together with their frame', () => {
    let project = createProject();
    const first = project.frames[0]!;
    const second = createFrame({ name: '第二页', x: -500, y: 200, width: 800, height: 450 });
    project = addFrame(project, second, { addToPath: false });

    const child = project.objects.find((object) => object.frameId === first.id)!;
    const next = alignSelection(project, 'frame', [first.id, second.id], 'left');
    const movedFirst = next.frames.find((frame) => frame.id === first.id)!;
    const movedChild = next.objects.find((object) => object.id === child.id)!;

    expect(movedFirst.x).toBe(second.x);
    expect(movedChild.x).toBe(child.x + (second.x - first.x));
  });

  it('returns the same project when fewer than two targets exist', () => {
    const { project, objects } = withObjects([{ x: 0, y: 0, width: 10, height: 10 }]);
    expect(alignSelection(project, 'object', [objects[0]!.id], 'left')).toBe(project);
  });

  it('aligns bottom edges to the shared bounds', () => {
    const { project, objects } = withObjects([
      { x: 0, y: 0, width: 20, height: 10 },
      { x: 50, y: 40, width: 20, height: 30 },
    ]);
    const ids = objects.map((object) => object.id);
    const next = alignSelection(project, 'object', ids, 'bottom');
    expect(next.objects.map((object) => object.y + object.height)).toEqual([70, 70]);
  });
});

describe('distributeSelection', () => {
  it('equalizes horizontal gaps and keeps the outer edges fixed', () => {
    const { project, objects } = withObjects([
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 50, y: 0, width: 20, height: 10 },
      { x: 200, y: 0, width: 30, height: 10 },
    ]);
    const ids = objects.map((object) => object.id);

    const next = distributeSelection(project, 'object', ids, 'horizontal');
    const xs = next.objects.map((object) => object.x).sort((a, b) => a - b);
    expect(xs).toEqual([0, 95, 200]);
  });

  it('equalizes vertical gaps', () => {
    const { project, objects } = withObjects([
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 0, y: 40, width: 10, height: 20 },
      { x: 0, y: 200, width: 10, height: 30 },
    ]);
    const ids = objects.map((object) => object.id);

    const next = distributeSelection(project, 'object', ids, 'vertical');
    const ys = next.objects.map((object) => object.y).sort((a, b) => a - b);
    expect(ys).toEqual([0, 95, 200]);
  });

  it('requires at least three targets', () => {
    const { project, objects } = withObjects([
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 100, y: 0, width: 10, height: 10 },
    ]);
    const ids = objects.map((object) => object.id);
    expect(distributeSelection(project, 'object', ids, 'horizontal')).toBe(project);
  });

  it('distributes frames and carries their children', () => {
    let project = createProject();
    const first = project.frames[0]!;
    const third = createFrame({ name: '第三页', x: 1200, y: 0, width: 800, height: 450 });
    const second = createFrame({ name: '第二页', x: 300, y: 0, width: 800, height: 450 });
    project = addFrame(project, third, { addToPath: false });
    project = addFrame(project, second, { addToPath: false });

    const child = project.objects.find((object) => object.frameId === first.id)!;
    const beforeX = child.x;
    const next = distributeSelection(
      project,
      'frame',
      [first.id, second.id, third.id],
      'horizontal',
    );
    const movedFirst = next.frames.find((frame) => frame.id === first.id)!;
    const movedChild = next.objects.find((object) => object.id === child.id)!;

    expect(movedFirst.x).toBe(first.x);
    expect(movedChild.x).toBe(beforeX + (movedFirst.x - first.x));
    const frames = [first, second, third].map(
      (frame) => next.frames.find((item) => item.id === frame.id)!,
    );
    const sorted = [...frames].sort((a, b) => a.x - b.x);
    const gap1 = sorted[1]!.x - (sorted[0]!.x + sorted[0]!.width);
    const gap2 = sorted[2]!.x - (sorted[1]!.x + sorted[1]!.width);
    expect(gap1).toBeCloseTo(gap2);
  });
});

describe('spaceSelection', () => {
  it('spaces horizontal objects with an exact gap from the leading target', () => {
    const { project, objects } = withObjects([
      { x: 200, y: 0, width: 20, height: 10 },
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 50, y: 0, width: 30, height: 10 },
    ]);
    const ids = objects.map((object) => object.id);

    const next = spaceSelection(project, 'object', ids, 'horizontal', 25);
    const xs = next.objects.map((object) => object.x).sort((a, b) => a - b);
    expect(xs).toEqual([0, 35, 90]);
  });

  it('spaces vertical frames and carries their children', () => {
    let project = createProject();
    const first = project.frames[0]!;
    const second = createFrame({
      name: '第二页',
      x: first.x,
      y: first.y + first.height + 500,
      width: 800,
      height: 450,
    });
    project = addFrame(project, second, { addToPath: false });
    const child = createShapeObject({ name: '跟随对象', frameId: second.id, x: 20, y: 30 });
    project = addObject(project, child);

    const next = spaceSelection(project, 'frame', [first.id, second.id], 'vertical', 120);
    const movedFirst = next.frames.find((frame) => frame.id === first.id)!;
    const movedSecond = next.frames.find((frame) => frame.id === second.id)!;
    const movedChild = next.objects.find((object) => object.id === child.id)!;

    expect(movedFirst.y).toBe(first.y);
    expect(movedSecond.y).toBe(first.y + first.height + 120);
    expect(movedChild.y).toBe(child.y + (movedSecond.y - second.y));
  });

  it('requires at least two targets', () => {
    const { project, objects } = withObjects([{ x: 0, y: 0, width: 10, height: 10 }]);
    expect(spaceSelection(project, 'object', [objects[0]!.id], 'horizontal', 20)).toBe(project);
  });
});

describe('computeSnap', () => {
  it('snaps the left edge to a nearby target edge', () => {
    const result = computeSnap(
      { x: 98, y: 0, width: 20, height: 20 },
      [{ x: 100, y: 200, width: 50, height: 50 }],
      6,
    );
    expect(result.dx).toBe(2);
    expect(result.guideX).toBe(100);
  });

  it('snaps centers on both axes', () => {
    const result = computeSnap(
      { x: 88, y: 190, width: 20, height: 20 },
      [{ x: 0, y: 0, width: 200, height: 400 }],
      8,
    );
    expect(result.dx).toBe(2);
    expect(result.dy).toBe(0);
    expect(result.guideX).toBe(100);
    expect(result.guideY).toBe(200);
  });

  it('does not snap beyond the threshold', () => {
    const result = computeSnap(
      { x: 0, y: 0, width: 20, height: 20 },
      [{ x: 100, y: 100, width: 50, height: 50 }],
      6,
    );
    expect(result).toEqual({ dx: 0, dy: 0, guideX: null, guideY: null, gaps: [] });
  });

  it('repeats an existing gap when the moving rectangle approaches it', () => {
    const result = computeSnap(
      { x: 390, y: 0, width: 100, height: 100 },
      [
        { x: 0, y: 0, width: 100, height: 100 },
        { x: 200, y: 0, width: 100, height: 100 },
      ],
      12,
    );

    expect(result.dx).toBe(10);
    expect(result.guideX).toBeNull();
    expect(result.gaps).toHaveLength(2);
    expect(result.gaps.every((gap) => gap.value === 100)).toBe(true);
  });

  it('centers a rectangle between two neighbors', () => {
    const result = computeSnap(
      { x: 140, y: 0, width: 20, height: 100 },
      [
        { x: 0, y: 0, width: 100, height: 100 },
        { x: 200, y: 0, width: 100, height: 100 },
      ],
      6,
    );

    expect(result.dx).toBe(0);
    expect(result.gaps).toHaveLength(2);
    expect(result.gaps.every((gap) => gap.value === 40)).toBe(true);
  });

  it('prefers the nearest of several candidate lines', () => {
    const result = computeSnap(
      { x: 97, y: 0, width: 20, height: 20 },
      [
        { x: 100, y: 100, width: 10, height: 10 },
        { x: 103, y: 300, width: 10, height: 10 },
      ],
      8,
    );
    expect(result.dx).toBe(1);
    expect(result.guideX).toBe(108);
  });
});
