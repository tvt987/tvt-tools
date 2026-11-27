import { useEffect, useMemo, useState } from 'react';
import {
  API_DIFF_PRESETS,
  LATENCY_PRESETS,
  LATENCY_STAGES,
  calculateLatencyBudget,
  diffJsonPayloads,
  exportDiffPrMarkdown,
  type DiffKind,
  type LatencyBudgetResult,
  type LatencyStageId,
  type LatencyStageValues,
  type PercentileKey,
  type SlaTargetMs,
} from '../engines/apiDiffEngine';
import {
  OPENAPI_AUDIT_PRESETS,
  auditOpenApiSpec,
  exportOpenApiAuditMarkdown,
  type OpenApiAuditResult,
} from '../engines/openApiAuditEngine';
import {
  resolveApiDiffPresetAlias,
  resolveApiDiffTab,
  resolveOpenApiPresetAlias,
  type ApiLabTabId,
} from '../engines/urlPresetState';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconAlert, IconCheck, IconDownload, IconRefresh, IconShield } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

type DiffFilter = 'ALL' | 'BREAKING' | DiffKind;
type AuditRuleFilter = 'ALL' | 'FAILED' | 'PASSED';

const SLA_OPTIONS: readonly SlaTargetMs[] = [50, 100, 250, 500];

