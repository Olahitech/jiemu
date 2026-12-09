import { nowIso } from '../ids';
import type { Point, Rect } from '../geometry';
import { pointInRect, rectsOverlap } from '../geometry';
import {
  createPathStep,
  createShapeObject,
  createTextObject,
  DEFAULT_OBJECT_PATH_PADDING,
  DEFAULT_RECT_PATH_PADDING,
  SHAPE_PRESETS,
} from './factories';
import { reflowMindmapObject } from './mindmap';
import type {
  ArrowDirection,
  Frame,
  ImageFit,
  ImageStyle,
  MindmapData,
  MindmapObject,
  PathStep,
  PathTarget,
  Project,
  SceneObject,
  ShapeKind,
  ShapeLabelStyle,
  ShapeObject,
  ShapeStyle,
  TextObject,
  TextStyle,
  Transition,
} from './schema';

export type SceneObjectPatch = {
  name?: string;
  frameId?: string | null;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  opacity?: number;
  locked?: boolean;
  hidden?: boolean;
  text?: string;
  src?: string;
  alt?: string;
  fit?: ImageFit;
  focusX?: number;
  focusY?: number;
  shape?: ShapeKind;
  direction?: ArrowDirection;
  label?: string;
  labelStyle?: Partial<ShapeLabelStyle>;
  style?: Partial<TextStyle & ShapeStyle & ImageStyle>;
};

export type MindmapObjectPatch = Partial<
  Pick<MindmapObject, 'name' | 'frameId' | 'opacity' | 'locked' | 'hidden'>
> & {
  map?: MindmapData;
};

export type FramePatch = Partial<
  Pick<
    Frame,
    | 'name'
    | 'mode'
    | 'x'
    | 'y'
    | 'width'
    | 'height'
    | 'background'
    | 'borderColor'
    | 'borderWidth'
    | 'radius'
    | 'shadow'
    | 'clipContent'
  >
>;

export type PathStepPatch = Partial<
  Pick<PathStep, 'duration' | 'easing' | 'dip' | 'padding' | 'notes'>
>;

export type ObjectLayerDirection = 'forward' | 'backward' | 'front' | 'back';

function touch(project: Project): Project {
  return { ...project, updatedAt: nowIso() };
}

export function getFrame(project: Project, frameId: string): Frame | undefined {
  return project.frames.find((frame) => frame.id === frameId);
}

export function getObject(project: Project, objectId: string): SceneObject | undefined {
  return project.objects.find((object) => object.id === objectId);
}

/** Stable identity for duplicate detection and normalization. */
export function pathTargetKey(target: PathTarget): string {
  switch (target.type) {
    case 'frame':
      return `frame:${target.frameId}`;
    case 'object':
      return `object:${target.objectId}`;
    case 'rect':
      return `rect:${target.x},${target.y},${target.width},${target.height}`;
  }
}

/** Resolve a path target to the world rectangle the camera should frame. */
export function getPathTargetRect(project: Project, target: PathTarget): Rect | null {
  if (target.type === 'frame') {
    const frame = getFrame(project, target.frameId);
    return frame
      ? { x: frame.x, y: frame.y, width: frame.width, height: frame.height }
      : null;
  }
  if (target.type === 'object') {
    const object = getObject(project, target.objectId);
    return object
      ? { x: object.x, y: object.y, width: object.width, height: object.height }
      : null;
  }
  return { x: target.x, y: target.y, width: target.width, height: target.height };
}

export function getPathIndex(project: Project, frameId: string): number {
  return project.path.findIndex(
    (step) => step.target.type === 'frame' && step.target.frameId === frameId,
  );
}

export function getPathStepForFrame(project: Project, frameId: string): PathStep | undefined {
  return project.path.find(
    (step) => step.target.type === 'frame' && step.target.frameId === frameId,
  );
}

export function getObjectPathIndex(project: Project, objectId: string): number {
  return project.path.findIndex(
    (step) => step.target.type === 'object' && step.target.objectId === objectId,
  );
}

export function getPathStepForObject(project: Project, objectId: string): PathStep | undefined {
  return project.path.find(
    (step) => step.target.type === 'object' && step.target.objectId === objectId,
  );
}

