export type TaxRegime = '2026_LAW_109' | '2025_LEGACY';
export type WageRegion = 1 | 2 | 3 | 4;

export interface TaxBracketRule {
  label: string;
  lower: number;
  upper: number; // Infinity for top bracket
  rate: number;
}

export interface RegimeConfig {
  id: TaxRegime;
  selfDeduction: number;
  dependentDeduction: number;
  bhxhBhytCap: number;
  regionalMinWages: Record<WageRegion, number>;
  brackets: readonly TaxBracketRule[];
}

export const TAX_REGIMES: Record<TaxRegime, RegimeConfig> = {
  '2026_LAW_109': {
    id: '2026_LAW_109',
    selfDeduction: 15_500_000,
    dependentDeduction: 6_200_000,
    bhxhBhytCap: 50_600_000,
    regionalMinWages: {
      1: 5_310_000,
      2: 4_730_000,
      3: 4_140_000,
      4: 3_700_000,
    },
    brackets: [
      { label: '0 – 10M', lower: 0, upper: 10_000_000, rate: 0.05 },
      { label: '10M – 30M', lower: 10_000_000, upper: 30_000_000, rate: 0.10 },
      { label: '30M – 60M', lower: 30_000_000, upper: 60_000_000, rate: 0.20 },
      { label: '60M – 100M', lower: 60_000_000, upper: 100_000_000, rate: 0.30 },
      { label: '> 100M', lower: 100_000_000, upper: Number.POSITIVE_INFINITY, rate: 0.35 },
    ],
  },
  '2025_LEGACY': {
    id: '2025_LEGACY',
    selfDeduction: 11_000_000,
    dependentDeduction: 4_400_000,
    bhxhBhytCap: 46_800_000,
    regionalMinWages: {
      1: 4_960_000,
      2: 4_410_000,
      3: 3_860_000,
      4: 3_450_000,
    },
    brackets: [
      { label: '0 – 5M', lower: 0, upper: 5_000_000, rate: 0.05 },
      { label: '5M – 10M', lower: 5_000_000, upper: 10_000_000, rate: 0.10 },
      { label: '10M – 18M', lower: 10_000_000, upper: 18_000_000, rate: 0.15 },
      { label: '18M – 32M', lower: 18_000_000, upper: 32_000_000, rate: 0.20 },
      { label: '32M – 52M', lower: 32_000_000, upper: 52_000_000, rate: 0.25 },
      { label: '52M – 80M', lower: 52_000_000, upper: 80_000_000, rate: 0.30 },
      { label: '> 80M', lower: 80_000_000, upper: Number.POSITIVE_INFINITY, rate: 0.35 },
    ],
  },
};

export interface SalaryInput {
  amount: number;
  dependents: number;
  region: WageRegion;
  regime: TaxRegime;
  customInsuranceBase?: number; // undefined = full gross
  includeTradeUnion?: boolean;
}

export interface PitBracketBreakdown {
  label: string;
  rate: number;
  taxableSlice: number;
  taxAmount: number;
}

export interface SalaryResult {
  regime: TaxRegime;
  gross: number;
  insuranceBase: number;
  bhxh: number;
  bhyt: number;
  bhtn: number;
  totalInsurance: number;
  incomeBeforeTax: number;
  selfDeduction: number;
  dependentDeduction: number;
  taxableIncome: number;
  pitBrackets: PitBracketBreakdown[];
  totalPit: number;
  net: number;
  effectiveTaxRate: number;
  employerBhxh: number;
  employerBhyt: number;
  employerBhtn: number;
  employerTradeUnion: number;
  totalEmployerCost: number;
}

export interface RegimeComparison {
  law2026: SalaryResult;
  law2025: SalaryResult;
  monthlyNetGain: number;
  annualNetGain: number;
  monthlyPitSaved: number;
}

export interface ContractorComparison {
  fullTimeMonthlyNet: number;
  fullTimeAnnualNet: number; // includes 13th month optional
  fullTimeEmployerTotalAnnual: number;
  contractorGrossMonthly: number;
  contractorPit10MonthlyNet: number;
  contractorHkd7MonthlyNet: number;
  contractorPit10AnnualNet: number;
  monthlyCashDeltaPit10: number;
  annualCashDeltaPit10: number;
}

