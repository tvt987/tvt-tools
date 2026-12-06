import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS_META, getToolBySlug } from '../../i18n/toolsMeta';
import { parseHashRoute } from '../urlPresetState';
import { buildToolPaletteEntry, filterAndRankPaletteEntries } from '../v6/commandPaletteEngine';
import { isValidToolSlug, recordRecentTool, togglePinnedFavorite } from '../v6/workspacePrefs';
import {
  ChaosSloStressEngine,
  HDR_MAX_LATENCY_US,
  HDR_SLOT_COUNT,
  HdrLatencyHistogram,
  hdrIndexToHighestUs,
  hdrIndexToLowestUs,
  hdrValueToIndex,
} from '../v9/chaosSloStressEngine';
import {
  canonicalizePayloadJson,
  computePrngFingerprint,
  decodeAndVerifyReplayToken,
  encodeReplayToken,
  formatCanonicalNumber,
  normalizeReplayPayload,
} from '../v9/deterministicReplayCodec';
import {
  CHAOS_REPLAY_APP_ID,
  CHAOS_SLO_PRESETS,
  executeChaosLabPlan,
  exportChaosPostmortemMarkdown,
  generatePrometheusBurnRulesYaml,
  signChaosReplayState,
  verifyAndHydrateChaosReplayToken,
} from '../v9/chaosSloPresets';

const ROOT_DIR = resolve(process.cwd());
const SRC_DIR = join(ROOT_DIR, 'src');