export function getObjectsForFrame(project: Project, frameId: string): SceneObject[] {
  return project.objects.filter((object) => object.frameId === frameId);
}

/**
 * Contents shown by a frame. Page frames own objects through `frameId`; camera
 * frames are geometric attention targets and include anything they overlap.
 */
export function getFrameContents(project: Project, frame: Frame): SceneObject[] {
  if (frame.mode === 'camera') {
    return project.objects.filter((object) => rectsOverlap(object, frame));
  }
  return getObjectsForFrame(project, frame.id);
}

/** Top-most page frame containing a world point. Camera frames never own objects. */
export function findFrameAtPoint(project: Project, point: Point): Frame | undefined {
  for (let index = project.frames.length - 1; index >= 0; index -= 1) {
    const frame = project.frames[index];
    if (frame && frame.mode === 'page' && pointInRect(point, frame)) return frame;
  }
  return undefined;
}

export function framesBounds(frames: Frame[]): Rect | null {
  if (frames.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const frame of frames) {
    minX = Math.min(minX, frame.x);
    minY = Math.min(minY, frame.y);
    maxX = Math.max(maxX, frame.x + frame.width);
    maxY = Math.max(maxY, frame.y + frame.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function addFrame(
  project: Project,
  frame: Frame,
  options: { addToPath?: boolean } = {},
): Project {
  const addToPath = options.addToPath ?? true;
  const next: Project = {
    ...project,
    frames: [...project.frames, frame],
    path: addToPath
      ? [
          ...project.path,
          createPathStep(frame.id, {
            duration: project.settings.defaultTransition.duration,
            easing: project.settings.defaultTransition.easing,
            dip: project.settings.defaultTransition.dip,
          }),
        ]
      : project.path,
  };
  return touch(next);
}

export function patchFrame(
  project: Project,
  frameId: string,
  patch: FramePatch,
  options: { moveChildren?: boolean } = {},
): Project {
  const frame = getFrame(project, frameId);
  if (!frame) return project;

  const dx = patch.x === undefined ? 0 : patch.x - frame.x;
  const dy = patch.y === undefined ? 0 : patch.y - frame.y;
  const hasDelta = (dx !== 0 || dy !== 0) && (options.moveChildren ?? true);

  const frames = project.frames.map((item) =>
    item.id === frameId
      ? {
          ...item,
          ...patch,
          width: Math.max(1, patch.width ?? item.width),
          height: Math.max(1, patch.height ?? item.height),
        }
      : item,
  );

  const objects = hasDelta
    ? project.objects.map((object) =>
        object.frameId === frameId ? { ...object, x: object.x + dx, y: object.y + dy } : object,
      )
    : project.objects;

  return touch({ ...project, frames, objects });
}

export function deleteFrame(project: Project, frameId: string): Project {
  if (!getFrame(project, frameId)) return project;
  const removedObjectIds = new Set(
    project.objects.filter((object) => object.frameId === frameId).map((object) => object.id),
  );
  return touch({
    ...project,
    frames: project.frames.filter((frame) => frame.id !== frameId),
    objects: project.objects.filter((object) => object.frameId !== frameId),
    path: project.path.filter((step) => {
      if (step.target.type === 'frame') return step.target.frameId !== frameId;
      if (step.target.type === 'object') return !removedObjectIds.has(step.target.objectId);
      return true;
    }),
  });
}

export function addObject(project: Project, object: SceneObject): Project {
  return touch({ ...project, objects: [...project.objects, object] });
}

export function patchObject(
  project: Project,
  objectId: string,
  patch: SceneObjectPatch,
): Project {
  let changed = false;
  const objects = project.objects.map((object) => {
    if (object.id !== objectId) return object;
    changed = true;
    return {
      ...object,
      ...patch,
      ...(patch.style && object.type !== 'mindmap'
        ? { style: { ...object.style, ...patch.style } }
        : {}),
      ...(patch.labelStyle && object.type === 'shape'
        ? { labelStyle: { ...object.labelStyle, ...patch.labelStyle } }
        : {}),
    } as SceneObject;
  });
  return changed ? touch({ ...project, objects }) : project;
}

/**
 * Mind maps own their geometry. Any map edit reflows width/height while
 * anchoring the root node in world space; callers must not resize them with
 * the generic object resize handles.
 */
export function updateMindmapObject(
  project: Project,
  objectId: string,
  patch: MindmapObjectPatch,
): Project {
  let changed = false;
  const objects = project.objects.map((object) => {
    if (object.id !== objectId || object.type !== 'mindmap') return object;
    changed = true;
    const next = { ...object, ...patch } as MindmapObject;
    return patch.map ? reflowMindmapObject(next, patch.map) : next;
  });
  return changed ? touch({ ...project, objects }) : project;
}

export function deleteObjects(project: Project, objectIds: string[]): Project {
  const ids = new Set(objectIds);
  const objects = project.objects.filter((object) => !ids.has(object.id));
  if (objects.length === project.objects.length) return project;
  return touch({
    ...project,
    objects,
    path: project.path.filter(
      (step) => !(step.target.type === 'object' && ids.has(step.target.objectId)),
    ),
  });
}

export interface DuplicateObjectResult {
  project: Project;
  object: SceneObject;
}

export function duplicateObject(project: Project, objectId: string): DuplicateObjectResult | null {
  const index = project.objects.findIndex((object) => object.id === objectId);
  const source = project.objects[index];
  if (!source) return null;

  const object = {
    ...source,
    id: `${source.id}_copy_${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} 副本`,
    x: source.x + 32,
    y: source.y + 32,
  } as SceneObject;

  const objects = [...project.objects];
  objects.splice(index + 1, 0, object);
  return { project: touch({ ...project, objects }), object };
}

export interface DuplicateFrameResult {
  project: Project;
  frame: Frame;
}

export function duplicateFrame(
  project: Project,
  frameId: string,
  options: { addToPath?: boolean } = {},
): DuplicateFrameResult | null {
  const source = getFrame(project, frameId);
  if (!source) return null;

  const frame: Frame = {
    ...source,
    id: `${source.id}_copy_${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} 副本`,
    x: source.x + 80,
    y: source.y + 80,
  };

  const objects = project.objects
    .filter((object) => object.frameId === frameId)
    .map(
      (object) =>
        ({
          ...object,
          id: `${object.id}_copy_${Math.random().toString(36).slice(2, 7)}`,
          frameId: frame.id,
        }) as SceneObject,
    );

  const originalIndex = getPathIndex(project, frameId);
  const path = [...project.path];
  if (options.addToPath ?? true) {
    const step = createPathStep(frame.id, {
      duration: project.settings.defaultTransition.duration,
      easing: project.settings.defaultTransition.easing,
      dip: project.settings.defaultTransition.dip,
    });
    path.splice(originalIndex >= 0 ? originalIndex + 1 : path.length, 0, step);
  }

  return {
    project: touch({
      ...project,
      frames: [...project.frames, frame],
      objects: [...project.objects, ...objects],
      path,
    }),
    frame,
  };
}

export function reorderObject(
  project: Project,
  objectId: string,
  direction: ObjectLayerDirection,
): Project {  const index = project.objects.findIndex((object) => object.id === objectId);
  if (index < 0) return project;

  const target =
    direction === 'front'
      ? project.objects.length - 1
      : direction === 'back'
        ? 0
        : direction === 'forward'
          ? Math.min(project.objects.length - 1, index + 1)
          : Math.max(0, index - 1);

  if (target === index) return project;

  const objects = [...project.objects];
  const [object] = objects.splice(index, 1);
  if (!object) return project;
  objects.splice(target, 0, object);
  return touch({ ...project, objects });
}

/** Move an object to an absolute index in the global stacking order. */
export function moveObjectToIndex(
  project: Project,
  objectId: string,
  targetIndex: number,
): Project {
  const index = project.objects.findIndex((object) => object.id === objectId);
  if (index < 0) return project;

  const clamped = Math.max(0, Math.min(project.objects.length - 1, targetIndex));
  if (clamped === index) return project;

  const objects = [...project.objects];
  const [object] = objects.splice(index, 1);
  if (!object) return project;
  objects.splice(clamped, 0, object);
  return touch({ ...project, objects });
}

export function addPathStep(project: Project, target: PathTarget | string): Project {
  const resolved: PathTarget =
    typeof target === 'string' ? { type: 'frame', frameId: target } : target;

  if (resolved.type === 'frame' && !getFrame(project, resolved.frameId)) return project;
  if (resolved.type === 'object' && !getObject(project, resolved.objectId)) return project;
  if (resolved.type === 'rect' && (resolved.width <= 0 || resolved.height <= 0)) return project;

  const key = pathTargetKey(resolved);
  if (project.path.some((step) => pathTargetKey(step.target) === key)) return project;

  const step = createPathStep(resolved, {
    duration: project.settings.defaultTransition.duration,
    easing: project.settings.defaultTransition.easing,
    dip: project.settings.defaultTransition.dip,
    ...(resolved.type === 'object'
      ? { padding: DEFAULT_OBJECT_PATH_PADDING }
      : resolved.type === 'rect'
        ? { padding: DEFAULT_RECT_PATH_PADDING }
        : {}),
  });
  return touch({ ...project, path: [...project.path, step] });
}

export function removeFrameFromPath(project: Project, frameId: string): Project {
  const path = project.path.filter(
    (step) => !(step.target.type === 'frame' && step.target.frameId === frameId),
  );
  return path.length === project.path.length ? project : touch({ ...project, path });
}

export function removeObjectFromPath(project: Project, objectId: string): Project {
  const path = project.path.filter(
    (step) => !(step.target.type === 'object' && step.target.objectId === objectId),
  );
  return path.length === project.path.length ? project : touch({ ...project, path });
}

export function removePathStep(project: Project, stepId: string): Project {
  const path = project.path.filter((step) => step.id !== stepId);
  return path.length === project.path.length ? project : touch({ ...project, path });
}

export function reorderPath(project: Project, fromIndex: number, toIndex: number): Project {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= project.path.length ||
    toIndex >= project.path.length
  ) {
    return project;
  }

  const path = [...project.path];
  const [step] = path.splice(fromIndex, 1);
  if (!step) return project;
  path.splice(toIndex, 0, step);
  return touch({ ...project, path });
}

export function patchPathStep(project: Project, stepId: string, patch: PathStepPatch): Project {
  let changed = false;
  const path = project.path.map((step) => {
    if (step.id !== stepId) return step;
    changed = true;
    return { ...step, ...patch };
  });
  return changed ? touch({ ...project, path }) : project;
}

export function updateTitle(project: Project, title: string): Project {
  return touch({ ...project, title });
}

export function updateCanvasBackground(project: Project, background: string): Project {
  return touch({ ...project, canvas: { ...project.canvas, background } });
}

export interface ProjectSettingsPatch {
  accent?: string;
  showGrid?: boolean;
  defaultTransition?: Partial<Transition>;
}

export function updateSettings(project: Project, patch: ProjectSettingsPatch): Project {
  return touch({
    ...project,
    settings: {
      ...project.settings,
      ...patch,
      defaultTransition: {
        ...project.settings.defaultTransition,
        ...patch.defaultTransition,
      },
    },
  });
}

/**
 * Add a text object at the center of the current frame (or viewport). Returns
 * the new project and object so the caller can select and start editing it.
 */
export function addTextAt(
  project: Project,
  point: Point,
  frameId: string | null,
  overrides: Partial<TextObject> = {},
): { project: Project; object: TextObject } {
  const object = createTextObject({
    x: point.x - 280,
    y: point.y - 60,
    width: 560,
    height: 120,
    frameId,
    ...overrides,
  });
  return { project: addObject(project, object), object };
}

export function addShapeAt(
  project: Project,
  point: Point,
  frameId: string | null,
  kind: ShapeKind = 'rect',
  overrides: Partial<ShapeObject> = {},
): { project: Project; object: ShapeObject } {
  const preset = SHAPE_PRESETS[kind];
  const width = overrides.width ?? preset.width;
  const height = overrides.height ?? preset.height;
  const accentStyle =
    kind === 'rect' || kind === 'ellipse' ? { fill: project.settings.accent } : {};
  const { style: styleOverride, ...rest } = overrides;

  const object = createShapeObject({
    shape: kind,
    frameId,
    ...rest,
    x: rest.x ?? point.x - width / 2,
    y: rest.y ?? point.y - height / 2,
    width,
    height,
    style: { ...accentStyle, ...styleOverride },
  });
  return { project: addObject(project, object), object };
}
