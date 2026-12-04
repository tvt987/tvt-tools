import type { ToolCategory, ToolMeta, ToolSlug } from '../../i18n/toolsMeta';

export type PaletteCategoryFilter = 'all' | ToolCategory | 'pinned';

export interface PaletteEntry {
  id: string;
  label: string;
  hint: string;
  group: string;
  category?: ToolCategory;
  slug?: ToolSlug;
  index?: string;
  badges: readonly string[];
  keywords: readonly string[];
  searchFields: readonly string[];
}

export interface ScoredPaletteEntry<T extends PaletteEntry = PaletteEntry> {
  entry: T;
  score: number;
  isPinned: boolean;
  isRecent: boolean;
}

export const PALETTE_QUICK_TAGS = [
  'OWASP',
  '2026',
  'SQL',
  'K8s',
  'AI',
  'FinOps',
  'Crypto',
  'FX',
] as const;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Deterministic subsequence + prefix + word-boundary fuzzy score.
 * Returns 0 when no match; higher scores indicate stronger match precision.
 */
export function fuzzyScoreText(rawQuery: string, rawCandidate: string): number {
  const query = normalizeText(rawQuery);
  const candidate = normalizeText(rawCandidate);
  if (!query || !candidate) return 0;

  if (candidate === query) return 1000;
  if (candidate.startsWith(query)) return 760 - Math.min(120, candidate.length - query.length);

  const exactIdx = candidate.indexOf(query);
  if (exactIdx !== -1) {
    const prevChar = exactIdx > 0 ? candidate[exactIdx - 1] : ' ';
    const atBoundary = prevChar === ' ' || prevChar === '-' || prevChar === '/' || prevChar === '_';
    return (atBoundary ? 620 : 520) - Math.min(120, exactIdx * 2);
  }

  // Ordered subsequence fuzzy match (e.g., "cqr" -> "cron-quartz-sim")
  let qi = 0;
  let score = 0;
  let consecutive = 0;
  let firstMatchIdx = -1;

  for (let ci = 0; ci < candidate.length && qi < query.length; ci += 1) {
    if (candidate[ci] === query[qi]) {
      if (firstMatchIdx === -1) firstMatchIdx = ci;
      consecutive += 1;
      const prev = ci > 0 ? candidate[ci - 1] : ' ';
      const boundary = ci === 0 || prev === ' ' || prev === '-' || prev === '/' || prev === '_';
      score += 18 + consecutive * 9 + (boundary ? 14 : 0);
      qi += 1;
    } else {
      consecutive = 0;
    }
  }

  if (qi < query.length) return 0;
  return Math.max(10, score - Math.min(80, firstMatchIdx));
}

export function buildToolPaletteEntry(
  tool: ToolMeta,
  lang: 'vi' | 'en',
): PaletteEntry {
  const groupLabel =
    tool.category === 'business'
      ? lang === 'vi'
        ? 'Kinh doanh & Tài chính'
        : 'Business & Finance'
      : lang === 'vi'
        ? 'Kỹ thuật & Lập trình'
        : 'Engineering & Dev';

  return {
    id: `tool-${tool.slug}`,
    label: `${tool.index} · ${lang === 'vi' ? tool.nameVi : tool.nameEn}`,
    hint: lang === 'vi' ? tool.shortVi : tool.shortEn,
    group: groupLabel,
    category: tool.category,
    slug: tool.slug,
    index: tool.index,
    badges: tool.badges,
    keywords: tool.keywords,
    searchFields: [
      tool.slug,
      tool.index,
      tool.group,
      tool.category,
      tool.nameVi,
      tool.nameEn,
      tool.shortVi,
      tool.shortEn,
      ...tool.badges,
      ...tool.keywords,
    ],
  };
}

interface ParsedPaletteQuery {
  inlineCategory: PaletteCategoryFilter | null;
  terms: string[];
}