function utf8ToB64UrlRaw(text: string): string {
  return Buffer.from(text, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

describe('v9.0 Tool #38 — Gil Tene Bitwise HDR Histogram & ChaosSloStressEngine', () => {
  it('maintains monotonic bitwise HDR bucket bounds (0..2559) with <= 0.78125% quantization error', () => {
    expect(HDR_SLOT_COUNT).toBe(2560);
    expect(hdrValueToIndex(-500)).toBe(0);
    expect(hdrValueToIndex(0)).toBe(0);
    expect(hdrValueToIndex(255)).toBe(255);
    expect(hdrValueToIndex(HDR_MAX_LATENCY_US + 999_999)).toBe(hdrValueToIndex(HDR_MAX_LATENCY_US));

    const testValues = [0, 1, 127, 255, 256, 511, 512, 8_000, 50_000, 250_000, 2_500_000, 60_000_000];
    for (const v of testValues) {
      const idx = hdrValueToIndex(v);
      const lo = hdrIndexToLowestUs(idx);
      const hi = hdrIndexToHighestUs(idx);
      expect(lo).toBeLessThanOrEqual(v);
      expect(hi).toBeGreaterThanOrEqual(v);
      if (v >= 256 && v < HDR_MAX_LATENCY_US) {
        const relSpan = (hi - lo) / v;
        expect(relSpan).toBeLessThanOrEqual(1 / 128 + 1e-6);
      }
    }
  });

  it('computes exact HDR percentiles (p50, p95, p99, p99.9) and rejects NaN/Infinity/negative inputs', () => {
    const hist = new HdrLatencyHistogram();
    expect(hist.recordUs(-1)).toBe(false);
    expect(hist.recordUs(Number.NaN)).toBe(false);
    expect(hist.recordUs(Number.POSITIVE_INFINITY)).toBe(false);
    expect(hist.recordUs(1_000, 0)).toBe(false);

    // Record 1,000 structured latency samples:
    // 500 at 5,000 us (1..500), 450 at 12,000 us (501..950),
    // 40 at 35,000 us (951..990), 8 at 90,000 us (991..998), 2 at 420,000 us (999..1000)
    expect(hist.recordUs(5_000, 500)).toBe(true);
    expect(hist.recordUs(12_000, 450)).toBe(true);
    expect(hist.recordUs(35_000, 40)).toBe(true);
    expect(hist.recordUs(90_000, 8)).toBe(true);
    expect(hist.recordUs(420_000, 2)).toBe(true);

    const snap = hist.snapshot();
    expect(snap.totalCount).toBe(1000n);
    expect(snap.minUs).toBe(5_000);
    expect(snap.maxUs).toBe(420_000);
    expect(snap.p50Us).toBeGreaterThanOrEqual(5_000);
    expect(snap.p50Us).toBeLessThanOrEqual(hdrIndexToHighestUs(hdrValueToIndex(5_000)));
    expect(snap.p95Us).toBeGreaterThanOrEqual(12_000);
    expect(snap.p95Us).toBeLessThanOrEqual(hdrIndexToHighestUs(hdrValueToIndex(12_000)));
    expect(snap.p99Us).toBeGreaterThanOrEqual(35_000);
    expect(snap.p99Us).toBeLessThanOrEqual(hdrIndexToHighestUs(hdrValueToIndex(35_000)));
    expect(hist.percentileUs(99.8)).toBe(hdrIndexToHighestUs(hdrValueToIndex(90_000)));
    expect(snap.p999Us).toBe(420_000);
  });

  it('enforces atomic uint64 overflow guard in recordUs and two-pass merge without partial mutation', () => {
    const a = new HdrLatencyHistogram();
    const b = new HdrLatencyHistogram();
    expect(a.recordUs(10_000, 1_000)).toBe(true);
    expect(b.recordUs(25_000, 500)).toBe(true);
    expect(a.merge(b)).toBe(true);
    expect(a.snapshot().totalCount).toBe(1_500n);

    // Self-merge doubles cleanly when below UINT64_MAX
    expect(a.merge(a)).toBe(true);
    expect(a.snapshot().totalCount).toBe(3_000n);

    // Force bucket near UINT64_MAX via internal typed array view to verify atomic overflow rejection
    const nearMax = new HdrLatencyHistogram();
    const countsView = (nearMax as unknown as { counts: BigUint64Array }).counts;
    const slot = hdrValueToIndex(10_000);
    countsView[slot] = 0xffff_ffff_ffff_fffen;
    (nearMax as unknown as { totalCount: bigint }).totalCount = 0xffff_ffff_ffff_fffen;

    // Adding 5 overflows uint64 -> rejected cleanly without mutating!
    expect(nearMax.recordUs(10_000, 5)).toBe(false);
    expect(countsView[slot]).toBe(0xffff_ffff_ffff_fffen);

    // Merging `a` (which has > 1 in `slot`) into `nearMax` returns false without mutating ANY bucket
    const otherSlot = hdrValueToIndex(25_000);
    expect(nearMax.merge(a)).toBe(false);
    expect(countsView[slot]).toBe(0xffff_ffff_ffff_fffen);
    expect(countsView[otherSlot]).toBe(0n);
  });

  it('triggers exact Google SRE Multi-Window Burn-Rate alerts (OK, TICKET_2X, PAGE_6X, CRITICAL_14.4X)', () => {
    // SLO = 99.9% -> errorBudget = 0.001 (1 bad request per 1,000 = 1.0x burn)
    const runWithBadCount = (bad: number) => {
      const eng = new ChaosSloStressEngine(42, {
        sloTarget: 0.999,
        latencyBudgetUs: 50_000,
        windowHours: 720,
      });
      for (let i = 0; i < 10_000 - bad; i++) eng.recordObservation(10_000, false);
      for (let i = 0; i < bad; i++) eng.recordObservation(120_000, true);
      return eng.getSnapshot();
    };

    // 10 / 10,000 = 0.001 -> 1.0x -> OK
    const sOk = runWithBadCount(10);
    expect(sOk.burnRate).toBe(1);
    expect(sOk.alertSeverity).toBe('OK');
    expect(sOk.errorBudgetRemainingPct).toBe(0);

    // 5 / 10,000 = 0.0005 -> 0.5x -> OK, 50% budget remaining
    const sHalf = runWithBadCount(5);
    expect(sHalf.burnRate).toBe(0.5);
    expect(sHalf.errorBudgetRemainingPct).toBe(50);
    expect(sHalf.alertSeverity).toBe('OK');

    // 20 / 10,000 = 0.002 -> 2.0x -> TICKET_2X
    const s2x = runWithBadCount(20);
    expect(s2x.burnRate).toBe(2);
    expect(s2x.alertSeverity).toBe('TICKET_2X');

    // 60 / 10,000 = 0.006 -> 6.0x -> PAGE_6X
    const s6x = runWithBadCount(60);
    expect(s6x.burnRate).toBe(6);
    expect(s6x.alertSeverity).toBe('PAGE_6X');

    // 144 / 10,000 = 0.0144 -> 14.4x -> CRITICAL_14.4X
    const s144x = runWithBadCount(144);
    expect(s144x.burnRate).toBe(14.4);
    expect(s144x.alertSeverity).toBe('CRITICAL_14.4X');
  });

  it('enforces monotonic integer-ms MTTR guard rejecting stale, negative, and NaN timestamps', () => {
    const eng = new ChaosSloStressEngine(0x20261206);
    expect(eng.markOutageStart(-100)).toBe(false);
    expect(eng.markOutageStart(Number.NaN)).toBe(false);
    expect(eng.markOutageRecovered(5_000)).toBe(0); // Not in outage yet

    expect(eng.markOutageStart(10_000)).toBe(true);
    expect(eng.markOutageStart(12_000)).toBe(false); // Already active

    // Stale timestamp (< outageStartMs) must return 0 and keep outage active!
    expect(eng.markOutageRecovered(9_500)).toBe(0);
    expect(eng.getSnapshot().outageActive).toBe(true);
    expect(eng.getSnapshot().resolvedIncidents).toBe(0);

    // Valid recovery at 55,000 ms -> 45,000 ms downtime
    expect(eng.markOutageRecovered(55_000)).toBe(45_000);
    expect(eng.getSnapshot().outageActive).toBe(false);
    expect(eng.getSnapshot().resolvedIncidents).toBe(1);
    expect(eng.getSnapshot().mttrMs).toBe(45_000);

    // Stale outage start (< lastTsMs 55,000) rejected
    expect(eng.markOutageStart(40_000)).toBe(false);
    // Second outage: 60,000 -> 75,000 (15,000 ms) => average MTTR = (45,000 + 15,000)/2 = 30,000 ms
    expect(eng.markOutageStart(60_000)).toBe(true);
    expect(eng.markOutageRecovered(75_000)).toBe(15_000);
    expect(eng.getSnapshot().resolvedIncidents).toBe(2);
    expect(eng.getSnapshot().totalDowntimeMs).toBe(60_000);
    expect(eng.getSnapshot().mttrMs).toBe(30_000);
  });
});

describe('v9.0 Deterministic Replay Codec (?replay= SHA-256, Tamper & __proto__ Defense)', () => {
  it('roundtrips canonical SHA-256 ?replay= tokens with deterministic key sorting and micro-float formatting', async () => {
    expect(formatCanonicalNumber(-0)).toBe('0');
    expect(formatCanonicalNumber(0.999)).toBe('0.999');
    expect(formatCanonicalNumber(12.3400001)).toBe('12.34');

    const bundleA = await encodeReplayToken({
      appId: CHAOS_REPLAY_APP_ID,
      seed: 0x1234abcd,
      stepCount: 25_000,
      params: { sloTarget: 0.999, packetLossRate: 0.04, networkPartitionActive: true },
      events: [{ frame: 584, action: 'outage.recover', value: 49_400 }],
    });
    const bundleB = await encodeReplayToken({
      appId: CHAOS_REPLAY_APP_ID,
      seed: 0x1234abcd,
      stepCount: 25_000,
      params: { networkPartitionActive: true, packetLossRate: 0.04, sloTarget: 0.999 },
      events: [{ frame: 584, action: 'outage.recover', value: 49_400 }],
    });

    expect(bundleA.token).toBe(bundleB.token);
    expect(bundleA.digestHex).toHaveLength(64);

    const decoded = await decodeAndVerifyReplayToken(bundleA.token);
    expect(decoded.valid).toBe(true);
    expect(decoded.reason).toBe('OK');
    expect(decoded.digestHex).toBe(bundleA.digestHex);
    expect(decoded.payload?.seed).toBe(0x1234abcd);
    expect(decoded.payload?.prngCheck).toBe(computePrngFingerprint(0x1234abcd));
  });

  it('detects 1-byte SHA-256 tampering and non-canonical wire envelopes immediately', async () => {
    const { token, canonicalJson, digestHex } = await encodeReplayToken({
      appId: CHAOS_REPLAY_APP_ID,
      seed: 777,
      stepCount: 10_000,
      params: { baseLatencyUs: 8_000 },
    });

    // Tamper payload value while keeping old signature -> SHA256_TAMPER_DETECTED
    const tamperedJson = canonicalJson.replace('"baseLatencyUs":8000', '"baseLatencyUs":9000');
    const forgedToken = utf8ToB64UrlRaw(`{"p":${tamperedJson},"s":"${digestHex}"}`);
    const forgedRes = await decodeAndVerifyReplayToken(forgedToken);
    expect(forgedRes.valid).toBe(false);
    expect(forgedRes.reason).toBe('SHA256_TAMPER_DETECTED');

    // Non-canonical whitespace envelope with valid digest -> NON_CANONICAL_WIRE_ENVELOPE
    const paddedWire = utf8ToB64UrlRaw(`{"p": ${canonicalJson}, "s": "${digestHex}"}`);
    const paddedRes = await decodeAndVerifyReplayToken(paddedWire);
    expect(paddedRes.valid).toBe(false);
    expect(paddedRes.reason).toBe('NON_CANONICAL_WIRE_ENVELOPE');

    // Corrupt last char of signature
    const lastCh = token[token.length - 2] === 'A' ? 'B' : 'A';
    const sigCorrupt = `${token.slice(0, -2)}${lastCh}${token.slice(-1)}`;
    const sigRes = await decodeAndVerifyReplayToken(sigCorrupt);
    expect(sigRes.valid).toBe(false);
  });

  it('blocks __proto__, constructor, and prototype pollution in both wire decode and payload normalization', async () => {
    const protoPayload =
      '{"p":{"appId":"tvt-tools-chaos-slo","events":[],"params":{"__proto__":{"polluted":1}},"prngCheck":"00000000","seed":1,"stepCount":100,"v":1},"s":"' +
      '0'.repeat(64) +
      '"}';
    const protoToken = utf8ToB64UrlRaw(protoPayload);
    const res = await decodeAndVerifyReplayToken(protoToken);
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('PROTOTYPE_POLLUTION_BLOCKED');
    expect(res.rejectedKeys).toContain('__proto__');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    expect(() =>
      normalizeReplayPayload({
        appId: CHAOS_REPLAY_APP_ID,
        seed: 1,
        stepCount: 100,
        params: { constructor: 1 },
      }),
    ).toThrow(/INVALID_PARAM_KEY_constructor/);

    // Verify canonicalized payload keeps null-prototype params safely
    const norm = normalizeReplayPayload({
      appId: CHAOS_REPLAY_APP_ID,
      seed: 99,
      stepCount: 500,
      params: { sloTarget: 0.999 },
    });
    expect(Object.getPrototypeOf(norm.params)).toBeNull();
    expect(canonicalizePayloadJson(norm)).toContain('"sloTarget":0.999');
  });

  it('preserves bit-identical ChaosLabState snapshots across sign -> URL verify & hydrate and rejects foreign appIds', async () => {
    for (const preset of CHAOS_SLO_PRESETS) {
      const before = executeChaosLabPlan(preset.state);
      const signed = await signChaosReplayState(preset.state);
      const hydrated = await verifyAndHydrateChaosReplayToken(
        `https://tvt987.github.io/tvt-tools/#/chaos-slo-lab?replay=${signed.token}`,
      );
      expect(hydrated.valid).toBe(true);
      expect(hydrated.state).not.toBeNull();
      const after = executeChaosLabPlan(hydrated.state!);
      expect(after.snapshot).toEqual(before.snapshot);

      const md = exportChaosPostmortemMarkdown(preset.state, before.snapshot, before.prngFingerprint, signed.token);
      expect(md).toContain('SRE Chaos & HDR-Histogram SLO Report');
      expect(md).toContain(`?replay=${signed.token}`);
    }

    const prom = generatePrometheusBurnRulesYaml(CHAOS_SLO_PRESETS[0].state.slo);
    expect(prom).toContain('SloBurnCritical14_4x');
    expect(prom).toContain('SloBurnPage6x');
    expect(prom).toContain('SloBurnTicket2x');

    // Foreign appId replay token must be rejected by ChaosSloLab hydrator
    const foreign = await encodeReplayToken({
      appId: 'helios-climate-grid',
      seed: 123,
      stepCount: 1000,
    });
    const foreignHydrate = await verifyAndHydrateChaosReplayToken(foreign.token);
    expect(foreignHydrate.valid).toBe(false);
    expect(foreignHydrate.reason).toBe('APP_ID_MISMATCH');
  });

  it('registers Pro Tool #38 (chaos-slo-lab) cleanly in 38-tool catalog (16 BUSINESS + 22 ENGINEERING) and UI polish checks', () => {
    expect(TOOLS_META.length).toBe(38);
    const meta = getToolBySlug('chaos-slo-lab');
    expect(meta).toBeDefined();
    expect(meta?.index).toBe('38');
    expect(meta?.group).toBe('ENGINEERING');
    expect(meta?.category).toBe('engineering');
    expect(meta!.navVi.length).toBeLessThanOrEqual(22);
    expect(meta!.navEn.length).toBeLessThanOrEqual(22);
    expect(isValidToolSlug('chaos-slo-lab')).toBe(true);

    expect(parseHashRoute('#/chaos-slo-lab?preset=redis-noisy-neighbor').slug).toBe('chaos-slo-lab');
    expect(parseHashRoute('#/tool/chaos-slo-lab').isLegacyAlias).toBe(true);
    expect(togglePinnedFavorite([], 'chaos-slo-lab')).toEqual(['chaos-slo-lab']);
    expect(recordRecentTool([], 'chaos-slo-lab')).toEqual(['chaos-slo-lab']);

    const entriesEn = TOOLS_META.map((item) => buildToolPaletteEntry(item, 'en'));
    const ranked = filterAndRankPaletteEntries(entriesEn, 'chaos hdr', 'engineering');
    expect(ranked[0]?.entry.slug).toBe('chaos-slo-lab');

    // Verify App.tsx search concurrency + unclipped 38-tool placeholder + Hero ERD SQL no break-all
    const appSrc = readFileSync(join(SRC_DIR, 'App.tsx'), 'utf8');
    expect(appSrc).toContain('useDeferredValue');
    expect(appSrc).toContain('Lọc 38 công cụ (sql, openapi, k8s...)');
    expect(appSrc).toContain('Filter 38 tools (sql, openapi, k8s...)');

    const heroSrc = readFileSync(join(SRC_DIR, 'components', 'LiveArchWorkbenchHero.tsx'), 'utf8');
    expect(heroSrc).toContain('v9.0 LIVE BENCH');
    expect(heroSrc).toContain('overflow-x-auto whitespace-pre');
    expect(heroSrc).not.toContain('break-all');
  });
});
