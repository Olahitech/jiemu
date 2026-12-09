import { describe, expect, it } from 'vitest';
import { alignSelection, distributeSelection } from '../model/arrange';
import {
  addFrame,
  addObject,
  moveObjectToIndex,
} from '../model/operations';
import {
  createFrame,
  createProject,
  createShapeObject,
} from '../model/factories';
import type { Project } from '../model/schema';
import { computeSnap } from '../model/snap';

const COUNT = 500;

function buildProject(): Project {
  let project = createProject({ withStarterFrame: false, title: '500 对象基准' });
  const frame = createFrame({ name: '基准画布', width: 4000, height: 3000 });
  project = addFrame(project, frame, { addToPath: true });

  for (let index = 0; index < COUNT; index += 1) {
    project = addObject(
      project,
      createShapeObject({
        name: `对象 ${index + 1}`,
        frameId: frame.id,
        x: (index % 25) * 150,
        y: Math.floor(index / 25) * 120,
        width: 120,
        height: 90,
      }),
    );
  }
  return project;
}

function elapsed(run: () => void): number {
  const start = performance.now();
  run();
  return performance.now() - start;
}

describe('500 object performance baseline', () => {
  it('aligns, distributes, reorders and snaps well under the budget', () => {
    const project = buildProject();
    const ids = project.objects.map((object) => object.id);
    expect(ids).toHaveLength(COUNT);

    const alignMs = elapsed(() => {
      alignSelection(project, 'object', ids, 'left');
    });
    const distributeMs = elapsed(() => {
      distributeSelection(project, 'object', ids, 'horizontal');
    });
    const reorderMs = elapsed(() => {
      moveObjectToIndex(project, ids[0]!, COUNT - 1);
    });

    const snapMs = elapsed(() => {
      for (let index = 0; index < 100; index += 1) {
        computeSnap(
          { x: index, y: index, width: 120, height: 90 },
          project.objects,
          6,
        );
      }
    });

    console.log(
      JSON.stringify({ count: COUNT, alignMs, distributeMs, reorderMs, snapMs }),
    );

    expect(alignMs).toBeLessThan(500);
    expect(distributeMs).toBeLessThan(500);
    expect(reorderMs).toBeLessThan(200);
    expect(snapMs).toBeLessThan(500);
  });
});