export function calculateProgressivePit(
  taxableIncome: number,
  brackets: readonly TaxBracketRule[],
): { total: number; breakdown: PitBracketBreakdown[] } {
  const safeTaxable = Math.max(0, taxableIncome);
  let total = 0;
  const breakdown: PitBracketBreakdown[] = [];

  for (const b of brackets) {
    const slice =
      safeTaxable > b.lower
        ? Math.min(safeTaxable, b.upper) - b.lower
        : 0;
    const taxAmount = Math.round(slice * b.rate);
    total += taxAmount;
    breakdown.push({
      label: b.label,
      rate: b.rate,
      taxableSlice: Math.round(slice),
      taxAmount,
    });
  }

  return { total, breakdown };
}

export function calculateGrossToNet(input: SalaryInput): SalaryResult {
  const cfg = TAX_REGIMES[input.regime];
  const gross = Math.max(0, Math.round(input.amount));
  const dependents = Math.max(0, Math.floor(input.dependents));

  const insBaseInput =
    input.customInsuranceBase !== undefined && input.customInsuranceBase > 0
      ? Math.min(gross, Math.round(input.customInsuranceBase))
      : gross;

  const bhxhBhytBase = Math.min(insBaseInput, cfg.bhxhBhytCap);
  const bhtnCap = cfg.regionalMinWages[input.region] * 20;
  const bhtnBase = Math.min(insBaseInput, bhtnCap);

  const bhxh = Math.round(bhxhBhytBase * 0.08);
  const bhyt = Math.round(bhxhBhytBase * 0.015);
  const bhtn = Math.round(bhtnBase * 0.01);
  const totalInsurance = bhxh + bhyt + bhtn;

  const incomeBeforeTax = Math.max(0, gross - totalInsurance);
  const selfDeduction = cfg.selfDeduction;
  const dependentDeduction = dependents * cfg.dependentDeduction;
  const taxableIncome = Math.max(0, incomeBeforeTax - selfDeduction - dependentDeduction);

  const { total: totalPit, breakdown: pitBrackets } = calculateProgressivePit(
    taxableIncome,
    cfg.brackets,
  );

  const net = Math.max(0, incomeBeforeTax - totalPit);
  const effectiveTaxRate = gross > 0 ? (totalPit / gross) * 100 : 0;

  const employerBhxh = Math.round(bhxhBhytBase * 0.175);
  const employerBhyt = Math.round(bhxhBhytBase * 0.03);
  const employerBhtn = Math.round(bhtnBase * 0.01);
  const employerTradeUnion = input.includeTradeUnion === false ? 0 : Math.round(bhxhBhytBase * 0.02);
  const totalEmployerCost = gross + employerBhxh + employerBhyt + employerBhtn + employerTradeUnion;

  return {
    regime: input.regime,
    gross,
    insuranceBase: insBaseInput,
    bhxh,
    bhyt,
    bhtn,
    totalInsurance,
    incomeBeforeTax,
    selfDeduction,
    dependentDeduction,
    taxableIncome,
    pitBrackets,
    totalPit,
    net,
    effectiveTaxRate,
    employerBhxh,
    employerBhyt,
    employerBhtn,
    employerTradeUnion,
    totalEmployerCost,
  };
}

/**
 * Exact Net -> Gross inverse solver via binary search (accurate within <= 1 VND).
 */
export function calculateNetToGross(input: SalaryInput): SalaryResult {
  const targetNet = Math.max(0, Math.round(input.amount));
  if (targetNet === 0) {
    return calculateGrossToNet({ ...input, amount: 0 });
  }

  let low = targetNet;
  let high = Math.max(targetNet * 2, targetNet + 50_000_000);
  while (calculateGrossToNet({ ...input, amount: high }).net < targetNet) {
    high *= 2;
    if (high > 100_000_000_000) break;
  }

  let bestGross = high;
  let bestDiff = Number.POSITIVE_INFINITY;

  for (let i = 0; i < 64 && low <= high; i++) {
    const mid = Math.floor((low + high) / 2);
    const res = calculateGrossToNet({ ...input, amount: mid });
    const diff = Math.abs(res.net - targetNet);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestGross = mid;
    }
    if (res.net === targetNet) {
      bestGross = mid;
      break;
    }
    if (res.net < targetNet) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return calculateGrossToNet({ ...input, amount: bestGross });
}

