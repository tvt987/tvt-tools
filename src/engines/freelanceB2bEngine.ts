import { TAX_REGIMES, calculateProgressivePit } from './grossNetVn';

export type BillingCurrency = 'USD' | 'EUR';
export type PayoutRailId = 'deel' | 'wise' | 'payoneer' | 'swift';
export type VnTaxProfileId = 'hkd_export_7' | 'llc_cit_20' | 'pit_law_109';

export interface PayoutRailSpec {
  id: PayoutRailId;
  name: string;
  shortName: string;
  fixedFeePerPayoutUsd: number;
  fxSpreadPct: number;
  settlementTimeVi: string;
  settlementTimeEn: string;
  complianceNoteVi: string;
  complianceNoteEn: string;
}

export const PAYOUT_RAILS: readonly PayoutRailSpec[] = [
  {
    id: 'deel',
    name: 'Deel Contract',
    shortName: 'Deel',
    fixedFeePerPayoutUsd: 5,
    fxSpreadPct: 0.75,
    settlementTimeVi: '1–2 ngày làm việc',
    settlementTimeEn: '1–2 business days',
    complianceNoteVi: 'Hợp đồng B2B chuẩn US/EU, W-8BEN & hóa đơn tự động',
    complianceNoteEn: 'Automated B2B MSA, W-8BEN & compliant invoicing',
  },
  {
    id: 'wise',
    name: 'Wise Business',
    shortName: 'Wise',
    fixedFeePerPayoutUsd: 3.5,
    fxSpreadPct: 0.55,
    settlementTimeVi: 'Tức thì – 24 giờ',
    settlementTimeEn: 'Instant – 24 hours',
    complianceNoteVi: 'Tỷ giá mid-market minh bạch, cấp số tài khoản USD/EUR nội địa',
    complianceNoteEn: 'True mid-market FX + local USD/EUR receiving accounts',
  },
  {
    id: 'payoneer',
    name: 'Payoneer',
    shortName: 'Payoneer',
    fixedFeePerPayoutUsd: 1.5,
    fxSpreadPct: 2.0,
    settlementTimeVi: '1–3 ngày làm việc',
    settlementTimeEn: '1–3 business days',
    complianceNoteVi: 'Phí rút về VNĐ chuẩn 2% tỷ giá, phổ biến trên Upwork/Fiverr',
    complianceNoteEn: 'Standard 2.0% FX withdrawal markup, native Upwork link',
  },
  {
    id: 'swift',
    name: 'SWIFT Wire',
    shortName: 'SWIFT',
    fixedFeePerPayoutUsd: 45,
    fxSpreadPct: 1.35,
    settlementTimeVi: '2–5 ngày làm việc',
    settlementTimeEn: '2–5 business days',
    complianceNoteVi: 'Điện chuyển tiền trực tiếp về ngân hàng VN (phí trung gian + chênh tỷ giá)',
    complianceNoteEn: 'Direct B2B bank wire (intermediary fee + bank FX buy spread)',
  },
] as const;

export interface VnTaxProfileSpec {
  id: VnTaxProfileId;
  nameVi: string;
  nameEn: string;
  shortLabel: string;
  noteVi: string;
  noteEn: string;
}

export const VN_TAX_PROFILES: readonly VnTaxProfileSpec[] = [
  {
    id: 'hkd_export_7',
    nameVi: 'Xuất khẩu PM (0% VAT) / HKD 7%',
    nameEn: 'Software Export 0% VAT + 7% HKD',
    shortLabel: 'HKD 7%',
    noteVi: 'Mức dự phòng 7% doanh thu HKD CNTT (xuất khẩu phần mềm có thể hưởng 0% VAT nếu đủ hồ sơ)',
    noteEn: 'Conservative 7% household-business IT benchmark (0% export VAT with full B2B docs)',
  },
  {
    id: 'llc_cit_20',
    nameVi: 'Công ty TNHH (Thuế TNDN 20%)',
    nameEn: 'Vietnam LLC (CIT 20% on Profit)',
    shortLabel: 'LLC CIT 20%',
    noteVi: '20% trên lợi nhuận ròng sau khi trừ phí chuyển tiền và chi phí vận hành hợp lệ',
    noteEn: '20% corporate tax on net taxable profit after payout fees & deductible overhead',
  },
  {
    id: 'pit_law_109',
    nameVi: 'Thuế TNCN Luật 109/2025 (5 bậc)',
    nameEn: 'Law 109/2025 Progressive PIT',
    shortLabel: 'Law 109 PIT',
    noteVi: 'Biểu thuế 5 bậc mới 2026 (giảm trừ bản thân 15.5tr/tháng, NPT 6.2tr/tháng)',
    noteEn: 'Vietnam 2026 5-bracket progressive PIT (15.5M self / 6.2M dependent deductions)',
  },
] as const;

