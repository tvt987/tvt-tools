import { describe, expect, it } from 'vitest';
import {
  SAAS_PRESETS,
  calculateSaasUnitEconomics,
} from '../v5/saasUnitEconEngine';
import {
  CLOUD_FINOPS_PRESETS,
  calculateCloudFinopsTco,
} from '../v5/cloudFinopsTcoEngine';
import {
  DEFAULT_COMPOSITE_DEPS,
  SLA_TIERS,
  calculateSlaUptimeBudget,
  computeCompositeAvailability,
  formatDurationSeconds,
} from '../v5/slaUptimeBudgetEngine';
import {
  VN_2026_REGION_MIN_WAGE,
  VN_BHXH_CAPS,
  calculatePitLaw109,
  calculateVnEmployerCost2026,
  exportVnEmployerCostCsv,
} from '../v5/vnBhxhSi2026Engine';

describe('Engine 24: SaaS Unit Economics (LTV/CAC, Payback, Rule-of-40, NRR, Magic Number)', () => {
  it('computes exact LTV, LTV/CAC ratio, and CAC Payback Months from ARPA, Gross Margin & Churn', () => {
    const res = calculateSaasUnitEconomics({
      arpaMonthlyUsd: 500,
      grossMarginPct: 80,
      monthlyLogoChurnPct: 2,
      monthlyExpansionPct: 3,
      cacUsd: 4000,
      endingArrUsd: 6_000_000,
      priorYearArrUsd: 4_000_000,
      ebitdaMarginPct: -5,
      quarterlyNetNewArrUsd: 600_000,
      priorQuarterSmSpendUsd: 2_000_000,
      annualNetBurnUsd: 1_000_000,
    });
    // Monthly GP = 400, Lifetime = 50 mo, LTV = 20,000, LTV:CAC = 5.0, Payback = 10 mo
    expect(res.monthlyGrossProfitPerUserUsd).toBe(400);
    expect(res.effectiveLifetimeMonths).toBe(50);
    expect(res.ltvUsd).toBe(20_000);
    expect(res.ltvCacRatio).toBe(5);
    expect(res.ltvCacTier).toBe('ELITE');
    expect(res.cacPaybackMonths).toBe(10);
    expect(res.paybackTier).toBe('ELITE');
  });

  it('compounds 12-month GRR (capped <=100%) and NRR (>100% when expansion > churn)', () => {
    const res = calculateSaasUnitEconomics(SAAS_PRESETS[0].input);
    expect(res.grrAnnualPct).toBeLessThan(100);
    expect(res.grrAnnualPct).toBeGreaterThan(85);
    expect(res.nrrAnnualPct).toBeGreaterThan(115);
  });

  it('computes Rule of 40 score as ARR Growth % + EBITDA Margin % and passes at >= 40%', () => {
    const plg = calculateSaasUnitEconomics(SAAS_PRESETS[1].input);
    // Growth (2.8M-2M)/2M = 40%, EBITDA = 22% -> Rule of 40 = 62%
    expect(plg.arrGrowthPct).toBe(40);
    expect(plg.ruleOf40Score).toBe(62);
    expect(plg.ruleOf40Pass).toBe(true);
  });

  it('fails Rule of 40 and flags DANGER LTV/CAC on high-churn stress preset', () => {
    const danger = calculateSaasUnitEconomics(SAAS_PRESETS[2].input);
    expect(danger.ruleOf40Pass).toBe(false);
    expect(danger.ltvCacTier).toBe('DANGER');
    expect(danger.ltvCacRatio).toBeLessThan(2);
  });

  it('calculates SaaS Magic Number = (Quarterly Net New ARR * 4) / Prior Qtr S&M Spend', () => {
    const res = calculateSaasUnitEconomics({
      ...SAAS_PRESETS[0].input,
      quarterlyNetNewArrUsd: 1_000_000,
      priorQuarterSmSpendUsd: 3_200_000,
    });
    expect(res.magicNumber).toBe(1.25);
    expect(res.magicTier).toBe('HYPER_EFFICIENT');
  });

  it('classifies Magic Number < 0.75 as INEFFICIENT and 0.75..0.99 as EFFICIENT', () => {
    const mid = calculateSaasUnitEconomics({
      ...SAAS_PRESETS[0].input,
      quarterlyNetNewArrUsd: 200_000,
      priorQuarterSmSpendUsd: 1_000_000,
    });
    expect(mid.magicNumber).toBe(0.8);
    expect(mid.magicTier).toBe('EFFICIENT');

    const low = calculateSaasUnitEconomics({
      ...SAAS_PRESETS[0].input,
      quarterlyNetNewArrUsd: 100_000,
      priorQuarterSmSpendUsd: 1_000_000,
    });
    expect(low.magicTier).toBe('INEFFICIENT');
  });

  it('computes Burn Multiple = Annual Net Burn / Annual Net New ARR and 0 when profitable', () => {
    const plg = calculateSaasUnitEconomics(SAAS_PRESETS[1].input);
    expect(plg.burnMultiple).toBe(0);

    const seriesB = calculateSaasUnitEconomics(SAAS_PRESETS[0].input);
    expect(seriesB.burnMultiple).toBeCloseTo(4_800_000 / 5_300_000, 2);
  });

  it('builds a 24-month cohort trajectory marking CAC payback recovery month', () => {
    const res = calculateSaasUnitEconomics(SAAS_PRESETS[0].input);
    expect(res.cohortTrajectory).toHaveLength(24);
    expect(res.cohortTrajectory[0].cacRecovered).toBe(false);
    expect(res.cohortTrajectory[23].cacRecovered).toBe(true);
  });

  it('caps effective lifetime at 120 months for ultra-low churn rates', () => {
    const res = calculateSaasUnitEconomics({ ...SAAS_PRESETS[0].input, monthlyLogoChurnPct: 0.1 });
    expect(res.effectiveLifetimeMonths).toBe(120);
  });

  it('sanitizes zero or negative inputs without producing NaN or Infinity', () => {
    const res = calculateSaasUnitEconomics({
      arpaMonthlyUsd: 0,
      grossMarginPct: 0,
      monthlyLogoChurnPct: 0,
      monthlyExpansionPct: -5,
      cacUsd: 0,
      endingArrUsd: 100,
      priorYearArrUsd: 0,
      ebitdaMarginPct: 0,
      quarterlyNetNewArrUsd: 0,
      priorQuarterSmSpendUsd: 0,
      annualNetBurnUsd: 0,
    });
    expect(Number.isFinite(res.ltvUsd)).toBe(true);
    expect(Number.isFinite(res.magicNumber)).toBe(true);
    expect(Number.isFinite(res.ruleOf40Score)).toBe(true);
  });

  it('provides 3 distinct SaaS presets with valid positive LTV outputs', () => {
    expect(SAAS_PRESETS).toHaveLength(3);
    for (const p of SAAS_PRESETS) {
      expect(calculateSaasUnitEconomics(p.input).ltvUsd).toBeGreaterThan(0);
    }
  });
});

