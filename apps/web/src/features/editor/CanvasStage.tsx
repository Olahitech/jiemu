import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Scan } from 'lucide-react';
import {
  boundsOfRects,
  cameraForPathStop,
  cameraForProject,
  computeSnap,
  getPathStops,
  getPathStepForObject,
  patchFrame as patchFrameInProject,
  patchObject as patchObjectInProject,
  rectFromPoints,
  rectsOverlap,
  resizeRect,
  screenToWorld,
  type Frame,
  type GapGuide,
  type Point,
  type Project,
  type Rect,
  type ResizeHandle,
  type SceneObject,
} from '@jiemu/core';
import { Kbd } from '@/components/ui/Kbd';
import { FrameClip } from '@/components/scene/FrameClip';
import { dotGridStyle, worldTransform, worldVarStyle } from '@/lib/cameraStyle';
import { blurActiveEditor, isInteractiveTarget } from '@/lib/dom';
import { cn } from '@/lib/cn';
import { isSelected, useEditorStore } from '@/store/editorStore';
import { useUIStore } from '@/store/uiStore';
import { CanvasEmptyState } from './CanvasEmptyState';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasObject } from './CanvasObject';
import { FrameBlock } from './FrameBlock';
import { GapGuides } from './GapGuides';
import { SelectionOverlay } from './SelectionOverlay';
import { ZoomDock } from './ZoomDock';

type PositionMap = Record<string, { x: number; y: number }>;

type DragState =
  | {
      kind: 'pan';
      startX: number;
      startY: number;
      camera: { x: number; y: number; zoom: number };
    }
  | {
      kind: 'move-frame';
      ids: string[];
      startWorld: Point;
      startPositions: PositionMap;
      childPositions: PositionMap;
      bbox: Rect;
      moved: boolean;
    }
  | {
      kind: 'move-object';
      ids: string[];
      startWorld: Point;
      startPositions: PositionMap;
      childPositions: PositionMap;
      bbox: Rect;
      moved: boolean;
    }
  | {
      kind: 'resize-frame';
      id: string;
      handle: ResizeHandle;
      startWorld: Point;
      rect: Rect;
      lockAspect: boolean;
      moved: boolean;
    }
  | {
      kind: 'resize-object';
      id: string;
      handle: ResizeHandle;
      startWorld: Point;
      rect: Rect;
      lockAspect: boolean;
      moved: boolean;
    }
  | {
      kind: 'marquee';
      startWorld: Point;
      startScreen: Point;
      additive: boolean;
      moved: boolean;
    }
  | {
      kind: 'draw-frame';
      startWorld: Point;
      startScreen: Point;
      moved: boolean;
    };

type DragMode = 'pan' | 'move' | 'resize' | 'marquee' | 'draw' | null;

interface MoveCapture {
  startPositions: PositionMap;
  childPositions: PositionMap;
  bbox: Rect;
}

function captureMove(project: Project, kind: 'move-frame' | 'move-object', ids: string[]): MoveCapture | null {
  if (kind === 'move-object') {
    const objects = ids.flatMap((id) => {
      const object = project.objects.find((item) => item.id === id);
      return object && !object.locked ? [object] : [];
    });
    if (objects.length === 0) return null;
    const bbox = boundsOfRects(objects);
    if (!bbox) return null;
    return {
      startPositions: Object.fromEntries(objects.map((object) => [object.id, { x: object.x, y: object.y }])),
      childPositions: {},
      bbox,
    };
  }

  const wanted = new Set(ids);
  const frames = project.frames.filter((frame) => wanted.has(frame.id));
  if (frames.length === 0) return null;
  const bbox = boundsOfRects(frames);
  if (!bbox) return null;

  const children = project.objects.filter(
    (object) => object.frameId !== null && wanted.has(object.frameId),
  );

  return {
    startPositions: Object.fromEntries(frames.map((frame) => [frame.id, { x: frame.x, y: frame.y }])),
    childPositions: Object.fromEntries(
      children.map((object) => [object.id, { x: object.x, y: object.y }]),
    ),
    bbox,
  };
}

