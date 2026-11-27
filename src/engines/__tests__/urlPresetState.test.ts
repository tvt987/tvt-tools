import { describe, expect, it } from 'vitest';
import { TOOLS_META } from '../../i18n/toolsMeta';
import {
  buildShareableHash,
  buildShareableUrl,
  parseHashRoute,
  resolveApiDiffPresetAlias,
  resolveApiDiffTab,
  resolveFreelancePresetAlias,
  resolveOpenApiPresetAlias,
} from '../urlPresetState';

describe('Shareable URL State & Legacy Hash Route Compatibility', () => {
  it('parses all 12 canonical #/<slug> routes cleanly', () => {
    expect(TOOLS_META).toHaveLength(12);
    for (const tool of TOOLS_META) {
      const parsed = parseHashRoute(`#/${tool.slug}`);
      expect(parsed.slug).toBe(tool.slug);
      expect(parsed.isLegacyAlias).toBe(false);
      expect(parsed.params).toEqual({});
      expect(parsed.canonicalHash).toBe(`#/${tool.slug}`);
    }
  });

  it('accepts legacy #/tool/<slug> aliases cleanly and normalizes canonicalHash', () => {
    const legacy = parseHashRoute('#/tool/vietqr-pro');
    expect(legacy.slug).toBe('vietqr-pro');
    expect(legacy.isLegacyAlias).toBe(true);
    expect(legacy.canonicalHash).toBe('#/vietqr-pro');

    const trailing = parseHashRoute('#/tool/api-diff-lab/?tab=linter&preset=leaky-startup');
    expect(trailing.slug).toBe('api-diff-lab');
    expect(trailing.isLegacyAlias).toBe(true);
    expect(trailing.params).toEqual({ tab: 'linter', preset: 'leaky-startup' });
    expect(trailing.canonicalHash).toBe('#/api-diff-lab?preset=leaky-startup&tab=linter');
  });

  it('preserves query params on canonical routes such as #/freelance-b2b-calc?preset=us-dotnet', () => {
    const parsed = parseHashRoute('#/freelance-b2b-calc?preset=us-dotnet');
    expect(parsed.slug).toBe('freelance-b2b-calc');
    expect(parsed.isLegacyAlias).toBe(false);
    expect(parsed.params).toEqual({ preset: 'us-dotnet' });
    expect(parsed.canonicalHash).toBe('#/freelance-b2b-calc?preset=us-dotnet');
  });

  it('returns hub route safely for empty, root, or unknown slugs', () => {
    expect(parseHashRoute('')).toEqual({ slug: null, params: {}, isLegacyAlias: false, canonicalHash: '#/' });
    expect(parseHashRoute('#/')).toEqual({ slug: null, params: {}, isLegacyAlias: false, canonicalHash: '#/' });
    expect(parseHashRoute('#/does-not-exist')).toEqual({
      slug: null,
      params: {},
      isLegacyAlias: false,
      canonicalHash: '#/',
    });
    expect(parseHashRoute('#/tool/does-not-exist')).toEqual({
      slug: null,
      params: {},
      isLegacyAlias: false,
      canonicalHash: '#/',
    });
  });

  it('builds deterministic canonical hashes & full shareable URLs stripping prior hash fragments', () => {
    expect(buildShareableHash('api-diff-lab', { tab: 'linter', preset: 'hardened-dotnet10', empty: '' })).toBe(
      '#/api-diff-lab?preset=hardened-dotnet10&tab=linter',
    );
    expect(buildShareableHash(null)).toBe('#/');
    expect(
      buildShareableUrl(
        'https://tvt987.github.io/tvt-tools/#/tool/api-diff-lab?old=1',
        'api-diff-lab',
        { tab: 'linter' },
      ),
    ).toBe('https://tvt987.github.io/tvt-tools/#/api-diff-lab?tab=linter');
  });

  it('resolves preset and tab aliases for Freelance B2B and API Diff / OpenAPI Linter engines', () => {
    expect(resolveFreelancePresetAlias('us-dotnet')).toBe('us-senior-dotnet');
    expect(resolveFreelancePresetAlias('eu-ai')).toBe('eu-ai-architect');
    expect(resolveFreelancePresetAlias('vn-agency')).toBe('vn-agency-retainer');
    expect(resolveFreelancePresetAlias('unknown')).toBeNull();

    expect(resolveApiDiffTab('linter')).toBe('linter');
    expect(resolveApiDiffTab('audit')).toBe('linter');
    expect(resolveApiDiffTab('sla')).toBe('latency');
    expect(resolveApiDiffTab('diff')).toBe('diff');
    expect(resolveApiDiffTab('nope')).toBeNull();

    expect(resolveOpenApiPresetAlias('leaky-startup')).toBe('leaky-startup-owasp');
    expect(resolveOpenApiPresetAlias('dotnet10')).toBe('hardened-dotnet10');
    expect(resolveOpenApiPresetAlias('stripe')).toBe('stripe-multi-tenant-webhook');
    expect(resolveApiDiffPresetAlias('fhir')).toBe('graphql-fhir-nested');
  });
});
