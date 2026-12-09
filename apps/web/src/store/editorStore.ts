import { create } from 'zustand';
import {
  addFrame as addFrameToProject,
  addMindmapChild as addMindmapChildToMap,
  addMindmapSibling as addMindmapSiblingToMap,
  addObject,
  addPathStep as addPathStepToProject,
  addShapeAt,
  addTextAt,
  alignSelection as alignSelectionInProject,
  applyEasing,
  boundsOfRects,
  cameraEquals,
  cameraForFrame,
  cameraForPathStop,
  cameraForProject,
  clampZoom,
  colorMindmapBranch,
  createFrame,
  createId,
  createImageObject,
  createMindmapFromText,
  createMindmapObject,
  deleteFrame as deleteFrameFromProject,
  deleteMindmapNode as deleteMindmapNodeFromMap,
  deleteObjects,
  distributeSelection as distributeSelectionInProject,
  duplicateFrame as duplicateFrameInProject,
  duplicateObject as duplicateObjectInProject,
  expandRect,
  findFrameAtPoint,
  fitRectToViewport,
  getFrame,
  getMindmapNode,
  getPathStepForObject,
  getPresentationSequence,
  interpolateCamera,
  moveMindmapNode as moveMindmapNodeInMap,
  moveObjectToIndex as moveObjectToIndexInProject,
  objectTarget,
  patchFrame as patchFrameInProject,
  patchMindmapNode,
  patchObject as patchObjectInProject,
  patchPathStep as patchPathStepInProject,
  pathTargetKey,
  rectCenter,
  rectTarget,
  removeFrameFromPath as removeFrameFromPathInProject,
  removeObjectFromPath as removeObjectFromPathInProject,
  reorderObject as reorderObjectInProject,
  reorderPath as reorderPathInProject,
  setMindmapDirection as setMindmapDirectionInMap,
  SHAPE_KIND_LABELS,
  spaceSelection as spaceSelectionInProject,
  updateCanvasBackground,
  updateMindmapObject as updateMindmapObjectInProject,
  updateSettings as updateSettingsInProject,
  updateTitle as updateTitleInProject,
  zoomCameraAt,
  type AlignMode,
  type Camera,
  type DistributeAxis,
  type EasingName,
  type Frame,
  type FramePatch,
  type MindmapData,
  type MindmapDirection,
  type MindmapNode,
  type MindmapObjectPatch,
  type ObjectLayerDirection,
  type PathStepPatch,
  type PathTarget,
  type Project,
  type ProjectSettingsPatch,
  type Rect,
  type SceneObject,
  type SceneObjectPatch,
  type ShapeKind,
  type Viewport,
} from '@jiemu/core';

export type EditorTool = 'select' | 'hand' | 'frame';
export type SelectionType = 'frame' | 'object';
export interface Selection {
  type: SelectionType;
  id: string;
  ids: string[];
}
export interface SelectionInput {
  type: SelectionType;
  id: string;
  ids?: string[];
}
export type SelectionValue = Selection | null;
export type SaveStatus = 'saved' | 'saving' | 'error';

export interface AddImageInput {
  src: string;
  width: number;
  height: number;
  name?: string;
}

export interface AddMindmapInput {
  direction?: MindmapDirection;
  text?: string;
  fromSelection?: boolean;
}

interface ApplyOptions {
  coalesceKey?: string;
}

interface EditorState {
  project: Project | null;
  camera: Camera;
  viewport: Viewport;
  selection: Selection | null;
  tool: EditorTool;
  editingTextId: string | null;
  past: Project[];
  future: Project[];
  revision: number;
  interactionStart: Project | null;
  lastCoalesce: { key: string; at: number } | null;
  previewStepIndex: number | null;
  previewPlaying: boolean;
  activePathStepId: string | null;
  mindmapObjectId: string | null;
  mindmapSelectedId: string | null;
  mindmapEditingId: string | null;

  loadProject: (project: Project) => void;
  reset: () => void;

  setCamera: (camera: Camera) => void;
  setViewport: (viewport: Viewport) => void;
  zoomAtPoint: (factor: number, point: { x: number; y: number }) => void;
  zoomBy: (factor: number) => void;
  fitAll: (animate?: boolean) => void;
  fitFrame: (frameId: string, animate?: boolean) => void;
  focusObject: (objectId: string, animate?: boolean) => void;
  actualSize: () => void;
  animateCameraTo: (
    target: Camera,
    options?: { duration?: number; easing?: EasingName; dip?: number },
  ) => void;
  stopCameraAnimation: () => void;
  previewPathStep: (stepId: string) => void;
  playPathFromStep: (stepId: string) => void;
  scrubToPathStep: (index: number) => void;
  previewNextStep: () => void;
  previewPreviousStep: () => void;
  togglePreviewPlayback: () => void;
  exitPreview: () => void;
  setActivePathStep: (stepId: string | null) => void;

  setSelection: (selection: SelectionInput | null) => void;
  toggleSelection: (type: SelectionType, id: string) => void;
  selectAll: () => void;
  setTool: (tool: EditorTool) => void;
  setEditingText: (objectId: string | null) => void;

  openMindmap: (objectId: string) => void;
  closeMindmap: () => void;
  selectMindmapNode: (nodeId: string) => void;
  setMindmapEditing: (nodeId: string | null) => void;
  updateMindmapMeta: (
    objectId: string,
    patch: MindmapObjectPatch,
    coalesceKey?: string,
  ) => void;
  updateMindmapMap: (
    objectId: string,
    recipe: (map: MindmapData) => MindmapData,
    coalesceKey?: string,
  ) => void;
  updateMindmapNode: (
    objectId: string,
    nodeId: string,
    patch: Partial<Pick<MindmapNode, 'text' | 'note' | 'color' | 'collapsed'>>,
    coalesceKey?: string,
  ) => void;
  addMindmapChild: (objectId: string, parentId: string) => string | null;
  addMindmapSibling: (objectId: string, nodeId: string) => string | null;
  deleteMindmapNode: (objectId: string, nodeId: string) => void;
  moveMindmapNode: (objectId: string, nodeId: string, parentId: string) => void;
  setMindmapDirection: (objectId: string, direction: MindmapDirection) => void;
  colorMindmapBranch: (objectId: string, nodeId: string, color: string) => void;
  toggleMindmapCollapsed: (objectId: string, nodeId: string) => void;

