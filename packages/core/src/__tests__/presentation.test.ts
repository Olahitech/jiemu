import { describe, expect, it } from 'vitest';
import {
  createProject,
  objectTarget,
  rectTarget,
} from '../model/factories';
import { addPathStep } from '../model/operations';
import {
  cameraForPathStop,
  getPathStops,
  getPresentationSequence,
  getStepTransition,
} from '../presentation';

const VIEWPORT = { width: 1600, height: 900 };

describe('presentation stops', () => {
  it('resolves frame, object and rect targets in path order', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const object = project.objects[0]!;

    let next = addPathStep(project, objectTarget(object.id));
    next = addPathStep(next, rectTarget({ x: 100, y: 200, width: 320, height: 180 }));

    const stops = getPathStops(next);
    expect(stops).toHaveLength(3);
    expect(stops[0]!.target).toEqual({ type: 'frame', frameId: frame.id });
    expect(stops[1]!.target).toEqual({ type: 'object', objectId: object.id });
    expect(stops[2]!.target).toEqual({
      type: 'rect',
      x: 100,
      y: 200,
      width: 320,
      height: 180,
    });
    expect(stops[1]!.frame?.id).toBe(frame.id);
    expect(stops[1]!.label).toBe(object.name);
    expect(stops[2]!.label).toContain('自由区域');
  });

  it('frames an object by its bounding box and margin', () => {
    const project = createProject();
    const object = project.objects[0]!;
    const withObject = addPathStep(project, objectTarget(object.id));
    const stop = getPathStops(withObject).find((item) => item.target.type === 'object')!;

    const camera = cameraForPathStop(stop, VIEWPORT);
    expect(camera.x).toBe(object.x + object.width / 2);
    expect(camera.y).toBe(object.y + object.height / 2);
    expect(camera.zoom).toBeGreaterThan(0);

    const tight = cameraForPathStop(
      { ...stop, step: { ...stop.step, padding: 0 } },
      VIEWPORT,
    );
    const loose = cameraForPathStop(
      { ...stop, step: { ...stop.step, padding: 0.3 } },
      VIEWPORT,
    );
    expect(loose.zoom).toBeLessThan(tight.zoom);
  });

  it('falls back to frame order when the path is empty', () => {
    const project = createProject();
    const sequence = getPresentationSequence({ ...project, path: [] });
    expect(sequence).toHaveLength(project.frames.length);
    expect(sequence[0]!.frame?.id).toBe(project.frames[0]!.id);
    expect(sequence[0]!.stepIndex).toBe(-1);
    expect(sequence[0]!.step.notes).toBe('');
  });

  it('reads per-step transitions and falls back to document defaults', () => {
    const project = createProject();
    expect(getStepTransition(project, 0)).toEqual({
      duration: project.path[0]!.duration,
      easing: project.path[0]!.easing,
      dip: project.path[0]!.dip,
    });
    expect(getStepTransition(project, 99)).toEqual(project.settings.defaultTransition);
  });
});