describe('Engine 25: AWS vs GCP vs Azure vs Bare-Metal GPU/K8s 3-Year TCO Comparator', () => {
  it('returns all 4 providers (aws, gcp, azure, baremetal) with monotonic Year 1 < Year 2 < Year 3 totals', () => {
    const res = calculateCloudFinopsTco(CLOUD_FINOPS_PRESETS[0].input);
    expect(res.providers).toHaveLength(4);
    for (const p of res.providers) {
      expect(p.year2TotalUsd).toBe(p.year1TotalUsd * 2);
      expect(p.year3TotalUsd).toBe(p.year1TotalUsd * 3);
      expect(p.threeYearTcoUsd).toBe(p.totalMonthlyUsd * 36);
    }
  });

  it('demonstrates steep hyperscaler egress cost drag compared to bare-metal unmetered bandwidth', () => {
    const res = calculateCloudFinopsTco({
      ...CLOUD_FINOPS_PRESETS[1].input,
      egressTbPerMonth: 100,
    });
    const aws = res.providers.find((p) => p.id === 'aws')!;
    const bm = res.providers.find((p) => p.id === 'baremetal')!;
    expect(aws.egressMonthlyUsd).toBeGreaterThan(9000);
    expect(bm.egressMonthlyUsd).toBeLessThan(300);
  });

  it('applies 1-Year RI and 3-Year Savings Plan discounts monotonically vs On-Demand', () => {
    const onDemand = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[0].input, commitment: 'ON_DEMAND' });
    const ri1 = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[0].input, commitment: '1YR_RI' });
    const sp3 = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[0].input, commitment: '3YR_SP' });
    expect(onDemand.awsBaselineThreeYearUsd).toBeGreaterThan(ri1.awsBaselineThreeYearUsd);
    expect(ri1.awsBaselineThreeYearUsd).toBeGreaterThan(sp3.awsBaselineThreeYearUsd);
  });

  it('identifies bare-metal as cheapest 3-year winner for GPU-heavy clusters and computes hardware payback', () => {
    const res = calculateCloudFinopsTco(CLOUD_FINOPS_PRESETS[2].input);
    expect(res.cheapestProvider.id).toBe('baremetal');
    expect(res.maxThreeYearSavingsUsd).toBeGreaterThan(500_000);
    expect(res.bareMetalPaybackMonths).not.toBeNull();
    expect(res.bareMetalPaybackMonths!).toBeGreaterThan(0);
    expect(res.bareMetalPaybackMonths!).toBeLessThan(36);
  });

  it('charges $0 GPU cost when gpuTier is NONE even if gpuCount > 0', () => {
    const res = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[1].input, gpuTier: 'NONE', gpuCount: 4 });
    for (const p of res.providers) {
      expect(p.gpuMonthlyUsd).toBe(0);
    }
  });

  it('reflects Bare-Metal SRE FTE staffing overhead accurately in k8sAndOpsMonthlyUsd', () => {
    const res = calculateCloudFinopsTco({
      ...CLOUD_FINOPS_PRESETS[0].input,
      bareMetalOpsFte: 1.5,
      opsMonthlySalaryUsd: 5000,
    });
    const bm = res.providers.find((p) => p.id === 'baremetal')!;
    expect(bm.k8sAndOpsMonthlyUsd).toBe(7500);
  });

  it('scales GPU cluster costs proportionally from L40S < H100 < B200', () => {
    const l40 = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[0].input, gpuTier: 'L40S', gpuCount: 4 });
    const h100 = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[0].input, gpuTier: 'H100_80G', gpuCount: 4 });
    const b200 = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[0].input, gpuTier: 'B200_192G', gpuCount: 4 });
    expect(l40.awsBaselineThreeYearUsd).toBeLessThan(h100.awsBaselineThreeYearUsd);
    expect(h100.awsBaselineThreeYearUsd).toBeLessThan(b200.awsBaselineThreeYearUsd);
  });

  it('sets AWS savingsVsAwsPct to 0 and computes positive savings % for cheaper providers', () => {
    const res = calculateCloudFinopsTco(CLOUD_FINOPS_PRESETS[0].input);
    const aws = res.providers.find((p) => p.id === 'aws')!;
    const gcp = res.providers.find((p) => p.id === 'gcp')!;
    expect(aws.savingsVsAwsPct).toBe(0);
    expect(gcp.savingsVsAwsPct).toBeGreaterThan(0);
  });

  it('scales K8s control plane fees by cluster count on hyperscalers only', () => {
    const res = calculateCloudFinopsTco({ ...CLOUD_FINOPS_PRESETS[0].input, k8sClusters: 5 });
    const aws = res.providers.find((p) => p.id === 'aws')!;
    expect(aws.k8sAndOpsMonthlyUsd).toBe(5 * 73);
  });

  it('handles zero-resource edge input cleanly without division by zero', () => {
    const res = calculateCloudFinopsTco({
      vcpuCount: 0,
      ramGb: 0,
      gpuTier: 'NONE',
      gpuCount: 0,
      nvmeStorageTb: 0,
      egressTbPerMonth: 0,
      k8sClusters: 0,
      commitment: 'ON_DEMAND',
      bareMetalOpsFte: 0,
      opsMonthlySalaryUsd: 0,
    });
    expect(res.awsBaselineThreeYearUsd).toBe(0);
    expect(res.bareMetalPaybackMonths).toBeNull();
  });

  it('verifies all 3 cloud presets evaluate cleanly', () => {
    expect(CLOUD_FINOPS_PRESETS).toHaveLength(3);
    for (const p of CLOUD_FINOPS_PRESETS) {
      expect(calculateCloudFinopsTco(p.input).cheapestProvider.threeYearTcoUsd).toBeGreaterThan(0);
    }
  });
});

