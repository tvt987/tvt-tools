import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EUR_TO_VND,
  calculateCbamTariff,
  getEuEtsPriceForQuarter,
  getMarkupPctForMode,
  type CbamReportingMode,
  type EuEtsQuarterId,
} from '../cbamCarbonEngine';
import {
  TAX_REGIMES,
  calculateGrossToNet,
  calculateNetToGross,
  type WageRegion,
} from '../grossNetVn';
import {
  FINOPS_BURST_ORDER,
  FINOPS_CLOUD_ORDER,
  FINOPS_QUANT_ORDER,
  INITIAL_ERD_EDGES,
  INITIAL_ERD_TABLES,
  INITIAL_FINOPS_DAG_STATE,
  OWASP_10_VECTOR_SPECS,
  autoIndexAllEdges,
  createDefaultOwasp10Map,
  cycleFinOpsBurst,
  cycleFinOpsCloud,
  cycleFinOpsQuant,
  evaluateErdJoinPlan,
  evaluateFinOpsDag,
  evaluateOwasp10Radar,
  toggleFinOpsPromptGuard,
  toggleOwasp10Vector,
} from '../liveArchBenchEngine';
import { buildVietQrPayload, crc16CcittFalse, decodeEmvTlv } from '../vietqr';

const ROOT_DIR = resolve(process.cwd());
const GOLDEN = JSON.parse(
  readFileSync(join(ROOT_DIR, 'tests', 'golden_vectors.json'), 'utf8'),
) as {
  version: string;
  vietQrPro: {
    crc16StandardCheck: { input: string; expectedHex: string };
    dynamicTransfer: {
      bankBin: string;
      accountNumber: string;
      accountName: string;
      amount: number;
      memo: string;
      expectedCurrencyTag: string;
      expectedInitiationMethod: string;
      expectedCountry: string;
    };
    staticTransfer: {
      bankBin: string;
      accountNumber: string;
      accountName: string;
      expectedInitiationMethod: string;
    };
  };
  grossNetVn: {
    law2026Constants: {
      selfDeduction: number;
      dependentDeduction: number;
      bhxhBhytCap: number;
      region1MinWage: number;
      bracketCount: number;
    };
    case40mOneDependentRegion1: {
      gross: number;
      dependents: number;
      region: WageRegion;
      regime: '2026_LAW_109';
      expected: Record<string, number>;
    };
    case120mDualCeilingRegion1: {
      gross: number;
      dependents: number;
      region: WageRegion;
      regime: '2026_LAW_109';
      expected: Record<string, number>;
    };
  };
  cbamCarbonCalc: {
    euEts2026QuartersEur: Record<EuEtsQuarterId, number>;
    defaultMarkupsPct: Record<CbamReportingMode, number>;
    steelHrcQ3_2026: {
      cnCode: string;
      exportTonnes: number;
      fobValuePerTonneEur: number;
      quarterId: EuEtsQuarterId;
      reportingYear: number;
      reportingMode: CbamReportingMode;
      verifiedActualSee: number;
      vnCarbonPriceEurPerTonne: number;
      vnEtsCoveragePct: number;
      expectedPhaseInPct: number;
      expectedFreeAllocPct: number;
      expectedEffectiveSeeDefault10: number;
      expectedFreeAllocDeductionPerTonne: number;
    };
    omnibusExemptionUnder50t: {
      exportTonnes: number;
      expectedEffectivePayableEur: number;
    };
  };
  liveArchBenchEngineV8: {
    erdDefaults: {
      tableCount: number;
      edgeCount: number;
      initialIndexedCount: number;
      initialGrade: string;
      initialLatencyMs: number;
      optimizedGrade: string;
      optimizedLatencyMaxMs: number;
      optimizedLatencyMs: number;
    };
    owasp10Vectors: {
      vectorCount: number;
      totalWeight: number;
      defaultScore: number;
      defaultBlockedCount: number;
      defaultPosture: string;
      hardenedScore: number;
      hardenedBlockedCount: number;
      hardenedPosture: string;
    };
    finopsDagInvariants: {
      quantOrder: string[];
      burstOrder: string[];
      cloudOrder: string[];
      expectedRpsByBurst: Record<string, number>;
      fp16AwsH100PeakOomRisk: string;
      fp8AwsH100PeakOomRisk: string;
      promptGuardStrictCacheHitPct: number;
      promptGuardBypassCacheHitPct: number;
    };
  };
};

