import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MID_RATES,
  compareFxRemittanceRails,
} from '../v5/fxRemittanceEngine';
import {
  ESOP_PRESETS,
  calculateEsopModel,
  computeVestedSharesAtMonth,
  estimateExitTax,
} from '../v5/equityEsopEngine';
import {
  DEFAULT_TEAM_HUBS,
  MEETING_PRESETS,
  calculateMeetingOverlap,
  classifyLocalHour,
  getIanaOffsetHoursAtDate,
} from '../v5/meetingTzOverlapEngine';

describe('Engine 28: Global Remote USD/EUR -> VND Net-Payout Comparator', () => {
  it('ranks Wise #1 for standard $5,000 USD -> VND transfer with 0% FX spread', () => {
    const cmp = compareFxRemittanceRails({
      amount: 5000,
      currency: 'USD',
      midMarketVndRate: DEFAULT_MID_RATES.USD,
      transfersPerYear: 12,
    });
    expect(cmp.rails).toHaveLength(4);
    expect(cmp.bestRail.id).toBe('wise');
    expect(cmp.bestRail.isBest).toBe(true);
    expect(cmp.bestRail.fxMarkupPct).toBe(0);
    expect(cmp.bestRail.deltaVsBestVnd).toBe(0);
  });

  it('sorts all 4 rails strictly descending by netReceivedVnd', () => {
    const cmp = compareFxRemittanceRails({
      amount: 4000,
      currency: 'USD',
      midMarketVndRate: 25_450,
      transfersPerYear: 12,
    });
    for (let i = 1; i < cmp.rails.length; i++) {
      expect(cmp.rails[i - 1].netReceivedVnd).toBeGreaterThanOrEqual(cmp.rails[i].netReceivedVnd);
      expect(cmp.rails[i].deltaVsBestVnd).toBe(cmp.bestRail.netReceivedVnd - cmp.rails[i].netReceivedVnd);
    }
  });

  it('penalizes SWIFT Wire heavily on small transfers ($500) due to fixed correspondent fees', () => {
    const cmp = compareFxRemittanceRails({
      amount: 500,
      currency: 'USD',
      midMarketVndRate: 25_450,
      transfersPerYear: 12,
    });
    const wire = cmp.rails.find((r) => r.id === 'wire')!;
    expect(wire.effectiveCostPct).toBeGreaterThan(10);
    expect(cmp.worstRail.id).toBe('wire');
  });

  it('supports EUR -> VND conversions with distinct EUR mid-market rate and fixed fees', () => {
    const cmp = compareFxRemittanceRails({
      amount: 6000,
      currency: 'EUR',
      midMarketVndRate: DEFAULT_MID_RATES.EUR,
      transfersPerYear: 12,
    });
    expect(cmp.grossMidMarketVnd).toBe(6000 * 27_600);
    expect(cmp.bestRail.id).toBe('wise');
    expect(cmp.bestRail.fixedFeeSource).toBe(1.1);
  });

  it('computes annualized drag and annual best-vs-worst savings accurately', () => {
    const cmp = compareFxRemittanceRails({
      amount: 5000,
      currency: 'USD',
      midMarketVndRate: 25_450,
      transfersPerYear: 12,
    });
    expect(cmp.annualSavingsBestVsWorstVnd).toBe(
      (cmp.bestRail.netReceivedVnd - cmp.worstRail.netReceivedVnd) * 12,
    );
    expect(cmp.annualSavingsBestVsWorstVnd).toBeGreaterThan(20_000_000);
  });

  it('models Payoneer 2.0% FX spread cleanly with 0 fixed fee', () => {
    const cmp = compareFxRemittanceRails({
      amount: 10_000,
      currency: 'USD',
      midMarketVndRate: 25_000,
      transfersPerYear: 1,
    });
    const payo = cmp.rails.find((r) => r.id === 'payoneer')!;
    expect(payo.fixedFeeSource).toBe(0);
    expect(payo.appliedVndRate).toBe(24_500);
    expect(payo.netReceivedVnd).toBe(245_000_000);
    expect(payo.effectiveCostPct).toBe(2);
  });

  it('models Deel $5 local withdrawal fee + 1.25% FX spread accurately', () => {
    const cmp = compareFxRemittanceRails({
      amount: 2000,
      currency: 'USD',
      midMarketVndRate: 25_000,
      transfersPerYear: 12,
    });
    const deel = cmp.rails.find((r) => r.id === 'deel')!;
    expect(deel.fixedFeeSource).toBe(5);
    expect(deel.amountAfterFixedFeesSource).toBe(1995);
    expect(deel.appliedVndRate).toBe(24_687.5);
  });

  it('guarantees netReceivedVnd + totalDragVnd equals grossMidMarketVnd for every rail', () => {
    const cmp = compareFxRemittanceRails({
      amount: 7500,
      currency: 'USD',
      midMarketVndRate: 25_450,
      transfersPerYear: 6,
    });
    for (const r of cmp.rails) {
      expect(r.netReceivedVnd + r.totalDragVnd).toBe(cmp.grossMidMarketVnd);
    }
  });

  it('clamps below-minimum source amount safely to $50 floor', () => {
    const cmp = compareFxRemittanceRails({
      amount: 10,
      currency: 'USD',
      midMarketVndRate: 25_000,
      transfersPerYear: 1,
    });
    expect(cmp.input.amount).toBe(50);
    expect(cmp.bestRail.netReceivedVnd).toBeGreaterThan(0);
  });

  it('clamps transfersPerYear between 1 and 52', () => {
    const cmp = compareFxRemittanceRails({
      amount: 3000,
      currency: 'USD',
      midMarketVndRate: 25_000,
      transfersPerYear: 200,
    });
    expect(cmp.input.transfersPerYear).toBe(52);
  });

  it('includes non-empty bilingual settlement speed descriptions for all 4 rails', () => {
    const cmp = compareFxRemittanceRails({
      amount: 3000,
      currency: 'USD',
      midMarketVndRate: 25_000,
      transfersPerYear: 12,
    });
    for (const r of cmp.rails) {
      expect(r.settlementSpeedEn.length).toBeGreaterThan(3);
      expect(r.settlementSpeedVi.length).toBeGreaterThan(3);
    }
  });

  it('confirms SWIFT wire becomes more competitive percentage-wise on large $50,000 invoices', () => {
    const small = compareFxRemittanceRails({ amount: 1000, currency: 'USD', midMarketVndRate: 25_450, transfersPerYear: 1 });
    const large = compareFxRemittanceRails({ amount: 50_000, currency: 'USD', midMarketVndRate: 25_450, transfersPerYear: 1 });
    const smallWire = small.rails.find((r) => r.id === 'wire')!.effectiveCostPct;
    const largeWire = large.rails.find((r) => r.id === 'wire')!.effectiveCostPct;
    expect(largeWire).toBeLessThan(smallWire / 2);
  });
});

