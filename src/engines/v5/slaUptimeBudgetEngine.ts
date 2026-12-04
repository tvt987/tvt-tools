export interface SlaBudgetWindow {
  period: 'day' | 'week' | 'month' | 'quarter' | 'year';
  labelEn: string;
  labelVi: string;
  totalSeconds: number;
  allowedDowntimeSeconds: number;
  formattedDowntime: string;
  allowedFailedRequests: number;
}

export interface BurnRateAlertTier {
  id: string;
  severity: 'PAGE_CRITICAL' | 'PAGE_URGENT' | 'TICKET_SLOW';
  burnRate: number;
  budgetConsumedPct: number;
  longWindow: string;
  shortWindow: string;
  exhaustionHours: number;
  triggerErrorRatePct: number;
}

export interface CompositeDependency {
  id: string;
  name: string;
  slaPct: number;
  redundantReplicas: number; // 1 = serial SPOF, >=2 = parallel active-active
}

export interface SlaUptimeBudgetResult {
  slaPct: number;
  errorBudgetFraction: number;
  errorBudgetPct: number;
  windows: SlaBudgetWindow[];
  burnRateTiers: BurnRateAlertTier[];
  incidentMinutesUsed: number;
  monthlyBudgetMinutes: number;
  remainingBudgetPct: number;
  budgetExhausted: boolean;
  compositeSlaPct: number;
  compositeMonthlyDowntimeFormatted: string;
  prometheusAlertYaml: string;
}

export const SLA_TIERS = [99.0, 99.5, 99.9, 99.95, 99.99, 99.995, 99.999] as const;

export const DEFAULT_COMPOSITE_DEPS: readonly CompositeDependency[] = [
  { id: 'edge', name: 'Cloudflare / ALB Edge', slaPct: 99.99, redundantReplicas: 1 },
  { id: 'api', name: '.NET 10 K8s API Pods', slaPct: 99.95, redundantReplicas: 2 },
  { id: 'db', name: 'Primary PostgreSQL HA', slaPct: 99.95, redundantReplicas: 1 },
  { id: 'redis', name: 'Redis Cluster', slaPct: 99.99, redundantReplicas: 1 },
];

export function formatDurationSeconds(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0s';
  if (totalSeconds < 1) return `${Math.round(totalSeconds * 1000)}ms`;
  if (totalSeconds < 60) return `${totalSeconds.toFixed(1)}s`;

  const sec = Math.round(totalSeconds);
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (remSec > 0 && days === 0) parts.push(`${remSec}s`);
  return parts.join(' ');
}

export function computeCompositeAvailability(deps: readonly CompositeDependency[]): number {
  if (deps.length === 0) return 100;
  let totalProb = 1;
  for (const dep of deps) {
    const p = Math.max(0, Math.min(1, dep.slaPct / 100));
    const replicas = Math.max(1, Math.floor(dep.redundantReplicas));
    const effective = replicas === 1 ? p : 1 - Math.pow(1 - p, replicas);
    totalProb *= effective;
  }
  return Number((totalProb * 100).toFixed(5));
}

