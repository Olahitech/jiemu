export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const RESIZE_HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, precision = 1): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

export function rectCenter(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

export function rectRight(rect: Rect): number {
  return rect.x + rect.width;
}

export function rectBottom(rect: Rect): number {
  return rect.y + rect.height;
}

export function pointInRect(point: Point, rect: Rect): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}

export function boundsOfRects(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const rect of rects) {
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function unionRect(a: Rect, b: Rect): Rect {
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.width, b.x + b.width);
  const maxY = Math.max(a.y + a.height, b.y + b.height);
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function expandRect(rect: Rect, paddingX: number, paddingY = paddingX): Rect {
  return {
    x: rect.x - paddingX,
    y: rect.y - paddingY,
    width: rect.width + paddingX * 2,
    height: rect.height + paddingY * 2,
  };
}

export function rectFromPoints(a: Point, b: Point): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

export function rectsEqual(a: Rect, b: Rect, epsilon = 0.01): boolean {
  return (
    Math.abs(a.x - b.x) <= epsilon &&
    Math.abs(a.y - b.y) <= epsilon &&
    Math.abs(a.width - b.width) <= epsilon &&
    Math.abs(a.height - b.height) <= epsilon
  );
}

export interface ResizeOptions {
  minWidth?: number;
  minHeight?: number;
  keepAspect?: boolean;
}

/**
 * Resize a rectangle from a fixed anchor while dragging one of eight handles.
 * The delta is expressed in world units relative to the gesture start.
 */
export function resizeRect(
  start: Rect,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
  options: ResizeOptions = {},
): Rect {
  const minWidth = options.minWidth ?? 24;
  const minHeight = options.minHeight ?? 24;

  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;

  if (handle.includes('w')) left = Math.min(start.x + deltaX, right - minWidth);
  if (handle.includes('e')) right = Math.max(start.x + start.width + deltaX, left + minWidth);
  if (handle.includes('n')) top = Math.min(start.y + deltaY, bottom - minHeight);
  if (handle.includes('s')) bottom = Math.max(start.y + start.height + deltaY, top + minHeight);

  if (options.keepAspect && start.width > 0 && start.height > 0) {
    const aspect = start.width / start.height;
    let width = right - left;
    let height = bottom - top;

    if (handle === 'n' || handle === 's') {
      width = height * aspect;
      const centerX = start.x + start.width / 2;
      left = centerX - width / 2;
      right = centerX + width / 2;
    } else if (handle === 'e' || handle === 'w') {
      height = width / aspect;
      const centerY = start.y + start.height / 2;
      top = centerY - height / 2;
      bottom = centerY + height / 2;
    } else {
      if (width / height > aspect) height = width / aspect;
      else width = height * aspect;

      if (handle.includes('w')) left = right - width;
      else right = left + width;

      if (handle.includes('n')) top = bottom - height;
      else bottom = top + height;
    }
  }

  const width = Math.max(minWidth, right - left);
  const height = Math.max(minHeight, bottom - top);

  return {
    x: handle.includes('w') ? right - width : left,
    y: handle.includes('n') ? bottom - height : top,
    width,
    height,
  };
}
