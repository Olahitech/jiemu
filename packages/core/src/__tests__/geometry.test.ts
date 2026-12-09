import { describe, expect, it } from 'vitest';
import {
  boundsOfRects,
  expandRect,
  pointInRect,
  rectCenter,
  rectFromPoints,
  resizeRect,
} from '../geometry';

describe('geometry', () => {
  it('computes bounds for multiple rects', () => {
    const bounds = boundsOfRects([
      { x: 0, y: 0, width: 100, height: 100 },
      { x: 200, y: -50, width: 100, height: 50 },
    ]);
    expect(bounds).toEqual({ x: 0, y: -50, width: 300, height: 150 });
  });

  it('returns null for empty bounds', () => {
    expect(boundsOfRects([])).toBeNull();
  });

  it('builds normalized rects from points', () => {
    expect(rectFromPoints({ x: 50, y: 80 }, { x: 10, y: 20 })).toEqual({
      x: 10,
      y: 20,
      width: 40,
      height: 60,
    });
  });

  it('checks point containment including edges', () => {
    const rect = { x: 10, y: 10, width: 100, height: 50 };
    expect(pointInRect({ x: 10, y: 10 }, rect)).toBe(true);
    expect(pointInRect({ x: 110, y: 60 }, rect)).toBe(true);
    expect(pointInRect({ x: 111, y: 60 }, rect)).toBe(false);
  });

  it('expands rects', () => {
    expect(expandRect({ x: 10, y: 10, width: 20, height: 20 }, 5)).toEqual({
      x: 5,
      y: 5,
      width: 30,
      height: 30,
    });
  });

  it('resizes from the south-east handle', () => {
    const result = resizeRect({ x: 0, y: 0, width: 100, height: 100 }, 'se', 40, 20);
    expect(result).toEqual({ x: 0, y: 0, width: 140, height: 120 });
  });

  it('resizes from the north-west handle while keeping the opposite corner fixed', () => {
    const result = resizeRect({ x: 100, y: 100, width: 200, height: 100 }, 'nw', 50, 20);
    expect(result).toEqual({ x: 150, y: 120, width: 150, height: 80 });
  });

  it('clamps resizing to minimum size', () => {
    const result = resizeRect(
      { x: 0, y: 0, width: 100, height: 100 },
      'se',
      -500,
      -500,
      { minWidth: 40, minHeight: 30 },
    );
    expect(result.width).toBe(40);
    expect(result.height).toBe(30);
  });

  it('keeps aspect ratio when requested', () => {
    const result = resizeRect(
      { x: 0, y: 0, width: 200, height: 100 },
      'se',
      100,
      0,
      { keepAspect: true },
    );
    expect(result.width / result.height).toBeCloseTo(2);
    expect(result.x).toBe(0);
    expect(result.y).toBe(0);
  });

  it('finds the center', () => {
    expect(rectCenter({ x: 0, y: 0, width: 100, height: 50 })).toEqual({ x: 50, y: 25 });
  });
});