  apply: (recipe: (project: Project) => Project, options?: ApplyOptions) => void;
  applyTransient: (recipe: (project: Project) => Project) => void;
  beginInteraction: () => void;
  endInteraction: () => void;
  undo: () => void;
  redo: () => void;

  updateTitle: (title: string) => void;
  updateSettings: (patch: ProjectSettingsPatch, coalesceKey?: string) => void;
  updateCanvasBackground: (background: string) => void;

  addFrame: () => string | null;
  addCameraFrame: (rect?: Rect, options?: { fit?: boolean }) => string | null;
  addCameraFrameFromSelection: () => string | null;
  addText: () => string | null;
  addShape: (kind?: ShapeKind) => string | null;
  addImage: (input: AddImageInput) => string | null;
  addMindmap: (input?: AddMindmapInput) => string | null;
  updateObject: (objectId: string, patch: SceneObjectPatch, coalesceKey?: string) => void;
  updateObjects: (objectIds: string[], patch: SceneObjectPatch, coalesceKey?: string) => void;
  updateFrame: (frameId: string, patch: FramePatch, coalesceKey?: string) => void;
  updatePathStep: (stepId: string, patch: PathStepPatch, coalesceKey?: string) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  reorderObject: (objectId: string, direction: ObjectLayerDirection) => void;
  moveObjectToIndex: (objectId: string, index: number) => void;
  alignSelection: (mode: AlignMode) => void;
  distributeSelection: (axis: DistributeAxis) => void;
  spaceSelection: (axis: DistributeAxis, gap: number) => void;
  nudgeSelection: (dx: number, dy: number) => void;

  addFrameToPath: (frameId: string) => void;
  removeFrameFromPath: (frameId: string) => void;
  addObjectToPath: (objectId: string) => void;
  removeObjectFromPath: (objectId: string) => void;
  removePathStep: (stepId: string) => void;
  addSelectionToPath: () => void;
  reorderPath: (fromIndex: number, toIndex: number) => void;
  deleteFrame: (frameId: string) => void;
}

let cameraAnimationFrame: number | null = null;

function cancelCameraAnimation(): void {
  if (cameraAnimationFrame !== null) {
    cancelAnimationFrame(cameraAnimationFrame);
    cameraAnimationFrame = null;
  }
}

function reduceMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

let previewTimer: ReturnType<typeof setTimeout> | null = null;

function cancelPreviewTimer(): void {
  if (previewTimer !== null) {
    clearTimeout(previewTimer);
    previewTimer = null;
  }
}

type StoreSet = (partial: Partial<EditorState>) => void;
type StoreGet = () => EditorState;

/**
 * Play one stop, then schedule the next. The timer is intentionally stored
 * outside React state so scrubbing/pausing can cancel it synchronously.
 */
function runPreviewPlayback(set: StoreSet, get: StoreGet, index: number): void {
  const { project, viewport } = get();
  if (!project || viewport.width === 0) {
    set({ previewPlaying: false });
    return;
  }

  const stops = getPresentationSequence(project);
  const stop = stops[index];
  if (!stop) {
    set({ previewPlaying: false });
    return;
  }

  set({ previewStepIndex: index, previewPlaying: true });
  get().animateCameraTo(cameraForPathStop(stop, viewport), {
    duration: stop.step.duration,
    easing: stop.step.easing,
    dip: stop.step.dip,
  });

  const hold = reduceMotion() ? 900 : stop.step.duration + 450;
  previewTimer = setTimeout(() => {
    previewTimer = null;
    if (!get().previewPlaying) return;
    runPreviewPlayback(set, get, index + 1);
  }, hold);
}

function poolFor(project: Project, type: SelectionType): Array<{ id: string }> {
  return type === 'frame' ? project.frames : project.objects;
}

function normalizeSelection(input: SelectionInput | null): Selection | null {
  if (!input) return null;
  const ids = Array.from(new Set(input.ids && input.ids.length > 0 ? input.ids : [input.id]));
  const id = ids.includes(input.id) ? input.id : ids[0];
  if (!id) return null;
  return { type: input.type, id, ids };
}

function reconcileSelection(project: Project, selection: Selection | null): Selection | null {
  if (!selection) return null;
  const pool = poolFor(project, selection.type);
  const ids = selection.ids.filter((id) => pool.some((item) => item.id === id));
  if (ids.length === 0) return null;
  const id = ids.includes(selection.id) ? selection.id : ids[0]!;
  return { type: selection.type, id, ids };
}

interface MindmapSelectionState {
  mindmapObjectId: string | null;
  mindmapSelectedId: string | null;
  mindmapEditingId: string | null;
}

function reconcileMindmapState(
  project: Project,
  state: MindmapSelectionState,
): MindmapSelectionState {
  if (!state.mindmapObjectId) {
    return { mindmapObjectId: null, mindmapSelectedId: null, mindmapEditingId: null };
  }
  const object = project.objects.find(
    (item) => item.id === state.mindmapObjectId && item.type === 'mindmap',
  );
  if (!object || object.type !== 'mindmap') {
    return { mindmapObjectId: null, mindmapSelectedId: null, mindmapEditingId: null };
  }

  const selectedId =
    state.mindmapSelectedId && object.map.nodes.some((node) => node.id === state.mindmapSelectedId)
      ? state.mindmapSelectedId
      : object.map.rootId;
  const editingId =
    state.mindmapEditingId && object.map.nodes.some((node) => node.id === state.mindmapEditingId)
      ? state.mindmapEditingId
      : null;

  return {
    mindmapObjectId: object.id,
    mindmapSelectedId: selectedId,
    mindmapEditingId: editingId,
  };
}

