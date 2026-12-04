export type EquityTaxRegime =
  | 'VN_SECURITIES_0_1_PCT'
  | 'VN_CAPITAL_GAIN_20_PCT'
  | 'US_LTCG_20_PCT'
  | 'US_ORDINARY_35_PCT';

export interface EsopInput {
  totalOptions: number;
  strikePriceUsd: number;
  currentSharePriceUsd: number;
  companyTotalShares: number;
  vestingMonths: number;
  cliffMonths: number;
  seriesADilutionPct: number;
  seriesBDilutionPct: number;
  seriesCDilutionPct: number;
  taxRegime: EquityTaxRegime;
}

export interface VestingMilestone {
  month: number;
  vestedShares: number;
  vestedPct: number;
  unvestedShares: number;
  cumulativeValueAtCurrentUsd: number;
}

export interface DilutionStep {
  stage: string;
  dilutionPct: number;
  ownershipPct: number;
  retainedFactor: number;
}

export interface ExitScenarioRow {
  multiple: number;
  exitValuationUsd: number;
  dilutedSharePriceUsd: number;
  grossProceedsUsd: number;
  exerciseCostUsd: number;
  preTaxGainUsd: number;
  estimatedTaxUsd: number;
  netTakeHomeUsd: number;
  annualized4YrUsd: number;
  isUnderwater: boolean;
}

export interface EsopModelResult {
  initialOwnershipPct: number;
  finalDilutedOwnershipPct: number;
  totalDilutionPct: number;
  exerciseCostTotalUsd: number;
  currentPaperValueUsd: number;
  currentPaperGainUsd: number;
  vestingSchedule: VestingMilestone[];
  dilutionWaterfall: DilutionStep[];
  exitScenarios: ExitScenarioRow[];
}

export interface EsopPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  input: EsopInput;
}

export const ESOP_PRESETS: readonly EsopPreset[] = [
  {
    id: 'seed-staff-eng',
    labelVi: 'Seed Staff Engineer (0.50% ESOP)',
    labelEn: 'Seed Staff Engineer (0.50% Grant)',
    input: {
      totalOptions: 50_000,
      strikePriceUsd: 0.4,
      currentSharePriceUsd: 1.5,
      companyTotalShares: 10_000_000,
      vestingMonths: 48,
      cliffMonths: 12,
      seriesADilutionPct: 20,
      seriesBDilutionPct: 18,
      seriesCDilutionPct: 12,
      taxRegime: 'VN_SECURITIES_0_1_PCT',
    },
  },
  {
    id: 'series-a-architect',
    labelVi: 'Series A Architect (0.20% Grant)',
    labelEn: 'Series A Solution Architect (0.20% Grant)',
    input: {
      totalOptions: 25_000,
      strikePriceUsd: 1.8,
      currentSharePriceUsd: 4.0,
      companyTotalShares: 12_500_000,
      vestingMonths: 48,
      cliffMonths: 12,
      seriesADilutionPct: 0,
      seriesBDilutionPct: 18,
      seriesCDilutionPct: 14,
      taxRegime: 'US_LTCG_20_PCT',
    },
  },
  {
    id: 'late-stage-series-c',
    labelVi: 'Pre-IPO Series C Principal (High Strike)',
    labelEn: 'Pre-IPO Series C Principal (High Strike)',
    input: {
      totalOptions: 15_000,
      strikePriceUsd: 9.5,
      currentSharePriceUsd: 14.0,
      companyTotalShares: 25_000_000,
      vestingMonths: 48,
      cliffMonths: 12,
      seriesADilutionPct: 0,
      seriesBDilutionPct: 0,
      seriesCDilutionPct: 10,
      taxRegime: 'US_ORDINARY_35_PCT',
    },
  },
];

export function computeVestedSharesAtMonth(
  totalOptions: number,
  month: number,
  vestingMonths: number,
  cliffMonths: number,
): number {
  const total = Math.max(0, Math.floor(totalOptions));
  const vMonths = Math.max(1, Math.floor(vestingMonths));
  const cliff = Math.max(0, Math.min(vMonths, Math.floor(cliffMonths)));
  if (month < cliff) return 0;
  if (month >= vMonths) return total;
  return Math.floor((total * month) / vMonths);
}

export function estimateExitTax(
  grossProceedsUsd: number,
  preTaxGainUsd: number,
  regime: EquityTaxRegime,
): number {
  if (preTaxGainUsd <= 0) return 0;
  switch (regime) {
    case 'VN_SECURITIES_0_1_PCT':
      return Math.round(grossProceedsUsd * 0.001);
    case 'VN_CAPITAL_GAIN_20_PCT':
      return Math.round(preTaxGainUsd * 0.2);
    case 'US_LTCG_20_PCT':
      return Math.round(preTaxGainUsd * 0.2);
    case 'US_ORDINARY_35_PCT':
      return Math.round(preTaxGainUsd * 0.35);
  }
}

