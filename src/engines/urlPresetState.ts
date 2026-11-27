import { getToolBySlug, type ToolSlug } from '../i18n/toolsMeta';

export interface ParsedHashRoute {
  slug: ToolSlug | null;
  params: Record<string, string>;
  isLegacyAlias: boolean;
  canonicalHash: string;
}

export type ApiLabTabId = 'diff' | 'latency' | 'linter';

const FREELANCE_PRESET_ALIASES: Record<string, string> = {
  'us-dotnet': 'us-senior-dotnet',
  'us-senior': 'us-senior-dotnet',
  'us-senior-dotnet': 'us-senior-dotnet',
  'eu-ai': 'eu-ai-architect',
  'eu-architect': 'eu-ai-architect',
  'eu-ai-architect': 'eu-ai-architect',
  'vn-agency': 'vn-agency-retainer',
  'agency': 'vn-agency-retainer',
  'vn-agency-retainer': 'vn-agency-retainer',
};

const API_TAB_ALIASES: Record<string, ApiLabTabId> = {
  diff: 'diff',
  json: 'diff',
  contract: 'diff',
  latency: 'latency',
  sla: 'latency',
  waterfall: 'latency',
  linter: 'linter',
  audit: 'linter',
  security: 'linter',
  openapi: 'linter',
  owasp: 'linter',
};

const OPENAPI_PRESET_ALIASES: Record<string, string> = {
  'hardened-dotnet10': 'hardened-dotnet10',
  'dotnet10': 'hardened-dotnet10',
  'hardened': 'hardened-dotnet10',
  'leaky-startup-owasp': 'leaky-startup-owasp',
  'leaky-startup': 'leaky-startup-owasp',
  'leaky': 'leaky-startup-owasp',
  'owasp': 'leaky-startup-owasp',
  'stripe-multi-tenant-webhook': 'stripe-multi-tenant-webhook',
  'stripe-webhook': 'stripe-multi-tenant-webhook',
  'stripe': 'stripe-multi-tenant-webhook',
};

const DIFF_PRESET_ALIASES: Record<string, string> = {
  'stripe-webhook-breaking': 'stripe-webhook-breaking',
  'stripe-breaking': 'stripe-webhook-breaking',
  'rest-order-additive': 'rest-order-additive',
  'rest-additive': 'rest-order-additive',
  'graphql-fhir-nested': 'graphql-fhir-nested',
  'fhir': 'graphql-fhir-nested',
};

/**
 * Cleanly parses hash routes supporting:
 * - Canonical: #/<slug> and #/<slug>?preset=...&tab=...
 * - Legacy aliases: #/tool/<slug> and #/tool/<slug>?preset=...
 * Returns normalized slug, parsed query params, and canonical hash.
 */
export function parseHashRoute(hashInput?: string): ParsedHashRoute {
  const rawHash =
    hashInput !== undefined
      ? hashInput
      : typeof window !== 'undefined'
        ? window.location.hash
        : '';

  const withoutHash = rawHash.replace(/^#/, '').trim();
  if (!withoutHash || withoutHash === '/') {
    return { slug: null, params: {}, isLegacyAlias: false, canonicalHash: '#/' };
  }

  const qIdx = withoutHash.indexOf('?');
  const pathPart = (qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash).trim();
  const queryPart = qIdx >= 0 ? withoutHash.slice(qIdx + 1) : '';

  const segments = pathPart
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  let candidateSlug = '';
  let isLegacyAlias = false;

  if (segments.length === 1) {
    candidateSlug = segments[0].toLowerCase();
  } else if (
    segments.length >= 2 &&
    (segments[0].toLowerCase() === 'tool' || segments[0].toLowerCase() === 'tools')
  ) {
    candidateSlug = segments[1].toLowerCase();
    isLegacyAlias = true;
  }

  const matchedTool = candidateSlug ? getToolBySlug(candidateSlug) : undefined;
  if (!matchedTool) {
    return { slug: null, params: {}, isLegacyAlias: false, canonicalHash: '#/' };
  }

  const params: Record<string, string> = {};
  if (queryPart) {
    try {
      const search = new URLSearchParams(queryPart);
      search.forEach((value, key) => {
        const cleanKey = key.trim();
        const cleanVal = value.trim();
        if (cleanKey && cleanVal) {
          params[cleanKey] = cleanVal;
        }
      });
    } catch {
      // Ignore malformed query string safely
    }
  }

  return {
    slug: matchedTool.slug,
    params,
    isLegacyAlias,
    canonicalHash: buildShareableHash(matchedTool.slug, params),
  };
}

export function buildShareableHash(
  slug: ToolSlug | null,
  params?: Record<string, string | undefined | null>,
): string {
  if (!slug) return '#/';
  if (!params) return `#/${slug}`;

  const search = new URLSearchParams();
  for (const key of Object.keys(params).sort()) {
    const val = params[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      search.set(key, val.trim());
    }
  }
  const qs = search.toString();
  return qs ? `#/${slug}?${qs}` : `#/${slug}`;
}

export function buildShareableUrl(
  baseHref: string,
  slug: ToolSlug | null,
  params?: Record<string, string | undefined | null>,
): string {
  const cleanBase = baseHref.split('#')[0];
  return `${cleanBase}${buildShareableHash(slug, params)}`;
}

export function resolveFreelancePresetAlias(presetKey?: string): string | null {
  if (!presetKey) return null;
  const normalized = presetKey.trim().toLowerCase();
  return FREELANCE_PRESET_ALIASES[normalized] ?? null;
}

export function resolveApiDiffTab(tabKey?: string): ApiLabTabId | null {
  if (!tabKey) return null;
  const normalized = tabKey.trim().toLowerCase();
  return API_TAB_ALIASES[normalized] ?? null;
}

export function resolveOpenApiPresetAlias(presetKey?: string): string | null {
  if (!presetKey) return null;
  const normalized = presetKey.trim().toLowerCase();
  return OPENAPI_PRESET_ALIASES[normalized] ?? null;
}

export function resolveApiDiffPresetAlias(presetKey?: string): string | null {
  if (!presetKey) return null;
  const normalized = presetKey.trim().toLowerCase();
  return DIFF_PRESET_ALIASES[normalized] ?? null;
}
