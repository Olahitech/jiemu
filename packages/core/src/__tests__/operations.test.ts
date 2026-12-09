import { describe, expect, it } from 'vitest';
import {
  createFrame,
  createImageObject,
  createProject,
  createSampleProject,
  duplicateProject,
  objectTarget,
  rectTarget,
} from '../model/factories';
import {
  addFrame,
  addObject,
  addPathStep,
  addShapeAt,
  deleteFrame,
  deleteObjects,
  duplicateFrame,
  duplicateObject,
  findFrameAtPoint,
  getFrameContents,
  getObjectPathIndex,
  getPathTargetRect,
  moveObjectToIndex,
  patchFrame,
  patchObject,
  reorderObject,
  reorderPath,
} from '../model/operations';
import { migrateProject } from '../model/validate';

describe('project operations', () => {
  it('moves a frame together with the objects it owns', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const object = project.objects.find((item) => item.frameId === frame.id)!;

    const next = patchFrame(project, frame.id, { x: frame.x + 100, y: frame.y - 50 });
    const movedFrame = next.frames.find((item) => item.id === frame.id)!;
    const movedObject = next.objects.find((item) => item.id === object.id)!;

    expect(movedFrame.x).toBe(frame.x + 100);
    expect(movedObject.x).toBe(object.x + 100);
    expect(movedObject.y).toBe(object.y - 50);
  });

  it('resizes a frame without scaling its contents', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const object = project.objects[0]!;
    const next = patchFrame(project, frame.id, { width: frame.width + 200 });
    expect(next.objects.find((item) => item.id === object.id)).toEqual(object);
  });

  it('patches nested object styles without dropping other style fields', () => {
    const project = createProject();
    const text = project.objects.find((item) => item.type === 'text')!;
    const next = patchObject(project, text.id, { style: { color: '#ff0000' } });
    const updated = next.objects.find((item) => item.id === text.id);
    expect(updated?.type).toBe('text');
    if (updated?.type === 'text') {
      expect(updated.style.color).toBe('#ff0000');
      expect(updated.style.fontFamily).toBe('serif');
    }
  });

  it('deletes a frame, its children and its path steps', () => {
    const project = createSampleProject();
    const frame = project.frames[1]!;
    const childCount = project.objects.filter((item) => item.frameId === frame.id).length;
    const next = deleteFrame(project, frame.id);

    expect(next.frames).toHaveLength(project.frames.length - 1);
    expect(next.objects).toHaveLength(project.objects.length - childCount);
    expect(
      next.path.some(
        (step) => step.target.type === 'frame' && step.target.frameId === frame.id,
      ),
    ).toBe(false);
  });

  it('reorders presentation steps', () => {
    const project = createSampleProject();
    const lastStep = project.path[4]!;
    const lastFrameId =
      lastStep.target.type === 'frame' ? lastStep.target.frameId : undefined;
    const next = reorderPath(project, 4, 1);
    const moved = next.path[1]!.target;
    expect(moved.type).toBe('frame');
    if (moved.type === 'frame') expect(moved.frameId).toBe(lastFrameId);
  });

  it('does not add a duplicate path stop', () => {
    const project = createProject();
    const frameId = project.frames[0]!.id;
    const next = addPathStep(project, frameId);
    expect(next).toBe(project);
  });

  it('duplicates an object next to the source', () => {
    const project = createProject();
    const source = project.objects[0]!;
    const result = duplicateObject(project, source.id);
    expect(result).not.toBeNull();
    expect(result!.project.objects).toHaveLength(project.objects.length + 1);
    expect(result!.object.id).not.toBe(source.id);
    expect(result!.object.x).toBe(source.x + 32);
  });

  it('duplicates a frame with fresh ids and remapped children', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const children = project.objects.filter((item) => item.frameId === frame.id);
    const result = duplicateFrame(project, frame.id);

    expect(result).not.toBeNull();
    expect(result!.project.frames).toHaveLength(2);
    expect(result!.project.objects).toHaveLength(project.objects.length + children.length);
    expect(result!.project.path).toHaveLength(2);

    const cloneChildren = result!.project.objects.filter((item) => item.frameId === result!.frame.id);
    expect(cloneChildren).toHaveLength(children.length);
    expect(cloneChildren.every((item) => !children.some((child) => child.id === item.id))).toBe(true);
  });

  it('changes stacking order', () => {
    const project = createProject();
    const first = project.objects[0]!;
    const next = reorderObject(project, first.id, 'front');
    expect(next.objects.at(-1)?.id).toBe(first.id);
  });

  it('moves an object to an absolute stacking index', () => {
    const project = createProject();
    const first = project.objects[0]!;
    const next = moveObjectToIndex(project, first.id, 2);
    expect(next.objects[2]?.id).toBe(first.id);
    expect(next.objects).toHaveLength(project.objects.length);
  });

  it('clamps out-of-range stacking indices', () => {
    const project = createProject();
    const first = project.objects[0]!;
    const next = moveObjectToIndex(project, first.id, 99);
    expect(next.objects.at(-1)?.id).toBe(first.id);
    expect(moveObjectToIndex(next, first.id, 0).objects[0]?.id).toBe(first.id);
  });

  it('patches lock, hidden and image focus fields', () => {
    let project = createProject();
    const image = createImageObject({
      src: 'data:image/png;base64,AA==',
      width: 10,
      height: 10,
    });
    project = addObject(project, image);

    const next = patchObject(project, image.id, {
      locked: true,
      hidden: true,
      focusX: 0.2,
      focusY: 0.8,
    });
    const patched = next.objects.find((object) => object.id === image.id)!;
    expect(patched.locked).toBe(true);
    expect(patched.hidden).toBe(true);
    expect(patched.type).toBe('image');
    if (patched.type === 'image') {
      expect(patched.focusX).toBe(0.2);
      expect(patched.focusY).toBe(0.8);
    }
  });

  it('creates diagram shapes with presets and patches labels and direction', () => {
    const project = createProject();
    const { project: withShape, object } = addShapeAt(
      project,
      { x: 1_200, y: 600 },
      null,
      'cylinder',
    );

    expect(object.shape).toBe('cylinder');
    expect(object.label).toBe('数据库');
    expect(object.width).toBe(240);
    expect(object.height).toBe(220);
    expect(object.x).toBe(1_080);
    expect(object.y).toBe(490);
    expect(object.style.fill).toBe('#e8f4ec');
    expect(object.direction).toBe('right');

    const next = patchObject(withShape, object.id, {
      shape: 'arrow',
      direction: 'up',
      label: '写入订单',
      labelStyle: { fontSize: 36, color: '#2563eb' },
    });
    const patched = next.objects.find((item) => item.id === object.id)!;
    expect(patched.type).toBe('shape');
    if (patched.type === 'shape') {
      expect(patched.shape).toBe('arrow');
      expect(patched.direction).toBe('up');
      expect(patched.label).toBe('写入订单');
      expect(patched.labelStyle.fontSize).toBe(36);
      expect(patched.labelStyle.color).toBe('#2563eb');
      expect(patched.labelStyle.align).toBe('center');
      expect(patched.labelStyle.padding).toBe(24);
    }
  });

  it('uses the project accent for plain rectangles', () => {
    const project = createProject();
    const { object } = addShapeAt(project, { x: 0, y: 0 }, null, 'rect');
    expect(object.style.fill).toBe(project.settings.accent);
    expect(object.width).toBe(260);
    expect(object.height).toBe(180);
  });

  it('adds a frame to the path by default', () => {
    const project = createProject();
    const frame = createSampleProject().frames[0]!;
    const next = addFrame(project, frame);
    expect(next.frames).toHaveLength(2);
    const target = next.path.at(-1)?.target;
    expect(target?.type).toBe('frame');
    if (target?.type === 'frame') expect(target.frameId).toBe(frame.id);
  });

  it('defaults camera frames to an invisible attention target', () => {
    const camera = createFrame({ mode: 'camera' });
    expect(camera.mode).toBe('camera');
    expect(camera.background).toBe('transparent');
    expect(camera.shadow).toBe(false);
    expect(camera.clipContent).toBe(false);
  });

  it('keeps frame clipping opt-in', () => {
    expect(createFrame().clipContent).toBe(false);
    expect(createFrame({ clipContent: true }).clipContent).toBe(true);
  });

  it('gathers camera frame contents by geometry, page contents by ownership', () => {
    const project = createProject();
    const page = project.frames[0]!;
    const owned = project.objects.find((object) => object.frameId === page.id)!;
    const camera = createFrame({
      mode: 'camera',
      x: owned.x - 20,
      y: owned.y - 20,
      width: owned.width + 40,
      height: owned.height + 40,
    });
    const next = addFrame(project, camera, { addToPath: false });

    const cameraContents = getFrameContents(next, camera);
    expect(cameraContents.map((object) => object.id)).toContain(owned.id);
    expect(cameraContents.every((object) => object.frameId === page.id)).toBe(true);

    const pageContents = getFrameContents(next, page);
    expect(pageContents.map((object) => object.id)).toEqual(
      project.objects.filter((object) => object.frameId === page.id).map((object) => object.id),
    );

    const cameraOverPage = createFrame({
      mode: 'camera',
      x: page.x,
      y: page.y,
      width: page.width,
      height: page.height,
    });
    const stacked = addFrame(next, cameraOverPage, { addToPath: false });
    expect(findFrameAtPoint(stacked, { x: page.x + 10, y: page.y + 10 })?.id).toBe(page.id);
  });

  it('keeps duplicated projects structurally valid', () => {
    const project = createSampleProject();
    const copy = migrateProject(JSON.parse(JSON.stringify(project)));
    expect(copy.frames).toHaveLength(5);
    expect(copy.path).toHaveLength(5);
    expect(copy.objects.length).toBeGreaterThan(20);
  });

  it('adds object stops and resolves their bounding box', () => {
    const project = createProject();
    const object = project.objects[0]!;
    const next = addPathStep(project, objectTarget(object.id));
    const step = next.path.at(-1)!;

    expect(step.target).toEqual({ type: 'object', objectId: object.id });
    expect(step.padding).toBeGreaterThan(0);
    expect(getObjectPathIndex(next, object.id)).toBe(next.path.length - 1);
    expect(getPathTargetRect(next, step.target)).toEqual({
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
    });
  });

  it('does not add duplicate object stops', () => {
    const project = createProject();
    const object = project.objects[0]!;
    const once = addPathStep(project, objectTarget(object.id));
    const twice = addPathStep(once, objectTarget(object.id));
    expect(twice).toBe(once);
  });

  it('supports rect targets without an entity reference', () => {
    const project = createProject();
    const target = rectTarget({ x: 120, y: 80, width: 640, height: 360 });
    const next = addPathStep(project, target);
    const step = next.path.at(-1)!;

    expect(step.target).toEqual({
      type: 'rect',
      x: 120,
      y: 80,
      width: 640,
      height: 360,
    });
    expect(getPathTargetRect(next, step.target)).toEqual({
      x: 120,
      y: 80,
      width: 640,
      height: 360,
    });
  });

  it('removes object stops when their object is deleted', () => {
    const project = createProject();
    const object = project.objects[0]!;
    const withStop = addPathStep(project, objectTarget(object.id));
    const next = deleteObjects(withStop, [object.id]);

    expect(next.path.some((step) => step.target.type === 'object')).toBe(false);
    expect(getObjectPathIndex(next, object.id)).toBe(-1);
  });

  it('removes child object stops when their frame is deleted', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const child = project.objects.find((object) => object.frameId === frame.id)!;
    const withObject = addPathStep(project, objectTarget(child.id));
    const next = deleteFrame(withObject, frame.id);

    expect(next.path).toHaveLength(0);
  });

  it('remaps frame and object targets when a project is duplicated', () => {
    const project = createProject();
    const object = project.objects[0]!;
    const withObject = addPathStep(project, objectTarget(object.id));
    const copy = duplicateProject(withObject);
    const frameIds = new Set(copy.frames.map((frame) => frame.id));
    const objectIds = new Set(copy.objects.map((item) => item.id));

    expect(
      copy.path.every((step) => {
        if (step.target.type === 'frame') return frameIds.has(step.target.frameId);
        if (step.target.type === 'object') return objectIds.has(step.target.objectId);
        return true;
      }),
    ).toBe(true);
    expect(
      copy.path.some(
        (step) =>
          step.target.type === 'object' && step.target.objectId === object.id,
      ),
    ).toBe(false);
  });
});
