export type ContractCurrency = 'USD' | 'EUR' | 'VND';
export type PaymentRailId = 'wise' | 'deel' | 'swift' | 'local-vnd';
export type VnTaxRegime2026 = 'hkd-export-2pct' | 'hkd-domestic-7pct' | 'sme-llc-15pct' | 'pit-2026-law109';

export interface B2bContractInput {
  currency: ContractCurrency;
  usdToVnd: number;
  eurToVnd: number;
  projectDurationMonths: number;
  baseDeliveryHours: number;
  nonBillableAdminPct: number;
  // Hourly T&M
  hourlyRate: number;
  // Fixed-Bid SOW
  fixedBidQuote: number;
  scopeCreepBufferPct: number;
  simulatedScopeCreepPct: number;
  // Milestone Retainer
  retainerMonthlyFee: number;
  retainerIncludedHoursPerMonth: number;
  retainerOverageRate: number;
  // Costs, Rail & VN 2026 Tax
  directDeliveryCost: number;
  paymentRail: PaymentRailId;
  taxRegime: VnTaxRegime2026;
  vnDependents: number;
}

export interface ContractModelBreakdown {
  id: 'hourly' | 'fixed' | 'retainer';
  labelVi: string;
  labelEn: string;
  grossContract: number;
  grossUsd: number;
  totalHoursWorked: number;
  billableHours: number;
  nonBillableHours: number;
  railFxFee: number;
  directCost: number;
  taxAmount: number;
  effectiveTaxRatePct: number;
  netTakeHomeContract: number;
  netTakeHomeUsd: number;
  netTakeHomeEur: number;
  netTakeHomeVnd: number;
  effectiveGrossHourlyUsd: number;
  effectiveNetHourlyUsd: number;
  netMarginPct: number;
}

export interface B2bContractResult {
  models: [ContractModelBreakdown, ContractModelBreakdown, ContractModelBreakdown];
  bestNetTotalModel: 'hourly' | 'fixed' | 'retainer';
  bestHourlyYieldModel: 'hourly' | 'fixed' | 'retainer';
  recommendedFixedQuoteWithBuffer: number;
  fixedScopeCreepBreakevenHours: number;
  scopeCreepHoursAdded: number;
  fixedMilestones: Array<{ labelVi: string; labelEn: string; pct: number; amountContract: number; amountVnd: number }>;
  markdownMemo: string;
}

export interface B2bContractPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  input: B2bContractInput;
}

export const B2B_CONTRACT_PRESETS: readonly B2bContractPreset[] = [
  {
    id: 'us-architect-sprint',
    labelVi: 'US Senior Architect SOW ($85/hr vs $22k Fixed vs $7.8k/mo)',
    labelEn: 'US Senior Architect SOW ($85/hr vs $22k Fixed vs $7.8k/mo)',
    input: {
      currency: 'USD',
      usdToVnd: 25450,
      eurToVnd: 27400,
      projectDurationMonths: 3,
      baseDeliveryHours: 220,
      nonBillableAdminPct: 12,
      hourlyRate: 85,
      fixedBidQuote: 22500,
      scopeCreepBufferPct: 20,
      simulatedScopeCreepPct: 15,
      retainerMonthlyFee: 7800,
      retainerIncludedHoursPerMonth: 80,
      retainerOverageRate: 95,
      directDeliveryCost: 600,
      paymentRail: 'wise',
      taxRegime: 'hkd-export-2pct',
      vnDependents: 1,
    },
  },
  {
    id: 'eu-fintech-eur',
    labelVi: 'EU FinTech Consulting (EUR Contract · Deel)',
    labelEn: 'EU FinTech Consulting (EUR Contract · Deel)',
    input: {
      currency: 'EUR',
      usdToVnd: 25450,
      eurToVnd: 27400,
      projectDurationMonths: 4,
      baseDeliveryHours: 320,
      nonBillableAdminPct: 10,
      hourlyRate: 78,
      fixedBidQuote: 29500,
      scopeCreepBufferPct: 22,
      simulatedScopeCreepPct: 10,
      retainerMonthlyFee: 7600,
      retainerIncludedHoursPerMonth: 85,
      retainerOverageRate: 90,
      directDeliveryCost: 900,
      paymentRail: 'deel',
      taxRegime: 'hkd-export-2pct',
      vnDependents: 0,
    },
  },
  {
    id: 'vn-agency-sow',
    labelVi: 'Agency Triển Khai ERP Nội Địa (VNĐ · SME LLC)',
    labelEn: 'Vietnam Domestic ERP Agency SOW (VND · SME LLC)',
    input: {
      currency: 'VND',
      usdToVnd: 25450,
      eurToVnd: 27400,
      projectDurationMonths: 3,
      baseDeliveryHours: 360,
      nonBillableAdminPct: 15,
      hourlyRate: 1_150_000,
      fixedBidQuote: 480_000_000,
      scopeCreepBufferPct: 25,
      simulatedScopeCreepPct: 20,
      retainerMonthlyFee: 165_000_000,
      retainerIncludedHoursPerMonth: 120,
      retainerOverageRate: 1_300_000,
      directDeliveryCost: 45_000_000,
      paymentRail: 'local-vnd',
      taxRegime: 'sme-llc-15pct',
      vnDependents: 1,
    },
  },
  {
    id: 'high-creep-stress',
    labelVi: 'Test Rủi Ro Scope Creep +40% (Fixed-Bid Trap)',
    labelEn: 'Scope Creep +40% Stress Test (Fixed-Bid Trap)',
    input: {
      currency: 'USD',
      usdToVnd: 25450,
      eurToVnd: 27400,
      projectDurationMonths: 2,
      baseDeliveryHours: 160,
      nonBillableAdminPct: 14,
      hourlyRate: 75,
      fixedBidQuote: 14000,
      scopeCreepBufferPct: 25,
      simulatedScopeCreepPct: 40,
      retainerMonthlyFee: 7200,
      retainerIncludedHoursPerMonth: 85,
      retainerOverageRate: 88,
      directDeliveryCost: 400,
      paymentRail: 'swift',
      taxRegime: 'pit-2026-law109',
      vnDependents: 0,
    },
  },
];