export interface FreelanceB2bInput {
  hourlyRate: number;
  currency: BillingCurrency;
  billableHoursPerWeek: number;
  billableWeeksPerYear: number;
  payoutRail: PayoutRailId;
  usdToVnd: number;
  eurToVnd: number;
  monthlyOverheadUsd: number;
  taxProfile: VnTaxProfileId;
  dependents?: number;
  sprintWeeks?: number;
  riskBufferPct?: number;
}

export interface PayoutRailComparisonRow {
  railId: PayoutRailId;
  name: string;
  shortName: string;
  annualFeeUsd: number;
  annualFeeVnd: number;
  feeDragPct: number;
  annualNetUsd: number;
  annualNetVnd: number;
  savingsVsSelectedUsd: number;
  savingsVsWorstUsd: number;
  isSelected: boolean;
  isCheapest: boolean;
  settlementTimeVi: string;
  settlementTimeEn: string;
}

export interface QuoteMilestone {
  index: number;
  titleEn: string;
  titleVi: string;
  percent: number;
  amountNative: number;
  amountUsd: number;
  amountVnd: number;
}

export interface FixedScopeQuoteResult {
  currency: BillingCurrency;
  sprintWeeks: number;
  baseHours: number;
  baseAmountNative: number;
  baseAmountUsd: number;
  riskBufferPct: number;
  riskBufferNative: number;
  riskBufferUsd: number;
  fixedSprintTotalNative: number;
  fixedSprintTotalUsd: number;
  fixedSprintTotalVnd: number;
  monthlyRetainerNative: number;
  monthlyRetainerUsd: number;
  monthlyRetainerVnd: number;
  milestones: QuoteMilestone[];
}

export interface BreakdownShares {
  netPct: number;
  taxPct: number;
  fxFeePct: number;
  overheadPct: number;
}

export interface FreelanceB2bResult {
  currency: BillingCurrency;
  fxRateToVnd: number;
  billableHoursPerYear: number;
  grossAnnualNative: number;
  grossMonthlyNative: number;
  grossAnnualUsd: number;
  grossMonthlyUsd: number;
  grossAnnualVnd: number;
  grossMonthlyVnd: number;
  payoutFeeAnnualUsd: number;
  payoutFeeMonthlyUsd: number;
  payoutFeeAnnualVnd: number;
  payoutFeePct: number;
  taxAnnualUsd: number;
  taxMonthlyUsd: number;
  taxAnnualVnd: number;
  effectiveTaxPct: number;
  overheadAnnualUsd: number;
  overheadMonthlyUsd: number;
  overheadAnnualVnd: number;
  overheadPct: number;
  totalDeductionsAnnualUsd: number;
  netAnnualUsd: number;
  netMonthlyUsd: number;
  netAnnualVnd: number;
  netMonthlyVnd: number;
  netMarginPct: number;
  effectiveHourlyNetUsd: number;
  effectiveHourlyNetVnd: number;
  railComparison: PayoutRailComparisonRow[];
  cheapestRailId: PayoutRailId;
  maxRailSavingsUsd: number;
  breakdownShares: BreakdownShares;
  quoteBuilder: FixedScopeQuoteResult;
}

export interface FreelanceB2bPreset {
  id: string;
  labelEn: string;
  labelVi: string;
  roleTitleEn: string;
  input: FreelanceB2bInput;
}

export const DEFAULT_USD_VND = 25_450;
export const DEFAULT_EUR_VND = 27_600;

