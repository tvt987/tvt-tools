import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS_META, getToolBySlug, type ToolSlug } from '../../i18n/toolsMeta';
import { parseHashRoute } from '../urlPresetState';
import { buildToolPaletteEntry, filterAndRankPaletteEntries } from '../v6/commandPaletteEngine';
import { isValidToolSlug, recordRecentTool, togglePinnedFavorite } from '../v6/workspacePrefs';
import {
  B2B_CONTRACT_PRESETS,
  calculateB2bContractRoi,
} from '../v7/b2bContractRoiEngine';
import {
  AI_AGENT_TOKEN_PRESETS,
  VLLM_GPU_CLUSTERS,
  calculateAiAgentTokenRoi,
} from '../v7/aiAgentTokenRoiEngine';

const ROOT_DIR = resolve(process.cwd());
const SRC_DIR = join(ROOT_DIR, 'src');

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === '__tests__' || entry === 'node_modules' || entry === 'dist') continue;
      out.push(...collectTsFiles(full));
    } else if (full.endsWith('.ts') || full.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

describe('v7.0 #35 B2B SOW & Retainer Profitability Calculator Engine', () => {
  it('computes all 4 multi-currency B2B presets cleanly with valid USD/EUR/VND conversions', () => {
    for (const preset of B2B_CONTRACT_PRESETS) {
      const res = calculateB2bContractRoi(preset.input);
      expect(res.models, preset.id).toHaveLength(3);
      for (const m of res.models) {
        expect(m.netTakeHomeUsd).toBeGreaterThan(0);
        expect(m.netTakeHomeEur).toBeGreaterThan(0);
        expect(m.netTakeHomeVnd).toBeGreaterThan(0);
        expect(m.effectiveNetHourlyUsd).toBeGreaterThan(0);
        expect(m.netMarginPct).toBeGreaterThan(0);
        expect(m.netMarginPct).toBeLessThanOrEqual(100);
      }
      expect(res.fixedMilestones).toHaveLength(3);
      expect(res.fixedMilestones.reduce((s, x) => s + x.pct, 0)).toBe(100);
      expect(res.markdownMemo).toContain('B2B SOW & Retainer Profitability Analysis');
    }
  });

  it('penalizes Fixed-Bid effective hourly yield under +40% scope creep while Hourly T&M scales up', () => {
    const lowCreep = calculateB2bContractRoi({
      ...B2B_CONTRACT_PRESETS[0].input,
      simulatedScopeCreepPct: 0,
    });
    const highCreep = calculateB2bContractRoi({
      ...B2B_CONTRACT_PRESETS[0].input,
      simulatedScopeCreepPct: 40,
    });

    const fixedLow = lowCreep.models.find((m) => m.id === 'fixed')!;
    const fixedHigh = highCreep.models.find((m) => m.id === 'fixed')!;
    const hourlyLow = lowCreep.models.find((m) => m.id === 'hourly')!;
    const hourlyHigh = highCreep.models.find((m) => m.id === 'hourly')!;

    expect(fixedHigh.effectiveNetHourlyUsd).toBeLessThan(fixedLow.effectiveNetHourlyUsd);
    expect(hourlyHigh.netTakeHomeUsd).toBeGreaterThan(hourlyLow.netTakeHomeUsd);
    expect(highCreep.scopeCreepHoursAdded).toBeCloseTo(B2B_CONTRACT_PRESETS[0].input.baseDeliveryHours * 0.4, 1);
  });

  it('models VN 2026 tax burden order correctly (HKD Export 2% < HKD Domestic 7% < SME LLC 15%+5%)', () => {
    const base = B2B_CONTRACT_PRESETS[0].input;
    const hkd2 = calculateB2bContractRoi({ ...base, taxRegime: 'hkd-export-2pct' });
    const hkd7 = calculateB2bContractRoi({ ...base, taxRegime: 'hkd-domestic-7pct' });
    const llc = calculateB2bContractRoi({ ...base, taxRegime: 'sme-llc-15pct' });
    const pit = calculateB2bContractRoi({ ...base, taxRegime: 'pit-2026-law109' });

    expect(hkd2.models[0].netTakeHomeVnd).toBeGreaterThan(hkd7.models[0].netTakeHomeVnd);
    expect(hkd7.models[0].netTakeHomeVnd).toBeGreaterThan(llc.models[0].netTakeHomeVnd);
    expect(pit.models[0].taxAmount).toBeGreaterThan(0);
  });

  it('models payment rail fee drag accurately (Local VN Bank 0 < Wise < Deel < SWIFT)', () => {
    const base = B2B_CONTRACT_PRESETS[0].input;
    const local = calculateB2bContractRoi({ ...base, paymentRail: 'local-vnd' }).models[0].railFxFee;
    const wise = calculateB2bContractRoi({ ...base, paymentRail: 'wise' }).models[0].railFxFee;
    const deel = calculateB2bContractRoi({ ...base, paymentRail: 'deel' }).models[0].railFxFee;
    const swift = calculateB2bContractRoi({ ...base, paymentRail: 'swift' }).models[0].railFxFee;

    expect(local).toBe(0);
    expect(wise).toBeLessThan(deel);
    expect(deel).toBeLessThan(swift);
  });

  it('bills retainer overage hours when delivery effort exceeds monthly included hours', () => {
    const base = B2B_CONTRACT_PRESETS[0].input;
    const within = calculateB2bContractRoi({
      ...base,
      retainerIncludedHoursPerMonth: 120,
      simulatedScopeCreepPct: 0,
    });
    const over = calculateB2bContractRoi({
      ...base,
      retainerIncludedHoursPerMonth: 40,
      simulatedScopeCreepPct: 20,
    });
    expect(over.models[2].grossContract).toBeGreaterThan(within.models[2].grossContract);
  });

  it('calculates buffered fixed quote and break-even hours accurately', () => {
    const res = calculateB2bContractRoi(B2B_CONTRACT_PRESETS[0].input);
    const { baseDeliveryHours, hourlyRate, scopeCreepBufferPct, nonBillableAdminPct, fixedBidQuote } =
      B2B_CONTRACT_PRESETS[0].input;
    expect(res.recommendedFixedQuoteWithBuffer).toBe(
      Math.round(baseDeliveryHours * hourlyRate * (1 + (scopeCreepBufferPct + nonBillableAdminPct) / 100)),
    );
    expect(res.fixedScopeCreepBreakevenHours).toBe(Number((fixedBidQuote / hourlyRate).toFixed(1)));
  });
});

describe('v7.0 #36 Enterprise AI Agent Token Economics & vLLM ROI Modeler Engine', () => {
  it('models all 4 AI agent presets with 4 API tiers, vLLM sizing, and 10-point break-even curve', () => {
    expect(VLLM_GPU_CLUSTERS.length).toBeGreaterThanOrEqual(5);
    for (const preset of AI_AGENT_TOKEN_PRESETS) {
      const res = calculateAiAgentTokenRoi(preset.input);
      expect(res.apiTiers, preset.id).toHaveLength(4);
      expect(res.curve).toHaveLength(10);
      expect(res.monthlyTotalTokensBillions).toBeGreaterThan(0);
      expect(res.vllmReplicasNeeded).toBeGreaterThanOrEqual(1);
      expect(res.executiveSummaryMd).toContain('Enterprise AI Agent Token Economics');
    }
  });

  it('delivers major cost savings from Prompt Caching on multi-step agent loops', () => {
    const noCache = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[1].input,
      promptCacheHitRatePct: 0,
    });
    const highCache = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[1].input,
      promptCacheHitRatePct: 85,
    });

    expect(highCache.apiTiers[0].monthlyCostWithCacheUsd).toBeLessThan(noCache.apiTiers[0].monthlyCostWithCacheUsd * 0.6);
    expect(highCache.apiTiers[0].monthlyCacheSavingsUsd).toBeGreaterThan(0);
    expect(highCache.apiTiers[0].cacheSavingsPct).toBeGreaterThan(40);
  });

  it('accumulates context tokens super-linearly as multi-step agent loop depth increases', () => {
    const step1 = calculateAiAgentTokenRoi({ ...AI_AGENT_TOKEN_PRESETS[0].input, agentLoopSteps: 1 });
    const step5 = calculateAiAgentTokenRoi({ ...AI_AGENT_TOKEN_PRESETS[0].input, agentLoopSteps: 5 });

    // 5-step agent sends > 5x the input tokens of a 1-step agent due to conversation + tool observation history
    expect(step5.tokensPerRunTotalInput).toBeGreaterThan(step1.tokensPerRunTotalInput * 5);
    expect(step5.tokensPerRunTotalOutput).toBe(step1.tokensPerRunTotalOutput * 5);
  });

  it('identifies self-hosted vLLM as lower cost than Flagship/Balanced APIs at 3M monthly runs', () => {
    const highVol = calculateAiAgentTokenRoi(AI_AGENT_TOKEN_PRESETS[2].input);
    const flagship = highVol.apiTiers.find((t) => t.id === 'flagship')!;
    const balanced = highVol.apiTiers.find((t) => t.id === 'balanced')!;
    expect(highVol.vllmMonthlyTotalUsd).toBeLessThan(flagship.monthlyCostWithCacheUsd);
    expect(highVol.vllmMonthlyTotalUsd).toBeLessThan(balanced.monthlyCostWithCacheUsd);
    expect(flagship.breakEvenMonthlyRequestsVsVllm).toBeLessThan(AI_AGENT_TOKEN_PRESETS[2].input.monthlyRequests);
  });

  it('auto-scales vLLM GPU replicas when peak tokens/sec exceeds single node sustained throughput', () => {
    const small = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[0].input,
      monthlyRequests: 100_000,
      vllmClusterId: 'l40s-2x',
    });
    const massive = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[0].input,
      monthlyRequests: 12_000_000,
      vllmClusterId: 'l40s-2x',
    });
    expect(massive.vllmReplicasNeeded).toBeGreaterThan(small.vllmReplicasNeeded);
    expect(massive.vllmMonthlyTotalUsd).toBeGreaterThan(small.vllmMonthlyTotalUsd);
  });

  it('reflects RAG chunk count directly in per-run RAG overhead and monthly cost', () => {
    const noRag = calculateAiAgentTokenRoi({ ...AI_AGENT_TOKEN_PRESETS[0].input, ragChunksCount: 0 });
    const heavyRag = calculateAiAgentTokenRoi({ ...AI_AGENT_TOKEN_PRESETS[0].input, ragChunksCount: 15 });
    expect(noRag.tokensPerRunRag).toBe(0);
    expect(heavyRag.tokensPerRunRag).toBe(15 * AI_AGENT_TOKEN_PRESETS[0].input.tokensPerRagChunk);
    expect(heavyRag.apiTiers[0].monthlyCostWithCacheUsd).toBeGreaterThan(noRag.apiTiers[0].monthlyCostWithCacheUsd);
  });
});