describe('Engine 26: SRE SLA Uptime & Multi-Window Error Budget Burn-Rate Calculator', () => {
  it('computes exact 99.9% (Three Nines) allowed downtime: 43m 12s/month and ~8h 45m/year', () => {
    const res = calculateSlaUptimeBudget(99.9, 10_000_000, 0);
    const month = res.windows.find((w) => w.period === 'month')!;
    const year = res.windows.find((w) => w.period === 'year')!;
    expect(month.allowedDowntimeSeconds).toBeCloseTo(2592, 1);
    expect(month.formattedDowntime).toBe('43m 12s');
    expect(month.allowedFailedRequests).toBe(10_000);
    expect(year.allowedDowntimeSeconds).toBeCloseTo(31557.6, 1);
  });

  it('computes exact 99.999% (Five Nines) allowed downtime: 25.9s/month and ~5m 16s/year', () => {
    const res = calculateSlaUptimeBudget(99.999, 100_000_000, 0);
    const month = res.windows.find((w) => w.period === 'month')!;
    const year = res.windows.find((w) => w.period === 'year')!;
    expect(month.allowedDowntimeSeconds).toBeCloseTo(25.92, 1);
    expect(year.allowedDowntimeSeconds).toBeCloseTo(315.58, 1);
    expect(month.allowedFailedRequests).toBe(1000);
  });

  it('generates Google SRE 3-tier multi-window burn-rate alerts (14.4x, 6.0x, 1.0x)', () => {
    const res = calculateSlaUptimeBudget(99.9, 50_000_000, 5);
    expect(res.burnRateTiers).toHaveLength(3);
    expect(res.burnRateTiers[0].burnRate).toBe(14.4);
    expect(res.burnRateTiers[0].exhaustionHours).toBe(50);
    expect(res.burnRateTiers[0].triggerErrorRatePct).toBeCloseTo(1.44, 3);
    expect(res.burnRateTiers[1].burnRate).toBe(6.0);
    expect(res.burnRateTiers[1].exhaustionHours).toBe(120);
  });

  it('tracks remaining error budget and flags budgetExhausted when incident minutes exceed budget', () => {
    const healthy = calculateSlaUptimeBudget(99.9, 10_000_000, 10);
    expect(healthy.budgetExhausted).toBe(false);
    expect(healthy.remainingBudgetPct).toBeGreaterThan(70);

    const burned = calculateSlaUptimeBudget(99.9, 10_000_000, 50);
    expect(burned.budgetExhausted).toBe(true);
    expect(burned.remainingBudgetPct).toBe(0);
  });

  it('computes composite serial availability strictly lower than weakest single component', () => {
    const serial = computeCompositeAvailability([
      { id: 'a', name: 'A', slaPct: 99.9, redundantReplicas: 1 },
      { id: 'b', name: 'B', slaPct: 99.9, redundantReplicas: 1 },
    ]);
    expect(serial).toBeLessThan(99.9);
    expect(serial).toBeCloseTo(99.8001, 4);
  });

  it('improves availability dramatically when active-active parallel replicas >= 2 are configured', () => {
    const spof = computeCompositeAvailability([{ id: 'api', name: 'API', slaPct: 99.0, redundantReplicas: 1 }]);
    const ha2 = computeCompositeAvailability([{ id: 'api', name: 'API', slaPct: 99.0, redundantReplicas: 2 }]);
    expect(spof).toBe(99);
    expect(ha2).toBe(99.99);
  });

  it('formats durations cleanly across ms, seconds, minutes, hours, and days', () => {
    expect(formatDurationSeconds(0)).toBe('0s');
    expect(formatDurationSeconds(0.45)).toBe('450ms');
    expect(formatDurationSeconds(42.5)).toBe('42.5s');
    expect(formatDurationSeconds(3665)).toBe('1h 1m 5s');
    expect(formatDurationSeconds(90_000)).toBe('1d 1h');
  });

  it('emits valid Prometheus Alerting Rule YAML with sanitized service name and exact thresholds', () => {
    const res = calculateSlaUptimeBudget(99.95, 50_000_000, 0, DEFAULT_COMPOSITE_DEPS, 'payments-api');
    expect(res.prometheusAlertYaml).toContain('groups:');
    expect(res.prometheusAlertYaml).toContain('payments-api_HighErrorBudgetBurnFast');
    expect(res.prometheusAlertYaml).toContain('job="payments-api"');
    expect(res.prometheusAlertYaml).toContain('ratio_rate1h');
    expect(res.prometheusAlertYaml).toContain('ratio_rate5m');
  });

  it('returns 100% composite availability when dependency list is empty', () => {
    expect(computeCompositeAvailability([])).toBe(100);
  });

  it('monotonically decreases allowed downtime across all 7 preset SLA_TIERS', () => {
    expect(SLA_TIERS).toHaveLength(7);
    let prev = Number.POSITIVE_INFINITY;
    for (const tier of SLA_TIERS) {
      const m = calculateSlaUptimeBudget(tier).windows.find((w) => w.period === 'month')!.allowedDowntimeSeconds;
      expect(m).toBeLessThan(prev);
      prev = m;
    }
  });

  it('computes all 5 standard reporting windows (day, week, month, quarter, year)', () => {
    const res = calculateSlaUptimeBudget(99.95);
    expect(res.windows.map((w) => w.period)).toEqual(['day', 'week', 'month', 'quarter', 'year']);
  });
});

