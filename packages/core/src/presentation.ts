import type { Camera } from './camera';
import { fitRectToViewport } from './camera';
import type { Rect, Viewport } from './geometry';
import { boundsOfRects, rectCenter } from './geometry';
import { createPathStep } from './model/factories';
import {
  findFrameAtPoint,
  framesBounds,
  getFrame,
  getObject,
  getPathTargetRect,
} from './model/operations';
import type { Frame, PathStep, PathTarget, Project, Transition } from './model/schema';

/** Camera that frames a single scene frame with breathing room. */
export function cameraForFrame(frame: Frame, viewport: Viewport, padding = 0.1): Camera {
  return fitRectToViewport(frame, viewport, padding);
}

/** Camera that shows every frame on the canvas. */
export function cameraForProject(project: Project, viewport: Viewport, padding = 0.08): Camera {
  const bounds = framesBounds(project.frames);
  if (!bounds) return { x: 0, y: 0, zoom: 1 };
  return fitRectToViewport(bounds, viewport, padding);
}

export function cameraForFrames(frames: Frame[], viewport: Viewport, padding = 0.08): Camera {
  const bounds = framesBounds(frames);
  if (!bounds) return { x: 0, y: 0, zoom: 1 };
  return fitRectToViewport(bounds, viewport, padding);
}

/**
 * A resolved presentation stop. `rect` is the world-space box the camera
 * frames; `frame` is the best page frame for thumbnails and context.
 */
export interface PathStop {
  step: PathStep;
  stepIndex: number;
  target: PathTarget;
  rect: Rect;
  frame: Frame | null;
  label: string;
}

/** Resolve every valid path step into a camera target. */
export function getPathStops(project: Project): PathStop[] {
  const stops: PathStop[] = [];

  project.path.forEach((step, stepIndex) => {
    const rect = getPathTargetRect(project, step.target);
    if (!rect) return;

    let frame: Frame | null = null;
    let label = '自由区域';

    if (step.target.type === 'frame') {
      frame = getFrame(project, step.target.frameId) ?? null;
      label = frame?.name ?? '框架';
    } else if (step.target.type === 'object') {
      const object = getObject(project, step.target.objectId);
      if (!object) return;
      frame = object.frameId ? (getFrame(project, object.frameId) ?? null) : null;
      frame ??= findFrameAtPoint(project, rectCenter(rect)) ?? null;
      label = object.name;
    } else {
      frame = findFrameAtPoint(project, rectCenter(rect)) ?? null;
      label = `自由区域 ${stepIndex + 1}`;
    }

    stops.push({ step, stepIndex, target: step.target, rect, frame, label });
  });

  return stops;
}

export function cameraForPathStop(stop: PathStop, viewport: Viewport): Camera {
  return fitRectToViewport(stop.rect, viewport, stop.step.padding);
}

export function getStepTransition(project: Project, stepIndex: number): Transition {
  const step = project.path[stepIndex];
  return step
    ? { duration: step.duration, easing: step.easing, dip: step.dip }
    : project.settings.defaultTransition;
}

/**
 * Determine the initial presentation sequence. If the path is empty we fall
 * back to frame order so an imported document still presents.
 */
export function getPresentationSequence(project: Project): PathStop[] {
  if (project.path.length > 0) return getPathStops(project);

  return project.frames.map((frame) => {
    const step = createPathStep(frame.id, {
      duration: project.settings.defaultTransition.duration,
      easing: project.settings.defaultTransition.easing,
      dip: project.settings.defaultTransition.dip,
    });
    return {
      step,
      stepIndex: -1,
      target: step.target,
      rect: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
      frame,
      label: frame.name,
    };
  });
}

export function getOverviewCamera(project: Project, viewport: Viewport): Camera {
  return cameraForProject(project, viewport, 0.1);
}

export function emptyBoundsCamera(): Camera {
  return { x: 0, y: 0, zoom: 1 };
}

export function selectionCamera(
  project: Project,
  selection: { type: 'frame' | 'object'; id: string } | null,
  viewport: Viewport,
): Camera | null {
  if (!selection) return null;
  if (selection.type === 'frame') {
    const frame = getFrame(project, selection.id);
    return frame ? cameraForFrame(frame, viewport, 0.22) : null;
  }

  const object = getObject(project, selection.id);
  if (!object) return null;
  return fitRectToViewport(object, viewport, 0.35);
}

export function unionBounds(rects: Array<{ x: number; y: number; width: number; height: number }>) {
  return boundsOfRects(rects);
}
