import type { EasingName } from './model/schema';

/**
 * Easing curves used by camera transitions and UI motion.
 * All functions accept and return a normalized 0..1 progress.
 */
export function applyEasing(name: EasingName, t: number): number {
  const x = clamp01(t);
  switch (name) {
    case 'linear':
      return x;
    case 'glide':
      return easeOutQuint(x);
    case 'dramatic':
      return easeInOutQuint(x);
    case 'smooth':
    default:
      return easeInOutCubic(x);
  }
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

export function easeInOutQuint(t: number): number {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export const EASING_LABELS: Record<EasingName, string> = {
  linear: '匀速',
  smooth: '平滑',
  glide: '滑翔',
  dramatic: '戏剧',
};
