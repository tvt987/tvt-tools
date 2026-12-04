export const MAX_DT_SECONDS = 0.05;
export const DEFAULT_FPS_THROTTLE_MS = 500;
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface AnimationLoopGuardState {
  documentHidden: boolean;
  isIntersecting: boolean;
  reducedMotion: boolean;
}

/**
 * Clamps real frame delta to prevent giant jumps after tab-switch or GC pause.
 * Always computes dt = Math.min((now - prev) / 1000, 0.05).
 */
export function clampFrameDelta(
  nowMs: number,
  prevMs: number | null,
  maxDtSeconds = MAX_DT_SECONDS,
): number {
  if (prevMs === null || !Number.isFinite(nowMs) || !Number.isFinite(prevMs)) {
    return 0;
  }
  const rawSeconds = (nowMs - prevMs) / 1000;
  if (rawSeconds <= 0) return 0;
  return Math.min(rawSeconds, maxDtSeconds);
}

/**
 * Zero background GPU/CPU burn guard: loop runs ONLY when tab is visible,
 * element intersects the viewport, and prefers-reduced-motion is false.
 */
export function shouldRunAnimationLoop(state: AnimationLoopGuardState): boolean {
  return !state.documentHidden && state.isIntersecting && !state.reducedMotion;
}

export interface FpsTracker {
  sample: (nowMs: number) => number | null;
  reset: () => void;
}

/**
 * Throttled FPS sampler so live badge updates cleanly (e.g. every 500ms)
 * without causing per-frame React state churn.
 */
export function createFpsTracker(throttleMs = DEFAULT_FPS_THROTTLE_MS): FpsTracker {
  let windowStart: number | null = null;
  let frameCount = 0;

  return {
    sample(nowMs: number): number | null {
      if (!Number.isFinite(nowMs)) return null;
      if (windowStart === null) {
        windowStart = nowMs;
        frameCount = 0;
        return null;
      }
      frameCount += 1;
      const elapsed = nowMs - windowStart;
      if (elapsed < throttleMs) return null;

      const measured = Math.round((frameCount * 1000) / elapsed);
      windowStart = nowMs;
      frameCount = 0;
      return Math.max(1, Math.min(144, measured));
    },
    reset(): void {
      windowStart = null;
      frameCount = 0;
    },
  };
}

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener?: (type: 'change', listener: (ev: { matches: boolean }) => void) => void;
  removeEventListener?: (type: 'change', listener: (ev: { matches: boolean }) => void) => void;
  addListener?: (listener: (ev: { matches: boolean }) => void) => void;
  removeListener?: (listener: (ev: { matches: boolean }) => void) => void;
}

export type MatchMediaFn = (query: string) => MediaQueryListLike;

export function getReducedMotionPreference(matchMediaFn?: MatchMediaFn): boolean {
  try {
    const fn =
      matchMediaFn ??
      (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? (q: string) => window.matchMedia(q)
        : undefined);
    if (!fn) return false;
    return Boolean(fn(REDUCED_MOTION_QUERY).matches);
  } catch {
    return false;
  }
}

export function subscribeReducedMotion(
  onChange: (reduced: boolean) => void,
  matchMediaFn?: MatchMediaFn,
): () => void {
  try {
    const fn =
      matchMediaFn ??
      (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? (q: string) => window.matchMedia(q)
        : undefined);
    if (!fn) return () => {};
    const mql = fn(REDUCED_MOTION_QUERY);
    const handler = (ev: { matches: boolean }) => onChange(Boolean(ev.matches));

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener?.('change', handler);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(handler);
      return () => mql.removeListener?.(handler);
    }
    return () => {};
  } catch {
    return () => {};
  }
}