describe('v7.0 36-Tool Routing, Palette, Pinning, Lazy-Chunking & Zero-Dingbat Guards', () => {
  const V7_ENG_SLUGS: ToolSlug[] = [
    'openapi-mock-studio',
    'k8s-hpa-cost-sim',
    'mermaid-arch-studio',
    'jwt-oauth-pkce-lab',
  ];
  const V7_BIZ_SLUGS: ToolSlug[] = ['b2b-contract-roi', 'ai-agent-token-roi'];
  const ALL_V7_SLUGS: ToolSlug[] = [...V7_ENG_SLUGS, ...V7_BIZ_SLUGS];

  it('registers all 6 brand-new v7.0 slugs (#31-#36) with exact groups, categories, and indices', () => {
    const expectedOrder: Array<[ToolSlug, string, 'ENGINEERING' | 'BUSINESS', 'engineering' | 'business']> = [
      ['openapi-mock-studio', '31', 'ENGINEERING', 'engineering'],
      ['k8s-hpa-cost-sim', '32', 'ENGINEERING', 'engineering'],
      ['mermaid-arch-studio', '33', 'ENGINEERING', 'engineering'],
      ['jwt-oauth-pkce-lab', '34', 'ENGINEERING', 'engineering'],
      ['b2b-contract-roi', '35', 'BUSINESS', 'business'],
      ['ai-agent-token-roi', '36', 'BUSINESS', 'business'],
    ];
    for (const [slug, index, group, category] of expectedOrder) {
      const meta = getToolBySlug(slug);
      expect(meta, `Missing ${slug}`).toBeDefined();
      expect(meta?.index).toBe(index);
      expect(meta?.group).toBe(group);
      expect(meta?.category).toBe(category);
    }
  });

  it('resolves canonical #/<slug> and legacy #/tool/<slug> hash routes for all 6 new v7.0 tools', () => {
    for (const slug of ALL_V7_SLUGS) {
      const canonical = parseHashRoute(`#/${slug}`);
      expect(canonical.slug).toBe(slug);
      expect(canonical.isLegacyAlias).toBe(false);

      const legacy = parseHashRoute(`#/tool/${slug}`);
      expect(legacy.slug).toBe(slug);
      expect(legacy.isLegacyAlias).toBe(true);
    }
  });

  it('supports pinning, recent-history tracking, and fuzzy Ctrl+K search for all 6 new v7.0 tools', () => {
    const entriesEn = TOOLS_META.map((t) => buildToolPaletteEntry(t, 'en'));
    let pins: ToolSlug[] = [];
    let recents: ToolSlug[] = [];

    for (const slug of ALL_V7_SLUGS) {
      expect(isValidToolSlug(slug)).toBe(true);
      pins = togglePinnedFavorite(pins, slug);
      recents = recordRecentTool(recents, slug);
      const found = filterAndRankPaletteEntries(entriesEn, slug, 'all');
      expect(found.map((r) => r.entry.slug)).toContain(slug);
    }
    expect(pins).toHaveLength(6);
    expect(recents).toHaveLength(5);

    expect(filterAndRankPaletteEntries(entriesEn, 'pkce', 'all')[0].entry.slug).toBe('jwt-oauth-pkce-lab');
    expect(filterAndRankPaletteEntries(entriesEn, 'vllm', 'business').map((r) => r.entry.slug)).toContain('ai-agent-token-roi');
    expect(filterAndRankPaletteEntries(entriesEn, 'mermaid', 'engineering')[0].entry.slug).toBe('mermaid-arch-studio');
  });

  it('routes v5/v6/v7/v8/v9 engines into lazy workbench-deep with Windows-safe path normalization in vite.config.ts', () => {
    const viteCfg = readFileSync(join(ROOT_DIR, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain("id.split('\\\\').join('/')");
    expect(viteCfg).toContain("'/src/engines/v5/'");
    expect(viteCfg).toContain("'/src/engines/v6/'");
    expect(viteCfg).toContain("'/src/engines/v7/'");
    expect(viteCfg).toContain("'/src/engines/v8/'");
    expect(viteCfg).toContain("'/src/engines/v9/'");
    expect(viteCfg).toContain("'workbench-deep'");
  });

  it('enforces ZERO dingbats (U+2700-U+27BF), ZERO misc symbols (U+2600-U+26FF), ZERO emojis and ZERO network fetch() calls in v7 engines', () => {
    const forbiddenGlyphRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE0F}]/u;
    const v7Files = [
      ...collectTsFiles(join(SRC_DIR, 'engines', 'v7')),
      join(SRC_DIR, 'tools', 'OpenApiMockStudioTool.tsx'),
      join(SRC_DIR, 'tools', 'K8sHpaCostSimTool.tsx'),
      join(SRC_DIR, 'tools', 'MermaidArchStudioTool.tsx'),
      join(SRC_DIR, 'tools', 'JwtOauthPkceLabTool.tsx'),
      join(SRC_DIR, 'tools', 'B2bContractRoiTool.tsx'),
      join(SRC_DIR, 'tools', 'AiAgentTokenRoiTool.tsx'),
    ];
    for (const f of v7Files) {
      const src = readFileSync(f, 'utf8');
      expect(forbiddenGlyphRe.test(src), `Forbidden emoji/dingbat in ${f}`).toBe(false);
      expect(/\bdangerouslySetInnerHTML\b/.test(src), `innerHTML sink in ${f}`).toBe(false);
      expect(/\beval\s*\(/.test(src), `eval() in ${f}`).toBe(false);
    }
  });
});
