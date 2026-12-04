export type SourceCurrency = 'USD' | 'EUR';
export type RailId = 'wise' | 'deel' | 'wire' | 'payoneer';

export interface FxRemittanceInput {
  amount: number;
  currency: SourceCurrency;
  midMarketVndRate: number;
  transfersPerYear: number;
}

export interface RemittanceRailResult {
  id: RailId;
  name: string;
  settlementSpeedEn: string;
  settlementSpeedVi: string;
  fixedFeeSource: number;
  pctFeeRate: number;
  fxMarkupPct: number;
  appliedVndRate: number;
  amountAfterFixedFeesSource: number;
  grossMidMarketVnd: number;
  netReceivedVnd: number;
  totalDragVnd: number;
  effectiveCostPct: number;
  annualDragVnd: number;
  deltaVsBestVnd: number;
  isBest: boolean;
}

export interface FxRemittanceComparison {
  input: FxRemittanceInput;
  grossMidMarketVnd: number;
  rails: RemittanceRailResult[];
  bestRail: RemittanceRailResult;
  worstRail: RemittanceRailResult;
  annualSavingsBestVsWorstVnd: number;
}

export const DEFAULT_MID_RATES: Record<SourceCurrency, number> = {
  USD: 25_450,
  EUR: 27_600,
};

interface RailFeeModel {
  id: RailId;
  name: string;
  settlementSpeedEn: string;
  settlementSpeedVi: string;
  fixedFeeByCurrency: Record<SourceCurrency, number>;
  pctFeeByCurrency: Record<SourceCurrency, number>;
  fxMarkupPct: number;
  vnReceivingFeeVnd: number;
}

const RAIL_MODELS: readonly RailFeeModel[] = [
  {
    id: 'wise',
    name: 'Wise (Mid-Market Local Rail)',
    settlementSpeedEn: 'Instant – 4 hours (NAPAS)',
    settlementSpeedVi: 'Tức thì – 4 giờ (NAPAS)',
    fixedFeeByCurrency: { USD: 1.25, EUR: 1.1 },
    pctFeeByCurrency: { USD: 0.42, EUR: 0.48 },
    fxMarkupPct: 0.0,
    vnReceivingFeeVnd: 0,
  },
  {
    id: 'deel',
    name: 'Deel (Local VND Withdrawal)',
    settlementSpeedEn: '1 – 2 business days',
    settlementSpeedVi: '1 – 2 ngày làm việc',
    fixedFeeByCurrency: { USD: 5.0, EUR: 5.0 },
    pctFeeByCurrency: { USD: 0.0, EUR: 0.0 },
    fxMarkupPct: 1.25,
    vnReceivingFeeVnd: 0,
  },
  {
    id: 'payoneer',
    name: 'Payoneer (Bank Withdrawal)',
    settlementSpeedEn: '1 – 3 business days',
    settlementSpeedVi: '1 – 3 ngày làm việc',
    fixedFeeByCurrency: { USD: 0.0, EUR: 0.0 },
    pctFeeByCurrency: { USD: 0.0, EUR: 0.0 },
    fxMarkupPct: 2.0,
    vnReceivingFeeVnd: 0,
  },
  {
    id: 'wire',
    name: 'SWIFT Bank Wire (Correspondent)',
    settlementSpeedEn: '2 – 5 business days',
    settlementSpeedVi: '2 – 5 ngày làm việc',
    fixedFeeByCurrency: { USD: 45.0, EUR: 40.0 }, // Outgoing + Intermediary lift
    pctFeeByCurrency: { USD: 0.05, EUR: 0.05 }, // VN bank inward fee 0.05%
    fxMarkupPct: 1.15, // Bank TT buying rate spread
    vnReceivingFeeVnd: 220_000, // Min VN inward wire fee + VAT
  },
];

export function compareFxRemittanceRails(input: FxRemittanceInput): FxRemittanceComparison {
  const amount = Math.max(50, input.amount);
  const midRate = Math.max(1000, input.midMarketVndRate);
  const transfersPerYear = Math.max(1, Math.min(52, Math.floor(input.transfersPerYear)));
  const grossMidMarketVnd = Math.round(amount * midRate);

  const rawRails: RemittanceRailResult[] = RAIL_MODELS.map((model) => {
    const fixedFee = model.fixedFeeByCurrency[input.currency];
    const pctFee = model.pctFeeByCurrency[input.currency];
    const pctFeeSource = amount * (pctFee / 100);
    const amountAfterFees = Math.max(0, amount - fixedFee - pctFeeSource);
    const appliedVndRate = Number((midRate * (1 - model.fxMarkupPct / 100)).toFixed(2));
    const netReceivedVnd = Math.max(
      0,
      Math.round(amountAfterFees * appliedVndRate - model.vnReceivingFeeVnd),
    );
    const totalDragVnd = Math.max(0, grossMidMarketVnd - netReceivedVnd);
    const effectiveCostPct =
      grossMidMarketVnd > 0 ? Number(((totalDragVnd / grossMidMarketVnd) * 100).toFixed(2)) : 0;

    return {
      id: model.id,
      name: model.name,
      settlementSpeedEn: model.settlementSpeedEn,
      settlementSpeedVi: model.settlementSpeedVi,
      fixedFeeSource: fixedFee,
      pctFeeRate: pctFee,
      fxMarkupPct: model.fxMarkupPct,
      appliedVndRate,
      amountAfterFixedFeesSource: Number(amountAfterFees.toFixed(2)),
      grossMidMarketVnd,
      netReceivedVnd,
      totalDragVnd,
      effectiveCostPct,
      annualDragVnd: totalDragVnd * transfersPerYear,
      deltaVsBestVnd: 0,
      isBest: false,
    };
  });

  const sorted = [...rawRails].sort((a, b) => b.netReceivedVnd - a.netReceivedVnd);
  const bestNet = sorted[0].netReceivedVnd;
  const rails = sorted.map((r, idx) => ({
    ...r,
    isBest: idx === 0,
    deltaVsBestVnd: Math.max(0, bestNet - r.netReceivedVnd),
  }));

  const bestRail = rails[0];
  const worstRail = rails[rails.length - 1];

  return {
    input: { amount, currency: input.currency, midMarketVndRate: midRate, transfersPerYear },
    grossMidMarketVnd,
    rails,
    bestRail,
    worstRail,
    annualSavingsBestVsWorstVnd: (bestRail.netReceivedVnd - worstRail.netReceivedVnd) * transfersPerYear,
  };
}
