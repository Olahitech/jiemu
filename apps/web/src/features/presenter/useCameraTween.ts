import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyEasing,
  cameraEquals,
  interpolateCamera,
  type Camera,
  type EasingName,
} from '@jiemu/core';

interface TweenOptions {
  duration?: number;
  easing?: EasingName;
  dip?: number;
}

function reduceMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function useCameraTween(initial: Camera) {
  const [camera, setCamera] = useState<Camera>(initial);
  const currentRef = useRef<Camera>(initial);
  const frameRef = useRef<number | null>(null);

  const cancel = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const setImmediate = useCallback(
    (next: Camera) => {
      cancel();
      currentRef.current = next;
      setCamera(next);
    },
    [cancel],
  );

  const animateTo = useCallback(
    (target: Camera, options: TweenOptions = {}) => {
      cancel();
      const from = currentRef.current;
      const duration = reduceMotion() ? 0 : (options.duration ?? 800);

      if (duration <= 0 || cameraEquals(from, target)) {
        currentRef.current = target;
        setCamera(target);
        return;
      }

      const start = performance.now();
      const easing = options.easing ?? 'smooth';
      const dip = options.dip ?? 0;

      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const next = interpolateCamera(
          from,
          target,
          applyEasing(easing, progress),
          dip,
          progress,
        );
        currentRef.current = next;
        setCamera(next);

        if (progress < 1) {
          frameRef.current = requestAnimationFrame(tick);
        } else {
          frameRef.current = null;
          currentRef.current = target;
          setCamera(target);
        }
      };

      frameRef.current = requestAnimationFrame(tick);
    },
    [cancel],
  );

  useEffect(() => () => cancel(), [cancel]);

  return { camera, currentRef, animateTo, setImmediate, cancel };
}