export const FREELANCE_B2B_PRESETS: readonly FreelanceB2bPreset[] = [
  {
    id: 'us-senior-dotnet',
    labelEn: 'US Senior .NET $65/hr',
    labelVi: 'US Senior .NET $65/h',
    roleTitleEn: 'Principal .NET / Distributed Systems Architect',
    input: {
      hourlyRate: 65,
      currency: 'USD',
      billableHoursPerWeek: 35,
      billableWeeksPerYear: 46,
      payoutRail: 'deel',
      usdToVnd: DEFAULT_USD_VND,
      eurToVnd: DEFAULT_EUR_VND,
      monthlyOverheadUsd: 260,
      taxProfile: 'hkd_export_7',
      dependents: 0,
      sprintWeeks: 4,
      riskBufferPct: 20,
    },
  },
  {
    id: 'eu-ai-architect',
    labelEn: 'EU AI Architect €70/hr',
    labelVi: 'EU AI Architect €70/h',
    roleTitleEn: 'Applied AI & RAG Systems Architect',
    input: {
      hourlyRate: 70,
      currency: 'EUR',
      billableHoursPerWeek: 32,
      billableWeeksPerYear: 46,
      payoutRail: 'wise',
      usdToVnd: DEFAULT_USD_VND,
      eurToVnd: DEFAULT_EUR_VND,
      monthlyOverheadUsd: 320,
      taxProfile: 'hkd_export_7',
      dependents: 0,
      sprintWeeks: 4,
      riskBufferPct: 20,
    },
  },
  {
    id: 'vn-agency-retainer',
    labelEn: 'VN Agency Retainer $45/hr',
    labelVi: 'Agency Retainer $45/h',
    roleTitleEn: 'Full-Stack Tech Lead & Delivery Partner',
    input: {
      hourlyRate: 45,
      currency: 'USD',
      billableHoursPerWeek: 40,
      billableWeeksPerYear: 48,
      payoutRail: 'swift',
      usdToVnd: DEFAULT_USD_VND,
      eurToVnd: DEFAULT_EUR_VND,
      monthlyOverheadUsd: 180,
      taxProfile: 'llc_cit_20',
      dependents: 0,
      sprintWeeks: 6,
      riskBufferPct: 20,
    },
  },
] as const;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function getPayoutRailSpec(id: PayoutRailId): PayoutRailSpec {
  return PAYOUT_RAILS.find((r) => r.id === id) ?? PAYOUT_RAILS[0];
}

export function computeAnnualRailFeeUsd(
  grossAnnualUsd: number,
  railId: PayoutRailId,
  payoutsPerYear = 12,
): number {
  if (grossAnnualUsd <= 0) return 0;
  const rail = getPayoutRailSpec(railId);
  const fixed = rail.fixedFeePerPayoutUsd * payoutsPerYear;
  const variable = grossAnnualUsd * (rail.fxSpreadPct / 100);
  return Math.min(grossAnnualUsd, round2(fixed + variable));
}

export function computeAnnualTaxVnd(
  grossAnnualVnd: number,
  railFeeAnnualVnd: number,
  overheadAnnualVnd: number,
  taxProfile: VnTaxProfileId,
  dependents = 0,
): number {
  if (grossAnnualVnd <= 0) return 0;

  if (taxProfile === 'hkd_export_7') {
    return Math.round(grossAnnualVnd * 0.07);
  }

  if (taxProfile === 'llc_cit_20') {
    const taxableProfitVnd = Math.max(0, grossAnnualVnd - railFeeAnnualVnd - overheadAnnualVnd);
    return Math.round(taxableProfitVnd * 0.2);
  }

  // Vietnam 2026 Law 109/2025/QH15 progressive 5-bracket PIT
  const cfg = TAX_REGIMES['2026_LAW_109'];
  const safeDeps = Math.max(0, Math.floor(dependents));
  const monthlyIncomeVnd = Math.max(0, (grossAnnualVnd - railFeeAnnualVnd) / 12);
  const monthlyTaxableVnd = Math.max(
    0,
    monthlyIncomeVnd - cfg.selfDeduction - safeDeps * cfg.dependentDeduction,
  );
  const { total: monthlyPit } = calculateProgressivePit(monthlyTaxableVnd, cfg.brackets);
  return monthlyPit * 12;
}

