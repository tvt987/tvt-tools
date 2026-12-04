export interface SaasUnitEconInput {
  arpaMonthlyUsd: number;
  grossMarginPct: number;
  monthlyLogoChurnPct: number;
  monthlyExpansionPct: number;
  cacUsd: number;
  endingArrUsd: number;
  priorYearArrUsd: number;
  ebitdaMarginPct: number;
  quarterlyNetNewArrUsd: number;
  priorQuarterSmSpendUsd: number;
  annualNetBurnUsd: number;
}

export interface SaasCohortMonth {
  month: number;
  retainedCustomersPct: number;
  netRevenuePct: number;
  cumulativeGrossProfitUsd: number;
  cacRecovered: boolean;
}

export interface SaasUnitEconResult {
  monthlyGrossProfitPerUserUsd: number;
  effectiveLifetimeMonths: number;
  ltvUsd: number;
  ltvCacRatio: number;
  ltvCacTier: 'ELITE' | 'HEALTHY' | 'WATCH' | 'DANGER';
  cacPaybackMonths: number;
  paybackTier: 'ELITE' | 'HEALTHY' | 'SLOW';
  grrAnnualPct: number;
  nrrAnnualPct: number;
  arrGrowthPct: number;
  ruleOf40Score: number;
  ruleOf40Pass: boolean;
  magicNumber: number;
  magicTier: 'HYPER_EFFICIENT' | 'EFFICIENT' | 'INEFFICIENT';
  burnMultiple: number;
  cohortTrajectory: SaasCohortMonth[];
}

export interface SaasPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  input: SaasUnitEconInput;
}

export const SAAS_PRESETS: readonly SaasPreset[] = [
  {
    id: 'series-b-enterprise',
    labelVi: 'Series B Enterprise SaaS (NRR 118%)',
    labelEn: 'Series B Enterprise SaaS (118% NRR)',
    input: {
      arpaMonthlyUsd: 1200,
      grossMarginPct: 82,
      monthlyLogoChurnPct: 0.9,
      monthlyExpansionPct: 2.3,
      cacUsd: 11500,
      endingArrUsd: 14_500_000,
      priorYearArrUsd: 9_200_000,
      ebitdaMarginPct: -8,
      quarterlyNetNewArrUsd: 1_550_000,
      priorQuarterSmSpendUsd: 5_400_000,
      annualNetBurnUsd: 4_800_000,
    },
  },
  {
    id: 'bootstrapped-plg',
    labelVi: 'PLG Bootstrapped Lãi Cao (Rule of 40 = 62%)',
    labelEn: 'Bootstrapped PLG Cash Cow (Rule of 40 = 62%)',
    input: {
      arpaMonthlyUsd: 99,
      grossMarginPct: 88,
      monthlyLogoChurnPct: 2.2,
      monthlyExpansionPct: 1.5,
      cacUsd: 380,
      endingArrUsd: 2_800_000,
      priorYearArrUsd: 2_000_000,
      ebitdaMarginPct: 22,
      quarterlyNetNewArrUsd: 240_000,
      priorQuarterSmSpendUsd: 780_000,
      annualNetBurnUsd: 0,
    },
  },
  {
    id: 'high-churn-warning',
    labelVi: 'Cảnh báo Churn Cao (LTV/CAC < 2.5x)',
    labelEn: 'High-Churn Stress Case (LTV/CAC < 2.5x)',
    input: {
      arpaMonthlyUsd: 49,
      grossMarginPct: 70,
      monthlyLogoChurnPct: 6.5,
      monthlyExpansionPct: 0.5,
      cacUsd: 420,
      endingArrUsd: 950_000,
      priorYearArrUsd: 820_000,
      ebitdaMarginPct: -35,
      quarterlyNetNewArrUsd: 45_000,
      priorQuarterSmSpendUsd: 380_000,
      annualNetBurnUsd: 900_000,
    },
  },
];

