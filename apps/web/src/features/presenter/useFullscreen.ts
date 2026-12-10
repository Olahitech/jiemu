import { useCallback, useEffect, useState } from 'react';
import { tryLockLandscape, unlockOrientation } from '@/lib/orientation';

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const enter = useCallback(async () => {
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        // Fullscreen can be rejected by the browser; presentation still works.
        return;
      }
    }
    // Locking to landscape only works in fullscreen and only on browsers that
    // implement the Screen Orientation API (mainly Android Chrome).
    await tryLockLandscape();
  }, []);

  const exit = useCallback(async () => {
    unlockOrientation();
    if (!document.fullscreenElement) return;
    try {
      await document.exitFullscreen();
    } catch {
      // Ignore; the browser controls fullscreen.
    }
  }, []);

  const toggle = useCallback(async () => {
    if (document.fullscreenElement) await exit();
    else await enter();
  }, [enter, exit]);

  return { isFullscreen, enter, exit, toggle };
}
