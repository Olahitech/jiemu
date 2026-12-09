import type { Point, Rect, Viewport } from './geometry';
import { clamp } from './geometry';

export interface Camera {
  /** World coordinate rendered at the center of the viewport. */
  x: number;
  y: number;
  /** Screen pixels per world unit. */
  zoom: number;
}

export const MIN_ZOOM = 0.02;
export const MAX_ZOOM = 8;
export const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };

export function clampZoom(zoom: number): number {
  return clamp(zoom, MIN_ZOOM, MAX_ZOOM);
}

export function worldToScreen(point: Point, camera: Camera, viewport: Viewport): Point {
  return {
    x: (point.x - camera.x) * camera.zoom + viewport.width / 2,
    y: (point.y - camera.y) * camera.zoom + viewport.height / 2,
  };
}

export function screenToWorld(point: Point, camera: Camera, viewport: Viewport): Point {
  return {
    x: camera.x + (point.x - viewport.width / 2) / camera.zoom,
    y: camera.y + (point.y - viewport.height / 2) / camera.zoom,
  };
}

/** Zoom around a fixed screen-space anchor, keeping the world point under it stable. */
export function zoomCameraAt(
  camera: Camera,
  viewport: Viewport,
  anchor: Point,
  factor: number,
): Camera {
  const zoom = clampZoom(camera.zoom * factor);
  if (zoom === camera.zoom) return camera;

  const world = screenToWorld(anchor, camera, viewport);
  return {
    x: world.x - (anchor.x - viewport.width / 2) / zoom,
    y: world.y - (anchor.y - viewport.height / 2) / zoom,
    zoom,
  };
}

/**
 * Fit a world rect into a viewport. `padding` is the fraction of the viewport
 * left empty on every side (0.1 = 10%).
 */
export function fitRectToViewport(rect: Rect, viewport: Viewport, padding = 0.1): Camera {
  const safePadding = clamp(padding, 0, 0.45);
  const availableWidth = Math.max(1, viewport.width * (1 - safePadding * 2));
  const availableHeight = Math.max(1, viewport.height * (1 - safePadding * 2));

  const zoom = clampZoom(
    Math.min(availableWidth / Math.max(1, rect.width), availableHeight / Math.max(1, rect.height)),
  );

  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
    zoom,
  };
}

export function cameraEquals(a: Camera, b: Camera, epsilon = 0.0001): boolean {
  return (
    Math.abs(a.x - b.x) <= epsilon &&
    Math.abs(a.y - b.y) <= epsilon &&
    Math.abs(a.zoom - b.zoom) <= epsilon
  );
}

/**
 * Interpolate two cameras. Positions are linear, zoom is interpolated in log
 * space so every doubling of scale feels equally large. `dip` temporarily zooms
 * out in the middle of a move, producing the signature "fly across the canvas"
 * feeling without changing the destination.
 *
 * `dipProgress` is the un-eased timeline. Keeping the depth envelope on real
 * time means aggressive curves such as `glide` cannot compress the pull-back
 * into the first few frames.
 */
export function interpolateCamera(
  from: Camera,
  to: Camera,
  t: number,
  dip = 0,
  dipProgress = t,
): Camera {
  const progress = clamp(t, 0, 1);
  const depth = clamp(dipProgress, 0, 1);
  const logZoom = Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * progress;
  const dipFactor = dip > 0 ? Math.exp(-dip * Math.sin(Math.PI * depth)) : 1;

  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress,
    zoom: clampZoom(Math.exp(logZoom) * dipFactor),
  };
}

export function cameraAtScreenCenter(camera: Camera): Point {
  return { x: camera.x, y: camera.y };
}