export function calculateSlaUptimeBudget(
  slaPct: number,
  monthlyRequests = 50_000_000,
  incidentMinutesUsed = 8,
  dependencies: readonly CompositeDependency[] = DEFAULT_COMPOSITE_DEPS,
  serviceName = 'checkout-api',
): SlaUptimeBudgetResult {
  const clampedSla = Math.max(50, Math.min(99.9999, slaPct));
  const errorBudgetFraction = Math.max(0, Number((1 - clampedSla / 100).toFixed(10)));
  const errorBudgetPct = Number((errorBudgetFraction * 100).toFixed(8));

  const PERIODS: {
    period: SlaBudgetWindow['period'];
    labelEn: string;
    labelVi: string;
    seconds: number;
    reqScale: number;
  }[] = [
    { period: 'day', labelEn: 'Daily (24h)', labelVi: 'Ngày (24h)', seconds: 86_400, reqScale: 1 / 30 },
    { period: 'week', labelEn: 'Weekly (7d)', labelVi: 'Tuần (7 ngày)', seconds: 604_800, reqScale: 7 / 30 },
    { period: 'month', labelEn: 'Monthly (30d)', labelVi: 'Tháng (30 ngày)', seconds: 2_592_000, reqScale: 1 },
    { period: 'quarter', labelEn: 'Quarterly (90d)', labelVi: 'Quý (90 ngày)', seconds: 7_776_000, reqScale: 3 },
    { period: 'year', labelEn: 'Annual (365.25d)', labelVi: 'Năm (365.25 ngày)', seconds: 31_557_600, reqScale: 12.175 },
  ];

  const windows: SlaBudgetWindow[] = PERIODS.map((p) => {
    const allowedSec = p.seconds * errorBudgetFraction;
    return {
      period: p.period,
      labelEn: p.labelEn,
      labelVi: p.labelVi,
      totalSeconds: p.seconds,
      allowedDowntimeSeconds: Number(allowedSec.toFixed(2)),
      formattedDowntime: formatDurationSeconds(allowedSec),
      allowedFailedRequests: Math.floor(Math.max(0, monthlyRequests) * p.reqScale * errorBudgetFraction),
    };
  });

  // Google SRE Workbook Multi-Window Multi-Burn-Rate (30-day = 720h budget)
  const burnRateTiers: BurnRateAlertTier[] = [
    {
      id: 'fast-burn-page',
      severity: 'PAGE_CRITICAL',
      burnRate: 14.4,
      budgetConsumedPct: 2,
      longWindow: '1h',
      shortWindow: '5m',
      exhaustionHours: Number((720 / 14.4).toFixed(1)),
      triggerErrorRatePct: Number((errorBudgetPct * 14.4).toFixed(4)),
    },
    {
      id: 'med-burn-page',
      severity: 'PAGE_URGENT',
      burnRate: 6.0,
      budgetConsumedPct: 5,
      longWindow: '6h',
      shortWindow: '30m',
      exhaustionHours: Number((720 / 6.0).toFixed(1)),
      triggerErrorRatePct: Number((errorBudgetPct * 6.0).toFixed(4)),
    },
    {
      id: 'slow-burn-ticket',
      severity: 'TICKET_SLOW',
      burnRate: 1.0,
      budgetConsumedPct: 10,
      longWindow: '3d',
      shortWindow: '6h',
      exhaustionHours: 720,
      triggerErrorRatePct: Number((errorBudgetPct * 1.0).toFixed(4)),
    },
  ];

  const monthlyBudgetMinutes = (2_592_000 * errorBudgetFraction) / 60;
  const used = Math.max(0, incidentMinutesUsed);
  const remainingPct =
    monthlyBudgetMinutes > 0
      ? Math.max(0, ((monthlyBudgetMinutes - used) / monthlyBudgetMinutes) * 100)
      : 0;

  const compositeSlaPct = computeCompositeAvailability(dependencies);
  const compositeMonthlyDowntimeSec = 2_592_000 * Math.max(0, 1 - compositeSlaPct / 100);
  const safeSvc = serviceName.replace(/[^a-zA-Z0-9_-]/g, '') || 'api-service';
  const fastThresh = (errorBudgetFraction * 14.4).toFixed(6);
  const medThresh = (errorBudgetFraction * 6.0).toFixed(6);

  const prometheusAlertYaml = [
    'groups:',
    `  - name: ${safeSvc}-slo-burn-rate`,
    '    rules:',
    `      - alert: ${safeSvc}_HighErrorBudgetBurnFast`,
    '        expr: |',
    `          job:slo_errors_per_request:ratio_rate1h{job="${safeSvc}"} > ${fastThresh}`,
    `          and job:slo_errors_per_request:ratio_rate5m{job="${safeSvc}"} > ${fastThresh}`,
    '        labels: { severity: page, slo_target: "' + clampedSla + '%" }',
    '        annotations:',
    `          summary: "Fast burn (14.4x): 2% of 30d error budget burned in 1h"`,
    `      - alert: ${safeSvc}_HighErrorBudgetBurnMedium`,
    '        expr: |',
    `          job:slo_errors_per_request:ratio_rate6h{job="${safeSvc}"} > ${medThresh}`,
    `          and job:slo_errors_per_request:ratio_rate30m{job="${safeSvc}"} > ${medThresh}`,
    '        labels: { severity: page, slo_target: "' + clampedSla + '%" }',
    '        annotations:',
    `          summary: "Medium burn (6x): 5% of 30d error budget burned in 6h"`,
  ].join('\n');

  return {
    slaPct: clampedSla,
    errorBudgetFraction,
    errorBudgetPct: Number(errorBudgetPct.toFixed(5)),
    windows,
    burnRateTiers,
    incidentMinutesUsed: used,
    monthlyBudgetMinutes: Number(monthlyBudgetMinutes.toFixed(2)),
    remainingBudgetPct: Number(remainingPct.toFixed(1)),
    budgetExhausted: used >= monthlyBudgetMinutes,
    compositeSlaPct,
    compositeMonthlyDowntimeFormatted: formatDurationSeconds(compositeMonthlyDowntimeSec),
    prometheusAlertYaml,
  };
}
