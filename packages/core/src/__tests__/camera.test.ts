import { describe, expect, it } from 'vitest';
import {
  clampZoom,
  fitRectToViewport,
  interpolateCamera,
  screenToWorld,
  worldToScreen,
  zoomCameraAt,
} from '../camera';
import { MAX_ZOOM, MIN_ZOOM } from '../camera';
import { applyEasing } from '../easing';

const viewport = { width: 1000, height: 800 };

describe('camera', () => {
  it('fits a rect and centers it', () => {
    const camera = fitRectToViewport({ x: 100, y: 100, width: 400, height: 300 }, viewport, 0.1);
    expect(camera).toEqual({ x: 300, y: 250, zoom: 2 });

    const screen = worldToScreen({ x: 300, y: 250 }, camera, viewport);
    expect(screen.x).toBeCloseTo(500);
    expect(screen.y).toBeCloseTo(400);
  });

  it('converts screen and world coordinates both ways', () => {
    const camera = { x: 120, y: -80, zoom: 1.7 };
    const point = { x: 333, y: 221 };
    const world = screenToWorld(point, camera, viewport);
    const screen = worldToScreen(world, camera, viewport);
    expect(screen.x).toBeCloseTo(point.x);
    expect(screen.y).toBeCloseTo(point.y);
  });

  it('keeps the anchor world point stable while zooming', () => {
    const camera = { x: 50, y: 20, zoom: 0.8 };
    const anchor = { x: 760, y: 220 };
    const before = screenToWorld(anchor, camera, viewport);
    const next = zoomCameraAt(camera, viewport, anchor, 1.5);
    const after = screenToWorld(anchor, next, viewport);

    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(next.zoom).toBeCloseTo(1.2);
  });

  it('clamps zoom at both ends', () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(1000)).toBe(MAX_ZOOM);
  });

  it('interpolates endpoints exactly', () => {
    const from = { x: 0, y: 0, zoom: 1 };
    const to = { x: 100, y: 200, zoom: 2 };
    expect(interpolateCamera(from, to, 0)).toEqual(from);
    const end = interpolateCamera(from, to, 1);
    expect(end.x).toBeCloseTo(100);
    expect(end.y).toBeCloseTo(200);
    expect(end.zoom).toBeCloseTo(2);
  });

  it('dips the zoom mid-flight but returns to the destination', () => {
    const from = { x: 0, y: 0, zoom: 1 };
    const to = { x: 1000, y: 0, zoom: 1 };
    const mid = interpolateCamera(from, to, 0.5, 0.4);
    const straight = interpolateCamera(from, to, 0.5, 0);
    expect(mid.zoom).toBeLessThan(straight.zoom);
    expect(interpolateCamera(from, to, 1, 0.4).zoom).toBeCloseTo(1);
  });

  it('keeps the depth envelope on real time instead of eased progress', () => {
    const from = { x: 0, y: 0, zoom: 1 };
    const to = { x: 1000, y: 0, zoom: 1 };
    const realTime = 0.08;
    const eased = applyEasing('glide', realTime);

    const depthOnTime = interpolateCamera(from, to, eased, 0.5, realTime);
    const depthOnEased = interpolateCamera(from, to, eased, 0.5, eased);

    expect(depthOnTime.zoom).toBeGreaterThan(depthOnEased.zoom);
    expect(interpolateCamera(from, to, 0, 0.5, 0.5).zoom).toBeCloseTo(
      Math.exp(-0.5),
    );
  });
});