describe('Engine 29: Startup ESOP 48-Month Vesting, Dilution Waterfall & Exit Tax Estimator', () => {
  it('enforces exact 12-month cliff (0 vested at month 11, 25% unlock at month 12, 100% at month 48)', () => {
    expect(computeVestedSharesAtMonth(48_000, 0, 48, 12)).toBe(0);
    expect(computeVestedSharesAtMonth(48_000, 11, 48, 12)).toBe(0);
    expect(computeVestedSharesAtMonth(48_000, 12, 48, 12)).toBe(12_000);
    expect(computeVestedSharesAtMonth(48_000, 24, 48, 12)).toBe(24_000);
    expect(computeVestedSharesAtMonth(48_000, 48, 48, 12)).toBe(48_000);
  });

  it('compounds multi-round Series A/B/C dilution multiplicatively', () => {
    const res = calculateEsopModel({
      totalOptions: 100_000,
      strikePriceUsd: 0.5,
      currentSharePriceUsd: 2.0,
      companyTotalShares: 10_000_000,
      vestingMonths: 48,
      cliffMonths: 12,
      seriesADilutionPct: 20,
      seriesBDilutionPct: 20,
      seriesCDilutionPct: 10,
      taxRegime: 'US_LTCG_20_PCT',
    });
    // Retained = 0.8 * 0.8 * 0.9 = 0.576 -> dilution = 42.4%
    expect(res.initialOwnershipPct).toBe(1);
    expect(res.finalDilutedOwnershipPct).toBeCloseTo(0.576, 3);
    expect(res.totalDilutionPct).toBeCloseTo(42.4, 1);
    expect(res.dilutionWaterfall).toHaveLength(4);
  });

  it('computes all 4 exit tax regimes accurately (VN 0.1%, VN 20%, US LTCG 20%, US Ordinary 35%)', () => {
    expect(estimateExitTax(500_000, 400_000, 'VN_SECURITIES_0_1_PCT')).toBe(500);
    expect(estimateExitTax(500_000, 400_000, 'VN_CAPITAL_GAIN_20_PCT')).toBe(80_000);
    expect(estimateExitTax(500_000, 400_000, 'US_LTCG_20_PCT')).toBe(80_000);
    expect(estimateExitTax(500_000, 400_000, 'US_ORDINARY_35_PCT')).toBe(140_000);
    expect(estimateExitTax(100_000, 0, 'US_ORDINARY_35_PCT')).toBe(0);
  });

  it('flags underwater exit scenarios when diluted share price <= strike price', () => {
    const res = calculateEsopModel({
      totalOptions: 10_000,
      strikePriceUsd: 5.0,
      currentSharePriceUsd: 4.0,
      companyTotalShares: 10_000_000,
      vestingMonths: 48,
      cliffMonths: 12,
      seriesADilutionPct: 20,
      seriesBDilutionPct: 20,
      seriesCDilutionPct: 0,
      taxRegime: 'US_LTCG_20_PCT',
    });
    const exit1x = res.exitScenarios.find((s) => s.multiple === 1)!;
    const exit10x = res.exitScenarios.find((s) => s.multiple === 10)!;
    expect(exit1x.isUnderwater).toBe(true);
    expect(exit1x.netTakeHomeUsd).toBe(0);
    expect(exit10x.isUnderwater).toBe(false);
    expect(exit10x.netTakeHomeUsd).toBeGreaterThan(100_000);
  });

  it('generates 1x, 2x, 3x, 5x, and 10x exit scenarios with monotonically increasing net cash', () => {
    const res = calculateEsopModel(ESOP_PRESETS[0].input);
    expect(res.exitScenarios.map((s) => s.multiple)).toEqual([1, 2, 3, 5, 10]);
    for (let i = 1; i < res.exitScenarios.length; i++) {
      expect(res.exitScenarios[i].netTakeHomeUsd).toBeGreaterThan(res.exitScenarios[i - 1].netTakeHomeUsd);
    }
  });

  it('computes exact exercise cost and annualized 4-year equity compensation', () => {
    const res = calculateEsopModel(ESOP_PRESETS[0].input);
    expect(res.exerciseCostTotalUsd).toBe(20_000);
    const s5 = res.exitScenarios.find((s) => s.multiple === 5)!;
    expect(s5.annualized4YrUsd).toBe(Math.round(s5.netTakeHomeUsd / 4));
  });

  it('generates vesting milestones sorted strictly ascending by month ending at vestingMonths', () => {
    const res = calculateEsopModel(ESOP_PRESETS[0].input);
    expect(res.vestingSchedule[0].month).toBe(0);
    expect(res.vestingSchedule[res.vestingSchedule.length - 1].month).toBe(48);
    expect(res.vestingSchedule[res.vestingSchedule.length - 1].vestedPct).toBe(100);
  });

  it('supports zero-cliff immediate monthly vesting cleanly', () => {
    expect(computeVestedSharesAtMonth(48_000, 1, 48, 0)).toBe(1000);
    expect(computeVestedSharesAtMonth(48_000, 6, 48, 0)).toBe(6000);
  });

  it('computes zero dilution when all round dilution percentages are 0', () => {
    const res = calculateEsopModel({
      ...ESOP_PRESETS[0].input,
      seriesADilutionPct: 0,
      seriesBDilutionPct: 0,
      seriesCDilutionPct: 0,
    });
    expect(res.totalDilutionPct).toBe(0);
    expect(res.finalDilutedOwnershipPct).toBe(res.initialOwnershipPct);
  });

  it('proves Vietnam 0.1% securities regime keeps materially more take-home than US 35% ordinary tax', () => {
    const vn = calculateEsopModel({ ...ESOP_PRESETS[0].input, taxRegime: 'VN_SECURITIES_0_1_PCT' });
    const us = calculateEsopModel({ ...ESOP_PRESETS[0].input, taxRegime: 'US_ORDINARY_35_PCT' });
    expect(vn.exitScenarios[4].netTakeHomeUsd).toBeGreaterThan(us.exitScenarios[4].netTakeHomeUsd);
  });

  it('handles 0 options safely without NaN', () => {
    const res = calculateEsopModel({ ...ESOP_PRESETS[0].input, totalOptions: 0 });
    expect(res.initialOwnershipPct).toBe(0);
    expect(res.vestingSchedule[0].vestedPct).toBe(0);
  });

  it('verifies all 3 ESOP presets evaluate cleanly with positive 10x exit cash', () => {
    expect(ESOP_PRESETS).toHaveLength(3);
    for (const p of ESOP_PRESETS) {
      const m = calculateEsopModel(p.input);
      expect(m.exitScenarios.find((s) => s.multiple === 10)!.netTakeHomeUsd).toBeGreaterThan(0);
    }
  });
});