export function compare2026Vs2025(
  mode: 'gross-to-net' | 'net-to-gross',
  baseInput: Omit<SalaryInput, 'regime'>,
): RegimeComparison {
  const solver = mode === 'gross-to-net' ? calculateGrossToNet : calculateNetToGross;
  const law2026 = solver({ ...baseInput, regime: '2026_LAW_109' });
  const law2025 = solver({ ...baseInput, regime: '2025_LEGACY' });

  const monthlyNetGain =
    mode === 'gross-to-net'
      ? law2026.net - law2025.net
      : law2025.gross - law2026.gross;

  return {
    law2026,
    law2025,
    monthlyNetGain,
    annualNetGain: monthlyNetGain * 12,
    monthlyPitSaved: law2025.totalPit - law2026.totalPit,
  };
}

export function compareContractorVsFullTime(
  fullTimeResult: SalaryResult,
  monthsPerYear = 13,
): ContractorComparison {
  const contractorGrossMonthly = fullTimeResult.gross;
  // Vietnam non-labor-contract service withholding: 10% flat PIT on payments >= 2M VND
  const contractorPit10MonthlyNet = Math.round(contractorGrossMonthly * 0.9);
  // Household business IT service tax rate: 5% VAT + 2% PIT = 7% total
  const contractorHkd7MonthlyNet = Math.round(contractorGrossMonthly * 0.93);

  const fullTimeAnnualNet = fullTimeResult.net * monthsPerYear;
  const contractorPit10AnnualNet = contractorPit10MonthlyNet * 12;

  return {
    fullTimeMonthlyNet: fullTimeResult.net,
    fullTimeAnnualNet,
    fullTimeEmployerTotalAnnual: fullTimeResult.totalEmployerCost * monthsPerYear,
    contractorGrossMonthly,
    contractorPit10MonthlyNet,
    contractorHkd7MonthlyNet,
    contractorPit10AnnualNet,
    monthlyCashDeltaPit10: contractorPit10MonthlyNet - fullTimeResult.net,
    annualCashDeltaPit10: contractorPit10AnnualNet - fullTimeAnnualNet,
  };
}

export function exportPayslipCsv(result: SalaryResult, employeeName = 'Truong Van Tinh'): string {
  const BOM = '\uFEFF';
  const rows: [string, string][] = [
    ['Item', 'Amount (VND)'],
    ['Employee', employeeName],
    ['Tax Regime', result.regime === '2026_LAW_109' ? 'Vietnam 2026 Law 109/2025/QH15' : 'Vietnam 2025 Legacy Law'],
    ['Gross Salary', String(result.gross)],
    ['Insurance Base', String(result.insuranceBase)],
    ['Social Insurance (BHXH 8%)', String(-result.bhxh)],
    ['Health Insurance (BHYT 1.5%)', String(-result.bhyt)],
    ['Unemployment Insurance (BHTN 1%)', String(-result.bhtn)],
    ['Income Before Tax', String(result.incomeBeforeTax)],
    ['Personal Deduction', String(-result.selfDeduction)],
    ['Dependent Deduction', String(-result.dependentDeduction)],
    ['Taxable Income', String(result.taxableIncome)],
    ['Personal Income Tax (PIT)', String(-result.totalPit)],
    ['Net Take-Home Salary', String(result.net)],
    ['Employer BHXH (17.5%)', String(result.employerBhxh)],
    ['Employer BHYT (3%)', String(result.employerBhyt)],
    ['Employer BHTN (1%)', String(result.employerBhtn)],
    ['Employer Trade Union (2%)', String(result.employerTradeUnion)],
    ['Total Employer Cost', String(result.totalEmployerCost)],
  ];
  return BOM + rows.map(([k, v]) => `"${k.replace(/"/g, '""')}","${v}"`).join('\r\n');
}