export function calculateSaasUnitEconomics(input: SaasUnitEconInput): SaasUnitEconResult {
  const arpa = Math.max(1, input.arpaMonthlyUsd);
  const gm = Math.max(0.05, Math.min(1, input.grossMarginPct / 100));
  const churn = Math.max(0.001, Math.min(0.95, input.monthlyLogoChurnPct / 100));
  const expansion = Math.max(0, Math.min(0.5, input.monthlyExpansionPct / 100));
  const cac = Math.max(1, input.cacUsd);

  const monthlyGrossProfit = arpa * gm;
  const effectiveLifetimeMonths = Math.min(120, 1 / churn);
  const ltvUsd = monthlyGrossProfit * effectiveLifetimeMonths;
  const ltvCacRatio = ltvUsd / cac;
  const cacPaybackMonths = cac / monthlyGrossProfit;

  const grrAnnualPct = Math.min(100, Math.pow(1 - churn, 12) * 100);
  const netMonthlyFactor = Math.max(0.05, 1 - churn + expansion);
  const nrrAnnualPct = Math.pow(netMonthlyFactor, 12) * 100;

  const priorArr = Math.max(1, input.priorYearArrUsd);
  const netNewAnnualArr = input.endingArrUsd - priorArr;
  const arrGrowthPct = (netNewAnnualArr / priorArr) * 100;
  const ruleOf40Score = arrGrowthPct + input.ebitdaMarginPct;

  const smSpend = Math.max(1, input.priorQuarterSmSpendUsd);
  const magicNumber = (input.quarterlyNetNewArrUsd * 4) / smSpend;

  const burnMultiple =
    input.annualNetBurnUsd <= 0
      ? 0
      : netNewAnnualArr > 0
        ? input.annualNetBurnUsd / netNewAnnualArr
        : 99.9;

  const cohortTrajectory: SaasCohortMonth[] = [];
  let cumProfit = 0;
  for (let m = 1; m <= 24; m++) {
    const retained = Math.pow(1 - churn, m);
    const netRevFactor = Math.pow(netMonthlyFactor, m);
    cumProfit += monthlyGrossProfit * netRevFactor;
    cohortTrajectory.push({
      month: m,
      retainedCustomersPct: Number((retained * 100).toFixed(1)),
      netRevenuePct: Number((netRevFactor * 100).toFixed(1)),
      cumulativeGrossProfitUsd: Math.round(cumProfit),
      cacRecovered: cumProfit >= cac,
    });
  }

  const ltvCacTier: SaasUnitEconResult['ltvCacTier'] =
    ltvCacRatio >= 5 ? 'ELITE' : ltvCacRatio >= 3 ? 'HEALTHY' : ltvCacRatio >= 2 ? 'WATCH' : 'DANGER';

  const paybackTier: SaasUnitEconResult['paybackTier'] =
    cacPaybackMonths <= 12 ? 'ELITE' : cacPaybackMonths <= 18 ? 'HEALTHY' : 'SLOW';

  const magicTier: SaasUnitEconResult['magicTier'] =
    magicNumber >= 1.0 ? 'HYPER_EFFICIENT' : magicNumber >= 0.75 ? 'EFFICIENT' : 'INEFFICIENT';

  return {
    monthlyGrossProfitPerUserUsd: Number(monthlyGrossProfit.toFixed(2)),
    effectiveLifetimeMonths: Number(effectiveLifetimeMonths.toFixed(1)),
    ltvUsd: Math.round(ltvUsd),
    ltvCacRatio: Number(ltvCacRatio.toFixed(2)),
    ltvCacTier,
    cacPaybackMonths: Number(cacPaybackMonths.toFixed(1)),
    paybackTier,
    grrAnnualPct: Number(grrAnnualPct.toFixed(1)),
    nrrAnnualPct: Number(nrrAnnualPct.toFixed(1)),
    arrGrowthPct: Number(arrGrowthPct.toFixed(1)),
    ruleOf40Score: Number(ruleOf40Score.toFixed(1)),
    ruleOf40Pass: ruleOf40Score >= 40,
    magicNumber: Number(magicNumber.toFixed(2)),
    magicTier,
    burnMultiple: Number(burnMultiple.toFixed(2)),
    cohortTrajectory,
  };
}
