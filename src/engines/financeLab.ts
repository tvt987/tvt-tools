export interface MortgageInput {
  principal: number;
  annualRatePct: number;
  termMonths: number;
  promoMonths?: number;
  promoRatePct?: number;
}

export interface AmortizationRow {
  month: number;
  ratePct: number;
  payment: number;
  principalPaid: number;
  interestPaid: number;
  remainingBalance: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
  equityPct: number;
}

export interface MortgageSummary {
  rows: AmortizationRow[];
  firstMonthPayment: number;
  maxMonthlyPayment: number;
  totalPayment: number;
  totalInterest: number;
  interestToPrincipalRatio: number;
}

export function calculateAnnuityPmt(principal: number, monthlyRate: number, months: number): number {
  if (months <= 0 || principal <= 0) return 0;
  if (monthlyRate <= 0) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * (monthlyRate * factor)) / (factor - 1);
}

/**
 * Declining-balance (annuity) schedule with optional promotional teaser rate period
 * (common across Vietnam bank home loans, e.g. 6.5% first 12M then 10.5% floating).
 */
export function calculateDecliningBalanceSchedule(input: MortgageInput): MortgageSummary {
  const principal = Math.max(0, input.principal);
  const termMonths = Math.max(1, Math.min(480, Math.round(input.termMonths)));
  const promoMonths = Math.max(0, Math.min(termMonths, Math.round(input.promoMonths ?? 0)));
  const promoRate = Math.max(0, input.promoRatePct ?? input.annualRatePct);
  const floatingRate = Math.max(0, input.annualRatePct);

  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  let maxMonthlyPayment = 0;
  const rows: AmortizationRow[] = [];

  for (let month = 1; month <= termMonths; month++) {
    const activeAnnualRate = month <= promoMonths ? promoRate : floatingRate;
    const r = activeAnnualRate / 100 / 12;
    const remainingMonths = termMonths - month + 1;

    // Recompute PMT cleanly at month 1 and right when floating rate kicks in
    const rawPmt = calculateAnnuityPmt(balance, r, remainingMonths);
    const interestPaid = balance * r;
    let principalPaid = rawPmt - interestPaid;
    if (month === termMonths || principalPaid > balance) {
      principalPaid = balance;
    }
    const payment = principalPaid + interestPaid;
    balance = Math.max(0, balance - principalPaid);
    cumulativeInterest += interestPaid;
    cumulativePrincipal += principalPaid;
    if (payment > maxMonthlyPayment) maxMonthlyPayment = payment;

    rows.push({
      month,
      ratePct: activeAnnualRate,
      payment: Math.round(payment),
      principalPaid: Math.round(principalPaid),
      interestPaid: Math.round(interestPaid),
      remainingBalance: Math.round(balance),
      cumulativeInterest: Math.round(cumulativeInterest),
      cumulativePrincipal: Math.round(cumulativePrincipal),
      equityPct: principal > 0 ? Number(((cumulativePrincipal / principal) * 100).toFixed(2)) : 100,
    });
  }

  const totalInterest = Math.round(cumulativeInterest);
  const totalPayment = Math.round(principal + cumulativeInterest);

  return {
    rows,
    firstMonthPayment: rows[0]?.payment ?? 0,
    maxMonthlyPayment: Math.round(maxMonthlyPayment),
    totalPayment,
    totalInterest,
    interestToPrincipalRatio: principal > 0 ? Number(((totalInterest / principal) * 100).toFixed(1)) : 0,
  };
}

/**
 * Flat-rate loan schedule (interest computed on original principal every month).
 */
export function calculateFlatRateSchedule(input: MortgageInput): MortgageSummary {
  const principal = Math.max(0, input.principal);
  const termMonths = Math.max(1, Math.min(480, Math.round(input.termMonths)));
  const monthlyRate = Math.max(0, input.annualRatePct) / 100 / 12;
  const monthlyPrincipal = principal / termMonths;
  const monthlyInterest = principal * monthlyRate;
  const monthlyPayment = monthlyPrincipal + monthlyInterest;

  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  const rows: AmortizationRow[] = [];

  for (let month = 1; month <= termMonths; month++) {
    const pPaid = month === termMonths ? balance : monthlyPrincipal;
    balance = Math.max(0, balance - pPaid);
    cumulativeInterest += monthlyInterest;
    cumulativePrincipal += pPaid;

    rows.push({
      month,
      ratePct: input.annualRatePct,
      payment: Math.round(pPaid + monthlyInterest),
      principalPaid: Math.round(pPaid),
      interestPaid: Math.round(monthlyInterest),
      remainingBalance: Math.round(balance),
      cumulativeInterest: Math.round(cumulativeInterest),
      cumulativePrincipal: Math.round(cumulativePrincipal),
      equityPct: principal > 0 ? Number(((cumulativePrincipal / principal) * 100).toFixed(2)) : 100,
    });
  }

  const totalInterest = Math.round(cumulativeInterest);
  return {
    rows,
    firstMonthPayment: Math.round(monthlyPayment),
    maxMonthlyPayment: Math.round(monthlyPayment),
    totalPayment: Math.round(principal + totalInterest),
    totalInterest,
    interestToPrincipalRatio: principal > 0 ? Number(((totalInterest / principal) * 100).toFixed(1)) : 0,
  };
}