function toVnd(amount: number, currency: ContractCurrency, usdToVnd: number, eurToVnd: number): number {
  if (currency === 'USD') return amount * usdToVnd;
  if (currency === 'EUR') return amount * eurToVnd;
  return amount;
}

function fromVnd(amountVnd: number, currency: ContractCurrency, usdToVnd: number, eurToVnd: number): number {
  if (currency === 'USD') return amountVnd / Math.max(1, usdToVnd);
  if (currency === 'EUR') return amountVnd / Math.max(1, eurToVnd);
  return amountVnd;
}

function computeRailFeeVnd(grossVnd: number, rail: PaymentRailId, usdToVnd: number): number {
  if (grossVnd <= 0) return 0;
  switch (rail) {
    case 'wise':
      return grossVnd * 0.0065 + 4 * usdToVnd;
    case 'deel':
      return grossVnd * 0.0115 + 10 * usdToVnd;
    case 'swift':
      return grossVnd * 0.0155 + 45 * usdToVnd;
    case 'local-vnd':
      return 0;
  }
}

// Vietnam 2026 Law 109/2025/QH15 progressive 5-bracket monthly PIT
function computeMonthlyPit2026Vnd(taxableMonthlyVnd: number): number {
  if (taxableMonthlyVnd <= 0) return 0;
  const brackets: Array<[number, number]> = [
    [10_000_000, 0.05],
    [20_000_000, 0.1],
    [30_000_000, 0.2],
    [40_000_000, 0.3],
    [Infinity, 0.35],
  ];
  let rem = taxableMonthlyVnd;
  let tax = 0;
  for (const [span, rate] of brackets) {
    if (rem <= 0) break;
    const slice = Math.min(rem, span);
    tax += slice * rate;
    rem -= slice;
  }
  return tax;
}

function computeVnTaxVnd(
  grossAfterRailVnd: number,
  directCostVnd: number,
  regime: VnTaxRegime2026,
  months: number,
  dependents: number,
): number {
  const safeGross = Math.max(0, grossAfterRailVnd);
  const netProfit = Math.max(0, safeGross - Math.max(0, directCostVnd));

  switch (regime) {
    case 'hkd-export-2pct':
      // Software export 0% VAT + 2% PIT
      return safeGross * 0.02;
    case 'hkd-domestic-7pct':
      // Domestic IT services 5% VAT + 2% PIT
      return safeGross * 0.07;
    case 'sme-llc-15pct': {
      // Vietnam SME CIT 15% on taxable profit + 5% dividend distribution tax on after-CIT profit
      const cit = netProfit * 0.15;
      const dividendTax = (netProfit - cit) * 0.05;
      return cit + dividendTax;
    }
    case 'pit-2026-law109': {
      const m = Math.max(1, months);
      const monthlyIncome = netProfit / m;
      const monthlyDeduction = 15_500_000 + Math.max(0, dependents) * 6_200_000;
      const taxable = Math.max(0, monthlyIncome - monthlyDeduction);
      return computeMonthlyPit2026Vnd(taxable) * m;
    }
  }
}

