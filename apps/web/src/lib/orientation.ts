export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
  return coarse || (noHover && (navigator.maxTouchPoints ?? 0) > 0);
}

export function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(orientation: portrait)').matches ??
    window.innerHeight > window.innerWidth
  );
}

type OrientationLockType =
  | 'any'
  | 'natural'
  | 'landscape'
  | 'portrait'
  | 'portrait-primary'
  | 'portrait-secondary'
  | 'landscape-primary'
  | 'landscape-secondary';

type LockableScreenOrientation = ScreenOrientation & {
  // The Screen Orientation lock API is not present in every DOM lib build.
  lock?: (orientation: OrientationLockType) => Promise<void>;
};

function getScreenOrientation(): LockableScreenOrientation | null {
  if (typeof screen === 'undefined') return null;
  return (screen.orientation as LockableScreenOrientation | undefined) ?? null;
}

export function canLockOrientation(): boolean {
  return typeof getScreenOrientation()?.lock === 'function';
}

export async function enterFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (document.fullscreenElement) return true;
  const element = document.documentElement;
  if (typeof element.requestFullscreen !== 'function') return false;
  try {
    await element.requestFullscreen({ navigationUI: 'hide' });
    return true;
  } catch {
    return false;
  }
}

export async function tryLockLandscape(): Promise<boolean> {
  const orientation = getScreenOrientation();
  if (!isTouchDevice() || !orientation?.lock) return false;
  try {
    await orientation.lock('landscape');
    return true;
  } catch {
    return false;
  }
}

export async function requestLandscapeFullscreen(): Promise<boolean> {
  await enterFullscreen();
  return tryLockLandscape();
}

export function unlockOrientation(): void {
  try {
    getScreenOrientation()?.unlock();
  } catch {
    // The browser may have already released the lock.
  }
}

/**
 * Call from the click that starts a presentation. Fullscreen and orientation
 * locking require a user gesture, so this must run before the route change.
 * Browsers that cannot lock orientation keep working in portrait and show a
 * manual rotation prompt in the presenter.
 */
export function beginPresentation(): void {
  if (!isTouchDevice()) return;
  void requestLandscapeFullscreen();
}
