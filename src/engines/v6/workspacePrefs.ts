import { TOOLS_META, type ToolSlug } from '../../i18n/toolsMeta';

export const FAVORITES_STORAGE_KEY = 'tvt-tools-favorites-v6';
export const RECENTS_STORAGE_KEY = 'tvt-tools-recents-v6';
export const MAX_RECENT_TOOLS = 5;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VALID_SLUGS = new Set<string>(TOOLS_META.map((tool) => tool.slug));

export function isValidToolSlug(value: unknown): value is ToolSlug {
  return typeof value === 'string' && VALID_SLUGS.has(value);
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted storage environment
  }
  return null;
}

function sanitizeSlugList(raw: unknown, maxItems?: number): ToolSlug[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<ToolSlug>();
  const out: ToolSlug[] = [];
  for (const entry of raw) {
    if (isValidToolSlug(entry) && !seen.has(entry)) {
      seen.add(entry);
      out.push(entry);
      if (maxItems !== undefined && out.length >= maxItems) break;
    }
  }
  return out;
}

export function loadPinnedFavorites(storage: StorageLike | null = getDefaultStorage()): ToolSlug[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSlugList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function savePinnedFavorites(
  slugs: readonly ToolSlug[],
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(sanitizeSlugList(slugs)));
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function togglePinnedFavorite(
  current: readonly ToolSlug[],
  slug: ToolSlug,
): ToolSlug[] {
  if (!isValidToolSlug(slug)) return sanitizeSlugList(current);
  const clean = sanitizeSlugList(current);
  if (clean.includes(slug)) {
    return clean.filter((item) => item !== slug);
  }
  return [slug, ...clean];
}

export function loadRecentTools(storage: StorageLike | null = getDefaultStorage()): ToolSlug[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENTS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSlugList(JSON.parse(raw), MAX_RECENT_TOOLS);
  } catch {
    return [];
  }
}

export function saveRecentTools(
  slugs: readonly ToolSlug[],
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(
      RECENTS_STORAGE_KEY,
      JSON.stringify(sanitizeSlugList(slugs, MAX_RECENT_TOOLS)),
    );
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function recordRecentTool(
  current: readonly ToolSlug[],
  slug: ToolSlug,
  limit = MAX_RECENT_TOOLS,
): ToolSlug[] {
  const safeLimit = Math.max(1, limit);
  if (!isValidToolSlug(slug)) return sanitizeSlugList(current, safeLimit);
  const filtered = sanitizeSlugList(current).filter((item) => item !== slug);
  return [slug, ...filtered].slice(0, safeLimit);
}

export interface ShortcutTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
}

export function isEditableElementLike(target: ShortcutTargetLike | null | undefined): boolean {
  if (!target) return false;
  const tag = (target.tagName ?? '').toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    Boolean(target.isContentEditable)
  );
}

export function shouldTriggerSingleKeyShortcut(
  target: ShortcutTargetLike | null | undefined,
  modifiers: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
): boolean {
  if (modifiers.ctrlKey || modifiers.metaKey || modifiers.altKey) return false;
  return !isEditableElementLike(target);
}