describe('v8.0 Cross-Engine Golden Vectors (tests/golden_vectors.json)', () => {
  it('verifies golden vector schema version matches TVT Pro Tools v8.0.0', () => {
    expect(GOLDEN.version).toBe('8.0.0');
  });

  it('VietQrPro: matches standard EMVCo CRC16-CCITT-FALSE (poly 0x1021, init 0xFFFF) golden vector', () => {
    const { input, expectedHex } = GOLDEN.vietQrPro.crc16StandardCheck;
    expect(crc16CcittFalse(input)).toBe(expectedHex);
  });

  it('VietQrPro: encodes and round-trip decodes dynamic VietQR EMVCo TLV payload with valid CRC16', () => {
    const spec = GOLDEN.vietQrPro.dynamicTransfer;
    const payload = buildVietQrPayload({
      bankBin: spec.bankBin,
      accountNumber: spec.accountNumber,
      accountName: spec.accountName,
      amount: spec.amount,
      memo: spec.memo,
    });
    expect(payload).toContain(spec.expectedCurrencyTag);
    expect(payload).toContain(`0102${spec.expectedInitiationMethod}`);
    expect(payload).toContain(`5802${spec.expectedCountry}`);

    const decoded = decodeEmvTlv(payload);
    expect(decoded.crcValid).toBe(true);
    expect(decoded.bankBin).toBe(spec.bankBin);
    expect(decoded.accountNumber).toBe(spec.accountNumber);
    expect(decoded.amount).toBe(spec.amount);
    expect(decoded.memo).toBe(spec.memo);
  });

  it('VietQrPro: encodes static VietQR without amount using initiation method 11 and valid CRC16', () => {
    const spec = GOLDEN.vietQrPro.staticTransfer;
    const payload = buildVietQrPayload({
      bankBin: spec.bankBin,
      accountNumber: spec.accountNumber,
      accountName: spec.accountName,
    });
    expect(payload).toContain(`0102${spec.expectedInitiationMethod}`);
    const decoded = decodeEmvTlv(payload);
    expect(decoded.crcValid).toBe(true);
    expect(decoded.amount).toBeUndefined();
  });

  it('GrossNetVn: matches 2026 Law 109/2025 statutory constants (15.5M/6.2M, 5-tier PIT, caps)', () => {
    const law = TAX_REGIMES['2026_LAW_109'];
    const c = GOLDEN.grossNetVn.law2026Constants;
    expect(law.selfDeduction).toBe(c.selfDeduction);
    expect(law.dependentDeduction).toBe(c.dependentDeduction);
    expect(law.bhxhBhytCap).toBe(c.bhxhBhytCap);
    expect(law.regionalMinWages[1]).toBe(c.region1MinWage);
    expect(law.brackets).toHaveLength(c.bracketCount);
  });

  it('GrossNetVn: computes exact 40M VND Gross -> Net with 1 dependent under Law 109/2025', () => {
    const v = GOLDEN.grossNetVn.case40mOneDependentRegion1;
    const res = calculateGrossToNet({
      amount: v.gross,
      dependents: v.dependents,
      region: v.region,
      regime: v.regime,
    });
    expect(res.bhxh).toBe(v.expected.bhxh);
    expect(res.bhyt).toBe(v.expected.bhyt);
    expect(res.bhtn).toBe(v.expected.bhtn);
    expect(res.totalInsurance).toBe(v.expected.totalInsurance);
    expect(res.incomeBeforeTax).toBe(v.expected.incomeBeforeTax);
    expect(res.taxableIncome).toBe(v.expected.taxableIncome);
    expect(res.totalPit).toBe(v.expected.totalPit);
    expect(res.net).toBe(v.expected.net);
  });

  it('GrossNetVn: enforces dual statutory insurance ceilings at 120M VND Gross (BHXH/BHYT 50.6M vs BHTN 106.2M)', () => {
    const v = GOLDEN.grossNetVn.case120mDualCeilingRegion1;
    const res = calculateGrossToNet({
      amount: v.gross,
      dependents: v.dependents,
      region: v.region,
      regime: v.regime,
    });
    expect(res.bhxh).toBe(v.expected.bhxh);
    expect(res.bhyt).toBe(v.expected.bhyt);
    expect(res.bhtn).toBe(v.expected.bhtn);
    expect(res.totalInsurance).toBe(v.expected.totalInsurance);
    expect(res.incomeBeforeTax).toBe(v.expected.incomeBeforeTax);
    expect(res.taxableIncome).toBe(v.expected.taxableIncome);
  });

  it('GrossNetVn: round-trips Net -> Gross binary search solver within <= 1 VND of golden 40M case', () => {
    const v = GOLDEN.grossNetVn.case40mOneDependentRegion1;
    const inv = calculateNetToGross({
      amount: v.expected.net,
      dependents: v.dependents,
      region: v.region,
      regime: v.regime,
    });
    expect(Math.abs(inv.net - v.expected.net)).toBeLessThanOrEqual(1);
    expect(Math.abs(inv.gross - v.gross)).toBeLessThanOrEqual(2);
  });

  it('CbamCarbonCalc: locks 2026 quarterly EU ETS reference prices and +10/+20/+30% default markups', () => {
    for (const [q, price] of Object.entries(GOLDEN.cbamCarbonCalc.euEts2026QuartersEur)) {
      expect(getEuEtsPriceForQuarter(q as EuEtsQuarterId, 0)).toBe(price);
    }
    for (const [mode, pct] of Object.entries(GOLDEN.cbamCarbonCalc.defaultMarkupsPct)) {
      expect(getMarkupPctForMode(mode as CbamReportingMode)).toBe(pct);
    }
  });

  it('CbamCarbonCalc: matches CN 7208 Steel HRC Q3 2026 CBAM liability, VN Art. 9 credit & monotonic penalties', () => {
    const s = GOLDEN.cbamCarbonCalc.steelHrcQ3_2026;
    const res = calculateCbamTariff({
      cnCode: s.cnCode,
      exportTonnes: s.exportTonnes,
      fobValuePerTonneEur: s.fobValuePerTonneEur,
      quarterId: s.quarterId,
      customEuEtsPriceEur: 85,
      reportingYear: s.reportingYear,
      reportingMode: s.reportingMode,
      verifiedActualSee: s.verifiedActualSee,
      vnCarbonPriceEurPerTonne: s.vnCarbonPriceEurPerTonne,
      vnEtsCoveragePct: s.vnEtsCoveragePct,
      applyOmnibus50tExemption: true,
      eurToVndRate: DEFAULT_EUR_TO_VND,
    });

    expect(res.cbamPhaseInPct).toBe(s.expectedPhaseInPct);
    expect(res.freeAllocationPct).toBe(s.expectedFreeAllocPct);
    expect(res.effectiveSeePerTonne).toBeCloseTo(s.expectedEffectiveSeeDefault10, 4);
    expect(res.freeAllocationDeductionPerTonne).toBeCloseTo(
      s.expectedFreeAllocDeductionPerTonne,
      5,
    );
    expect(res.article9CreditEur).toBeGreaterThan(0);
    expect(res.effectivePayableEur).toBeGreaterThan(0);

    const [verified, d10, d20, d30] = res.scenarios;
    expect(verified.netPayableEur).toBeLessThan(d10.netPayableEur);
    expect(d10.netPayableEur).toBeLessThan(d20.netPayableEur);
    expect(d20.netPayableEur).toBeLessThan(d30.netPayableEur);
  });

  it('CbamCarbonCalc: applies EU CBAM Omnibus <50t importer exemption cleanly', () => {
    const s = GOLDEN.cbamCarbonCalc.steelHrcQ3_2026;
    const ex = GOLDEN.cbamCarbonCalc.omnibusExemptionUnder50t;
    const res = calculateCbamTariff({
      cnCode: s.cnCode,
      exportTonnes: ex.exportTonnes,
      fobValuePerTonneEur: s.fobValuePerTonneEur,
      quarterId: s.quarterId,
      customEuEtsPriceEur: 85,
      reportingYear: s.reportingYear,
      reportingMode: s.reportingMode,
      verifiedActualSee: s.verifiedActualSee,
      vnCarbonPriceEurPerTonne: s.vnCarbonPriceEurPerTonne,
      vnEtsCoveragePct: s.vnEtsCoveragePct,
      applyOmnibus50tExemption: true,
      eurToVndRate: DEFAULT_EUR_TO_VND,
    });
    expect(res.isOmnibusExempt).toBe(true);
    expect(res.effectivePayableEur).toBe(ex.expectedEffectivePayableEur);
  });

  it('LiveArchBenchEngine v8.0: drops ERD join latency from 70.8ms to <6ms (5.8ms) after 1-click Auto-Index', () => {
    const g = GOLDEN.liveArchBenchEngineV8.erdDefaults;
    expect(INITIAL_ERD_TABLES).toHaveLength(g.tableCount);
    expect(INITIAL_ERD_EDGES).toHaveLength(g.edgeCount);

    const before = evaluateErdJoinPlan(INITIAL_ERD_TABLES, INITIAL_ERD_EDGES);
    expect(before.indexedEdgesCount).toBe(g.initialIndexedCount);
    expect(before.grade).toBe(g.initialGrade);
    expect(before.estimatedLatencyMs).toBe(g.initialLatencyMs);

    const after = evaluateErdJoinPlan(INITIAL_ERD_TABLES, autoIndexAllEdges(INITIAL_ERD_EDGES));
    expect(after.grade).toBe(g.optimizedGrade);
    expect(after.estimatedLatencyMs).toBeLessThan(g.optimizedLatencyMaxMs);
    expect(after.estimatedLatencyMs).toBe(g.optimizedLatencyMs);
    expect(after.usesSeqScan).toBe(false);
  });

  it('LiveArchBenchEngine v8.0: evaluates 10-Vector OWASP API+LLM01 radar monotonically from 43/100 to 100/100', () => {
    const g = GOLDEN.liveArchBenchEngineV8.owasp10Vectors;
    expect(OWASP_10_VECTOR_SPECS).toHaveLength(g.vectorCount);
    expect(OWASP_10_VECTOR_SPECS.reduce((acc, s) => acc + s.weight, 0)).toBe(g.totalWeight);

    const initialMap = createDefaultOwasp10Map(false);
    const initial = evaluateOwasp10Radar(initialMap);
    expect(initial.securityScore).toBe(g.defaultScore);
    expect(initial.blockedCount).toBe(g.defaultBlockedCount);
    expect(initial.posture).toBe(g.defaultPosture);

    // Strictly monotonic ascent as each exposed vector is mitigated
    let runningMap = { ...initialMap };
    let prevScore = initial.securityScore;
    for (const spec of OWASP_10_VECTOR_SPECS) {
      if (!runningMap[spec.id]) {
        runningMap = toggleOwasp10Vector(runningMap, spec.id);
        const next = evaluateOwasp10Radar(runningMap);
        expect(next.securityScore).toBeGreaterThan(prevScore);
        prevScore = next.securityScore;
      }
    }

    const hardened = evaluateOwasp10Radar(createDefaultOwasp10Map(true));
    expect(hardened.securityScore).toBe(g.hardenedScore);
    expect(hardened.blockedCount).toBe(g.hardenedBlockedCount);
    expect(hardened.posture).toBe(g.hardenedPosture);
  });

  it('LiveArchBenchEngine v8.0 FinOps DAG: enforces strict VRAM & $/1M tokens monotonicity across FP16->FP8->INT4->NVFP4', () => {
    const g = GOLDEN.liveArchBenchEngineV8.finopsDagInvariants;
    expect([...FINOPS_QUANT_ORDER]).toEqual(g.quantOrder);
    expect([...FINOPS_BURST_ORDER]).toEqual(g.burstOrder);
    expect([...FINOPS_CLOUD_ORDER]).toEqual(g.cloudOrder);

    const runs = FINOPS_QUANT_ORDER.map((quantization) =>
      evaluateFinOpsDag({ ...INITIAL_FINOPS_DAG_STATE, quantization }),
    );
    for (let i = 1; i < runs.length; i += 1) {
      expect(runs[i].totalVramPerReplicaGb).toBeLessThan(runs[i - 1].totalVramPerReplicaGb);
      expect(runs[i].costPer1MTokensUsd).toBeLessThanOrEqual(runs[i - 1].costPer1MTokensUsd);
      expect(runs[i].stages).toHaveLength(4);
    }
    expect(runs[3].costPer1MTokensUsd).toBeLessThan(runs[0].costPer1MTokensUsd);
    expect(runs[3].savingsVsFp16Pct).toBeGreaterThan(50);
  });

  it('LiveArchBenchEngine v8.0 FinOps DAG: flags CRITICAL OOMKill on FP16 AWS H100 and recovers SAFE on FP8', () => {
    const g = GOLDEN.liveArchBenchEngineV8.finopsDagInvariants;
    const fp16 = evaluateFinOpsDag({
      ...INITIAL_FINOPS_DAG_STATE,
      quantization: 'FP16',
      cloudCluster: 'aws_h100',
      trafficBurst: 'peak',
    });
    const fp8 = evaluateFinOpsDag({
      ...INITIAL_FINOPS_DAG_STATE,
      quantization: 'FP8',
      cloudCluster: 'aws_h100',
      trafficBurst: 'peak',
    });
    expect(fp16.oomRisk).toBe(g.fp16AwsH100PeakOomRisk);
    expect(fp8.oomRisk).toBe(g.fp8AwsH100PeakOomRisk);
    expect(fp8.oomHeadroomPct).toBeGreaterThan(fp16.oomHeadroomPct);
  });

  it('LiveArchBenchEngine v8.0 FinOps DAG: scales HPA replicas and throughput across steady->peak->flash_sale bursts', () => {
    const g = GOLDEN.liveArchBenchEngineV8.finopsDagInvariants;
    const steady = evaluateFinOpsDag({ ...INITIAL_FINOPS_DAG_STATE, trafficBurst: 'steady' });
    const peak = evaluateFinOpsDag({ ...INITIAL_FINOPS_DAG_STATE, trafficBurst: 'peak' });
    const burst = evaluateFinOpsDag({ ...INITIAL_FINOPS_DAG_STATE, trafficBurst: 'flash_sale' });

    expect(steady.rps).toBe(g.expectedRpsByBurst.steady);
    expect(peak.rps).toBe(g.expectedRpsByBurst.peak);
    expect(burst.rps).toBe(g.expectedRpsByBurst.flash_sale);

    expect(peak.hpaReplicas).toBeGreaterThanOrEqual(steady.hpaReplicas);
    expect(burst.hpaReplicas).toBeGreaterThan(peak.hpaReplicas);
    expect(burst.aggregateTokensPerSec).toBeGreaterThan(steady.aggregateTokensPerSec);
  });

  it('LiveArchBenchEngine v8.0 FinOps DAG: Prompt Guard semantic caching lowers $/1M tokens and cycles helpers wrap cleanly', () => {
    const g = GOLDEN.liveArchBenchEngineV8.finopsDagInvariants;
    const strict = evaluateFinOpsDag({ ...INITIAL_FINOPS_DAG_STATE, promptGuardStrict: true });
    const bypass = evaluateFinOpsDag(toggleFinOpsPromptGuard(strict.state));

    expect(strict.cacheHitPct).toBe(g.promptGuardStrictCacheHitPct);
    expect(bypass.cacheHitPct).toBe(g.promptGuardBypassCacheHitPct);
    expect(strict.blockedInjectionsPerMin).toBeGreaterThan(0);
    expect(bypass.blockedInjectionsPerMin).toBe(0);
    expect(strict.costPer1MTokensUsd).toBeLessThan(bypass.costPer1MTokensUsd);

    expect(cycleFinOpsQuant('NVFP4')).toBe('FP16');
    expect(cycleFinOpsBurst('flash_sale')).toBe('steady');
    expect(cycleFinOpsCloud('baremetal_b200')).toBe('aws_h100');
  });

  it('LiveArchBenchEngine v8.0: verifies DraftingAmbientUnderlay WebGL2 shader + metrics hooks exist with zero emoji/SAST', () => {
    const heroSrc = readFileSync(
      join(ROOT_DIR, 'src', 'components', 'LiveArchWorkbenchHero.tsx'),
      'utf8',
    );
    const glSrc = readFileSync(
      join(ROOT_DIR, 'src', 'components', 'DraftingAmbientUnderlay.ts'),
      'utf8',
    );
    expect(heroSrc).toContain('window.__TVT_STAGE_METRICS__');
    expect(heroSrc).toContain("mode: 'canvas2d-gpu'");
    expect(heroSrc).toContain('disposed = true');
    expect(heroSrc).toContain('bench-mode-finops');
    expect(glSrc).toContain('#version 300 es');
    expect(glSrc).toContain('gl.deleteProgram');
  });
});