export function parsePaletteQuery(rawQuery: string): ParsedPaletteQuery {
  const parts = rawQuery
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let inlineCategory: PaletteCategoryFilter | null = null;
  const terms: string[] = [];

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === '@eng' || lower === 'cat:eng' || lower === 'cat:engineering') {
      inlineCategory = 'engineering';
      continue;
    }
    if (lower === '@biz' || lower === 'cat:biz' || lower === 'cat:business') {
      inlineCategory = 'business';
      continue;
    }
    if (lower === '@pin' || lower === '@fav' || lower === 'cat:pinned') {
      inlineCategory = 'pinned';
      continue;
    }
    if (lower.startsWith('#') && lower.length > 1) {
      terms.push(lower.slice(1));
      continue;
    }
    if (lower.startsWith('tag:') && lower.length > 4) {
      terms.push(lower.slice(4));
      continue;
    }
    terms.push(part);
  }

  return { inlineCategory, terms };
}

export function filterAndRankPaletteEntries<T extends PaletteEntry>(
  entries: readonly T[],
  rawQuery: string,
  categoryFilter: PaletteCategoryFilter,
  pinnedSlugs: readonly ToolSlug[] = [],
  recentSlugs: readonly ToolSlug[] = [],
): ScoredPaletteEntry<T>[] {
  const pinnedSet = new Set<ToolSlug>(pinnedSlugs);
  const recentRank = new Map<ToolSlug, number>(
    recentSlugs.map((slug, idx) => [slug, recentSlugs.length - idx]),
  );

  const { inlineCategory, terms } = parsePaletteQuery(rawQuery);
  const effectiveCategory = inlineCategory ?? categoryFilter;
  const fullTermQuery = terms.join(' ');

  const results: ScoredPaletteEntry<T>[] = [];

  for (const entry of entries) {
    const isPinned = Boolean(entry.slug && pinnedSet.has(entry.slug));
    const isRecent = Boolean(entry.slug && recentRank.has(entry.slug));

    if (effectiveCategory === 'pinned') {
      if (!isPinned) continue;
    } else if (effectiveCategory === 'engineering' || effectiveCategory === 'business') {
      if (entry.category !== effectiveCategory) continue;
    }

    let score = 0;

    if (terms.length === 0) {
      // Default browse order: Pinned first, then Recent, then tools in index order, then workspace commands
      score = (isPinned ? 400 : 0) + (isRecent ? 200 + (recentRank.get(entry.slug!) ?? 0) * 10 : 0);
      if (entry.slug) score += 50;
    } else {
      let allTermsMatched = true;
      let totalTermScore = 0;

      for (const term of terms) {
        let bestFieldScore = 0;
        for (const field of entry.searchFields) {
          const fs = fuzzyScoreText(term, field);
          if (fs > bestFieldScore) bestFieldScore = fs;
        }
        if (bestFieldScore === 0) {
          allTermsMatched = false;
          break;
        }
        totalTermScore += bestFieldScore;
      }

      if (!allTermsMatched) {
        // Fallback: try full query against combined slug + label
        const combinedScore = Math.max(
          fuzzyScoreText(fullTermQuery, entry.slug ?? ''),
          fuzzyScoreText(fullTermQuery, entry.label),
        );
        if (combinedScore === 0) continue;
        score = combinedScore;
      } else {
        score = totalTermScore;
      }

      if (isPinned) score += 45;
      if (isRecent) score += 20;
    }

    results.push({ entry, score, isPinned, isRecent });
  }

  return results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const idxA = a.entry.index ?? '99';
    const idxB = b.entry.index ?? '99';
    return idxA.localeCompare(idxB);
  });
}

export function stepPaletteIndex(
  current: number,
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
  total: number,
): number {
  if (total <= 0) return 0;
  const safeCurrent = Math.max(0, Math.min(total - 1, current));
  switch (key) {
    case 'ArrowDown':
      return (safeCurrent + 1) % total;
    case 'ArrowUp':
      return (safeCurrent - 1 + total) % total;
    case 'Home':
      return 0;
    case 'End':
      return total - 1;
  }
}