export function calculateB2bContractRoi(raw: B2bContractInput): B2bContractResult {
  const usdRate = Math.max(1000, raw.usdToVnd);
  const eurRate = Math.max(1000, raw.eurToVnd);
  const months = Math.max(0.5, raw.projectDurationMonths);
  const baseHours = Math.max(1, raw.baseDeliveryHours);
  const adminRatio = Math.max(0, raw.nonBillableAdminPct) / 100;
  const scopeCreepRatio = Math.max(0, raw.simulatedScopeCreepPct) / 100;
  const bufferRatio = Math.max(0, raw.scopeCreepBufferPct) / 100;

  const scopeCreepHoursAdded = Number((baseHours * scopeCreepRatio).toFixed(1));
  const deliveryWithCreepHours = baseHours + scopeCreepHoursAdded;
  const adminHoursBase = baseHours * adminRatio;
  const adminHoursWithCreep = deliveryWithCreepHours * adminRatio;

  const buildModel = (
    id: 'hourly' | 'fixed' | 'retainer',
    labelVi: string,
    labelEn: string,
    grossContract: number,
    billableHours: number,
    nonBillableHours: number,
  ): ContractModelBreakdown => {
    const totalHoursWorked = Math.max(1, Number((billableHours + nonBillableHours).toFixed(1)));
    const grossVnd = toVnd(grossContract, raw.currency, usdRate, eurRate);
    const directCostVnd = toVnd(Math.max(0, raw.directDeliveryCost), raw.currency, usdRate, eurRate);
    const railFeeVnd = computeRailFeeVnd(grossVnd, raw.paymentRail, usdRate);
    const afterRailVnd = Math.max(0, grossVnd - railFeeVnd);
    const taxVnd = computeVnTaxVnd(afterRailVnd, directCostVnd, raw.taxRegime, months, raw.vnDependents);
    const netVnd = Math.max(0, afterRailVnd - directCostVnd - taxVnd);

    const grossUsd = grossVnd / usdRate;
    const netUsd = netVnd / usdRate;
    const netEur = netVnd / eurRate;

    return {
      id,
      labelVi,
      labelEn,
      grossContract: Number(grossContract.toFixed(2)),
      grossUsd: Math.round(grossUsd),
      totalHoursWorked,
      billableHours: Number(billableHours.toFixed(1)),
      nonBillableHours: Number(nonBillableHours.toFixed(1)),
      railFxFee: Number(fromVnd(railFeeVnd, raw.currency, usdRate, eurRate).toFixed(2)),
      directCost: Number(Math.max(0, raw.directDeliveryCost).toFixed(2)),
      taxAmount: Number(fromVnd(taxVnd, raw.currency, usdRate, eurRate).toFixed(2)),
      effectiveTaxRatePct: grossVnd > 0 ? Number(((taxVnd / grossVnd) * 100).toFixed(1)) : 0,
      netTakeHomeContract: Number(fromVnd(netVnd, raw.currency, usdRate, eurRate).toFixed(2)),
      netTakeHomeUsd: Math.round(netUsd),
      netTakeHomeEur: Math.round(netEur),
      netTakeHomeVnd: Math.round(netVnd),
      effectiveGrossHourlyUsd: Number((grossUsd / totalHoursWorked).toFixed(2)),
      effectiveNetHourlyUsd: Number((netUsd / totalHoursWorked).toFixed(2)),
      netMarginPct: grossVnd > 0 ? Number(((netVnd / grossVnd) * 100).toFixed(1)) : 0,
    };
  };

  // 1. Hourly T&M: client pays for base + scope creep delivery hours; admin overhead is unbilled
  const hourlyGross = deliveryWithCreepHours * Math.max(0, raw.hourlyRate);
  const hourlyModel = buildModel(
    'hourly',
    'Tính Giờ (Hourly T&M)',
    'Hourly T&M',
    hourlyGross,
    deliveryWithCreepHours,
    adminHoursWithCreep,
  );

  // 2. Fixed-Bid SOW: fixed quote regardless of scope creep; creep erodes effective hourly yield
  const fixedModel = buildModel(
    'fixed',
    'Khoán Gọn (Fixed-Bid SOW)',
    'Fixed-Bid SOW',
    Math.max(0, raw.fixedBidQuote),
    baseHours,
    scopeCreepHoursAdded + adminHoursWithCreep,
  );

  // 3. Milestone Retainer: monthly fee covers included hours; overage billed at overage rate
  const includedTotalHours = Math.max(0, raw.retainerIncludedHoursPerMonth) * months;
  const overageHours = Math.max(0, deliveryWithCreepHours - includedTotalHours);
  const retainerGross =
    Math.max(0, raw.retainerMonthlyFee) * months + overageHours * Math.max(0, raw.retainerOverageRate);
  const retainerModel = buildModel(
    'retainer',
    'Retainer Theo Tháng',
    'Milestone Retainer',
    retainerGross,
    Math.min(deliveryWithCreepHours, includedTotalHours) + overageHours,
    adminHoursBase,
  );

  const models: [ContractModelBreakdown, ContractModelBreakdown, ContractModelBreakdown] = [
    hourlyModel,
    fixedModel,
    retainerModel,
  ];

  const bestNetTotalModel = [...models].sort((a, b) => b.netTakeHomeUsd - a.netTakeHomeUsd)[0].id;
  const bestHourlyYieldModel = [...models].sort((a, b) => b.effectiveNetHourlyUsd - a.effectiveNetHourlyUsd)[0].id;

  const recommendedFixedQuoteWithBuffer = Math.round(
    baseHours * Math.max(0, raw.hourlyRate) * (1 + bufferRatio + adminRatio),
  );
  const fixedScopeCreepBreakevenHours =
    raw.hourlyRate > 0 ? Number((Math.max(0, raw.fixedBidQuote) / raw.hourlyRate).toFixed(1)) : 0;

  const fixedMilestones = [
    { labelVi: 'Đợt 1 — Khởi tạo & Kiến trúc (30%)', labelEn: 'Milestone 1 — Discovery & Architecture (30%)', pct: 30 },
    { labelVi: 'Đợt 2 — Bàn giao Core Staging (40%)', labelEn: 'Milestone 2 — Core Delivery Staging (40%)', pct: 40 },
    { labelVi: 'Đợt 3 — Go-Live & Chuyển giao (30%)', labelEn: 'Milestone 3 — Production Cutover & Handover (30%)', pct: 30 },
  ].map((ms) => {
    const amountContract = Number(((raw.fixedBidQuote * ms.pct) / 100).toFixed(2));
    return {
      ...ms,
      amountContract,
      amountVnd: Math.round(toVnd(amountContract, raw.currency, usdRate, eurRate)),
    };
  });

  const markdownMemo = [
    `# B2B SOW & Retainer Profitability Analysis (${raw.currency})`,
    `- Duration: ${months} months | Base Effort: ${baseHours}h | Simulated Scope Creep: +${raw.simulatedScopeCreepPct}% (+${scopeCreepHoursAdded}h)`,
    `- Recommended Risk-Buffered Fixed Quote (+${raw.scopeCreepBufferPct}% buffer): ${recommendedFixedQuoteWithBuffer.toLocaleString('en-US')} ${raw.currency}`,
    `- Fixed-Bid Break-Even vs Hourly T&M: ${fixedScopeCreepBreakevenHours} billable hours`,
    ``,
    `| Engagement Model | Gross (USD) | Net Take-Home (USD) | Net Take-Home (VND) | Effective Net/Hr | Net Margin |`,
    `|---|---:|---:|---:|---:|---:|`,
    ...models.map(
      (m) =>
        `| ${m.labelEn} | $${m.grossUsd.toLocaleString('en-US')} | $${m.netTakeHomeUsd.toLocaleString('en-US')} | ${m.netTakeHomeVnd.toLocaleString('en-US')} VND | $${m.effectiveNetHourlyUsd}/hr | ${m.netMarginPct}% |`,
    ),
  ].join('\n');

  return {
    models,
    bestNetTotalModel,
    bestHourlyYieldModel,
    recommendedFixedQuoteWithBuffer,
    fixedScopeCreepBreakevenHours,
    scopeCreepHoursAdded,
    fixedMilestones,
    markdownMemo,
  };
}
