export type VnRegionId = 1 | 2 | 3 | 4;
export type BhxhCapPolicy = 'STATUTORY_46_8M' | 'PROJECTED_50_6M';

export interface VnEmployerCostInput {
  grossSalaryVnd: number;
  insurableSalaryOverrideVnd: number | null;
  dependents: number;
  region: VnRegionId;
  capPolicy: BhxhCapPolicy;
  headcount: number;
  bonusMonthsPerYear: number; // e.g., 13 for 13th-month Tet salary
  includeTradeUnion: boolean; // KPCD 2%
}

export interface VnEmployerCostResult {
  grossSalaryVnd: number;
  bhxhBaseVnd: number;
  bhtnBaseVnd: number;
  // Employer statutory contributions (23.5% total)
  employerBhxhRetirementVnd: number; // 14.0%
  employerBhxhSicknessVnd: number; // 3.0%
  employerBhxhAccidentVnd: number; // 0.5%
  employerBhxhTotalVnd: number; // 17.5%
  employerBhytVnd: number; // 3.0%
  employerBhtnVnd: number; // 1.0%
  employerKpcdVnd: number; // 2.0%
  employerTotalStatutoryVnd: number;
  employerTotalMonthlyCostVnd: number;
  // Employee deductions (10.5% + Law 109/2025 PIT)
  employeeBhxhVnd: number; // 8.0%
  employeeBhytVnd: number; // 1.5%
  employeeBhtnVnd: number; // 1.0%
  employeeInsuranceTotalVnd: number;
  personalDeductionVnd: number;
  dependentDeductionVnd: number;
  taxableIncomeVnd: number;
  pit2026Vnd: number;
  employeeNetVnd: number;
  // Efficiency & Annual Team Metrics
  costToNetMultiplier: number;
  employeeNetShareOfCostPct: number;
  stateAndInsuranceSharePct: number;
  annualPerHeadEmployerCostVnd: number;
  annualTeamEmployerCostVnd: number;
}

export const VN_2026_REGION_MIN_WAGE: Record<VnRegionId, { wage: number; bhtnCap: number; labelEn: string; labelVi: string }> = {
  1: { wage: 5_310_000, bhtnCap: 106_200_000, labelEn: 'Region I (HCMC, Hanoi)', labelVi: 'Vùng I (TP.HCM, Hà Nội)' },
  2: { wage: 4_730_000, bhtnCap: 94_600_000, labelEn: 'Region II (Da Nang, Can Tho)', labelVi: 'Vùng II (Đà Nẵng, Cần Thơ)' },
  3: { wage: 4_140_000, bhtnCap: 82_800_000, labelEn: 'Region III (Provincial Cities)', labelVi: 'Vùng III (TP trực thuộc tỉnh)' },
  4: { wage: 3_700_000, bhtnCap: 74_000_000, labelEn: 'Region IV (Other Districts)', labelVi: 'Vùng IV (Khu vực còn lại)' },
};

export const VN_BHXH_CAPS: Record<BhxhCapPolicy, number> = {
  STATUTORY_46_8M: 46_800_000, // 20 x 2,340,000 reference level
  PROJECTED_50_6M: 50_600_000, // 20 x 2,530,000 projected 2026 adjustment
};

const LAW_109_BRACKETS: readonly { limit: number; rate: number }[] = [
  { limit: 10_000_000, rate: 0.05 },
  { limit: 30_000_000, rate: 0.1 },
  { limit: 60_000_000, rate: 0.2 },
  { limit: 100_000_000, rate: 0.3 },
  { limit: Number.POSITIVE_INFINITY, rate: 0.35 },
];

export function calculatePitLaw109(taxableVnd: number): number {
  if (taxableVnd <= 0) return 0;
  let prev = 0;
  let tax = 0;
  for (const b of LAW_109_BRACKETS) {
    if (taxableVnd <= prev) break;
    const slice = Math.min(taxableVnd, b.limit) - prev;
    tax += slice * b.rate;
    prev = b.limit;
  }
  return Math.round(tax);
}