describe('Engine 30: Global Remote Team Timezone Overlap Planner', () => {
  it('computes exact IANA UTC offsets for Vietnam (+7), Singapore (+8), Tokyo (+9)', () => {
    const winter = new Date('2026-12-04T12:00:00Z');
    expect(getIanaOffsetHoursAtDate('Asia/Ho_Chi_Minh', winter)).toBe(7);
    expect(getIanaOffsetHoursAtDate('Asia/Singapore', winter)).toBe(8);
    expect(getIanaOffsetHoursAtDate('Asia/Tokyo', winter)).toBe(9);
  });

  it('detects US/EU Daylight Saving Time shifts between December (winter) and July (summer)', () => {
    const winter = new Date('2026-12-04T12:00:00Z');
    const summer = new Date('2026-07-04T12:00:00Z');
    expect(getIanaOffsetHoursAtDate('America/New_York', winter)).toBe(-5);
    expect(getIanaOffsetHoursAtDate('America/New_York', summer)).toBe(-4);
    expect(getIanaOffsetHoursAtDate('America/Los_Angeles', winter)).toBe(-8);
    expect(getIanaOffsetHoursAtDate('America/Los_Angeles', summer)).toBe(-7);
    expect(getIanaOffsetHoursAtDate('Europe/Berlin', winter)).toBe(1);
    expect(getIanaOffsetHoursAtDate('Europe/Berlin', summer)).toBe(2);
  });

  it('classifies local hours accurately into CORE, FLEX, and SLEEP bands', () => {
    expect(classifyLocalHour(10, 9, 18)).toBe('CORE');
    expect(classifyLocalHour(17, 9, 18)).toBe('CORE');
    expect(classifyLocalHour(19, 9, 18)).toBe('FLEX');
    expect(classifyLocalHour(7, 9, 18)).toBe('FLEX');
    expect(classifyLocalHour(3, 9, 18)).toBe('SLEEP');
  });

  it('generates full 24-hour UTC overlap matrix with accurate scores [0..100]', () => {
    const report = calculateMeetingOverlap(DEFAULT_TEAM_HUBS, '2026-12-04');
    expect(report.hours).toHaveLength(24);
    for (const h of report.hours) {
      expect(h.overlapScore).toBeGreaterThanOrEqual(0);
      expect(h.overlapScore).toBeLessThanOrEqual(100);
      expect(h.coreCount + h.flexCount + h.sleepCount).toBe(report.activeHubs.length);
    }
  });

  it('finds abundant Golden Core Hours (100/100) for APAC hubs (VN + SGP + TYO)', () => {
    const apacHubs = DEFAULT_TEAM_HUBS.map((h) => ({
      ...h,
      enabled: ['VN', 'SGP', 'TYO'].includes(h.code),
    }));
    const report = calculateMeetingOverlap(apacHubs, '2026-12-04');
    expect(report.goldenHours.length).toBeGreaterThanOrEqual(7);
    expect(report.bestSlot?.overlapScore).toBe(100);
  });

  it('identifies best compromise slot for VN + EU-CET + US-EST triad', () => {
    const report = calculateMeetingOverlap(DEFAULT_TEAM_HUBS, '2026-12-04');
    expect(report.bestSlot).not.toBeNull();
    expect(report.bestSlot!.overlapScore).toBeGreaterThanOrEqual(80);
    // 14:00 UTC = 21:00 VN (FLEX), 15:00 EU (CORE), 09:00 US-EST (CORE) -> score 85
    expect(report.topRecommendedSlots).toHaveLength(4);
  });

  it('tracks +1d and -1d local date shifts accurately across the International Date Line', () => {
    const hubs = DEFAULT_TEAM_HUBS.map((h) => ({
      ...h,
      enabled: h.code === 'VN' || h.code === 'US-PST',
    }));
    const report = calculateMeetingOverlap(hubs, '2026-12-04');
    const hour20 = report.hours[20]; // 20:00 UTC -> VN 03:00 +1d
    const vnCell = hour20.cells.find((c) => c.code === 'VN')!;
    expect(vnCell.dayShift).toBe(1);
    expect(vnCell.localLabel).toContain('+1d');

    const hour02 = report.hours[2]; // 02:00 UTC -> US-PST 18:00 -1d
    const pstCell = hour02.cells.find((c) => c.code === 'US-PST')!;
    expect(pstCell.dayShift).toBe(-1);
    expect(pstCell.localLabel).toContain('-1d');
  });

  it('generates copy-ready Calendar Invite text listing every active hub local time', () => {
    const report = calculateMeetingOverlap(DEFAULT_TEAM_HUBS, '2026-12-04', 'Q4 Architecture Review', 60);
    expect(report.calendarInviteText).toContain('Meeting: Q4 Architecture Review (60 min)');
    expect(report.calendarInviteText).toContain('VN');
    expect(report.calendarInviteText).toContain('US-EST');
    expect(report.calendarInviteText).toContain('EU-CET');
  });

  it('handles all 6 global hubs enabled simultaneously cleanly', () => {
    const allSix = DEFAULT_TEAM_HUBS.map((h) => ({ ...h, enabled: true }));
    const report = calculateMeetingOverlap(allSix, '2026-12-04');
    expect(report.activeHubs).toHaveLength(6);
    expect(report.bestSlot?.cells).toHaveLength(6);
  });

  it('handles zero active hubs safely without crashing', () => {
    const none = DEFAULT_TEAM_HUBS.map((h) => ({ ...h, enabled: false }));
    const report = calculateMeetingOverlap(none, '2026-12-04');
    expect(report.activeHubs).toHaveLength(0);
    expect(report.goldenHours).toHaveLength(0);
    expect(report.hours[0].overlapScore).toBe(0);
  });

  it('falls back to valid default date if malformed date string is supplied', () => {
    const report = calculateMeetingOverlap(DEFAULT_TEAM_HUBS, 'invalid-date');
    expect(report.referenceDateIso).toBe('2026-12-04');
  });

  it('exposes all 4 curated meeting timezone presets covering all 6 hub codes', () => {
    expect(MEETING_PRESETS).toHaveLength(4);
    expect(DEFAULT_TEAM_HUBS.map((h) => h.code)).toEqual([
      'VN',
      'US-EST',
      'US-PST',
      'EU-CET',
      'SGP',
      'TYO',
    ]);
  });
});