describe('Engine 27: Vietnam 2026 Employer Total Cost (BHXH 17.5% / BHYT 3% / BHTN 1% / KPCD 2%)', () => {
  it('calculates exact 23.5% employer statutory contributions below insurance caps', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 30_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 0,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 1,
      bonusMonthsPerYear: 12,
      includeTradeUnion: true,
    });
    expect(res.employerBhxhRetirementVnd).toBe(4_200_000); // 14%
    expect(res.employerBhxhSicknessVnd).toBe(900_000); // 3%
    expect(res.employerBhxhAccidentVnd).toBe(150_000); // 0.5%
    expect(res.employerBhxhTotalVnd).toBe(5_250_000); // 17.5%
    expect(res.employerBhytVnd).toBe(900_000); // 3%
    expect(res.employerBhtnVnd).toBe(300_000); // 1%
    expect(res.employerKpcdVnd).toBe(600_000); // 2%
    expect(res.employerTotalStatutoryVnd).toBe(7_050_000); // 23.5%
    expect(res.employerTotalMonthlyCostVnd).toBe(37_050_000);
  });

  it('enforces statutory 46.8M BHXH/BHYT/KPCD cap and Region I 106.2M BHTN cap on high salaries', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 150_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 1,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 1,
      bonusMonthsPerYear: 12,
      includeTradeUnion: true,
    });
    expect(res.bhxhBaseVnd).toBe(VN_BHXH_CAPS.STATUTORY_46_8M);
    expect(res.bhtnBaseVnd).toBe(VN_2026_REGION_MIN_WAGE[1].bhtnCap);
    expect(res.employerBhxhTotalVnd).toBe(Math.round(46_800_000 * 0.175));
    expect(res.employerBhtnVnd).toBe(Math.round(106_200_000 * 0.01));
  });

  it('supports projected 50.6M 2026 BHXH cap toggle accurately', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 80_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 0,
      region: 1,
      capPolicy: 'PROJECTED_50_6M',
      headcount: 1,
      bonusMonthsPerYear: 12,
      includeTradeUnion: true,
    });
    expect(res.bhxhBaseVnd).toBe(50_600_000);
    expect(res.employerBhytVnd).toBe(Math.round(50_600_000 * 0.03));
  });

  it('applies distinct BHTN caps across Vietnam Regions I, II, III, and IV', () => {
    const caps = ([1, 2, 3, 4] as const).map(
      (region) =>
        calculateVnEmployerCost2026({
          grossSalaryVnd: 120_000_000,
          insurableSalaryOverrideVnd: null,
          dependents: 0,
          region,
          capPolicy: 'STATUTORY_46_8M',
          headcount: 1,
          bonusMonthsPerYear: 12,
          includeTradeUnion: true,
        }).bhtnBaseVnd,
    );
    expect(caps).toEqual([106_200_000, 94_600_000, 82_800_000, 74_000_000]);
  });

  it('computes 0 KPCD when includeTradeUnion is toggled off', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 30_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 0,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 1,
      bonusMonthsPerYear: 12,
      includeTradeUnion: false,
    });
    expect(res.employerKpcdVnd).toBe(0);
    expect(res.employerTotalStatutoryVnd).toBe(Math.round(30_000_000 * 0.215));
  });

  it('computes exact 2026 Law 109/2025 5-bracket PIT on taxable income', () => {
    expect(calculatePitLaw109(0)).toBe(0);
    expect(calculatePitLaw109(10_000_000)).toBe(500_000);
    // 10M*5% + 20M*10% + 30M*20% + 20M*30% = 14.5M
    expect(calculatePitLaw109(80_000_000)).toBe(14_500_000);
  });

  it('applies 15.5M personal + 6.2M dependent deductions yielding 0 PIT below threshold', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 24_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 1,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 1,
      bonusMonthsPerYear: 12,
      includeTradeUnion: true,
    });
    expect(res.personalDeductionVnd).toBe(15_500_000);
    expect(res.dependentDeductionVnd).toBe(6_200_000);
    expect(res.pit2026Vnd).toBe(0);
  });

  it('scales annual team employer cost across headcount and 13th-month Tet bonus (no SI on bonus)', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 40_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 0,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 10,
      bonusMonthsPerYear: 13,
      includeTradeUnion: true,
    });
    const expectedPerHead = res.employerTotalMonthlyCostVnd * 12 + 40_000_000;
    expect(res.annualPerHeadEmployerCostVnd).toBe(expectedPerHead);
    expect(res.annualTeamEmployerCostVnd).toBe(expectedPerHead * 10);
  });

  it('honors custom insurableSalaryOverrideVnd capped at gross salary', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 50_000_000,
      insurableSalaryOverrideVnd: 10_000_000,
      dependents: 0,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 1,
      bonusMonthsPerYear: 12,
      includeTradeUnion: true,
    });
    expect(res.bhxhBaseVnd).toBe(10_000_000);
    expect(res.bhtnBaseVnd).toBe(10_000_000);
  });

  it('computes Cost-to-Net multiplier > 1.0 and share percentages summing to 100%', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 50_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 0,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 1,
      bonusMonthsPerYear: 12,
      includeTradeUnion: true,
    });
    expect(res.costToNetMultiplier).toBeGreaterThan(1.3);
    expect(res.employeeNetShareOfCostPct + res.stateAndInsuranceSharePct).toBeCloseTo(100, 1);
  });

  it('exports UTF-8 BOM payroll CSV containing all statutory employer line items', () => {
    const res = calculateVnEmployerCost2026({
      grossSalaryVnd: 45_000_000,
      insurableSalaryOverrideVnd: null,
      dependents: 1,
      region: 1,
      capPolicy: 'STATUTORY_46_8M',
      headcount: 5,
      bonusMonthsPerYear: 13,
      includeTradeUnion: true,
    });
    const csv = exportVnEmployerCostCsv(res, 5);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Employer BHXH (17.5%)');
    expect(csv).toContain('Employer KPCD Trade Union (2.0%)');
    expect(csv).toContain('5 staff');
  });
});