export function calculateVnEmployerCost2026(input: VnEmployerCostInput): VnEmployerCostResult {
  const gross = Math.max(0, Math.round(input.grossSalaryVnd));
  const insSalary =
    input.insurableSalaryOverrideVnd !== null && input.insurableSalaryOverrideVnd > 0
      ? Math.min(gross, Math.round(input.insurableSalaryOverrideVnd))
      : gross;

  const bhxhCap = VN_BHXH_CAPS[input.capPolicy];
  const bhtnCap = VN_2026_REGION_MIN_WAGE[input.region].bhtnCap;

  const bhxhBaseVnd = Math.min(insSalary, bhxhCap);
  const bhtnBaseVnd = Math.min(insSalary, bhtnCap);

  // Employer contributions: BHXH 17.5% (14% + 3% + 0.5%), BHYT 3%, BHTN 1%, KPCD 2%
  const employerBhxhRetirementVnd = Math.round(bhxhBaseVnd * 0.14);
  const employerBhxhSicknessVnd = Math.round(bhxhBaseVnd * 0.03);
  const employerBhxhAccidentVnd = Math.round(bhxhBaseVnd * 0.005);
  const employerBhxhTotalVnd =
    employerBhxhRetirementVnd + employerBhxhSicknessVnd + employerBhxhAccidentVnd;
  const employerBhytVnd = Math.round(bhxhBaseVnd * 0.03);
  const employerBhtnVnd = Math.round(bhtnBaseVnd * 0.01);
  const employerKpcdVnd = input.includeTradeUnion ? Math.round(bhxhBaseVnd * 0.02) : 0;

  const employerTotalStatutoryVnd =
    employerBhxhTotalVnd + employerBhytVnd + employerBhtnVnd + employerKpcdVnd;
  const employerTotalMonthlyCostVnd = gross + employerTotalStatutoryVnd;

  // Employee statutory: 8% BHXH + 1.5% BHYT + 1% BHTN
  const employeeBhxhVnd = Math.round(bhxhBaseVnd * 0.08);
  const employeeBhytVnd = Math.round(bhxhBaseVnd * 0.015);
  const employeeBhtnVnd = Math.round(bhtnBaseVnd * 0.01);
  const employeeInsuranceTotalVnd = employeeBhxhVnd + employeeBhytVnd + employeeBhtnVnd;

  // Law 109/2025/QH15 personal & dependent deductions
  const personalDeductionVnd = 15_500_000;
  const dependentDeductionVnd = Math.max(0, Math.floor(input.dependents)) * 6_200_000;
  const taxableIncomeVnd = Math.max(
    0,
    gross - employeeInsuranceTotalVnd - personalDeductionVnd - dependentDeductionVnd,
  );
  const pit2026Vnd = calculatePitLaw109(taxableIncomeVnd);
  const employeeNetVnd = Math.max(0, gross - employeeInsuranceTotalVnd - pit2026Vnd);

  const costToNetMultiplier =
    employeeNetVnd > 0 ? Number((employerTotalMonthlyCostVnd / employeeNetVnd).toFixed(3)) : 0;
  const employeeNetShareOfCostPct =
    employerTotalMonthlyCostVnd > 0
      ? Number(((employeeNetVnd / employerTotalMonthlyCostVnd) * 100).toFixed(1))
      : 0;
  const stateAndInsuranceSharePct = Number((100 - employeeNetShareOfCostPct).toFixed(1));

  // Annual budget: 12 months full employer cost + extra bonus months (Gross only, no SI on Tet bonus)
  const extraBonusMonths = Math.max(0, input.bonusMonthsPerYear - 12);
  const annualPerHeadEmployerCostVnd =
    employerTotalMonthlyCostVnd * 12 + Math.round(gross * extraBonusMonths);
  const headcount = Math.max(1, Math.floor(input.headcount));
  const annualTeamEmployerCostVnd = annualPerHeadEmployerCostVnd * headcount;

  return {
    grossSalaryVnd: gross,
    bhxhBaseVnd,
    bhtnBaseVnd,
    employerBhxhRetirementVnd,
    employerBhxhSicknessVnd,
    employerBhxhAccidentVnd,
    employerBhxhTotalVnd,
    employerBhytVnd,
    employerBhtnVnd,
    employerKpcdVnd,
    employerTotalStatutoryVnd,
    employerTotalMonthlyCostVnd,
    employeeBhxhVnd,
    employeeBhytVnd,
    employeeBhtnVnd,
    employeeInsuranceTotalVnd,
    personalDeductionVnd,
    dependentDeductionVnd,
    taxableIncomeVnd,
    pit2026Vnd,
    employeeNetVnd,
    costToNetMultiplier,
    employeeNetShareOfCostPct,
    stateAndInsuranceSharePct,
    annualPerHeadEmployerCostVnd,
    annualTeamEmployerCostVnd,
  };
}

export function exportVnEmployerCostCsv(res: VnEmployerCostResult, headcount: number): string {
  const rows = [
    ['Item', 'Amount_VND'],
    ['Gross Salary (Monthly)', String(res.grossSalaryVnd)],
    ['Employer BHXH (17.5%)', String(res.employerBhxhTotalVnd)],
    ['Employer BHYT (3.0%)', String(res.employerBhytVnd)],
    ['Employer BHTN (1.0%)', String(res.employerBhtnVnd)],
    ['Employer KPCD Trade Union (2.0%)', String(res.employerKpcdVnd)],
    ['Total Employer Cost (Monthly / Head)', String(res.employerTotalMonthlyCostVnd)],
    ['Employee Insurance (10.5%)', String(res.employeeInsuranceTotalVnd)],
    ['Employee PIT 2026 (Law 109/2025)', String(res.pit2026Vnd)],
    ['Employee Net Take-Home', String(res.employeeNetVnd)],
    [`Annual Team Total Cost (${headcount} staff)`, String(res.annualTeamEmployerCostVnd)],
  ];
  return '\uFEFF' + rows.map((r) => r.join(',')).join('\r\n');
}
