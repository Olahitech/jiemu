import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  canLockOrientation,
  isPortraitViewport,
  isTouchDevice,
  requestLandscapeFullscreen,
} from '@/lib/orientation';

export function usePresentationOrientation() {
  const [isPortrait, setIsPortrait] = useState(isPortraitViewport);
  const [dismissed, setDismissed] = useState(false);
  const [lockFailed, setLockFailed] = useState(false);
  const isTouch = useMemo(isTouchDevice, []);
  const lockSupported = useMemo(canLockOrientation, []);

  useEffect(() => {
    const query = window.matchMedia('(orientation: portrait)');
    const update = () => {
      const portrait = query.matches || window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) setLockFailed(false);
    };

    update();
    query.addEventListener?.('change', update);
    window.addEventListener('orientationchange', update);
    window.addEventListener('resize', update);
    return () => {
      query.removeEventListener?.('change', update);
      window.removeEventListener('orientationchange', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  /** Must be called directly from a tap so the browser keeps the user gesture. */
  const requestLandscape = useCallback(async () => {
    const locked = await requestLandscapeFullscreen();
    if (locked) {
      setLockFailed(false);
    } else {
      setLockFailed(true);
    }
    return locked;
  }, []);

  const dismiss = useCallback(() => setDismissed(true), []);
  const reopen = useCallback(() => {
    setDismissed(false);
    setLockFailed(false);
  }, []);

  return {
    isTouch,
    isPortrait,
    lockSupported,
    lockFailed,
    showPrompt: isTouch && isPortrait && !dismissed,
    showRotateButton: isTouch && isPortrait && dismissed,
    requestLandscape,
    dismiss,
    reopen,
  };
}
