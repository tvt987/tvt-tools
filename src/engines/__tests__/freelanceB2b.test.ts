import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EUR_VND,
  DEFAULT_USD_VND,
  FREELANCE_B2B_PRESETS,
  PAYOUT_RAILS,
  buildB2bRateCardMarkdown,
  calculateFreelanceB2b,
  computeAnnualRailFeeUsd,
  computeAnnualTaxVnd,
  type FreelanceB2bInput,
} from '../freelanceB2bEngine';

const BASE_US_INPUT: FreelanceB2bInput = {
  hourlyRate: 65,
  currency: 'USD',
  billableHoursPerWeek: 35,
  billableWeeksPerYear: 46,
  payoutRail: 'deel',
  usdToVnd: DEFAULT_USD_VND,
  eurToVnd: DEFAULT_EUR_VND,
  monthlyOverheadUsd: 250,
  taxProfile: 'hkd_export_7',
  dependents: 0,
  sprintWeeks: 4,
  riskBufferPct: 20,
};

describe('Engine #06 — Freelance B2B Contractor Rate, FX & Net Margin Engine', () => {
  it('computes exact annual and monthly gross revenue in USD and VND for USD billing', () => {
    const res = calculateFreelanceB2b(BASE_US_INPUT);
    // 65 * 35 * 46 = 104,650 USD
    expect(res.billableHoursPerYear).toBe(1610);
    expect(res.grossAnnualUsd).toBe(104_650);
    expect(res.grossMonthlyUsd).toBeCloseTo(104_650 / 12, 2);
    expect(res.grossAnnualVnd).toBe(Math.round(104_650 * DEFAULT_USD_VND));
    expect(res.grossMonthlyVnd).toBe(Math.round(res.grossAnnualVnd / 12));
  });

  it('converts EUR hourly billing cleanly to both VND and USD using cross FX rates', () => {
    const res = calculateFreelanceB2b({
      ...BASE_US_INPUT,
      hourlyRate: 70,
      currency: 'EUR',
      billableHoursPerWeek: 30,
      billableWeeksPerYear: 40,
      usdToVnd: 25_000,
      eurToVnd: 27_500, // exact 1.10 EUR/USD cross rate
    });
    // 70 * 30 * 40 = 84,000 EUR -> 92,400 USD -> 2,310,000,000 VND
    expect(res.grossAnnualNative).toBe(84_000);
    expect(res.grossAnnualUsd).toBe(92_400);
    expect(res.grossAnnualVnd).toBe(2_310_000_000);
    expect(res.fxRateToVnd).toBe(27_500);
  });

  it('calculates exact Deel, Wise, Payoneer, and SWIFT annual transfer + FX spread fees', () => {
    const gross = 100_000;
    // Deel: 12 * $5 + 0.75% * 100k = 60 + 750 = 810
    expect(computeAnnualRailFeeUsd(gross, 'deel')).toBe(810);
    // Wise: 12 * $3.5 + 0.55% * 100k = 42 + 550 = 592
    expect(computeAnnualRailFeeUsd(gross, 'wise')).toBe(592);
    // Payoneer: 12 * $1.5 + 2.0% * 100k = 18 + 2000 = 2018
    expect(computeAnnualRailFeeUsd(gross, 'payoneer')).toBe(2018);
    // SWIFT: 12 * $45 + 1.35% * 100k = 540 + 1350 = 1890
    expect(computeAnnualRailFeeUsd(gross, 'swift')).toBe(1890);
  });

  it('ranks Wise Business as cheapest payout rail on standard $104.6k contract and computes savings', () => {
    const res = calculateFreelanceB2b({ ...BASE_US_INPUT, payoutRail: 'payoneer' });
    expect(res.railComparison).toHaveLength(PAYOUT_RAILS.length);
    expect(res.cheapestRailId).toBe('wise');
    const wiseRow = res.railComparison.find((r) => r.railId === 'wise')!;
    const payoneerRow = res.railComparison.find((r) => r.railId === 'payoneer')!;
    expect(wiseRow.isCheapest).toBe(true);
    expect(payoneerRow.isSelected).toBe(true);
    expect(wiseRow.savingsVsSelectedUsd).toBeGreaterThan(1_400);
    expect(res.maxRailSavingsUsd).toBeGreaterThan(1_400);
  });

  it('applies Software Export / HKD 7% tax profile directly on gross VND revenue', () => {
    const grossVnd = 2_000_000_000;
    const tax = computeAnnualTaxVnd(grossVnd, 20_000_000, 100_000_000, 'hkd_export_7');
    expect(tax).toBe(140_000_000);
  });

  it('applies LLC CIT 20% only on net taxable profit after deducting rail fees and overhead', () => {
    const grossVnd = 2_000_000_000;
    const railVnd = 40_000_000;
    const overheadVnd = 160_000_000;
    // Profit = 1.8B -> 20% = 360M
    const tax = computeAnnualTaxVnd(grossVnd, railVnd, overheadVnd, 'llc_cit_20');
    expect(tax).toBe(360_000_000);
  });

  it('applies Vietnam 2026 Law 109/2025 5-bracket PIT accurately and lowers tax with dependents', () => {
    const noDep = calculateFreelanceB2b({
      ...BASE_US_INPUT,
      taxProfile: 'pit_law_109',
      dependents: 0,
    });
    const twoDeps = calculateFreelanceB2b({
      ...BASE_US_INPUT,
      taxProfile: 'pit_law_109',
      dependents: 2,
    });
    expect(noDep.taxAnnualVnd).toBeGreaterThan(0);
    expect(twoDeps.taxAnnualVnd).toBeLessThan(noDep.taxAnnualVnd);
    expect(twoDeps.netAnnualUsd).toBeGreaterThan(noDep.netAnnualUsd);
  });

  it('charges 0 PIT under Law 109/2025 when monthly contractor income is below 15.5M VND', () => {
    const lowRate = calculateFreelanceB2b({
      ...BASE_US_INPUT,
      hourlyRate: 5,
      billableHoursPerWeek: 20,
      billableWeeksPerYear: 40, // $4,000/yr ~= 8.4M VND/mo
      monthlyOverheadUsd: 0,
      taxProfile: 'pit_law_109',
    });
    expect(lowRate.taxAnnualVnd).toBe(0);
    expect(lowRate.effectiveTaxPct).toBe(0);
  });

  it('preserves strict financial conservation: gross = net + fee + tax + overhead (within rounding)', () => {
    for (const taxProfile of ['hkd_export_7', 'llc_cit_20', 'pit_law_109'] as const) {
      const res = calculateFreelanceB2b({ ...BASE_US_INPUT, taxProfile });
      const sumVnd =
        res.netAnnualVnd + res.payoutFeeAnnualVnd + res.taxAnnualVnd + res.overheadAnnualVnd;
      expect(sumVnd).toBe(res.grossAnnualVnd);
    }
  });

  it('computes effective hourly net rate and net margin percentage accurately', () => {
    const res = calculateFreelanceB2b(BASE_US_INPUT);
    expect(res.effectiveHourlyNetUsd).toBeLessThan(BASE_US_INPUT.hourlyRate);
    expect(res.effectiveHourlyNetUsd).toBeGreaterThan(50);
    expect(res.netMarginPct).toBeGreaterThan(80);
    expect(res.netMarginPct).toBeLessThan(95);
    expect(res.effectiveHourlyNetVnd).toBe(Math.round(res.netAnnualVnd / res.billableHoursPerYear));
  });

  it('produces normalized SVG breakdown shares summing to 100%', () => {
    const res = calculateFreelanceB2b(BASE_US_INPUT);
    const { netPct, taxPct, fxFeePct, overheadPct } = res.breakdownShares;
    expect(netPct).toBeGreaterThan(0);
    expect(taxPct).toBeGreaterThan(0);
    expect(fxFeePct).toBeGreaterThan(0);
    expect(overheadPct).toBeGreaterThan(0);
    expect(netPct + taxPct + fxFeePct + overheadPct).toBeCloseTo(100, 1);
  });

  it('builds Fixed-Scope Sprint Quote with 20% risk buffer and exact 30/40/30 milestone split', () => {
    const res = calculateFreelanceB2b({
      ...BASE_US_INPUT,
      hourlyRate: 100,
      billableHoursPerWeek: 25,
      sprintWeeks: 4, // 100 base hours -> $10,000 base
      riskBufferPct: 20, // +$2,000 buffer -> $12,000 total
    });
    const q = res.quoteBuilder;
    expect(q.baseHours).toBe(100);
    expect(q.baseAmountNative).toBe(10_000);
    expect(q.riskBufferNative).toBe(2_000);
    expect(q.fixedSprintTotalNative).toBe(12_000);
    expect(q.milestones).toHaveLength(3);
    expect(q.milestones.map((m) => m.percent)).toEqual([30, 40, 30]);
    expect(q.milestones[0].amountNative).toBe(3_600);
    expect(q.milestones[1].amountNative).toBe(4_800);
    expect(q.milestones[2].amountNative).toBe(3_600);
    const milestoneSum = q.milestones.reduce((acc, m) => acc + m.amountNative, 0);
    expect(milestoneSum).toBeCloseTo(q.fixedSprintTotalNative, 2);
  });

  it('keeps milestone sum exact even with non-divisible totals (cent precision)', () => {
    const res = calculateFreelanceB2b({
      ...BASE_US_INPUT,
      hourlyRate: 67.33,
      billableHoursPerWeek: 33,
      sprintWeeks: 3,
      riskBufferPct: 17,
    });
    const q = res.quoteBuilder;
    const sum = q.milestones.reduce((acc, m) => acc + m.amountNative, 0);
    expect(sum).toBeCloseTo(q.fixedSprintTotalNative, 2);
  });

  it('handles zero hourly rate gracefully without NaN or Infinity', () => {
    const res = calculateFreelanceB2b({
      ...BASE_US_INPUT,
      hourlyRate: 0,
      monthlyOverheadUsd: 200,
    });
    expect(Number.isFinite(res.netAnnualUsd)).toBe(true);
    expect(res.grossAnnualUsd).toBe(0);
    expect(res.payoutFeeAnnualUsd).toBe(0);
    expect(res.payoutFeePct).toBe(0);
    expect(res.netMarginPct).toBe(0);
    expect(res.breakdownShares).toEqual({ netPct: 0, taxPct: 0, fxFeePct: 0, overheadPct: 0 });
  });

  it('validates all 3 built-in presets produce healthy positive margins', () => {
    expect(FREELANCE_B2B_PRESETS).toHaveLength(3);
    for (const preset of FREELANCE_B2B_PRESETS) {
      const res = calculateFreelanceB2b(preset.input);
      expect(res.grossAnnualUsd).toBeGreaterThan(50_000);
      expect(res.netAnnualUsd).toBeGreaterThan(35_000);
      expect(res.netMarginPct).toBeGreaterThan(60);
    }
  });

  it('generates clean English B2B Rate Card Markdown with hourly, retainer, sprint, and 30/40/30 milestones', () => {
    const res = calculateFreelanceB2b(BASE_US_INPUT);
    const md = buildB2bRateCardMarkdown(BASE_US_INPUT, res);
    expect(md).toContain('# B2B Contractor Rate Card');
    expect(md).toContain('$65/hr');
    expect(md).toContain('30%');
    expect(md).toContain('40%');
    expect(md).toContain('Deel Contract');
    expect(md).toContain('W-8BEN');
  });
});