function LatencyWaterfallSvg({
  result,
  percentile,
  lang,
}: {
  result: LatencyBudgetResult;
  percentile: PercentileKey;
  lang: Lang;
}) {
  const width = 680;
  const rowH = 34;
  const padL = 178;
  const padR = 76;
  const padT = 26;
  const padB = 34;
  const plotW = width - padL - padR;
  const height = padT + result.stages.length * rowH + padB;

  const activeTotal =
    percentile === 'p50'
      ? result.totalP50Ms
      : percentile === 'p95'
        ? result.totalP95Ms
        : result.totalP99Ms;

  const axisMax = Math.max(result.slaTargetMs * 1.15, activeTotal * 1.12, 20);
  const xOf = (ms: number) => padL + (Math.min(ms, axisMax) / axisMax) * plotW;
  const slaX = xOf(result.slaTargetMs);

  const headroomMs =
    percentile === 'p50'
      ? result.headroomP50Ms
      : percentile === 'p95'
        ? result.headroomP95Ms
        : result.headroomP99Ms;
  const utilPct = result.slaTargetMs > 0 ? Math.round((activeTotal / result.slaTargetMs) * 1000) / 10 : 0;
  const clampedBarPct = Math.min(100, Math.max(0, utilPct));

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[500px] h-auto block"
          role="img"
          aria-label="Distributed API Latency Waterfall Chart"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const ms = axisMax * frac;
            const x = padL + frac * plotW;
            return (
              <g key={frac}>
                <line
                  x1={x}
                  y1={padT - 6}
                  x2={x}
                  y2={height - padB}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  opacity="0.58"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {Math.round(ms)}ms
                </text>
              </g>
            );
          })}

          {result.stages.map((st, idx) => {
            const y = padT + idx * rowH;
            const startMs =
              percentile === 'p50'
                ? st.startP50Ms
                : percentile === 'p95'
                  ? st.startP95Ms
                  : st.startP99Ms;
            const durMs =
              percentile === 'p50' ? st.p50Ms : percentile === 'p95' ? st.p95Ms : st.p99Ms;
            const sharePct =
              percentile === 'p50'
                ? st.p50SharePct
                : percentile === 'p95'
                  ? st.p95SharePct
                  : st.p99SharePct;

            const bx = xOf(startMs);
            const bw = Math.max(2, xOf(startMs + durMs) - bx);
            const isBottleneck = st.id === result.bottleneck.id && durMs > 0;

            return (
              <g key={st.id}>
                <rect
                  x={padL}
                  y={y + 4}
                  width={plotW}
                  height={rowH - 10}
                  rx="4"
                  fill="currentColor"
                  opacity="0.045"
                />
                <text
                  x={padL - 10}
                  y={y + rowH / 2 + 3}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight={isBottleneck ? '700' : '500'}
                  fill="currentColor"
                  opacity={isBottleneck ? '0.98' : '0.8'}
                  fontFamily="Inter, sans-serif"
                >
                  {lang === 'vi' ? st.labelVi : st.labelEn}
                </text>
                <rect
                  x={bx}
                  y={y + 6}
                  width={bw}
                  height={rowH - 14}
                  rx="4"
                  fill={st.color}
                  opacity={isBottleneck ? '1' : '0.88'}
                />
                <text
                  x={Math.min(width - 6, bx + bw + 6)}
                  y={y + rowH / 2 + 3}
                  textAnchor={bx + bw + 66 > width ? 'end' : 'start'}
                  fontSize="10"
                  fontWeight="600"
                  fill="currentColor"
                  opacity="0.82"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {durMs.toFixed(1)}ms ({sharePct.toFixed(0)}%)
                </text>
              </g>
            );
          })}

          <line
            x1={slaX}
            y1={padT - 12}
            x2={slaX}
            y2={height - padB + 4}
            stroke={headroomMs < 0 ? '#e11d48' : '#059669'}
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <text
            x={slaX}
            y={12}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill={headroomMs < 0 ? '#e11d48' : '#059669'}
            fontFamily="JetBrains Mono, monospace"
          >
            SLA {result.slaTargetMs}ms
          </text>
        </svg>
      </div>

      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-[var(--text-secondary)]">
            {t(lang, `Mức tiêu thụ ngân sách SLA (${percentile.toUpperCase()})`, `SLA Budget Utilization (${percentile.toUpperCase()})`)}
          </span>
          <span
            className={`font-bold ${
              headroomMs < 0
                ? 'text-accent-rose'
                : utilPct > 80
                  ? 'text-accent-amber'
                  : 'text-accent-emerald'
            }`}
          >
            {activeTotal.toFixed(1)}ms / {result.slaTargetMs}ms ({utilPct.toFixed(1)}%) ·{' '}
            {headroomMs >= 0
              ? `+${headroomMs.toFixed(1)}ms ${t(lang, 'dư địa', 'headroom')}`
              : `${headroomMs.toFixed(1)}ms ${t(lang, 'vượt trần', 'overrun')}`}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-150 ${
              headroomMs < 0
                ? 'bg-rose-600 dark:bg-rose-500'
                : utilPct > 80
                  ? 'bg-amber-600 dark:bg-amber-500'
                  : 'bg-emerald-600 dark:bg-emerald-500'
            }`}
            style={{ width: `${clampedBarPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function AuditReadinessGauge({ result, lang }: { result: OpenApiAuditResult; lang: Lang }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const pct = result.maxScore > 0 ? Math.max(0, Math.min(100, (result.score / result.maxScore) * 100)) : 0;
  const dashOffset = circumference * (1 - pct / 100);

  const ringStroke =
    !result.valid || result.score < 70
      ? 'var(--accent-rose)'
      : result.score < 80
        ? 'var(--accent-amber)'
        : result.score < 90
          ? 'var(--accent-cyan)'
          : 'var(--accent-emerald)';

  return (
    <div className="flex items-center gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/55 p-3.5">
      <div className="relative w-24 h-24 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" role="img" aria-label={`API Readiness Score ${result.score} out of 100`}>
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="8"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={ringStroke}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className="font-mono-num text-xl font-bold leading-none"
            style={{ color: ringStroke }}
            data-testid="openapi-grade"
          >
            {result.grade}
          </span>
          <span
            className="font-mono-num text-[11px] font-semibold text-[var(--text-secondary)] mt-0.5"
            data-testid="openapi-score"
          >
            {result.score}/100
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-mono-num uppercase tracking-wider text-[var(--text-muted)]">
          <IconShield className="w-3.5 h-3.5 text-accent-cyan shrink-0" />
          <span className="truncate">
            OpenAPI {result.summary.openApiVersion} · v{result.summary.specVersion}
          </span>
        </div>
        <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
          {result.summary.specTitle}
        </div>
        <div className="text-xs font-medium" style={{ color: ringStroke }}>
          {lang === 'vi' ? result.verdictVi : result.verdictEn}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1 font-mono-num text-[11px] text-[var(--text-secondary)]">
          <span className="text-accent-emerald font-semibold">{result.summary.passedCount} PASS</span>
          <span>·</span>
          <span className={result.summary.failedCount > 0 ? 'text-accent-rose font-semibold' : 'text-[var(--text-muted)]'}>
            {result.summary.failedCount} FAIL
          </span>
          <span>·</span>
          <span>{result.summary.routeCount} routes</span>
        </div>
      </div>
    </div>
  );
}

export function ApiDiffLabTool({
  lang,
  routeParams,
  onUpdateRouteParams,
}: {
  lang: Lang;
  routeParams?: Record<string, string>;
  onUpdateRouteParams?: (params: Record<string, string | undefined | null>) => void;
}) {
  const initialTab = resolveApiDiffTab(routeParams?.tab) ?? 'diff';
  const initialDiffPresetId =
    initialTab === 'diff'
      ? resolveApiDiffPresetAlias(routeParams?.preset) ?? API_DIFF_PRESETS[0].id
      : API_DIFF_PRESETS[0].id;
  const initialDiffPreset =
    API_DIFF_PRESETS.find((p) => p.id === initialDiffPresetId) ?? API_DIFF_PRESETS[0];

  const initialAuditPresetId =
    initialTab === 'linter'
      ? resolveOpenApiPresetAlias(routeParams?.preset) ?? OPENAPI_AUDIT_PRESETS[0].id
      : OPENAPI_AUDIT_PRESETS[0].id;
  const initialAuditPreset =
    OPENAPI_AUDIT_PRESETS.find((p) => p.id === initialAuditPresetId) ?? OPENAPI_AUDIT_PRESETS[0];

  const [tab, setTab] = useState<ApiLabTabId>(initialTab);

  // Tab 1: JSON / OpenAPI Diff State
  const [activeDiffPreset, setActiveDiffPreset] = useState<string>(initialDiffPreset.id);
  const [baselineJson, setBaselineJson] = useState<string>(initialDiffPreset.baseline);
  const [candidateJson, setCandidateJson] = useState<string>(initialDiffPreset.candidate);
  const [diffFilter, setDiffFilter] = useState<DiffFilter>('ALL');

  // Tab 2: Distributed Latency Budget State
  const [activeLatPreset, setActiveLatPreset] = useState<string>(LATENCY_PRESETS[1].id);
  const [slaTargetMs, setSlaTargetMs] = useState<SlaTargetMs>(LATENCY_PRESETS[1].input.slaTargetMs);
  const [stages, setStages] = useState<LatencyStageValues>({ ...LATENCY_PRESETS[1].input.stages });
  const [percentile, setPercentile] = useState<PercentileKey>('p95');

  // Tab 3: OpenAPI 3.1 Security & REST Maturity Linter State
  const [activeAuditPreset, setActiveAuditPreset] = useState<string>(initialAuditPreset.id);
  const [openApiJson, setOpenApiJson] = useState<string>(initialAuditPreset.specJson);
  const [auditFilter, setAuditFilter] = useState<AuditRuleFilter>('ALL');

  // Sync external hash changes (e.g., user opens #/api-diff-lab?tab=linter&preset=leaky-startup)
  useEffect(() => {
    const nextTab = resolveApiDiffTab(routeParams?.tab);
    if (nextTab && nextTab !== tab) {
      setTab(nextTab);
    }
    if (routeParams?.preset) {
      const targetTab = nextTab ?? tab;
      if (targetTab === 'linter') {
        const auditId = resolveOpenApiPresetAlias(routeParams.preset);
        const found = auditId ? OPENAPI_AUDIT_PRESETS.find((p) => p.id === auditId) : undefined;
        if (found && found.id !== activeAuditPreset) {
          setActiveAuditPreset(found.id);
          setOpenApiJson(found.specJson);
          setAuditFilter('ALL');
        }
      } else if (targetTab === 'diff') {
        const diffId = resolveApiDiffPresetAlias(routeParams.preset);
        const found = diffId ? API_DIFF_PRESETS.find((p) => p.id === diffId) : undefined;
        if (found && found.id !== activeDiffPreset) {
          setActiveDiffPreset(found.id);
          setBaselineJson(found.baseline);
          setCandidateJson(found.candidate);
          setDiffFilter('ALL');
        }
      }
    }
  }, [routeParams?.tab, routeParams?.preset]);

  const diffResult = useMemo(
    () => diffJsonPayloads(baselineJson, candidateJson),
    [baselineJson, candidateJson],
  );

  const filteredChanges = useMemo(() => {
    if (diffFilter === 'ALL') return diffResult.changes;
    if (diffFilter === 'BREAKING') {
      return diffResult.changes.filter((c) => c.severity === 'BREAKING');
    }
    return diffResult.changes.filter((c) => c.kind === diffFilter);
  }, [diffResult.changes, diffFilter]);

  const prMarkdown = useMemo(
    () => exportDiffPrMarkdown(diffResult, 'API Contract & Payload Diff Audit'),
    [diffResult],
  );

  const latencyResult = useMemo(
    () => calculateLatencyBudget({ stages, slaTargetMs }),
    [stages, slaTargetMs],
  );

  const auditResult = useMemo(() => auditOpenApiSpec(openApiJson), [openApiJson]);

  const filteredAuditRules = useMemo(() => {
    if (auditFilter === 'FAILED') return auditResult.rules.filter((r) => !r.passed);
    if (auditFilter === 'PASSED') return auditResult.rules.filter((r) => r.passed);
    return auditResult.rules;
  }, [auditResult.rules, auditFilter]);

  const auditMarkdown = useMemo(() => exportOpenApiAuditMarkdown(auditResult), [auditResult]);

  const criticalFails = useMemo(
    () => auditResult.rules.filter((r) => !r.passed && r.severity === 'CRITICAL').length,
    [auditResult.rules],
  );
  const highFails = useMemo(
    () => auditResult.rules.filter((r) => !r.passed && r.severity === 'HIGH').length,
    [auditResult.rules],
  );

  const handleTabChange = (nextTab: ApiLabTabId) => {
    setTab(nextTab);
    if (nextTab === 'linter') {
      onUpdateRouteParams?.({ tab: 'linter', preset: activeAuditPreset || undefined });
    } else if (nextTab === 'latency') {
      onUpdateRouteParams?.({ tab: 'latency', preset: activeLatPreset || undefined });
    } else {
      onUpdateRouteParams?.({ tab: 'diff', preset: activeDiffPreset || undefined });
    }
  };

  const applyDiffPreset = (id: string) => {
    const found = API_DIFF_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActiveDiffPreset(found.id);
    setBaselineJson(found.baseline);
    setCandidateJson(found.candidate);
    setDiffFilter('ALL');
    onUpdateRouteParams?.({ tab: 'diff', preset: found.id });
  };

  const handleSwapPayloads = () => {
    setActiveDiffPreset('');
    setBaselineJson(candidateJson);
    setCandidateJson(baselineJson);
  };

  const formatEditorJson = (raw: string, setter: (v: string) => void) => {
    try {
      setter(JSON.stringify(JSON.parse(raw), null, 2));
    } catch {
      // keep raw so syntax error displays
    }
  };

  const applyLatencyPreset = (id: string) => {
    const found = LATENCY_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActiveLatPreset(found.id);
    setSlaTargetMs(found.input.slaTargetMs);
    setStages({ ...found.input.stages });
    onUpdateRouteParams?.({ tab: 'latency', preset: found.id });
  };

  const updateStage = (stageId: LatencyStageId, value: number) => {
    setActiveLatPreset('');
    setStages((prev) => ({ ...prev, [stageId]: value }));
  };

  const applyAuditPreset = (id: string) => {
    const found = OPENAPI_AUDIT_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActiveAuditPreset(found.id);
    setOpenApiJson(found.specJson);
    setAuditFilter('ALL');
    onUpdateRouteParams?.({ tab: 'linter', preset: found.id });
  };

  const handleDownloadPrMd = () => {
    downloadTextFile('api-contract-diff-report.md', `\uFEFF${prMarkdown}`, 'text/markdown;charset=utf-8');
  };

  const handleDownloadAuditMd = () => {
    downloadTextFile('openapi-security-audit.md', `\uFEFF${auditMarkdown}`, 'text/markdown;charset=utf-8');
  };

  const verdictTone =
    !diffResult.valid
      ? 'rose'
      : diffResult.contractStatus === 'BREAKING'
        ? 'rose'
        : diffResult.contractStatus === 'SAFE_ADDITIVE'
          ? 'emerald'
          : 'cyan';

  const slaTone =
    latencyResult.slaStatus === 'HEALTHY'
      ? 'emerald'
      : latencyResult.slaStatus === 'AT_RISK'
        ? 'amber'
        : 'rose';

  const auditTone =
    !auditResult.valid || auditResult.score < 70
      ? 'rose'
      : auditResult.score < 80
        ? 'amber'
        : auditResult.score < 90
          ? 'cyan'
          : 'emerald';

  return (
    <div>
      <ToolHeader
        code="12"
        accent="cyan"
        title={t(
          lang,
          'So Sánh JSON/OpenAPI, Ngân Sách SLA & Kiểm Toán Bảo Mật 3.1',
          'JSON / OpenAPI Diff, SLA Waterfall & OpenAPI 3.1 Security Linter',
        )}
        subtitle={t(
          lang,
          'Phòng thí nghiệm API 3 chế độ: bắt Breaking Change đệ quy, mô phỏng thác độ trễ 6 tầng P50/P95/P99 + Apdex và kiểm toán 10 luật OWASP API Security / REST Maturity cho đặc tả OpenAPI 3.1.',
          '3-in-1 API architecture workbench: recursive breaking-change diff, 6-stage P50/P95/P99 SLA waterfall, and deterministic 10-rule OWASP API Security & OpenAPI 3.1 REST maturity auditor.',
        )}
        actions={
          <SegmentedTabs<ApiLabTabId>
            value={tab}
            onChange={handleTabChange}
            options={[
              {
                value: 'diff',
                label: t(lang, 'So sánh JSON / OpenAPI', 'JSON / OpenAPI Diff'),
              },
              {
                value: 'latency',
                label: t(lang, 'Ngân sách SLA', 'SLA Waterfall'),
              },
              {
                value: 'linter',
                label: t(lang, 'Kiểm toán OpenAPI 3.1', 'OpenAPI 3.1 Linter'),
              },
            ]}
          />
        }
      />

      {tab === 'diff' ? (
        <div className="space-y-5">
          {/* Presets Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {API_DIFF_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyDiffPreset(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    activeDiffPreset === preset.id
                      ? 'border-cyan-700/45 dark:border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span>{lang === 'vi' ? preset.nameVi : preset.nameEn}</span>
                  <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    {preset.badge}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwapPayloads}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <IconRefresh className="w-3.5 h-3.5" />
                {t(lang, 'Đảo Baseline ↔ Candidate', 'Swap Base ↔ Cand')}
              </button>
              <CopyButton
                text={prMarkdown}
                label={t(lang, 'Chép PR Markdown', 'Copy PR Table')}
                copiedLabel={t(lang, 'Đã chép', 'Copied')}
              />
              <button
                type="button"
                onClick={handleDownloadPrMd}
                className="inline-flex items-center gap-1 rounded-md bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold px-2.5 py-1.5 text-xs cursor-pointer"
              >
                <IconDownload className="w-3.5 h-3.5" />
                .MD
              </button>
            </div>
          </div>

          {/* Top 4 Diff KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label={t(lang, 'Kết luận Hợp đồng API', 'API Contract Verdict')}
              value={
                !diffResult.valid
                  ? 'SYNTAX ERROR'
                  : diffResult.contractStatus === 'BREAKING'
                    ? 'BREAKING'
                    : diffResult.contractStatus === 'SAFE_ADDITIVE'
                      ? 'SAFE ADDITIVE'
                      : 'IDENTICAL'
              }
              sub={
                diffResult.valid
                  ? `${diffResult.counts.breaking} breaking · ${diffResult.counts.nonBreaking} additive`
                  : diffResult.error ?? ''
              }
              tone={verdictTone}
            />
            <StatTile
              label={t(lang, 'Tổng thay đổi JSONPath', 'Structural Diffs')}
              value={String(diffResult.counts.total)}
              sub={`+${diffResult.counts.added} / -${diffResult.counts.removed} / ~${diffResult.counts.typeChanged + diffResult.counts.valueChanged}`}
              tone="cyan"
            />
            <StatTile
              label={t(lang, 'Chênh lệch Payload (Wire)', 'Minified Wire Delta')}
              value={`${diffResult.sizeMetrics.byteDelta >= 0 ? '+' : ''}${diffResult.sizeMetrics.byteDelta} B`}
              sub={`${diffResult.sizeMetrics.baselineMinBytes}B → ${diffResult.sizeMetrics.candidateMinBytes}B (${diffResult.sizeMetrics.byteDeltaPct >= 0 ? '+' : ''}${diffResult.sizeMetrics.byteDeltaPct}%)`}
              tone={diffResult.sizeMetrics.byteDelta > 0 ? 'amber' : 'emerald'}
            />
            <StatTile
              label={t(lang, 'Ước lượng Gzip Delta', 'Est. Gzip Delta')}
              value={`${diffResult.sizeMetrics.gzipDelta >= 0 ? '+' : ''}${diffResult.sizeMetrics.gzipDelta} B`}
              sub={`${diffResult.sizeMetrics.baselineGzipEstBytes}B → ${diffResult.sizeMetrics.candidateGzipEstBytes}B (${diffResult.sizeMetrics.gzipDeltaPct >= 0 ? '+' : ''}${diffResult.sizeMetrics.gzipDeltaPct}%)`}
              tone="default"
            />
          </div>

          {/* Dual JSON Editors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel
              title={t(lang, 'Baseline JSON (v1 / Hiện tại)', 'Baseline JSON (v1 / Production)')}
              right={
                <button
                  type="button"
                  onClick={() => formatEditorJson(baselineJson, setBaselineJson)}
                  className="px-2 py-1 rounded text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  Format
                </button>
              }
            >
              <textarea
                rows={13}
                aria-label="Baseline JSON Payload"
                value={baselineJson}
                onChange={(e) => {
                  setActiveDiffPreset('');
                  setBaselineJson(e.target.value);
                }}
                spellCheck={false}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs leading-relaxed"
              />
            </Panel>

            <Panel
              title={t(lang, 'Candidate JSON (v2 / PR mới)', 'Candidate JSON (v2 / Incoming PR)')}
              right={
                <button
                  type="button"
                  onClick={() => formatEditorJson(candidateJson, setCandidateJson)}
                  className="px-2 py-1 rounded text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  Format
                </button>
              }
            >
              <textarea
                rows={13}
                aria-label="Candidate JSON Payload"
                value={candidateJson}
                onChange={(e) => {
                  setActiveDiffPreset('');
                  setCandidateJson(e.target.value);
                }}
                spellCheck={false}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs leading-relaxed"
              />
            </Panel>
          </div>

          {/* Error Banner or Structural Diff Table */}
          <Panel
            title={t(
              lang,
              `Bảng Thay Đổi Cấu Trúc JSONPath (${filteredChanges.length}/${diffResult.counts.total})`,
              `JSONPath Structural Diff Audit (${filteredChanges.length}/${diffResult.counts.total})`,
            )}
            right={
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['ALL', `All (${diffResult.counts.total})`],
                    ['BREAKING', `Breaking (${diffResult.counts.breaking})`],
                    ['REMOVED', `Removed (${diffResult.counts.removed})`],
                    ['TYPE_CHANGED', `Type (${diffResult.counts.typeChanged})`],
                    ['ADDED', `Added (${diffResult.counts.added})`],
                    ['VALUE_CHANGED', `Value (${diffResult.counts.valueChanged})`],
                  ] as [DiffFilter, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDiffFilter(key)}
                    className={`px-2 py-1 rounded text-[11px] font-mono-num border transition-colors cursor-pointer ${
                      diffFilter === key
                        ? 'border-cyan-700/45 dark:border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan font-semibold'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
          >
            {!diffResult.valid ? (
              <div className="flex items-center gap-2 text-xs font-mono-num text-accent-rose py-3">
                <IconAlert className="w-4 h-4 shrink-0" />
                <span>{diffResult.error}</span>
              </div>
            ) : filteredChanges.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-accent-emerald py-4">
                <IconCheck className="w-4 h-4 shrink-0" />
                <span>
                  {diffResult.counts.total === 0
                    ? t(
                        lang,
                        'Hai payload giống nhau 100% về mặt ngữ nghĩa — 0 thay đổi.',
                        'Payloads are semantically identical — zero structural differences.',
                      )
                    : t(
                        lang,
                        'Không có dòng thay đổi nào khớp bộ lọc đang chọn.',
                        'No diff entries match the active filter.',
                      )}
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4">
                <table className="w-full text-xs font-mono-num">
                  <thead className="bg-[var(--bg-elevated)] hairline-b text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="text-left px-3 py-2">Severity</th>
                      <th className="text-left px-3 py-2">Kind</th>
                      <th className="text-left px-3 py-2">JSONPath</th>
                      <th className="text-left px-3 py-2">Baseline</th>
                      <th className="text-left px-3 py-2">Candidate</th>
                      <th className="text-left px-3 py-2">{t(lang, 'Phân tích', 'Contract Note')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredChanges.map((entry, idx) => (
                      <tr
                        key={`${entry.path}-${entry.kind}-${idx}`}
                        className="hairline-b hover:bg-[var(--bg-elevated)]/40"
                      >
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                              entry.severity === 'BREAKING'
                                ? 'bg-[var(--accent-rose-soft)] text-accent-rose border-rose-700/30 dark:border-rose-500/35'
                                : entry.severity === 'NON_BREAKING'
                                  ? 'bg-[var(--accent-emerald-soft)] text-accent-emerald border-emerald-700/30 dark:border-emerald-500/35'
                                  : 'bg-[var(--accent-cyan-soft)] text-accent-cyan border-cyan-700/30 dark:border-cyan-500/35'
                            }`}
                          >
                            {entry.severity}
                          </span>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-[var(--text-secondary)]">
                          {entry.kind}
                        </td>
                        <td className="px-3 py-2 text-[var(--text-primary)] font-semibold break-all">
                          {entry.path}
                        </td>
                        <td className="px-3 py-2 text-accent-rose max-w-[160px] truncate">
                          {entry.baselineValue}
                        </td>
                        <td className="px-3 py-2 text-accent-emerald max-w-[160px] truncate">
                          {entry.candidateValue}
                        </td>
                        <td className="px-3 py-2 font-sans text-[var(--text-secondary)]">
                          {entry.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      ) : tab === 'latency' ? (
        <div className="space-y-5">
          {/* Latency Presets & SLA Target Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {LATENCY_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyLatencyPreset(preset.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    activeLatPreset === preset.id
                      ? 'border-cyan-700/45 dark:border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {lang === 'vi' ? preset.labelVi : preset.labelEn}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--text-muted)] font-mono-num">SLA:</span>
              <SegmentedTabs<string>
                value={String(slaTargetMs)}
                onChange={(val) => setSlaTargetMs(Number(val) as SlaTargetMs)}
                options={SLA_OPTIONS.map((ms) => ({ value: String(ms), label: `${ms}ms` }))}
              />
              <SegmentedTabs<PercentileKey>
                value={percentile}
                onChange={setPercentile}
                options={[
                  { value: 'p50', label: 'P50' },
                  { value: 'p95', label: 'P95' },
                  { value: 'p99', label: 'P99' },
                ]}
              />
            </div>
          </div>

          {/* Top 4 SLA Latency KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label={t(lang, `Trạng thái SLA (${slaTargetMs}ms)`, `SLA Health (${slaTargetMs}ms)`)}
              value={latencyResult.slaStatus.replace('_', ' ')}
              sub={`P99 headroom: ${latencyResult.headroomP99Ms >= 0 ? '+' : ''}${latencyResult.headroomP99Ms}ms`}
              tone={slaTone}
            />
            <StatTile
              label="P50 / P95 / P99 Total"
              value={`${latencyResult.totalP95Ms}ms`}
              sub={`P50 ${latencyResult.totalP50Ms}ms · P99 ${latencyResult.totalP99Ms}ms`}
              tone="cyan"
            />
            <StatTile
              label={t(lang, 'Nút thắt cổ chai (P99)', 'Primary Bottleneck')}
              value={`${latencyResult.bottleneck.p99SharePct}%`}
              sub={`${lang === 'vi' ? latencyResult.bottleneck.labelVi : latencyResult.bottleneck.labelEn} (${latencyResult.bottleneck.p99Ms}ms)`}
              tone="amber"
            />
            <StatTile
              label="Apdex Estimate"
              value={latencyResult.apdexScore.toFixed(3)}
              sub={`${latencyResult.apdexRating} · ${latencyResult.satisfiedPct}% satisfied`}
              tone={
                latencyResult.apdexScore >= 0.85
                  ? 'emerald'
                  : latencyResult.apdexScore >= 0.7
                    ? 'amber'
                    : 'rose'
              }
            />
          </div>

          {/* Main 12-Col Waterfall Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4">
              <Panel
                title={t(lang, '6 Tầng Xử Lý Request (P50 Base ms)', '6 Request Pipeline Stages (P50 ms)')}
              >
                <div className="space-y-4">
                  {LATENCY_STAGES.map((spec) => {
                    const st = latencyResult.stages.find((s) => s.id === spec.id)!;
                    return (
                      <div key={spec.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: spec.color }}
                            />
                            <span className="truncate">
                              {lang === 'vi' ? spec.labelVi : spec.labelEn}
                            </span>
                          </span>
                          <span className="font-mono-num font-bold text-accent-cyan shrink-0">
                            {st.p50Ms}ms
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={spec.maxSliderMs}
                          step={1}
                          aria-label={spec.labelEn}
                          value={stages[spec.id]}
                          onChange={(e) => updateStage(spec.id, Number(e.target.value))}
                          className="w-full accent-cyan-600 dark:accent-cyan-500"
                        />
                        <div className="flex justify-between font-mono-num text-[10px] text-[var(--text-muted)]">
                          <span>
                            P95: {st.p95Ms}ms ({st.p95SharePct}%)
                          </span>
                          <span>
                            P99: {st.p99Ms}ms ({st.p99SharePct}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </div>

            <div className="lg:col-span-8 space-y-4">
              <Panel
                title={t(
                  lang,
                  `Thác Độ Trễ Phân Tán (${percentile.toUpperCase()}) & Thanh Dư Địa SLA`,
                  `Interactive SVG Latency Waterfall (${percentile.toUpperCase()}) & SLA Headroom`,
                )}
              >
                <LatencyWaterfallSvg
                  result={latencyResult}
                  percentile={percentile}
                  lang={lang}
                />
              </Panel>

              <Panel
                title={t(
                  lang,
                  `Khuyến Nghị Tối Ưu Kiến Trúc Tự Động (${latencyResult.recommendations.length})`,
                  `Auto-Recommended Staff Engineering Fixes (${latencyResult.recommendations.length})`,
                )}
              >
                {latencyResult.recommendations.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-accent-emerald py-2">
                    <IconCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {t(
                        lang,
                        'Tất cả 6 tầng đang ở mức 0ms — không cần tối ưu thêm.',
                        'All pipeline stages at 0ms — no optimization actions required.',
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {latencyResult.recommendations.map((rec) => (
                      <div
                        key={rec.stageId}
                        className={`rounded-lg border p-3 text-xs space-y-1 ${
                          rec.priority === 'P0'
                            ? 'border-rose-700/30 dark:border-rose-500/40 bg-[var(--accent-rose-soft)]'
                            : rec.priority === 'P1'
                              ? 'border-amber-700/30 dark:border-amber-500/40 bg-[var(--accent-amber-soft)]'
                              : 'border-cyan-700/30 dark:border-cyan-500/35 bg-[var(--accent-cyan-soft)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            <span className="font-mono-num mr-1.5">[{rec.priority}]</span>
                            {lang === 'vi' ? rec.titleVi : rec.titleEn}
                          </span>
                          <span className="font-mono-num text-[11px] font-bold text-accent-emerald shrink-0">
                            Est. -{rec.estimatedP99SavingsMs}ms P99 ({rec.shareP99Pct}% share)
                          </span>
                        </div>
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          {lang === 'vi' ? rec.detailVi : rec.detailEn}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          </div>
        </div>
      ) : (
        /* TAB 3: OpenAPI 3.1 Security & REST Maturity Linter */
        <div className="space-y-5" data-testid="openapi-linter-panel">
          {/* Presets & Report Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {OPENAPI_AUDIT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-openapi-preset={preset.id}
                  onClick={() => applyAuditPreset(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    activeAuditPreset === preset.id
                      ? 'border-cyan-700/45 dark:border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span>{lang === 'vi' ? preset.nameVi : preset.nameEn}</span>
                  <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    {preset.badge}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <CopyButton
                text={auditMarkdown}
                label={t(lang, 'Chép Audit Report .md', 'Copy Audit Report .md')}
                copiedLabel={t(lang, 'Đã chép', 'Copied')}
              />
              <button
                type="button"
                onClick={handleDownloadAuditMd}
                className="inline-flex items-center gap-1 rounded-md bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold px-2.5 py-1.5 text-xs cursor-pointer"
              >
                <IconDownload className="w-3.5 h-3.5" />
                .MD
              </button>
            </div>
          </div>

          {/* Top 4 Audit KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label={t(lang, 'Điểm Sẵn Sàng API', 'API Readiness Score')}
              value={auditResult.valid ? `${auditResult.score} / 100` : 'ERROR'}
              sub={lang === 'vi' ? auditResult.verdictVi : auditResult.verdictEn}
              tone={auditTone}
            />
            <StatTile
              label={t(lang, 'Xếp Hạng Bảo Mật', 'Security Grade')}
              value={`Grade ${auditResult.grade}`}
              sub={`${auditResult.summary.passedCount}/10 ${t(lang, 'luật đạt chuẩn', 'rules passing')}`}
              tone={auditTone}
            />
            <StatTile
              label={t(lang, 'Cảnh Báo OWASP / REST', 'OWASP / REST Findings')}
              value={`${auditResult.summary.failedCount} ${t(lang, 'lỗi', 'failed')}`}
              sub={`${criticalFails} critical · ${highFails} high`}
              tone={auditResult.summary.failedCount > 0 ? 'rose' : 'emerald'}
            />
            <StatTile
              label={t(lang, 'Phạm Vi Đặc Tả', 'Spec Coverage')}
              value={`${auditResult.summary.routeCount} routes`}
              sub={`${auditResult.summary.operationCount} ops · OpenAPI ${auditResult.summary.openApiVersion}`}
              tone="cyan"
            />
          </div>

          {/* Main 12-Col Auditor Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Spec Editor & Radial Score Gauge */}
            <div className="lg:col-span-5 space-y-4">
              <AuditReadinessGauge result={auditResult} lang={lang} />

              <Panel
                title={t(lang, 'Đặc Tả JSON OpenAPI 3.1 (Dán & Quét Tức Thì)', 'OpenAPI 3.1 JSON Spec (Live Deterministic Scan)')}
                right={
                  <button
                    type="button"
                    onClick={() => formatEditorJson(openApiJson, setOpenApiJson)}
                    className="px-2 py-1 rounded text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    Format
                  </button>
                }
              >
                <textarea
                  rows={18}
                  aria-label="OpenAPI 3.1 Specification JSON"
                  value={openApiJson}
                  onChange={(e) => {
                    setActiveAuditPreset('');
                    setOpenApiJson(e.target.value);
                  }}
                  spellCheck={false}
                  className="input-pro w-full rounded-lg p-3 font-mono-num text-xs leading-relaxed"
                />
              </Panel>
            </div>

            {/* Right 10-Rule OWASP & REST Security Checklist */}
            <div className="lg:col-span-7">
              <Panel
                title={t(
                  lang,
                  `10 Luật Bảo Mật OWASP API & Chuẩn REST (${auditResult.summary.passedCount}/10 Đạt)`,
                  `10 OWASP API Security & REST Maturity Rules (${auditResult.summary.passedCount}/10 Passed)`,
                )}
                right={
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['ALL', `All (${auditResult.rules.length})`],
                        ['FAILED', `Failed (${auditResult.summary.failedCount})`],
                        ['PASSED', `Passed (${auditResult.summary.passedCount})`],
                      ] as [AuditRuleFilter, string][]
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAuditFilter(key)}
                        className={`px-2 py-1 rounded text-[11px] font-mono-num border transition-colors cursor-pointer ${
                          auditFilter === key
                            ? 'border-cyan-700/45 dark:border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                }
              >
                {!auditResult.valid ? (
                  <div className="flex items-center gap-2 text-xs font-mono-num text-accent-rose py-4">
                    <IconAlert className="w-4 h-4 shrink-0" />
                    <span>{auditResult.error}</span>
                  </div>
                ) : filteredAuditRules.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-accent-emerald py-4">
                    <IconCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {t(
                        lang,
                        'Không có luật nào khớp bộ lọc — toàn bộ tiêu chí đang đạt chuẩn!',
                        'No rules match this filter — zero violations found!',
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5" data-testid="openapi-rules-list">
                    {filteredAuditRules.map((rule) => (
                      <div
                        key={rule.id}
                        data-rule-id={rule.id}
                        data-rule-passed={rule.passed ? 'true' : 'false'}
                        className={`rounded-lg border p-3 text-xs space-y-2 ${
                          rule.passed
                            ? 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40'
                            : rule.severity === 'CRITICAL'
                              ? 'border-rose-700/35 dark:border-rose-500/40 bg-[var(--accent-rose-soft)]'
                              : 'border-amber-700/35 dark:border-amber-500/40 bg-[var(--accent-amber-soft)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <span
                              className={`mt-0.5 shrink-0 ${
                                rule.passed ? 'text-accent-emerald' : 'text-accent-rose'
                              }`}
                            >
                              {rule.passed ? (
                                <IconCheck className="w-4 h-4" />
                              ) : (
                                <IconAlert className="w-4 h-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                                  {rule.code}
                                </span>
                                <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                                  {rule.owaspRef}
                                </span>
                                {!rule.passed && (
                                  <span
                                    className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                      rule.severity === 'CRITICAL'
                                        ? 'bg-rose-700/15 text-accent-rose'
                                        : 'bg-amber-700/15 text-accent-amber'
                                    }`}
                                  >
                                    {rule.severity}
                                  </span>
                                )}
                              </div>
                              <div className="font-semibold text-[var(--text-primary)] mt-1">
                                {lang === 'vi' ? rule.titleVi : rule.titleEn}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`font-mono-num text-[11px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                              rule.passed
                                ? 'bg-[var(--accent-emerald-soft)] text-accent-emerald border-emerald-700/25 dark:border-emerald-500/35'
                                : 'bg-[var(--accent-rose-soft)] text-accent-rose border-rose-700/25 dark:border-rose-500/35'
                            }`}
                          >
                            {rule.passed ? `+${rule.earned}/${rule.weight}` : `0/${rule.weight}`}
                          </span>
                        </div>

                        <p className="text-[var(--text-secondary)] leading-relaxed pl-6">
                          {lang === 'vi' ? rule.summaryVi : rule.summaryEn}
                        </p>

                        {!rule.passed && (
                          <div className="pl-6 space-y-2">
                            {rule.failingPaths.length > 0 && (
                              <div className="space-y-1">
                                <div className="font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                                  {t(lang, 'Đường dẫn JSON vi phạm:', 'Failing JSON Paths:')}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {rule.failingPaths.map((p) => (
                                    <code
                                      key={p}
                                      className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-accent-rose break-all"
                                    >
                                      {p}
                                    </code>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="text-[11px] text-[var(--text-primary)] bg-[var(--bg-surface)]/80 border border-[var(--border-hairline)] rounded-md px-2.5 py-1.5 leading-relaxed">
                              <strong className="font-mono-num text-[10px] uppercase tracking-wider text-accent-cyan mr-1.5">
                                {t(lang, 'Khắc phục:', 'Fix:')}
                              </strong>
                              {lang === 'vi' ? rule.remediationVi : rule.remediationEn}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
