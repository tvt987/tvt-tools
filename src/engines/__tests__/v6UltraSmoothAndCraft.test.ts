import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS_META, type ToolSlug } from '../../i18n/toolsMeta';
import {
  FAVORITES_STORAGE_KEY,
  MAX_RECENT_TOOLS,
  RECENTS_STORAGE_KEY,
  isEditableElementLike,
  isValidToolSlug,
  loadPinnedFavorites,
  loadRecentTools,
  recordRecentTool,
  savePinnedFavorites,
  saveRecentTools,
  shouldTriggerSingleKeyShortcut,
  togglePinnedFavorite,
  type StorageLike,
} from '../v6/workspacePrefs';
import {
  PALETTE_QUICK_TAGS,
  buildToolPaletteEntry,
  filterAndRankPaletteEntries,
  fuzzyScoreText,
  parsePaletteQuery,
  stepPaletteIndex,
} from '../v6/commandPaletteEngine';
import {
  MAX_DT_SECONDS,
  REDUCED_MOTION_QUERY,
  clampFrameDelta,
  createFpsTracker,
  getReducedMotionPreference,
  shouldRunAnimationLoop,
  subscribeReducedMotion,
} from '../v6/motionRuntime';

function createMemoryStorage(): StorageLike & { dump: () => Record<string, string> } {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    dump: () => Object.fromEntries(store.entries()),
  };
}

