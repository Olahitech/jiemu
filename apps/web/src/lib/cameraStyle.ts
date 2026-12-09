import type { CSSProperties } from 'react';
import type { Camera, Viewport } from '@jiemu/core';
import { isLightColor } from './color';

/** Translate/scale a world layer so `camera` fills the viewport. */
export function worldTransform(camera: Camera, viewport: Viewport): string {
  const offsetX = viewport.width / 2 - camera.x * camera.zoom;
  const offsetY = viewport.height / 2 - camera.y * camera.zoom;
  return `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${camera.zoom})`;
}

export function dotGridStyle(
  camera: Camera,
  viewport: Viewport,
  background: string,
  visible: boolean,
): CSSProperties {
  const spacing = 30 * camera.zoom;
  const dotColor = isLightColor(background) ? 'rgba(36, 28, 20, 0.17)' : 'rgba(255, 255, 255, 0.17)';
  const offsetX = viewport.width / 2 - camera.x * camera.zoom;
  const offsetY = viewport.height / 2 - camera.y * camera.zoom;
  const fade = camera.zoom < 0.1 ? 0.25 : camera.zoom < 0.18 ? 0.55 : 1;

  return {
    backgroundImage: `radial-gradient(circle, ${dotColor} 1px, transparent 1.25px)`,
    backgroundSize: `${spacing}px ${spacing}px`,
    backgroundPosition: `${offsetX}px ${offsetY}px`,
    opacity: visible ? fade : 0,
  };
}

export function worldVarStyle(camera: Camera): CSSProperties {
  return {
    '--jiemu-zoom': String(camera.zoom),
    '--jiemu-inv-zoom': String(1 / camera.zoom),
  } as CSSProperties;
}