function moveEntities(
  project: Project,
  drag: Extract<DragState, { kind: 'move-frame' | 'move-object' }>,
  dx: number,
  dy: number,
): Project {
  if (drag.kind === 'move-object') {
    return {
      ...project,
      objects: project.objects.map((object) => {
        if (object.locked) return object;
        const start = drag.startPositions[object.id];
        return start ? { ...object, x: start.x + dx, y: start.y + dy } : object;
      }),
    };
  }

  const frames = project.frames.map((frame) => {
    const start = drag.startPositions[frame.id];
    return start ? { ...frame, x: start.x + dx, y: start.y + dy } : frame;
  });
  const objects = project.objects.map((object) => {
    const start = drag.childPositions[object.id];
    return start ? { ...object, x: start.x + dx, y: start.y + dy } : object;
  });

  return { ...project, frames, objects };
}

export function CanvasStage() {
  const project = useEditorStore((state) => state.project);
  const camera = useEditorStore((state) => state.camera);
  const viewport = useEditorStore((state) => state.viewport);
  const selection = useEditorStore((state) => state.selection);
  const tool = useEditorStore((state) => state.tool);
  const editingTextId = useEditorStore((state) => state.editingTextId);
  const setViewport = useEditorStore((state) => state.setViewport);

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const marqueeRef = useRef<Rect | null>(null);
  const frameDraftRef = useRef<Rect | null>(null);
  const initializedProjectRef = useRef<string | null>(null);
  const spaceDownRef = useRef(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [frameDraft, setFrameDraft] = useState<Rect | null>(null);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null; gaps: GapGuide[] }>({
    x: null,
    y: null,
    gaps: [],
  });

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    const update = () => {
      const rect = element.getBoundingClientRect();
      setViewport({ width: Math.round(rect.width), height: Math.round(rect.height) });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [setViewport]);

  useEffect(() => {
    const state = useEditorStore.getState();
    if (!state.project || state.viewport.width === 0) return;
    if (initializedProjectRef.current === state.project.id) return;
    initializedProjectRef.current = state.project.id;

    const firstStop = getPathStops(state.project)[0];
    if (firstStop) {
      state.setCamera(cameraForPathStop(firstStop, state.viewport));
      return;
    }

    if (state.project.frames[0]) state.fitFrame(state.project.frames[0].id, false);
    else state.setCamera(cameraForProject(state.project, state.viewport, 0.12));
  }, [project?.id, viewport.height, viewport.width]);

  useEffect(() => {
    if (tool === 'frame') return;
    frameDraftRef.current = null;
    setFrameDraft(null);
    if (dragRef.current?.kind === 'draw-frame') {
      dragRef.current = null;
      setDragMode(null);
    }
  }, [tool]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return;
      if (isInteractiveTarget(event.target)) return;
      event.preventDefault();
      spaceDownRef.current = true;
      setSpaceHeld(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      spaceDownRef.current = false;
      setSpaceHeld(false);
    };
    const onBlur = () => {
      spaceDownRef.current = false;
      setSpaceHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const state = useEditorStore.getState();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;

      if (event.shiftKey) {
        state.setCamera({
          ...state.camera,
          x: state.camera.x + delta / state.camera.zoom,
        });
        return;
      }

      const factor = Math.exp(-delta * 0.0016);
      state.zoomAtPoint(factor, point);
    };

    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const startPan = useCallback((event: { clientX: number; clientY: number }) => {
    const state = useEditorStore.getState();
    dragRef.current = {
      kind: 'pan',
      startX: event.clientX,
      startY: event.clientY,
      camera: state.camera,
    };
    setDragMode('pan');
  }, []);

  const startFrameDraw = useCallback((event: { clientX: number; clientY: number }) => {
    const state = useEditorStore.getState();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const point = screenToWorld(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      state.camera,
      state.viewport,
    );

    blurActiveEditor();
    state.setSelection(null);
    state.setEditingText(null);
    frameDraftRef.current = null;
    setFrameDraft(null);

    dragRef.current = {
      kind: 'draw-frame',
      startWorld: point,
      startScreen: { x: event.clientX, y: event.clientY },
      moved: false,
    };
    setDragMode('draw');
  }, []);

  const handleBackgroundPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button === 1 || tool === 'hand' || spaceDownRef.current) {
      event.preventDefault();
      startPan(event);
      return;
    }
    if (event.button !== 0) return;

    const state = useEditorStore.getState();
    if (state.tool === 'frame') {
      event.preventDefault();
      startFrameDraw(event);
      return;
    }

    blurActiveEditor();
    state.setEditingText(null);

    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const point = screenToWorld(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      state.camera,
      state.viewport,
    );

    dragRef.current = {
      kind: 'marquee',
      startWorld: point,
      startScreen: { x: event.clientX, y: event.clientY },
      additive: event.shiftKey,
      moved: false,
    };
    setDragMode('marquee');
  };

  const handleFramePointerDown = useCallback(
    (frame: Frame, event: ReactPointerEvent<HTMLDivElement>) => {
      const state = useEditorStore.getState();
      if (event.button === 1 || state.tool === 'hand' || spaceDownRef.current) {
        event.preventDefault();
        event.stopPropagation();
        startPan(event);
        return;
      }
      if (event.button !== 0) return;

      if (state.tool === 'frame') {
        event.preventDefault();
        event.stopPropagation();
        startFrameDraw(event);
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      blurActiveEditor();

      const current = useEditorStore.getState();
      if (event.shiftKey) {
        current.toggleSelection('frame', frame.id);
        current.setEditingText(null);
        return;
      }

      const keepMulti =
        current.selection?.type === 'frame' && current.selection.ids.includes(frame.id);
      if (!keepMulti) current.setSelection({ type: 'frame', id: frame.id });
      current.setEditingText(null);

      const after = useEditorStore.getState();
      const ids =
        after.selection?.type === 'frame' ? after.selection.ids : [frame.id];
      const capture = after.project ? captureMove(after.project, 'move-frame', ids) : null;
      if (!capture) return;

      after.beginInteraction();

      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const point = screenToWorld(
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        after.camera,
        after.viewport,
      );

      dragRef.current = {
        kind: 'move-frame',
        ids,
        startWorld: point,
        startPositions: capture.startPositions,
        childPositions: capture.childPositions,
        bbox: capture.bbox,
        moved: false,
      };
      setDragMode('move');
    },
    [startFrameDraw, startPan],
  );

  const handleObjectPointerDown = useCallback(
    (object: SceneObject, event: ReactPointerEvent<HTMLDivElement>) => {
      const state = useEditorStore.getState();
      if (state.editingTextId === object.id) {
        const target = event.target as HTMLElement;
        if (target.closest('[contenteditable="true"]')) {
          event.stopPropagation();
          return;
        }
      }

      if (event.button === 1 || state.tool === 'hand' || spaceDownRef.current) {
        event.preventDefault();
        event.stopPropagation();
        startPan(event);
        return;
      }
      if (event.button !== 0) return;

      if (state.tool === 'frame') {
        event.preventDefault();
        event.stopPropagation();
        startFrameDraw(event);
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      blurActiveEditor();

      const current = useEditorStore.getState();
      if (event.shiftKey) {
        current.toggleSelection('object', object.id);
        current.setEditingText(null);
        return;
      }

      if (object.locked) {
        current.setSelection({ type: 'object', id: object.id });
        current.setEditingText(null);
        return;
      }

      const keepMulti =
        current.selection?.type === 'object' && current.selection.ids.includes(object.id);
      if (!keepMulti) current.setSelection({ type: 'object', id: object.id });
      current.setEditingText(null);

      const after = useEditorStore.getState();
      const ids = after.selection?.type === 'object' ? after.selection.ids : [object.id];
      const capture = after.project ? captureMove(after.project, 'move-object', ids) : null;
      if (!capture) return;

      after.beginInteraction();

      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const point = screenToWorld(
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        after.camera,
        after.viewport,
      );

      dragRef.current = {
        kind: 'move-object',
        ids,
        startWorld: point,
        startPositions: capture.startPositions,
        childPositions: capture.childPositions,
        bbox: capture.bbox,
        moved: false,
      };
      setDragMode('move');
    },
    [startFrameDraw, startPan],
  );

  const handleObjectDoubleClick = useCallback(
    (object: SceneObject, event: ReactMouseEvent<HTMLDivElement>) => {
      const state = useEditorStore.getState();
      if (!state.project) return;

      if (object.type === 'mindmap') {
        event.preventDefault();
        event.stopPropagation();
        state.openMindmap(object.id);
        return;
      }

      if (object.type === 'text' && event.altKey) {
        event.preventDefault();
        event.stopPropagation();
        state.setSelection({ type: 'object', id: object.id });
        state.setEditingText(object.id);
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const alreadyOnPath = Boolean(getPathStepForObject(state.project, object.id));
      state.addObjectToPath(object.id);
      useUIStore.getState().pushToast({
        title: alreadyOnPath ? '镜头已对准这个对象' : '对象已加入路径',
        description: object.name,
        tone: 'success',
      });
    },
    [],
  );

  const handleStartResize = useCallback(
    (
      kind: 'frame' | 'object',
      id: string,
      handle: ResizeHandle,
      event: ReactPointerEvent<HTMLSpanElement>,
    ) => {
      event.preventDefault();
      event.stopPropagation();

      const state = useEditorStore.getState();
      const frame =
        kind === 'frame' ? state.project?.frames.find((item) => item.id === id) : undefined;
      const object =
        kind === 'object' ? state.project?.objects.find((item) => item.id === id) : undefined;
      const target = frame ?? object;
      if (!target) return;
      if (object?.locked || object?.type === 'mindmap') return;

      blurActiveEditor();
      const current = useEditorStore.getState();
      current.setSelection({ type: kind, id });
      current.setEditingText(null);
      current.beginInteraction();

      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const point = screenToWorld(
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        current.camera,
        current.viewport,
      );

      dragRef.current = {
        kind: kind === 'frame' ? 'resize-frame' : 'resize-object',
        id,
        handle,
        startWorld: point,
        rect: { x: target.x, y: target.y, width: target.width, height: target.height },
        lockAspect: object?.type === 'image',
        moved: false,
      };
      setDragMode('resize');
    },
    [],
  );

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      if (drag.kind === 'pan') {
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        useEditorStore.getState().setCamera({
          x: drag.camera.x - dx / drag.camera.zoom,
          y: drag.camera.y - dy / drag.camera.zoom,
          zoom: drag.camera.zoom,
        });
        return;
      }

      const state = useEditorStore.getState();
      const element = viewportRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const point = screenToWorld(
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        state.camera,
        state.viewport,
      );

      if (drag.kind === 'marquee') {
        if (
          !drag.moved &&
          Math.hypot(
            event.clientX - drag.startScreen.x,
            event.clientY - drag.startScreen.y,
          ) < 3
        ) {
          return;
        }
        drag.moved = true;
        const box = rectFromPoints(drag.startWorld, point);
        marqueeRef.current = box;
        setMarquee(box);
        return;
      }

      if (drag.kind === 'draw-frame') {
        if (
          !drag.moved &&
          Math.hypot(
            event.clientX - drag.startScreen.x,
            event.clientY - drag.startScreen.y,
          ) < 3
        ) {
          return;
        }
        drag.moved = true;
        let box = rectFromPoints(drag.startWorld, point);
        if (event.shiftKey) {
          const size = Math.max(box.width, box.height);
          box = {
            x: point.x < drag.startWorld.x ? drag.startWorld.x - size : drag.startWorld.x,
            y: point.y < drag.startWorld.y ? drag.startWorld.y - size : drag.startWorld.y,
            width: size,
            height: size,
          };
        }
        frameDraftRef.current = box;
        setFrameDraft(box);
        return;
      }

      const dx = point.x - drag.startWorld.x;
      const dy = point.y - drag.startWorld.y;

      if (!drag.moved && Math.hypot(dx * state.camera.zoom, dy * state.camera.zoom) < 3) {
        return;
      }
      drag.moved = true;

      if (drag.kind === 'move-object' || drag.kind === 'move-frame') {
        let moveX = dx;
        let moveY = dy;

        if (state.project) {
          if (event.altKey) {
            setGuides({ x: null, y: null, gaps: [] });
          } else {
            const movingBox: Rect = {
              x: drag.bbox.x + dx,
              y: drag.bbox.y + dy,
              width: drag.bbox.width,
              height: drag.bbox.height,
            };
            const selected = new Set(drag.ids);
            const targets: Rect[] = [];

            for (const frame of state.project.frames) {
              if (drag.kind === 'move-frame' && selected.has(frame.id)) continue;
              targets.push(frame);
            }
            for (const object of state.project.objects) {
              if (object.hidden || selected.has(object.id)) continue;
              if (
                drag.kind === 'move-frame' &&
                object.frameId !== null &&
                selected.has(object.frameId)
              ) {
                continue;
              }
              targets.push(object);
            }

            const snap = computeSnap(
              movingBox,
              targets,
              6 / Math.max(0.001, state.camera.zoom),
            );
            moveX += snap.dx;
            moveY += snap.dy;
            setGuides({ x: snap.guideX, y: snap.guideY, gaps: snap.gaps });
          }
        }

        state.applyTransient((current) => moveEntities(current, drag, moveX, moveY));
        return;
      }

      const next = resizeRect(drag.rect, drag.handle, dx, dy, {
        minWidth: drag.kind === 'resize-frame' ? 160 : 24,
        minHeight: drag.kind === 'resize-frame' ? 100 : 24,
        keepAspect: event.shiftKey && drag.lockAspect,
      });

      if (drag.kind === 'resize-object') {
        state.applyTransient((current) =>
          patchObjectInProject(current, drag.id, {
            x: next.x,
            y: next.y,
            width: next.width,
            height: next.height,
          }),
        );
      } else {
        state.applyTransient((current) =>
          patchFrameInProject(
            current,
            drag.id,
            {
              x: next.x,
              y: next.y,
              width: next.width,
              height: next.height,
            },
            { moveChildren: false },
          ),
        );
      }
    };

    const finishDrag = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const state = useEditorStore.getState();

      if (drag.kind === 'draw-frame') {
        const draft = frameDraftRef.current;
        if (drag.moved && draft && draft.width >= 40 && draft.height >= 30) {
          state.addCameraFrame(draft);
        }
        frameDraftRef.current = null;
        setFrameDraft(null);
        dragRef.current = null;
        setDragMode(null);
        setGuides({ x: null, y: null, gaps: [] });
        return;
      }

      if (drag.kind === 'marquee') {
        const box = marqueeRef.current;
        if (drag.moved && box) {
          const hits =
            state.project?.objects
              .filter((object) => !object.hidden && !object.locked && rectsOverlap(object, box))
              .map((object) => object.id) ?? [];
          const current = state.selection;
          if (drag.additive && current?.type === 'object') {
            const ids = Array.from(new Set([...current.ids, ...hits]));
            state.setSelection(
              ids.length > 0
                ? {
                    type: 'object',
                    id: ids.includes(current.id) ? current.id : ids[0]!,
                    ids,
                  }
                : null,
            );
          } else {
            state.setSelection(
              hits.length > 0 ? { type: 'object', id: hits[0]!, ids: hits } : null,
            );
          }
        } else if (!drag.additive) {
          state.setSelection(null);
        }
        marqueeRef.current = null;
        setMarquee(null);
      } else if (drag.kind !== 'pan') {
        state.endInteraction();
      }

      dragRef.current = null;
      setDragMode(null);
      setGuides({ x: null, y: null, gaps: [] });
    };

    const onBlur = () => {
      finishDrag();
      spaceDownRef.current = false;
      setSpaceHeld(false);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  if (!project) return <div className="canvas-stage" />;

  const showSelection =
    selection !== null &&
    !(
      selection.type === 'object' &&
      selection.ids.length === 1 &&
      editingTextId === selection.id
    );

  const guideScreenX =
    guides.x === null
      ? null
      : viewport.width / 2 + (guides.x - camera.x) * camera.zoom;
  const guideScreenY =
    guides.y === null
      ? null
      : viewport.height / 2 + (guides.y - camera.y) * camera.zoom;

  const pageCount = project.frames.filter((frame) => frame.mode === 'page').length;
  const cameraCount = project.frames.length - pageCount;
  const clipFrames = new Map<string, Frame>(
    project.frames
      .filter((frame) => frame.mode === 'page' && frame.clipContent)
      .map((frame) => [frame.id, frame]),
  );
  const framePathIndex = new Map<string, number>();
  const objectPathIndex = new Map<string, number>();
  for (const stop of getPathStops(project)) {
    if (stop.target.type === 'frame') framePathIndex.set(stop.target.frameId, stop.stepIndex);
    if (stop.target.type === 'object') objectPathIndex.set(stop.target.objectId, stop.stepIndex);
  }

  return (
    <div
      ref={viewportRef}
      className={cn(
        'canvas-stage',
        tool === 'hand' && 'is-hand-tool',
        tool === 'frame' && 'is-frame-tool',
        spaceHeld && 'is-space-held',
        dragMode === 'pan' && 'is-panning',
        (dragMode === 'move' || dragMode === 'resize') && 'is-dragging',
        dragMode === 'marquee' && 'is-marquee',
        dragMode === 'draw' && 'is-drawing-frame',
      )}
      style={{ background: project.canvas.background }}
      onPointerDown={handleBackgroundPointerDown}
      aria-label="演示画布"
    >
      <div
        className="canvas-grid"
        style={dotGridStyle(camera, viewport, project.canvas.background, project.settings.showGrid)}
      />

      <div
        className="canvas-world"
        style={{
          transform: worldTransform(camera, viewport),
          ...worldVarStyle(camera),
        }}
      >
        {project.frames.map((frame) => (
          <FrameBlock
            key={frame.id}
            frame={frame}
            accent={project.settings.accent}
            pathIndex={framePathIndex.get(frame.id) ?? -1}
            selected={isSelected(selection, 'frame', frame.id)}
            zoom={camera.zoom}
            onPointerDown={handleFramePointerDown}
          />
        ))}

        {project.objects.map((object) => {
          if (object.hidden) return null;
          const clipFrame = object.frameId ? clipFrames.get(object.frameId) : undefined;
          const node = (
            <CanvasObject
              key={object.id}
              object={object}
              editing={editingTextId === object.id}
              pathIndex={objectPathIndex.get(object.id)}
              onPointerDown={handleObjectPointerDown}
              onDoubleClick={handleObjectDoubleClick}
            />
          );
          return clipFrame ? (
            <FrameClip key={object.id} frame={clipFrame} interactive>
              {node}
            </FrameClip>
          ) : (
            node
          );
        })}

        {frameDraft ? (
          <div
            className="frame-draft"
            style={{
              left: frameDraft.x,
              top: frameDraft.y,
              width: frameDraft.width,
              height: frameDraft.height,
              borderColor: project.settings.accent,
              borderWidth: 1.5 / camera.zoom,
              background: `color-mix(in srgb, ${project.settings.accent} 7%, transparent)`,
              borderRadius: 12,
            }}
            aria-hidden="true"
          >
            <span
              className="frame-draft__size"
              style={{
                top: -26 / camera.zoom,
                transform: `scale(${1 / camera.zoom})`,
              }}
            >
              {Math.round(frameDraft.width)} × {Math.round(frameDraft.height)}
              <em>取景框</em>
            </span>
          </div>
        ) : null}

        {marquee ? (
          <div
            className="marquee-box"
            style={{
              left: marquee.x,
              top: marquee.y,
              width: marquee.width,
              height: marquee.height,
              borderWidth: 1.5 / camera.zoom,
            }}
            aria-hidden="true"
          />
        ) : null}

        {showSelection ? (
          <SelectionOverlay
            project={project}
            selection={selection}
            zoom={camera.zoom}
            onStartResize={handleStartResize}
          />
        ) : null}

        <GapGuides gaps={guides.gaps} zoom={camera.zoom} accent={project.settings.accent} />
      </div>

      {guideScreenX !== null ? (
        <div className="canvas-guide canvas-guide--vertical" style={{ left: guideScreenX }} />
      ) : null}
      {guideScreenY !== null ? (
        <div className="canvas-guide canvas-guide--horizontal" style={{ top: guideScreenY }} />
      ) : null}

      <div
        className="canvas-chip"
        data-hud
        onPointerDown={(event) => event.stopPropagation()}
      >
        <span className="canvas-chip__dot" style={{ background: project.settings.accent }} />
        <span>{pageCount} 页</span>
        {cameraCount > 0 ? (
          <>
            <span className="canvas-chip__divider">·</span>
            <span>{cameraCount} 个取景</span>
          </>
        ) : null}
        <span className="canvas-chip__divider">·</span>
        <span>{project.path.length} 站路径</span>
        {selection && selection.ids.length > 1 ? (
          <>
            <span className="canvas-chip__divider">·</span>
            <span className="canvas-chip__selection">已选 {selection.ids.length}</span>
          </>
        ) : null}
      </div>

      {tool === 'frame' ? (
        <div
          className="canvas-mode-hint"
          data-hud
          onPointerDown={(event) => event.stopPropagation()}
        >
          <Scan size={14} aria-hidden="true" />
          <span>拖拽圈出取景框</span>
          <span className="canvas-mode-hint__divider" />
          <span>
            <Kbd>Shift</Kbd> 锁定方形
          </span>
          <span>
            <Kbd>Esc</Kbd> 退出
          </span>
        </div>
      ) : null}

      <CanvasMinimap project={project} />
      <ZoomDock />

      <div
        className="canvas-hints"
        data-hud
        onPointerDown={(event) => event.stopPropagation()}
      >
        <span>
          <Kbd>Space</Kbd> 拖拽
        </span>
        <span>
          <Kbd>滚轮</Kbd> 缩放
        </span>
        <span>
          <Kbd>Shift</Kbd> 多选
        </span>
        <span>
          <Kbd>0</Kbd> 全览
        </span>
      </div>

      {project.frames.length === 0 ? <CanvasEmptyState /> : null}
    </div>
  );
}