describe('v6.0 Pinned Favorites & Recent Tools Persistence (localStorage)', () => {
  it('toggles pinned favorites cleanly without duplicates and keeps newest pin first', () => {
    let pins: ToolSlug[] = [];
    pins = togglePinnedFavorite(pins, 'sql-studio');
    expect(pins).toEqual(['sql-studio']);

    pins = togglePinnedFavorite(pins, 'cidr-subnet-viz');
    expect(pins).toEqual(['cidr-subnet-viz', 'sql-studio']);

    // Re-toggling unpins cleanly
    pins = togglePinnedFavorite(pins, 'sql-studio');
    expect(pins).toEqual(['cidr-subnet-viz']);
  });

  it('persists and reloads pinned favorites while stripping invalid slugs and duplicates', () => {
    const storage = createMemoryStorage();
    savePinnedFavorites(['vietqr-pro', 'prompt-guard-lint', 'vietqr-pro'], storage);
    expect(loadPinnedFavorites(storage)).toEqual(['vietqr-pro', 'prompt-guard-lint']);

    // Inject corrupted/unknown slugs directly into storage
    storage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(['invalid-slug', 'gpu-vram-finops', 42, 'gpu-vram-finops', 'cron-quartz-sim']),
    );
    expect(loadPinnedFavorites(storage)).toEqual(['gpu-vram-finops', 'cron-quartz-sim']);
  });

  it('recovers gracefully from malformed JSON or throwing storage for favorites and recents', () => {
    const storage = createMemoryStorage();
    storage.setItem(FAVORITES_STORAGE_KEY, '{not-valid-json');
    storage.setItem(RECENTS_STORAGE_KEY, 'null');
    expect(loadPinnedFavorites(storage)).toEqual([]);
    expect(loadRecentTools(storage)).toEqual([]);

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(loadPinnedFavorites(throwingStorage)).toEqual([]);
    expect(loadRecentTools(throwingStorage)).toEqual([]);
    expect(() => savePinnedFavorites(['sql-studio'], throwingStorage)).not.toThrow();
    expect(() => saveRecentTools(['sql-studio'], throwingStorage)).not.toThrow();
  });

  it('tracks at most 5 most recently opened tools and promotes re-opened tools to front', () => {
    const sequence: ToolSlug[] = [
      'vietqr-pro',
      'gross-net-vn',
      'sql-studio',
      'cidr-subnet-viz',
      'cron-quartz-sim',
      'docker-compose-lint',
    ];

    let recents: ToolSlug[] = [];
    for (const slug of sequence) {
      recents = recordRecentTool(recents, slug);
    }

    expect(MAX_RECENT_TOOLS).toBe(5);
    expect(recents).toHaveLength(5);
    expect(recents).toEqual([
      'docker-compose-lint',
      'cron-quartz-sim',
      'cidr-subnet-viz',
      'sql-studio',
      'gross-net-vn',
    ]);

    // Re-opening an existing recent moves it to slot 0 without changing count
    recents = recordRecentTool(recents, 'sql-studio');
    expect(recents[0]).toBe('sql-studio');
    expect(recents).toHaveLength(5);

    const storage = createMemoryStorage();
    saveRecentTools(recents, storage);
    expect(loadRecentTools(storage)).toEqual(recents);
  });

  it('validates all 30 registered slugs and guards single-key L shortcut against editable inputs', () => {
    expect(TOOLS_META.every((tool) => isValidToolSlug(tool.slug))).toBe(true);
    expect(isValidToolSlug('non-existent-tool')).toBe(false);

    expect(isEditableElementLike({ tagName: 'INPUT' })).toBe(true);
    expect(isEditableElementLike({ tagName: 'textarea' })).toBe(true);
    expect(isEditableElementLike({ tagName: 'SELECT' })).toBe(true);
    expect(isEditableElementLike({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableElementLike({ tagName: 'DIV', isContentEditable: false })).toBe(false);

    expect(shouldTriggerSingleKeyShortcut({ tagName: 'BODY' }, {})).toBe(true);
    expect(shouldTriggerSingleKeyShortcut({ tagName: 'INPUT' }, {})).toBe(false);
    expect(shouldTriggerSingleKeyShortcut({ tagName: 'BODY' }, { ctrlKey: true })).toBe(false);
    expect(shouldTriggerSingleKeyShortcut({ tagName: 'BODY' }, { metaKey: true })).toBe(false);
    expect(shouldTriggerSingleKeyShortcut({ tagName: 'BODY' }, { altKey: true })).toBe(false);
  });
});

describe('v6.0 Upgraded Ctrl+K Command Palette — Fuzzy Search, Category/Tag Filter & Keyboard Nav', () => {
  const allToolEntriesEn = TOOLS_META.map((tool) => buildToolPaletteEntry(tool, 'en'));
  const allToolEntriesVi = TOOLS_META.map((tool) => buildToolPaletteEntry(tool, 'vi'));

  it('splits all 37 tools accurately into 21 ENGINEERING + 16 BUSINESS via category filters', () => {
    const all = filterAndRankPaletteEntries(allToolEntriesEn, '', 'all');
    const eng = filterAndRankPaletteEntries(allToolEntriesEn, '', 'engineering');
    const biz = filterAndRankPaletteEntries(allToolEntriesEn, '', 'business');

    expect(all).toHaveLength(37);
    expect(eng).toHaveLength(21);
    expect(biz).toHaveLength(16);
  });

  it('supports inline @eng, @biz, @pin and #tag / tag: filters cleanly', () => {
    expect(parsePaletteQuery('@eng #owasp')).toEqual({
      inlineCategory: 'engineering',
      terms: ['owasp'],
    });
    expect(parsePaletteQuery('@biz tag:2026')).toEqual({
      inlineCategory: 'business',
      terms: ['2026'],
    });

    const engOwasp = filterAndRankPaletteEntries(allToolEntriesEn, '@eng #owasp', 'all');
    expect(engOwasp.length).toBeGreaterThanOrEqual(3);
    expect(engOwasp.every((r) => r.entry.category === 'engineering')).toBe(true);
    expect(engOwasp.map((r) => r.entry.slug)).toContain('csp-cors-builder');
    expect(engOwasp.map((r) => r.entry.slug)).toContain('prompt-guard-lint');

    const biz2026 = filterAndRankPaletteEntries(allToolEntriesVi, '@biz #2026', 'all');
    expect(biz2026.length).toBeGreaterThanOrEqual(3);
    expect(biz2026.every((r) => r.entry.category === 'business')).toBe(true);
    expect(biz2026.map((r) => r.entry.slug)).toContain('vn-bhxh-si-2026');
  });

  it('ranks exact, prefix, multi-word, and subsequence fuzzy matches deterministically', () => {
    expect(fuzzyScoreText('cidr', 'cidr')).toBe(1000);
    expect(fuzzyScoreText('cidr', 'cidr-subnet-viz')).toBeGreaterThan(
      fuzzyScoreText('cidr', 'vpc-cidr-audit'),
    );
    expect(fuzzyScoreText('cqs', 'cron-quartz-sim')).toBeGreaterThan(0);
    expect(fuzzyScoreText('zzz999', 'cron-quartz-sim')).toBe(0);

    // Subsequence fuzzy match finds cron-quartz-sim
    const fuzzyCron = filterAndRankPaletteEntries(allToolEntriesEn, 'cqs', 'all');
    expect(fuzzyCron.map((r) => r.entry.slug)).toContain('cron-quartz-sim');

    // Vietnamese diacritic-insensitive query finds Gross-Net
    const viLuong = filterAndRankPaletteEntries(allToolEntriesVi, 'luong thue', 'all');
    expect(viLuong.map((r) => r.entry.slug)).toContain('gross-net-vn');
  });

  it('prioritizes pinned favorites and recent tools at the top when browsing or tie-breaking', () => {
    const pinned: ToolSlug[] = ['equity-esop-model'];
    const recents: ToolSlug[] = ['graphql-schema-diff', 'cidr-subnet-viz'];

    const browse = filterAndRankPaletteEntries(allToolEntriesEn, '', 'all', pinned, recents);
    expect(browse[0].entry.slug).toBe('equity-esop-model');
    expect(browse[0].isPinned).toBe(true);
    expect(browse[1].entry.slug).toBe('graphql-schema-diff');
    expect(browse[1].isRecent).toBe(true);
    expect(browse[2].entry.slug).toBe('cidr-subnet-viz');

    const pinnedOnly = filterAndRankPaletteEntries(allToolEntriesEn, '', 'pinned', pinned, recents);
    expect(pinnedOnly).toHaveLength(1);
    expect(pinnedOnly[0].entry.slug).toBe('equity-esop-model');
  });

  it('ensures every curated quick tag matches at least 1 tool across the 30 engines', () => {
    for (const tag of PALETTE_QUICK_TAGS) {
      const matches = filterAndRankPaletteEntries(allToolEntriesEn, `#${tag}`, 'all');
      expect(matches.length, `Quick tag #${tag} matched 0 tools`).toBeGreaterThanOrEqual(1);
    }
  });

  it('wraps keyboard ArrowUp / ArrowDown / Home / End navigation cleanly across any result count', () => {
    expect(stepPaletteIndex(0, 'ArrowDown', 30)).toBe(1);
    expect(stepPaletteIndex(29, 'ArrowDown', 30)).toBe(0);
    expect(stepPaletteIndex(0, 'ArrowUp', 30)).toBe(29);
    expect(stepPaletteIndex(5, 'ArrowUp', 30)).toBe(4);
    expect(stepPaletteIndex(12, 'Home', 30)).toBe(0);
    expect(stepPaletteIndex(3, 'End', 30)).toBe(29);
    expect(stepPaletteIndex(0, 'ArrowDown', 0)).toBe(0);
  });
});

describe('v6.0 60 FPS Smoothness, rAF Visibility/Intersection Guard & Reduced-Motion Support', () => {
  it('clamps real delta time to MAX_DT_SECONDS (0.05s) preventing tab-switch animation jumps', () => {
    expect(MAX_DT_SECONDS).toBe(0.05);
    expect(clampFrameDelta(1000, null)).toBe(0);
    expect(clampFrameDelta(1000, 1000)).toBe(0);
    expect(clampFrameDelta(950, 1000)).toBe(0);
    // Normal 60fps frame (~16.67ms)
    expect(clampFrameDelta(1016.67, 1000)).toBeCloseTo(0.01667, 4);
    // Background tab resume after 4 seconds -> clamped strictly to 0.05s
    expect(clampFrameDelta(5000, 1000)).toBe(0.05);
  });

  it('pauses rAF loop whenever document.hidden, offscreen (!isIntersecting), or reduced-motion is true', () => {
    expect(
      shouldRunAnimationLoop({ documentHidden: false, isIntersecting: true, reducedMotion: false }),
    ).toBe(true);
    expect(
      shouldRunAnimationLoop({ documentHidden: true, isIntersecting: true, reducedMotion: false }),
    ).toBe(false);
    expect(
      shouldRunAnimationLoop({ documentHidden: false, isIntersecting: false, reducedMotion: false }),
    ).toBe(false);
    expect(
      shouldRunAnimationLoop({ documentHidden: false, isIntersecting: true, reducedMotion: true }),
    ).toBe(false);
  });

  it('throttles live FPS badge updates and resets cleanly after pause', () => {
    const tracker = createFpsTracker(500);
    expect(tracker.sample(0)).toBeNull();
    // Simulate 30 frames over 500ms -> 60 FPS
    let reported: number | null = null;
    for (let i = 1; i <= 30; i += 1) {
      const val = tracker.sample(i * (500 / 30));
      if (val !== null) reported = val;
    }
    expect(reported).toBe(60);

    tracker.reset();
    expect(tracker.sample(2000)).toBeNull();
  });

  it('reads and subscribes to prefers-reduced-motion media query (modern & legacy listeners)', () => {
    const ref: { fn: ((ev: { matches: boolean }) => void) | null } = { fn: null };
    let removed = false;

    const mockMatchMedia = (q: string) => {
      expect(q).toBe(REDUCED_MOTION_QUERY);
      return {
        matches: true,
        addEventListener: (_type: 'change', fn: (ev: { matches: boolean }) => void) => {
          ref.fn = fn;
        },
        removeEventListener: () => {
          removed = true;
        },
      };
    };

    expect(getReducedMotionPreference(mockMatchMedia)).toBe(true);

    const events: boolean[] = [];
    const unsubscribe = subscribeReducedMotion((v) => events.push(v), mockMatchMedia);
    ref.fn?.({ matches: false });
    ref.fn?.({ matches: true });
    unsubscribe();

    expect(events).toEqual([false, true]);
    expect(removed).toBe(true);

    // Legacy Safari addListener / removeListener fallback
    const legacyRef: { fn: ((ev: { matches: boolean }) => void) | null } = { fn: null };
    let legacyRemoved = false;
    const legacyMatchMedia = () => ({
      matches: false,
      addListener: (fn: (ev: { matches: boolean }) => void) => {
        legacyRef.fn = fn;
      },
      removeListener: () => {
        legacyRemoved = true;
      },
    });

    const legacyEvents: boolean[] = [];
    const unsubLegacy = subscribeReducedMotion((v) => legacyEvents.push(v), legacyMatchMedia);
    legacyRef.fn?.({ matches: true });
    unsubLegacy();

    expect(getReducedMotionPreference(legacyMatchMedia)).toBe(false);
    expect(legacyEvents).toEqual([true]);
    expect(legacyRemoved).toBe(true);
  });

  it('verifies CSS & component source hooks for visibilitychange, IntersectionObserver, reduced-motion, content-visibility & shimmer', () => {
    const rootDir = resolve(process.cwd());
    const benchSrc = readFileSync(
      join(rootDir, 'src', 'components', 'LiveArchWorkbenchHero.tsx'),
      'utf8',
    );
    const cssSrc = readFileSync(join(rootDir, 'src', 'index.css'), 'utf8');
    const appSrc = readFileSync(join(rootDir, 'src', 'App.tsx'), 'utf8');

    // Workbench rAF guards & live FPS badge
    expect(benchSrc).toContain('visibilitychange');
    expect(benchSrc).toContain('document.hidden');
    expect(benchSrc).toContain('IntersectionObserver');
    expect(benchSrc).toContain('clampFrameDelta(now, prevNow, 0.05)');
    expect(benchSrc).toContain('subscribeReducedMotion');
    expect(benchSrc).toContain('bench-fps-badge');

    // CSS 60fps & battery/a11y primitives
    expect(cssSrc).toContain('@media (prefers-reduced-motion: reduce)');
    expect(cssSrc).toContain('content-visibility: auto');
    expect(cssSrc).toContain('overscroll-behavior: contain');
    expect(cssSrc).toContain('cubic-bezier(0.22, 1, 0.36, 1)');
    expect(cssSrc).toContain('.skeleton-shimmer');

    // App shell wiring
    expect(appSrc).toContain('skeleton-shimmer');
    expect(appSrc).toContain('panel-enter');
    expect(appSrc).toContain('tool-card-cv');
    expect(appSrc).toContain('scroll-contain');
    expect(appSrc).toContain('IconStar');
  });
});