export function calculateEsopModel(input: EsopInput): EsopModelResult {
  const totalOptions = Math.max(0, Math.floor(input.totalOptions));
  const strike = Math.max(0, input.strikePriceUsd);
  const currentPrice = Math.max(0.01, input.currentSharePriceUsd);
  const totalShares = Math.max(1, Math.floor(input.companyTotalShares));
  const vMonths = Math.max(12, Math.min(72, Math.floor(input.vestingMonths)));
  const cliff = Math.max(0, Math.min(vMonths, Math.floor(input.cliffMonths)));

  const initialOwnershipPct = (totalOptions / totalShares) * 100;

  const rounds: { stage: string; pct: number }[] = [
    { stage: 'Grant (Initial)', pct: 0 },
    { stage: 'Series A', pct: Math.max(0, Math.min(80, input.seriesADilutionPct)) },
    { stage: 'Series B', pct: Math.max(0, Math.min(80, input.seriesBDilutionPct)) },
    { stage: 'Series C / Pre-IPO', pct: Math.max(0, Math.min(80, input.seriesCDilutionPct)) },
  ];

  const dilutionWaterfall: DilutionStep[] = [];
  let retainedFactor = 1;
  for (const r of rounds) {
    retainedFactor *= 1 - r.pct / 100;
    dilutionWaterfall.push({
      stage: r.stage,
      dilutionPct: r.pct,
      ownershipPct: Number((initialOwnershipPct * retainedFactor).toFixed(4)),
      retainedFactor: Number(retainedFactor.toFixed(4)),
    });
  }

  const finalDilutedOwnershipPct = Number((initialOwnershipPct * retainedFactor).toFixed(4));
  const totalDilutionPct = Number(((1 - retainedFactor) * 100).toFixed(1));
  const exerciseCostTotalUsd = Math.round(totalOptions * strike);
  const currentPaperValueUsd = Math.round(totalOptions * currentPrice);
  const currentPaperGainUsd = Math.max(0, currentPaperValueUsd - exerciseCostTotalUsd);

  // Vesting schedule across key checkpoints (0, 6, 11, 12, 18, 24, 30, 36, 42, 48)
  const checkMonths = new Set<number>([0, Math.max(0, cliff - 1), cliff]);
  for (let m = 6; m <= vMonths; m += 6) checkMonths.add(m);
  checkMonths.add(vMonths);

  const vestingSchedule: VestingMilestone[] = [...checkMonths]
    .filter((m) => m <= vMonths)
    .sort((a, b) => a - b)
    .map((m) => {
      const vested = computeVestedSharesAtMonth(totalOptions, m, vMonths, cliff);
      return {
        month: m,
        vestedShares: vested,
        vestedPct: totalOptions > 0 ? Number(((vested / totalOptions) * 100).toFixed(1)) : 0,
        unvestedShares: Math.max(0, totalOptions - vested),
        cumulativeValueAtCurrentUsd: Math.round(vested * currentPrice),
      };
    });

  // Exit scenarios at 1x, 2x, 3x, 5x, 10x current company valuation
  const currentValuationUsd = totalShares * currentPrice;
  const multiples = [1, 2, 3, 5, 10];
  const exitScenarios: ExitScenarioRow[] = multiples.map((mult) => {
    const exitValuationUsd = currentValuationUsd * mult;
    const dilutedSharePriceUsd = Number((currentPrice * mult * retainedFactor).toFixed(2));
    const grossProceedsUsd = Math.round(totalOptions * dilutedSharePriceUsd);
    const isUnderwater = dilutedSharePriceUsd <= strike;
    const preTaxGainUsd = isUnderwater ? 0 : Math.max(0, grossProceedsUsd - exerciseCostTotalUsd);
    const estimatedTaxUsd = isUnderwater
      ? 0
      : estimateExitTax(grossProceedsUsd, preTaxGainUsd, input.taxRegime);
    const netTakeHomeUsd = isUnderwater ? 0 : Math.max(0, preTaxGainUsd - estimatedTaxUsd);

    return {
      multiple: mult,
      exitValuationUsd: Math.round(exitValuationUsd),
      dilutedSharePriceUsd,
      grossProceedsUsd,
      exerciseCostUsd: exerciseCostTotalUsd,
      preTaxGainUsd,
      estimatedTaxUsd,
      netTakeHomeUsd,
      annualized4YrUsd: Math.round(netTakeHomeUsd / (vMonths / 12)),
      isUnderwater,
    };
  });

  return {
    initialOwnershipPct: Number(initialOwnershipPct.toFixed(4)),
    finalDilutedOwnershipPct,
    totalDilutionPct,
    exerciseCostTotalUsd,
    currentPaperValueUsd,
    currentPaperGainUsd,
    vestingSchedule,
    dilutionWaterfall,
    exitScenarios,
  };
}