export function calculateFreelanceB2b(input: FreelanceB2bInput): FreelanceB2bResult {
  const hourlyRate = Math.max(0, Number.isFinite(input.hourlyRate) ? input.hourlyRate : 0);
  const billableHoursPerWeek = clamp(input.billableHoursPerWeek, 1, 80);
  const billableWeeksPerYear = clamp(input.billableWeeksPerYear, 1, 52);
  const usdToVnd = Math.max(1, Number.isFinite(input.usdToVnd) ? input.usdToVnd : DEFAULT_USD_VND);
  const eurToVnd = Math.max(1, Number.isFinite(input.eurToVnd) ? input.eurToVnd : DEFAULT_EUR_VND);
  const monthlyOverheadUsd = Math.max(
    0,
    Number.isFinite(input.monthlyOverheadUsd) ? input.monthlyOverheadUsd : 0,
  );
  const dependents = Math.max(0, Math.floor(input.dependents ?? 0));
  const sprintWeeks = clamp(Math.round(input.sprintWeeks ?? 4), 1, 24);
  const riskBufferPct = clamp(input.riskBufferPct ?? 20, 0, 100);

  const fxRateToVnd = input.currency === 'EUR' ? eurToVnd : usdToVnd;
  const nativeToUsd = input.currency === 'EUR' ? eurToVnd / usdToVnd : 1;

  const billableHoursPerYear = billableHoursPerWeek * billableWeeksPerYear;
  const grossAnnualNative = round2(hourlyRate * billableHoursPerYear);
  const grossMonthlyNative = round2(grossAnnualNative / 12);

  const grossAnnualUsd = round2(grossAnnualNative * nativeToUsd);
  const grossMonthlyUsd = round2(grossAnnualUsd / 12);
  const grossAnnualVnd = Math.round(grossAnnualNative * fxRateToVnd);
  const grossMonthlyVnd = Math.round(grossAnnualVnd / 12);

  const overheadAnnualUsd = round2(monthlyOverheadUsd * 12);
  const overheadMonthlyUsd = round2(monthlyOverheadUsd);
  const overheadAnnualVnd = Math.round(overheadAnnualUsd * usdToVnd);

  const payoutFeeAnnualUsd = computeAnnualRailFeeUsd(grossAnnualUsd, input.payoutRail, 12);
  const payoutFeeMonthlyUsd = round2(payoutFeeAnnualUsd / 12);
  const payoutFeeAnnualVnd = Math.round(payoutFeeAnnualUsd * usdToVnd);
  const payoutFeePct = grossAnnualUsd > 0 ? round2((payoutFeeAnnualUsd / grossAnnualUsd) * 100) : 0;

  const taxAnnualVnd = computeAnnualTaxVnd(
    grossAnnualVnd,
    payoutFeeAnnualVnd,
    overheadAnnualVnd,
    input.taxProfile,
    dependents,
  );
  const taxAnnualUsd = round2(taxAnnualVnd / usdToVnd);
  const taxMonthlyUsd = round2(taxAnnualUsd / 12);
  const effectiveTaxPct = grossAnnualVnd > 0 ? round2((taxAnnualVnd / grossAnnualVnd) * 100) : 0;

  const overheadPct = grossAnnualUsd > 0 ? round2((overheadAnnualUsd / grossAnnualUsd) * 100) : 0;

  const netAnnualVnd = grossAnnualVnd - payoutFeeAnnualVnd - taxAnnualVnd - overheadAnnualVnd;
  const netMonthlyVnd = Math.round(netAnnualVnd / 12);
  const netAnnualUsd = round2(netAnnualVnd / usdToVnd);
  const netMonthlyUsd = round2(netAnnualUsd / 12);
  const totalDeductionsAnnualUsd = round2(payoutFeeAnnualUsd + taxAnnualUsd + overheadAnnualUsd);

  const netMarginPct = grossAnnualUsd > 0 ? round2((netAnnualUsd / grossAnnualUsd) * 100) : 0;
  const effectiveHourlyNetUsd =
    billableHoursPerYear > 0 ? round2(netAnnualUsd / billableHoursPerYear) : 0;
  const effectiveHourlyNetVnd =
    billableHoursPerYear > 0 ? Math.round(netAnnualVnd / billableHoursPerYear) : 0;

  // Evaluate all 4 payout rails side-by-side
  const rawRailRows = PAYOUT_RAILS.map((rail) => {
    const annualFeeUsd = computeAnnualRailFeeUsd(grossAnnualUsd, rail.id, 12);
    const annualFeeVnd = Math.round(annualFeeUsd * usdToVnd);
    const feeDragPct = grossAnnualUsd > 0 ? round2((annualFeeUsd / grossAnnualUsd) * 100) : 0;
    const railTaxVnd = computeAnnualTaxVnd(
      grossAnnualVnd,
      annualFeeVnd,
      overheadAnnualVnd,
      input.taxProfile,
      dependents,
    );
    const annualNetVnd = grossAnnualVnd - annualFeeVnd - railTaxVnd - overheadAnnualVnd;
    const annualNetUsd = round2(annualNetVnd / usdToVnd);
    return {
      railId: rail.id,
      name: rail.name,
      shortName: rail.shortName,
      annualFeeUsd,
      annualFeeVnd,
      feeDragPct,
      annualNetUsd,
      annualNetVnd,
      settlementTimeVi: rail.settlementTimeVi,
      settlementTimeEn: rail.settlementTimeEn,
    };
  });

  const minFeeUsd = Math.min(...rawRailRows.map((r) => r.annualFeeUsd));
  const maxFeeUsd = Math.max(...rawRailRows.map((r) => r.annualFeeUsd));
  const cheapestRow = rawRailRows.find((r) => r.annualFeeUsd === minFeeUsd) ?? rawRailRows[0];

  const railComparison: PayoutRailComparisonRow[] = rawRailRows.map((row) => ({
    ...row,
    savingsVsSelectedUsd: round2(row.annualNetUsd - netAnnualUsd),
    savingsVsWorstUsd: round2(maxFeeUsd - row.annualFeeUsd),
    isSelected: row.railId === input.payoutRail,
    isCheapest: row.railId === cheapestRow.railId,
  }));

  // Normalized breakdown shares summing to 100% for stacked SVG bar
  let breakdownShares: BreakdownShares;
  if (grossAnnualVnd <= 0) {
    breakdownShares = { netPct: 0, taxPct: 0, fxFeePct: 0, overheadPct: 0 };
  } else {
    const posNet = Math.max(0, netAnnualVnd);
    const totalBar = posNet + taxAnnualVnd + payoutFeeAnnualVnd + overheadAnnualVnd;
    const fxShare = round2((payoutFeeAnnualVnd / totalBar) * 100);
    const taxShare = round2((taxAnnualVnd / totalBar) * 100);
    const ovhShare = round2((overheadAnnualVnd / totalBar) * 100);
    const netShare = round2(Math.max(0, 100 - fxShare - taxShare - ovhShare));
    breakdownShares = {
      netPct: netShare,
      taxPct: taxShare,
      fxFeePct: fxShare,
      overheadPct: ovhShare,
    };
  }

  // Fixed-Scope Sprint & Monthly Retainer Quote Builder
  const baseHours = sprintWeeks * billableHoursPerWeek;
  const baseAmountNative = round2(baseHours * hourlyRate);
  const baseAmountUsd = round2(baseAmountNative * nativeToUsd);
  const riskBufferNative = round2(baseAmountNative * (riskBufferPct / 100));
  const riskBufferUsd = round2(riskBufferNative * nativeToUsd);
  const fixedSprintTotalNative = round2(baseAmountNative + riskBufferNative);
  const fixedSprintTotalUsd = round2(fixedSprintTotalNative * nativeToUsd);
  const fixedSprintTotalVnd = Math.round(fixedSprintTotalNative * fxRateToVnd);

  const m1Native = round2(fixedSprintTotalNative * 0.3);
  const m2Native = round2(fixedSprintTotalNative * 0.4);
  const m3Native = round2(fixedSprintTotalNative - m1Native - m2Native);

  const quoteBuilder: FixedScopeQuoteResult = {
    currency: input.currency,
    sprintWeeks,
    baseHours,
    baseAmountNative,
    baseAmountUsd,
    riskBufferPct,
    riskBufferNative,
    riskBufferUsd,
    fixedSprintTotalNative,
    fixedSprintTotalUsd,
    fixedSprintTotalVnd,
    monthlyRetainerNative: grossMonthlyNative,
    monthlyRetainerUsd: grossMonthlyUsd,
    monthlyRetainerVnd: grossMonthlyVnd,
    milestones: [
      {
        index: 1,
        titleEn: 'Kickoff & Architecture Sign-Off',
        titleVi: 'Khởi động & Chốt Kiến Trúc',
        percent: 30,
        amountNative: m1Native,
        amountUsd: round2(m1Native * nativeToUsd),
        amountVnd: Math.round(m1Native * fxRateToVnd),
      },
      {
        index: 2,
        titleEn: 'Core Build & Staging Demo',
        titleVi: 'Triển khai Lõi & Demo Staging',
        percent: 40,
        amountNative: m2Native,
        amountUsd: round2(m2Native * nativeToUsd),
        amountVnd: Math.round(m2Native * fxRateToVnd),
      },
      {
        index: 3,
        titleEn: 'Production Handover & QA Sign-Off',
        titleVi: 'Bàn giao Production & Nghiệm thu QA',
        percent: 30,
        amountNative: m3Native,
        amountUsd: round2(m3Native * nativeToUsd),
        amountVnd: Math.round(m3Native * fxRateToVnd),
      },
    ],
  };

  return {
    currency: input.currency,
    fxRateToVnd,
    billableHoursPerYear,
    grossAnnualNative,
    grossMonthlyNative,
    grossAnnualUsd,
    grossMonthlyUsd,
    grossAnnualVnd,
    grossMonthlyVnd,
    payoutFeeAnnualUsd,
    payoutFeeMonthlyUsd,
    payoutFeeAnnualVnd,
    payoutFeePct,
    taxAnnualUsd,
    taxMonthlyUsd,
    taxAnnualVnd,
    effectiveTaxPct,
    overheadAnnualUsd,
    overheadMonthlyUsd,
    overheadAnnualVnd,
    overheadPct,
    totalDeductionsAnnualUsd,
    netAnnualUsd,
    netMonthlyUsd,
    netAnnualVnd,
    netMonthlyVnd,
    netMarginPct,
    effectiveHourlyNetUsd,
    effectiveHourlyNetVnd,
    railComparison,
    cheapestRailId: cheapestRow.railId,
    maxRailSavingsUsd: round2(maxFeeUsd - minFeeUsd),
    breakdownShares,
    quoteBuilder,
  };
}