export interface StartupUnitEconomicsInput {
  fixedMonthlyCost: number;
  arpu: number;
  variableCostPerUser: number;
  cac: number;
  monthlyChurnPct: number;
  startingCash: number;
  initialCustomers: number;
  monthlyNewCustomers: number;
}

export interface RunwayMonthPoint {
  month: number;
  customers: number;
  mrr: number;
  totalCost: number;
  netCashFlow: number;
  cashBalance: number;
}

export interface StartupUnitEconomicsResult {
  contributionMargin: number;
  grossMarginPct: number;
  breakEvenCustomers: number;
  breakEvenMrr: number;
  ltv: number;
  ltvCacRatio: number;
  cacPaybackMonths: number;
  runwayMonths: number | null; // null = infinite / profitable before cash runs out
  breakEvenMonth: number | null;
  projection: RunwayMonthPoint[];
}

export function calculateStartupEconomics(
  input: StartupUnitEconomicsInput,
): StartupUnitEconomicsResult {
  const fixedCost = Math.max(0, input.fixedMonthlyCost);
  const arpu = Math.max(0, input.arpu);
  const varCost = Math.max(0, input.variableCostPerUser);
  const cac = Math.max(0, input.cac);
  const churnRate = Math.max(0.001, Math.min(1, (input.monthlyChurnPct || 0.1) / 100));

  const contributionMargin = arpu - varCost;
  const grossMarginPct = arpu > 0 ? (contributionMargin / arpu) * 100 : 0;
  const breakEvenCustomers =
    contributionMargin > 0 ? Math.ceil(fixedCost / contributionMargin) : Number.POSITIVE_INFINITY;
  const breakEvenMrr =
    Number.isFinite(breakEvenCustomers) ? breakEvenCustomers * arpu : Number.POSITIVE_INFINITY;

  const ltv = contributionMargin > 0 ? contributionMargin / churnRate : 0;
  const ltvCacRatio = cac > 0 ? ltv / cac : ltv > 0 ? 99 : 0;
  const cacPaybackMonths = contributionMargin > 0 ? cac / contributionMargin : Number.POSITIVE_INFINITY;

  const projection: RunwayMonthPoint[] = [];
  let customers = Math.max(0, input.initialCustomers);
  let cash = Math.max(0, input.startingCash);
  let runwayMonths: number | null = null;
  let breakEvenMonth: number | null = null;

  for (let m = 1; m <= 24; m++) {
    const churned = customers * churnRate;
    customers = Math.max(0, customers - churned + Math.max(0, input.monthlyNewCustomers));
    const mrr = customers * arpu;
    const acquisitionSpend = Math.max(0, input.monthlyNewCustomers) * cac;
    const totalCost = fixedCost + customers * varCost + acquisitionSpend;
    const netCashFlow = mrr - totalCost;
    cash += netCashFlow;

    if (breakEvenMonth === null && netCashFlow >= 0) {
      breakEvenMonth = m;
    }
    if (runwayMonths === null && cash <= 0) {
      runwayMonths = m;
    }

    projection.push({
      month: m,
      customers: Math.round(customers),
      mrr: Math.round(mrr),
      totalCost: Math.round(totalCost),
      netCashFlow: Math.round(netCashFlow),
      cashBalance: Math.round(cash),
    });
  }

  // If still burning cash at month 24 without hitting 0, extrapolate remaining runway
  if (runwayMonths === null) {
    const last = projection[projection.length - 1];
    if (last && last.netCashFlow < 0 && last.cashBalance > 0) {
      runwayMonths = 24 + Math.ceil(last.cashBalance / Math.abs(last.netCashFlow));
    }
  }

  return {
    contributionMargin: Math.round(contributionMargin),
    grossMarginPct: Number(grossMarginPct.toFixed(1)),
    breakEvenCustomers,
    breakEvenMrr,
    ltv: Math.round(ltv),
    ltvCacRatio: Number(ltvCacRatio.toFixed(2)),
    cacPaybackMonths: Number.isFinite(cacPaybackMonths)
      ? Number(cacPaybackMonths.toFixed(1))
      : Number.POSITIVE_INFINITY,
    runwayMonths,
    breakEvenMonth,
    projection,
  };
}

export function exportAmortizationCsv(rows: AmortizationRow[]): string {
  const BOM = '\uFEFF';
  const header = 'Month,Annual Rate (%),Monthly Payment,Principal Paid,Interest Paid,Remaining Balance,Cumulative Interest,Equity (%)';
  const lines = rows.map(
    (r) =>
      `${r.month},${r.ratePct.toFixed(2)},${r.payment},${r.principalPaid},${r.interestPaid},${r.remainingBalance},${r.cumulativeInterest},${r.equityPct}`,
  );
  return BOM + [header, ...lines].join('\r\n');
}