export function isSelected(
  selection: Selection | null,
  type: SelectionType,
  id: string,
): boolean {
  return Boolean(selection && selection.type === type && selection.ids.includes(id));
}

function coalesceKeyFor(prefix: string, patch: object): string {
  return `${prefix}:${Object.keys(patch).sort().join(',')}`;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  camera: { x: 0, y: 0, zoom: 1 },
  viewport: { width: 0, height: 0 },
  selection: null,
  tool: 'select',
  editingTextId: null,
  past: [],
  future: [],
  revision: 0,
  interactionStart: null,
  lastCoalesce: null,
  previewStepIndex: null,
  previewPlaying: false,
  activePathStepId: null,
  mindmapObjectId: null,
  mindmapSelectedId: null,
  mindmapEditingId: null,

  loadProject: (project) => {
    cancelCameraAnimation();
    cancelPreviewTimer();
    set((state) => ({
      project,
      past: [],
      future: [],
      selection: null,
      editingTextId: null,
      tool: 'select',
      revision: state.revision + 1,
      interactionStart: null,
      lastCoalesce: null,
      previewStepIndex: null,
      previewPlaying: false,
      activePathStepId: null,
      mindmapObjectId: null,
      mindmapSelectedId: null,
      mindmapEditingId: null,
    }));
  },

  reset: () => {
    cancelCameraAnimation();
    cancelPreviewTimer();
    set((state) => ({
      project: null,
      past: [],
      future: [],
      selection: null,
      editingTextId: null,
      tool: 'select',
      revision: state.revision + 1,
      interactionStart: null,
      lastCoalesce: null,
      previewStepIndex: null,
      previewPlaying: false,
      activePathStepId: null,
      mindmapObjectId: null,
      mindmapSelectedId: null,
      mindmapEditingId: null,
    }));
  },

  setCamera: (camera) => {
    cancelCameraAnimation();
    set({ camera });
  },

  setViewport: (viewport) => {
    const current = get().viewport;
    if (current.width === viewport.width && current.height === viewport.height) return;
    set({ viewport });
  },

  zoomAtPoint: (factor, point) => {
    cancelCameraAnimation();
    const { camera, viewport } = get();
    if (viewport.width === 0 || viewport.height === 0) return;
    set({ camera: zoomCameraAt(camera, viewport, point, factor) });
  },

  zoomBy: (factor) => {
    const { viewport } = get();
    get().zoomAtPoint(factor, { x: viewport.width / 2, y: viewport.height / 2 });
  },

  fitAll: (animate = true) => {
    const { project, viewport } = get();
    if (!project || viewport.width === 0 || project.frames.length === 0) return;
    const target = cameraForProject(project, viewport, 0.12);
    if (animate) get().animateCameraTo(target, { duration: 560 });
    else get().setCamera(target);
  },

  fitFrame: (frameId, animate = true) => {
    const { project, viewport } = get();
    if (!project || viewport.width === 0) return;
    const frame = getFrame(project, frameId);
    if (!frame) return;
    const target = cameraForFrame(frame, viewport, 0.16);
    if (animate) get().animateCameraTo(target, { duration: 620 });
    else get().setCamera(target);
  },

  focusObject: (objectId, animate = true) => {
    const { project, viewport } = get();
    if (!project || viewport.width === 0) return;
    const object = project.objects.find((item) => item.id === objectId);
    if (!object) return;
    const target = fitRectToViewport(object, viewport, 0.24);
    if (animate) get().animateCameraTo(target, { duration: 520 });
    else get().setCamera(target);
  },

  actualSize: () => {
    const { camera, viewport } = get();
    if (viewport.width === 0) return;
    const target = { x: camera.x, y: camera.y, zoom: clampZoom(1) };
    get().animateCameraTo(target, { duration: 260 });
  },

  animateCameraTo: (target, options = {}) => {
    cancelCameraAnimation();
    const from = get().camera;
    const duration = reduceMotion() ? 0 : (options.duration ?? 600);

    if (duration <= 0 || cameraEquals(from, target)) {
      set({ camera: target });
      return;
    }

    const start = performance.now();
    const easing = options.easing ?? 'smooth';
    const dip = options.dip ?? 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = applyEasing(easing, progress);
      const camera = interpolateCamera(from, target, eased, dip, progress);
      set({ camera });

      if (progress < 1) {
        cameraAnimationFrame = requestAnimationFrame(tick);
      } else {
        cameraAnimationFrame = null;
        set({ camera: target });
      }
    };

    cameraAnimationFrame = requestAnimationFrame(tick);
  },

  stopCameraAnimation: () => {
    cancelCameraAnimation();
  },

  previewPathStep: (stepId) => {
    const { project, viewport } = get();
    if (!project || viewport.width === 0) return;

    cancelPreviewTimer();
    const stops = getPresentationSequence(project);
    const index = stops.findIndex((stop) => stop.step.id === stepId);
    const stop = stops[index];
    if (!stop) return;

    const previous = index > 0 ? stops[index - 1] : undefined;
    if (previous) set({ camera: cameraForPathStop(previous, viewport) });

    set({ previewStepIndex: index, previewPlaying: false });
    get().animateCameraTo(cameraForPathStop(stop, viewport), {
      duration: stop.step.duration,
      easing: stop.step.easing,
      dip: stop.step.dip,
    });
  },

  playPathFromStep: (stepId) => {
    const { project, viewport } = get();
    if (!project || viewport.width === 0) return;
    const stops = getPresentationSequence(project);
    const index = stops.findIndex((stop) => stop.step.id === stepId);
    if (index < 0) return;

    cancelPreviewTimer();
    runPreviewPlayback(set, get, index);
  },

  scrubToPathStep: (index) => {
    const { project, viewport } = get();
    if (!project || viewport.width === 0) return;

    const stops = getPresentationSequence(project);
    if (stops.length === 0) return;
    const clamped = Math.max(0, Math.min(stops.length - 1, index));

    cancelPreviewTimer();
    cancelCameraAnimation();
    set({
      camera: cameraForPathStop(stops[clamped]!, viewport),
      previewStepIndex: clamped,
      previewPlaying: false,
    });
  },

  previewNextStep: () => {
    const index = get().previewStepIndex;
    if (index === null) return;
    get().scrubToPathStep(index + 1);
  },

  previewPreviousStep: () => {
    const index = get().previewStepIndex;
    if (index === null) return;
    get().scrubToPathStep(index - 1);
  },

  togglePreviewPlayback: () => {
    const { project, viewport, previewPlaying, previewStepIndex } = get();
    if (!project || viewport.width === 0) return;

    if (previewPlaying) {
      cancelPreviewTimer();
      cancelCameraAnimation();
      set({ previewPlaying: false });
      return;
    }

    const stops = getPresentationSequence(project);
    if (stops.length === 0) return;
    const start = Math.max(0, Math.min(stops.length - 1, previewStepIndex ?? 0));
    runPreviewPlayback(set, get, start);
  },

  exitPreview: () => {
    cancelPreviewTimer();
    set({ previewStepIndex: null, previewPlaying: false });
  },

  setActivePathStep: (stepId) => {
    if (stepId === null) {
      set({ activePathStepId: null });
      return;
    }
    const project = get().project;
    if (!project?.path.some((step) => step.id === stepId)) return;
    set({ activePathStepId: stepId });
  },

  setSelection: (input) => {
    set((state) => {
      const normalized = normalizeSelection(input);
      const selection = state.project
        ? reconcileSelection(state.project, normalized)
        : normalized;
      const keepEditing =
        selection?.type === 'object' &&
        selection.ids.length === 1 &&
        state.editingTextId === selection.id;
      return {
        selection,
        editingTextId: keepEditing ? state.editingTextId : null,
        activePathStepId: null,
      };
    });
  },

  toggleSelection: (type, id) => {
    const state = get();
    if (!state.project) return;
    const current = state.selection;

    if (current && current.type === type && current.ids.includes(id)) {
      const ids = current.ids.filter((item) => item !== id);
      get().setSelection(
        ids.length > 0
          ? { type, id: ids.includes(current.id) ? current.id : ids[0]!, ids }
          : null,
      );
      return;
    }

    if (current && current.type === type) {
      get().setSelection({ type, id, ids: [...current.ids, id] });
      return;
    }

    get().setSelection({ type, id });
  },

  selectAll: () => {
    const { project } = get();
    if (!project) return;
    const objects = project.objects.filter((object) => !object.hidden && !object.locked);
    if (objects.length > 0) {
      get().setSelection({
        type: 'object',
        id: objects[0]!.id,
        ids: objects.map((object) => object.id),
      });
      return;
    }
    if (project.frames.length > 0) {
      get().setSelection({
        type: 'frame',
        id: project.frames[0]!.id,
        ids: project.frames.map((frame) => frame.id),
      });
    }
  },

  setTool: (tool) =>
    set({
      tool,
      editingTextId: null,
      activePathStepId: null,
      ...(tool === 'frame' ? { selection: null } : {}),
    }),

  setEditingText: (objectId) => {
    if (objectId) {
      set({
        editingTextId: objectId,
        selection: { type: 'object', id: objectId, ids: [objectId] },
        tool: 'select',
        activePathStepId: null,
      });
    } else {
      set({ editingTextId: null });
    }
  },

  openMindmap: (objectId) => {
    const project = get().project;
    const object = project?.objects.find(
      (item) => item.id === objectId && item.type === 'mindmap',
    );
    if (!object || object.type !== 'mindmap') return;
    cancelPreviewTimer();
    set({
      mindmapObjectId: object.id,
      mindmapSelectedId: object.map.rootId,
      mindmapEditingId: null,
      selection: { type: 'object', id: object.id, ids: [object.id] },
      editingTextId: null,
      tool: 'select',
      activePathStepId: null,
      previewStepIndex: null,
      previewPlaying: false,
    });
  },

  closeMindmap: () => {
    const { mindmapObjectId } = get();
    set({
      mindmapObjectId: null,
      mindmapSelectedId: null,
      mindmapEditingId: null,
      ...(mindmapObjectId
        ? { selection: { type: 'object' as const, id: mindmapObjectId, ids: [mindmapObjectId] } }
        : {}),
    });
  },

  selectMindmapNode: (nodeId) => {
    const project = get().project;
    const objectId = get().mindmapObjectId;
    const object = project?.objects.find(
      (item) => item.id === objectId && item.type === 'mindmap',
    );
    if (!object || object.type !== 'mindmap') return;
    if (!object.map.nodes.some((node) => node.id === nodeId)) return;
    set({ mindmapSelectedId: nodeId, mindmapEditingId: null });
  },

  setMindmapEditing: (nodeId) => {
    if (nodeId === null) {
      set({ mindmapEditingId: null });
      return;
    }
    get().selectMindmapNode(nodeId);
    set({ mindmapEditingId: nodeId });
  },

  updateMindmapMeta: (objectId, patch, coalesceKey) => {
    get().apply((project) => updateMindmapObjectInProject(project, objectId, patch), {
      coalesceKey: coalesceKey ?? coalesceKeyFor(`mindmap:${objectId}`, patch),
    });
  },

  updateMindmapMap: (objectId, recipe, coalesceKey) => {
    get().apply(
      (project) => {
        const object = project.objects.find((item) => item.id === objectId);
        if (!object || object.type !== 'mindmap') return project;
        const map = recipe(object.map);
        if (map === object.map) return project;
        return updateMindmapObjectInProject(project, objectId, { map });
      },
      { coalesceKey },
    );
  },

  updateMindmapNode: (objectId, nodeId, patch, coalesceKey) => {
    get().updateMindmapMap(
      objectId,
      (map) => patchMindmapNode(map, nodeId, patch),
      coalesceKey ?? `mindmap:${objectId}:node:${nodeId}`,
    );
  },

  addMindmapChild: (objectId, parentId) => {
    const project = get().project;
    const object = project?.objects.find(
      (item) => item.id === objectId && item.type === 'mindmap',
    );
    if (!object || object.type !== 'mindmap') return null;
    const result = addMindmapChildToMap(object.map, parentId);
    if (!result) return null;
    get().updateMindmapMap(objectId, () => result.map);
    set({
      mindmapObjectId: objectId,
      mindmapSelectedId: result.node.id,
      mindmapEditingId: result.node.id,
      selection: { type: 'object', id: objectId, ids: [objectId] },
    });
    return result.node.id;
  },

  addMindmapSibling: (objectId, nodeId) => {
    const project = get().project;
    const object = project?.objects.find(
      (item) => item.id === objectId && item.type === 'mindmap',
    );
    if (!object || object.type !== 'mindmap') return null;
    const result = addMindmapSiblingToMap(object.map, nodeId);
    if (!result) return null;
    get().updateMindmapMap(objectId, () => result.map);
    set({ mindmapSelectedId: result.node.id, mindmapEditingId: result.node.id });
    return result.node.id;
  },

  deleteMindmapNode: (objectId, nodeId) => {
    const project = get().project;
    const object = project?.objects.find(
      (item) => item.id === objectId && item.type === 'mindmap',
    );
    if (!object || object.type !== 'mindmap' || nodeId === object.map.rootId) return;
    const node = getMindmapNode(object.map, nodeId);
    if (!node) return;
    get().updateMindmapMap(objectId, (map) => deleteMindmapNodeFromMap(map, nodeId));
    set({
      mindmapSelectedId: node.parentId ?? object.map.rootId,
      mindmapEditingId: null,
    });
  },

  moveMindmapNode: (objectId, nodeId, parentId) => {
    get().updateMindmapMap(objectId, (map) => moveMindmapNodeInMap(map, nodeId, parentId));
  },

  setMindmapDirection: (objectId, direction) => {
    get().updateMindmapMap(objectId, (map) => setMindmapDirectionInMap(map, direction));
  },

  colorMindmapBranch: (objectId, nodeId, color) => {
    get().updateMindmapMap(objectId, (map) => colorMindmapBranch(map, nodeId, color), `mindmap:${objectId}:color:${nodeId}`);
  },

  toggleMindmapCollapsed: (objectId, nodeId) => {
    const project = get().project;
    const object = project?.objects.find(
      (item) => item.id === objectId && item.type === 'mindmap',
    );
    if (!object || object.type !== 'mindmap') return;
    const node = getMindmapNode(object.map, nodeId);
    if (!node) return;
    get().updateMindmapMap(objectId, (map) =>
      patchMindmapNode(map, nodeId, { collapsed: !node.collapsed }),
    );
  },

  apply: (recipe, options) => {
    const state = get();
    if (!state.project) return;
    const candidate = recipe(state.project);
    if (!candidate || candidate === state.project) return;

    const next: Project = { ...candidate, updatedAt: new Date().toISOString() };
    const now = Date.now();
    const key = options?.coalesceKey;
    const canCoalesce =
      Boolean(key) &&
      state.lastCoalesce !== null &&
      state.lastCoalesce.key === key &&
      now - state.lastCoalesce.at < 750;
    const activePathStepId =
      state.activePathStepId && next.path.some((step) => step.id === state.activePathStepId)
        ? state.activePathStepId
        : null;
    const previewStepIndex =
      state.previewStepIndex !== null && next.path.length > 0
        ? Math.min(state.previewStepIndex, next.path.length - 1)
        : null;
    const mindmapState = reconcileMindmapState(next, {
      mindmapObjectId: state.mindmapObjectId,
      mindmapSelectedId: state.mindmapSelectedId,
      mindmapEditingId: state.mindmapEditingId,
    });

    set({
      project: next,
      past: canCoalesce ? state.past : [...state.past, state.project].slice(-100),
      future: [],
      revision: state.revision + 1,
      lastCoalesce: key ? { key, at: now } : null,
      activePathStepId,
      previewStepIndex,
      ...(previewStepIndex === null ? { previewPlaying: false } : {}),
      ...mindmapState,
    });
  },

  applyTransient: (recipe) => {
    const state = get();
    if (!state.project) return;
    const candidate = recipe(state.project);
    if (!candidate || candidate === state.project) return;
    set({
      project: { ...candidate, updatedAt: new Date().toISOString() },
      revision: state.revision + 1,
    });
  },

  beginInteraction: () => {
    set({ interactionStart: get().project, lastCoalesce: null });
  },

  endInteraction: () => {
    const { interactionStart, project, past } = get();
    if (!project || !interactionStart) {
      set({ interactionStart: null });
      return;
    }
    if (interactionStart === project) {
      set({ interactionStart: null });
      return;
    }
    set({
      past: [...past, interactionStart].slice(-100),
      future: [],
      interactionStart: null,
      lastCoalesce: null,
    });
  },

  undo: () => {
    const state = get();
    const previous = state.past.at(-1);
    if (!state.project || !previous) return;
    cancelPreviewTimer();
    set({
      project: previous,
      past: state.past.slice(0, -1),
      future: [state.project, ...state.future].slice(0, 100),
      selection: reconcileSelection(previous, state.selection),
      editingTextId: null,
      revision: state.revision + 1,
      interactionStart: null,
      lastCoalesce: null,
      activePathStepId: null,
      previewStepIndex: null,
      previewPlaying: false,
      ...reconcileMindmapState(previous, state),
    });
  },

  redo: () => {
    const state = get();
    const next = state.future[0];
    if (!state.project || !next) return;
    cancelPreviewTimer();
    set({
      project: next,
      past: [...state.past, state.project].slice(-100),
      future: state.future.slice(1),
      selection: reconcileSelection(next, state.selection),
      editingTextId: null,
      revision: state.revision + 1,
      interactionStart: null,
      lastCoalesce: null,
      activePathStepId: null,
      previewStepIndex: null,
      previewPlaying: false,
      ...reconcileMindmapState(next, state),
    });
  },

  updateTitle: (title) => {
    get().apply((project) => updateTitleInProject(project, title), { coalesceKey: 'document:title' });
  },

  updateSettings: (patch, coalesceKey) => {
    get().apply((project) => updateSettingsInProject(project, patch), {
      coalesceKey: coalesceKey ?? coalesceKeyFor('settings', patch),
    });
  },

  updateCanvasBackground: (background) => {
    get().apply((project) => updateCanvasBackground(project, background), {
      coalesceKey: 'document:canvas',
    });
  },

  addFrame: () => {
    const state = get();
    if (!state.project) return null;
    const { project } = state;

    const rightmost = project.frames.reduce(
      (max, frame) => Math.max(max, frame.x + frame.width),
      -Infinity,
    );
    const selectedFrame =
      state.selection?.type === 'frame' ? getFrame(project, state.selection.id) : undefined;
    const anchor = selectedFrame ?? project.frames.at(-1);

    const frame = createFrame({
      name: `框架 ${project.frames.length + 1}`,
      x: project.frames.length > 0 ? rightmost + 300 : 0,
      y: anchor?.y ?? 0,
    });

    get().apply(() => addFrameToProject(project, frame, { addToPath: true }));
    set({
      selection: { type: 'frame', id: frame.id, ids: [frame.id] },
      tool: 'select',
      editingTextId: null,
    });
    get().fitFrame(frame.id, true);
    return frame.id;
  },

  addCameraFrame: (rect, options = {}) => {
    const state = get();
    if (!state.project) return null;
    const { project, viewport, camera } = state;

    const fallbackWidth = viewport.width > 0 ? (viewport.width / camera.zoom) * 0.82 : 960;
    const fallbackHeight = viewport.height > 0 ? (viewport.height / camera.zoom) * 0.82 : 540;
    const target = rect ?? {
      x: camera.x - fallbackWidth / 2,
      y: camera.y - fallbackHeight / 2,
      width: fallbackWidth,
      height: fallbackHeight,
    };
    const width = Math.max(80, Math.round(target.width));
    const height = Math.max(60, Math.round(target.height));
    const count = project.frames.filter((frame) => frame.mode === 'camera').length + 1;

    const frame = createFrame({
      mode: 'camera',
      name: `镜头 ${count}`,
      x: Math.round(target.x),
      y: Math.round(target.y),
      width,
      height,
      borderColor: project.settings.accent,
    });

    get().apply(() => addFrameToProject(project, frame, { addToPath: true }));
    set({
      selection: { type: 'frame', id: frame.id, ids: [frame.id] },
      tool: 'select',
      editingTextId: null,
    });
    if (options.fit) get().fitFrame(frame.id, true);
    return frame.id;
  },

  addCameraFrameFromSelection: () => {
    const state = get();
    if (!state.project || !state.selection) return null;
    const { project, selection } = state;
    const rects: Rect[] =
      selection.type === 'frame'
        ? selection.ids.flatMap((id) => {
            const frame = project.frames.find((item) => item.id === id);
            return frame ? [frame] : [];
          })
        : selection.ids.flatMap((id) => {
            const object = project.objects.find((item) => item.id === id);
            return object ? [object] : [];
          });
    const bounds = boundsOfRects(rects);
    if (!bounds) return null;

    const padding = Math.max(32, Math.min(bounds.width, bounds.height) * 0.1);
    return get().addCameraFrame(expandRect(bounds, padding), { fit: true });
  },

  addText: () => {
    const state = get();
    if (!state.project) return null;
    const { project, camera } = state;
    const selectedFrame =
      state.selection?.type === 'frame' ? getFrame(project, state.selection.id) : undefined;
    const frame =
      selectedFrame?.mode === 'page'
        ? selectedFrame
        : findFrameAtPoint(project, { x: camera.x, y: camera.y });
    const center = frame ? rectCenter(frame) : { x: camera.x, y: camera.y };
    const count = project.objects.filter((object) => object.type === 'text').length + 1;
    const result = addTextAt(project, center, frame?.id ?? null, {
      name: `文本 ${count}`,
    });

    get().apply(() => result.project);
    set({
      selection: { type: 'object', id: result.object.id, ids: [result.object.id] },
      editingTextId: result.object.id,
      tool: 'select',
    });
    return result.object.id;
  },

  addShape: (kind = 'rect') => {
    const state = get();
    if (!state.project) return null;
    const { project, camera } = state;
    const selectedFrame =
      state.selection?.type === 'frame' ? getFrame(project, state.selection.id) : undefined;
    const frame =
      selectedFrame?.mode === 'page'
        ? selectedFrame
        : findFrameAtPoint(project, { x: camera.x, y: camera.y });
    const center = frame ? rectCenter(frame) : { x: camera.x, y: camera.y };
    const count =
      project.objects.filter((object) => object.type === 'shape' && object.shape === kind)
        .length + 1;
    const result = addShapeAt(project, center, frame?.id ?? null, kind, {
      name: `${SHAPE_KIND_LABELS[kind]} ${count}`,
    });

    get().apply(() => result.project);
    set({
      selection: { type: 'object', id: result.object.id, ids: [result.object.id] },
      editingTextId: null,
      tool: 'select',
    });
    return result.object.id;
  },

  addImage: (input) => {
    const state = get();
    if (!state.project) return null;
    const { project, camera } = state;
    const selectedFrame =
      state.selection?.type === 'frame' ? getFrame(project, state.selection.id) : undefined;
    const frame =
      selectedFrame?.mode === 'page'
        ? selectedFrame
        : findFrameAtPoint(project, { x: camera.x, y: camera.y });
    const center = frame ? rectCenter(frame) : { x: camera.x, y: camera.y };
    const scale = Math.min(1, 720 / input.width, 520 / input.height);
    const width = Math.max(48, Math.round(input.width * scale));
    const height = Math.max(48, Math.round(input.height * scale));

    const object = createImageObject({
      src: input.src,
      width,
      height,
      x: center.x - width / 2,
      y: center.y - height / 2,
      frameId: frame?.id ?? null,
      name: input.name || '图片',
    });

    get().apply((current) => addObject(current, object));
    set({
      selection: { type: 'object', id: object.id, ids: [object.id] },
      editingTextId: null,
      tool: 'select',
    });
    return object.id;
  },

  addMindmap: (input = {}) => {
    const state = get();
    if (!state.project) return null;
    const { project, camera } = state;
    const selectedFrame =
      state.selection?.type === 'frame' ? getFrame(project, state.selection.id) : undefined;
    const frame =
      selectedFrame?.mode === 'page'
        ? selectedFrame
        : findFrameAtPoint(project, { x: camera.x, y: camera.y });
    const sourceText =
      state.selection?.type === 'object'
        ? project.objects.find((object) => {
            if (!state.selection?.ids.includes(object.id)) return false;
            return object.type === 'text';
          })
        : undefined;
    const selectedText = sourceText?.type === 'text' ? sourceText.text : undefined;
    const text = input.text ?? (input.fromSelection ? selectedText : undefined);
    const direction = input.direction ?? 'both';
    const count = project.objects.filter((object) => object.type === 'mindmap').length + 1;
    const name = `脑图 ${count}`;

    const object = text?.trim()
      ? createMindmapFromText(text, {
          direction,
          frameId: frame?.id ?? null,
          name,
        })
      : createMindmapObject({
          direction,
          frameId: frame?.id ?? null,
          name,
        });

    let center = frame ? rectCenter(frame) : { x: camera.x, y: camera.y };
    if (sourceText) {
      center = {
        x: sourceText.x + sourceText.width + object.width / 2 + 120,
        y: sourceText.y + sourceText.height / 2,
      };
    }
    const placed = {
      ...object,
      x: Math.round(center.x - object.width / 2),
      y: Math.round(center.y - object.height / 2),
    };

    get().apply((current) => addObject(current, placed));
    set({
      selection: { type: 'object', id: placed.id, ids: [placed.id] },
      editingTextId: null,
      tool: 'select',
      mindmapObjectId: placed.id,
      mindmapSelectedId: placed.map.rootId,
      mindmapEditingId: null,
      activePathStepId: null,
      previewStepIndex: null,
      previewPlaying: false,
    });
    return placed.id;
  },

  updateObject: (objectId, patch, coalesceKey) => {
    get().apply((project) => patchObjectInProject(project, objectId, patch), {
      coalesceKey: coalesceKey ?? coalesceKeyFor(`object:${objectId}`, patch),
    });
  },

  updateObjects: (objectIds, patch, coalesceKey) => {
    if (objectIds.length === 0) return;
    get().apply(
      (project) =>
        objectIds.reduce(
          (next, objectId) => patchObjectInProject(next, objectId, patch),
          project,
        ),
      coalesceKey ? { coalesceKey } : undefined,
    );
  },

  updateFrame: (frameId, patch, coalesceKey) => {
    get().apply((project) => patchFrameInProject(project, frameId, patch), {
      coalesceKey: coalesceKey ?? coalesceKeyFor(`frame:${frameId}`, patch),
    });
  },

  updatePathStep: (stepId, patch, coalesceKey) => {
    get().apply((project) => patchPathStepInProject(project, stepId, patch), {
      coalesceKey: coalesceKey ?? coalesceKeyFor(`step:${stepId}`, patch),
    });
  },

  deleteSelection: () => {
    const { project, selection, mindmapObjectId } = get();
    if (!project || !selection) return;
    const closesMindmap =
      selection.type === 'object' &&
      mindmapObjectId !== null &&
      selection.ids.includes(mindmapObjectId);

    if (selection.type === 'object') {
      get().apply((current) => deleteObjects(current, selection.ids));
    } else {
      get().apply((current) =>
        selection.ids.reduce((next, frameId) => deleteFrameFromProject(next, frameId), current),
      );
    }

    set({
      selection: null,
      editingTextId: null,
      ...(closesMindmap
        ? { mindmapObjectId: null, mindmapSelectedId: null, mindmapEditingId: null }
        : {}),
    });
  },

  duplicateSelection: () => {
    const { project, selection } = get();
    if (!project || !selection) return;

    if (selection.type === 'object') {
      let next = project;
      const ids: string[] = [];
      for (const objectId of selection.ids) {
        const result = duplicateObjectInProject(next, objectId);
        if (!result) continue;
        next = result.project;
        ids.push(result.object.id);
      }
      if (ids.length === 0) return;
      get().apply(() => next);
      set({
        selection: { type: 'object', id: ids[0]!, ids },
        editingTextId: null,
      });
      return;
    }

    let next = project;
    const ids: string[] = [];
    for (const frameId of selection.ids) {
      const result = duplicateFrameInProject(next, frameId);
      if (!result) continue;
      next = result.project;
      ids.push(result.frame.id);
    }
    if (ids.length === 0) return;
    get().apply(() => next);
    set({
      selection: { type: 'frame', id: ids[0]!, ids },
      editingTextId: null,
    });
    if (ids.length === 1) get().fitFrame(ids[0]!, true);
  },

  reorderObject: (objectId, direction) => {
    get().apply((project) => reorderObjectInProject(project, objectId, direction));
  },

  moveObjectToIndex: (objectId, index) => {
    get().apply((project) => moveObjectToIndexInProject(project, objectId, index));
  },

  alignSelection: (mode) => {
    const { selection } = get();
    if (!selection || selection.ids.length < 2) return;
    get().apply((project) =>
      alignSelectionInProject(project, selection.type, selection.ids, mode),
    );
  },

  distributeSelection: (axis) => {
    const { selection } = get();
    if (!selection || selection.ids.length < 3) return;
    get().apply((project) =>
      distributeSelectionInProject(project, selection.type, selection.ids, axis),
    );
  },

  spaceSelection: (axis, gap) => {
    const { selection } = get();
    if (!selection || selection.ids.length < 2) return;
    get().apply(
      (project) =>
        spaceSelectionInProject(project, selection.type, selection.ids, axis, gap),
      {
        coalesceKey: `space:${selection.type}:${selection.ids.join(',')}:${axis}`,
      },
    );
  },

  nudgeSelection: (dx, dy) => {
    if (dx === 0 && dy === 0) return;
    const { selection } = get();
    if (!selection) return;
    const wanted = new Set(selection.ids);

    if (selection.type === 'object') {
      get().apply(
        (project) =>
          project.objects.reduce((next, object) => {
            if (!wanted.has(object.id) || object.locked) return next;
            return patchObjectInProject(next, object.id, {
              x: object.x + dx,
              y: object.y + dy,
            });
          }, project),
        { coalesceKey: `nudge:object:${selection.ids.join(',')}` },
      );
      return;
    }

    get().apply(
      (project) =>
        selection.ids.reduce((next, frameId) => {
          const frame = next.frames.find((item) => item.id === frameId);
          if (!frame) return next;
          return patchFrameInProject(next, frameId, {
            x: frame.x + dx,
            y: frame.y + dy,
          });
        }, project),
      { coalesceKey: `nudge:frame:${selection.ids.join(',')}` },
    );
  },

  addFrameToPath: (frameId) => {
    const { project } = get();
    if (!project) return;
    const next = addPathStepToProject(project, frameId);
    if (next !== project) get().apply(() => next);
    const step = next.path.find(
      (item) => item.target.type === 'frame' && item.target.frameId === frameId,
    );
    if (!step) return;
    set({ activePathStepId: step.id });
    get().previewPathStep(step.id);
  },

  removeFrameFromPath: (frameId) => {
    const { project, activePathStepId } = get();
    if (!project) return;
    const step = project.path.find(
      (item) => item.target.type === 'frame' && item.target.frameId === frameId,
    );
    if (!step) return;
    get().apply((current) => removeFrameFromPathInProject(current, frameId));
    if (activePathStepId === step.id) set({ activePathStepId: null });
  },

  addObjectToPath: (objectId) => {
    const { project } = get();
    if (!project) return;
    const object = project.objects.find((item) => item.id === objectId);
    if (!object) return;

    const existing = getPathStepForObject(project, objectId);
    if (existing) {
      get().setSelection({ type: 'object', id: objectId });
      set({ activePathStepId: existing.id });
      get().previewPathStep(existing.id);
      return;
    }

    get().setSelection({ type: 'object', id: objectId });
    get().apply((current) => addPathStepToProject(current, objectTarget(objectId)));
    const next = get().project;
    const step = next ? getPathStepForObject(next, objectId) : undefined;
    if (!step) return;
    set({ activePathStepId: step.id });
    get().previewPathStep(step.id);
  },

  removeObjectFromPath: (objectId) => {
    const { project, activePathStepId } = get();
    if (!project) return;
    const step = getPathStepForObject(project, objectId);
    if (!step) return;
    get().apply((current) => removeObjectFromPathInProject(current, objectId));
    if (activePathStepId === step.id) set({ activePathStepId: null });
  },

  removePathStep: (stepId) => {
    const { project } = get();
    if (!project) return;
    const index = project.path.findIndex((step) => step.id === stepId);
    if (index < 0) return;

    get().apply((current) => ({
      ...current,
      path: current.path.filter((step) => step.id !== stepId),
    }));

    const state = get();
    const nextLength = state.project?.path.length ?? 0;
    if (state.activePathStepId === stepId) set({ activePathStepId: null });
    if (state.previewStepIndex !== null) {
      set({
        previewStepIndex:
          nextLength === 0
            ? null
            : state.previewStepIndex > index
              ? state.previewStepIndex - 1
              : Math.min(state.previewStepIndex, nextLength - 1),
        ...(nextLength === 0 ? { previewPlaying: false } : {}),
      });
    }
  },

  addSelectionToPath: () => {
    const { project, selection } = get();
    if (!project || !selection) return;

    const pool = selection.type === 'frame' ? project.frames : project.objects;
    const selected = pool.filter((item) => selection.ids.includes(item.id));
    if (selected.length === 0) return;

    let target: PathTarget;
    if (selected.length === 1) {
      const item = selected[0]!;
      target =
        selection.type === 'frame'
          ? { type: 'frame', frameId: item.id }
          : objectTarget(item.id);
    } else {
      const bounds = boundsOfRects(selected);
      if (!bounds) return;
      target = rectTarget(bounds);
    }

    const next = addPathStepToProject(project, target);
    if (next !== project) get().apply(() => next);
    const key = pathTargetKey(target);
    const step = next.path.find((item) => pathTargetKey(item.target) === key);
    if (!step) return;

    if (target.type === 'rect') get().setSelection(null);
    set({ activePathStepId: step.id });
    get().previewPathStep(step.id);
  },

  reorderPath: (fromIndex, toIndex) => {
    get().apply((project) => reorderPathInProject(project, fromIndex, toIndex));
  },

  deleteFrame: (frameId) => {
    get().apply((project) => deleteFrameFromProject(project, frameId));
    set((state) => {
      const selection = state.selection;
      if (selection?.type !== 'frame' || !selection.ids.includes(frameId)) {
        return { editingTextId: null };
      }
      const ids = selection.ids.filter((id) => id !== frameId);
      return {
        selection:
          ids.length > 0
            ? {
                type: 'frame' as const,
                id: ids.includes(selection.id) ? selection.id : ids[0]!,
                ids,
              }
            : null,
        editingTextId: null,
      };
    });
  },
}));

export function findSelectedFrame(project: Project, selection: Selection): Frame | null {
  return selection?.type === 'frame' ? (getFrame(project, selection.id) ?? null) : null;
}

export function findSelectedObject(project: Project, selection: Selection): SceneObject | null {
  return selection?.type === 'object'
    ? (project.objects.find((object) => object.id === selection.id) ?? null)
    : null;
}

export function newId(prefix: string): string {
  return createId(prefix);
}