function fmtMoney(amount: number, currency: BillingCurrency): string {
  const sym = currency === 'EUR' ? '€' : '$';
  return `${sym}${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function buildB2bRateCardMarkdown(
  input: FreelanceB2bInput,
  result: FreelanceB2bResult,
  contractorName = 'Truong Van Tinh (TVT Studio)',
  roleTitle = 'Senior Solution Architect & Full-Stack Engineer',
): string {
  const rail = getPayoutRailSpec(input.payoutRail);
  const q = result.quoteBuilder;
  const cur = input.currency;

  const lines = [
    `# B2B Contractor Rate Card & Engagement Proposal`,
    `**Partner:** ${contractorName} — ${roleTitle}`,
    `**Engagement Model:** Remote B2B Contractor (Zero local payroll or employer tax overhead)`,
    `**Availability:** ${input.billableHoursPerWeek} hrs/week (${input.billableWeeksPerYear} billable weeks/yr) · 4–6 hrs daily US/EU overlap`,
    '',
    `## 1. Standard Commercial Rates (${cur})`,
    `| Model | Scope | Rate (${cur}) |`,
    `| --- | --- | ---: |`,
    `| **Time & Materials (Hourly)** | Architecture, Implementation, Code Audits | **${fmtMoney(input.hourlyRate, cur)}/hr** |`,
    `| **Dedicated Monthly Retainer** | Avg. ${Math.round(result.billableHoursPerYear / 12)} hrs/mo reserved capacity | **${fmtMoney(q.monthlyRetainerNative, cur)}/mo** |`,
    `| **Fixed-Scope Sprint (${q.sprintWeeks} wks)** | ${q.baseHours}h base + ${q.riskBufferPct}% delivery risk buffer | **${fmtMoney(q.fixedSprintTotalNative, cur)}** |`,
    '',
    `## 2. Fixed-Scope Milestone Payment Schedule (30% / 40% / 30%)`,
    `| Milestone | Deliverable Gate | Split | Amount (${cur}) |`,
    `| --- | --- | ---: | ---: |`,
    ...q.milestones.map(
      (m) => `| M${m.index} | ${m.titleEn} | ${m.percent}% | ${fmtMoney(m.amountNative, cur)} |`,
    ),
    '',
    `## 3. Billing & Settlement Terms`,
    `- **Preferred Payout Rail:** ${rail.name} (${rail.complianceNoteEn})`,
    `- **Settlement Window:** Net-7 upon milestone sign-off or bi-weekly timesheet approval`,
    `- **Contract Compliance:** Direct B2B Services Agreement + W-8BEN / Commercial Invoice`,
  ];

  return lines.join('\n');
}
