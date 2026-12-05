import { useMemo, useState } from 'react';
import {
  ARCH_AUDITOR_PRESETS,
  computeAuditSplitMixProof,
  computeFinOpsCostBreakdown,
  exportAuditAsJson,
  exportAuditAsMarkdown,
  generateRedisLuaConcurrencySnippet,
  generateRemediationSqlBundle,
  type ArchAuditorPreset,
} from '../engines/v8/archAuditorPresets';
import {
  runStructuralArchitectureAudit,
  type FindingSeverity,
} from '../engines/v8/structuralArchAuditor';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconCheck, IconDownload, IconRefresh } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

type AuditorTab = 'findings' | 'remediation' | 'ast' | 'export';

const SEVERITY_BADGE: Record<FindingSeverity, string> = {
  CRITICAL: 'border-rose-500/45 bg-[var(--accent-rose-soft)] text-accent-rose',
  HIGH: 'border-amber-500/45 bg-[var(--accent-amber-soft)] text-accent-amber',
  MEDIUM: 'border-cyan-500/45 bg-[var(--accent-cyan-soft)] text-accent-cyan',
};

interface StructuralArchAuditorToolProps {
  lang: Lang;
  routeParams?: Record<string, string>;
  onUpdateRouteParams?: (next: Record<string, string | undefined | null>) => void;
}

function resolveInitialPreset(routeParams?: Record<string, string>): ArchAuditorPreset {
  const key = routeParams?.preset?.trim().toLowerCase();
  if (key) {
    const found = ARCH_AUDITOR_PRESETS.find((p) => p.id === key);
    if (found) return found;
  }
  return ARCH_AUDITOR_PRESETS[0];
}

export function StructuralArchAuditorTool({
  lang,
  routeParams,
  onUpdateRouteParams,
}: StructuralArchAuditorToolProps) {
  const initialPreset = resolveInitialPreset(routeParams);
  const initialRpsParam = Number(routeParams?.rps);
  const initialRps =
    Number.isFinite(initialRpsParam) && initialRpsParam >= 100 && initialRpsParam <= 50000
      ? Math.round(initialRpsParam)
      : initialPreset.targetRps;

  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [sqlDdl, setSqlDdl] = useState<string>(initialPreset.sqlDdl);
  const [openApiJson, setOpenApiJson] = useState<string>(initialPreset.openApiJson);
  const [targetRps, setTargetRps] = useState<number>(initialRps);
  const [seed, setSeed] = useState<number>(initialPreset.seed);
  const [activeTab, setActiveTab] = useState<AuditorTab>('findings');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | FindingSeverity>('ALL');

  const report = useMemo(
    () => runStructuralArchitectureAudit({ sqlDdl, openApiJson, targetRps }),
    [sqlDdl, openApiJson, targetRps],
  );

  const finopsBreakdown = useMemo(() => computeFinOpsCostBreakdown(report), [report]);
  const sqlRemediation = useMemo(() => generateRemediationSqlBundle(report), [report]);
  const hotTableNames = useMemo(
    () => report.tables.filter((tbl) => tbl.isHotContentionTable).map((tbl) => tbl.name),
    [report.tables],
  );
  const redisLuaSnippet = useMemo(
    () => generateRedisLuaConcurrencySnippet(hotTableNames),
    [hotTableNames],
  );
  const splitMixProof = useMemo(
    () => computeAuditSplitMixProof(report, seed, 64),
    [report, seed],
  );
  const markdownExport = useMemo(
    () => exportAuditAsMarkdown(report, lang, splitMixProof.fingerprintHex),
    [report, lang, splitMixProof.fingerprintHex],
  );
  const jsonExport = useMemo(
    () => exportAuditAsJson(report, splitMixProof.fingerprintHex, seed),
    [report, splitMixProof.fingerprintHex, seed],
  );

  const openApiParseValid = useMemo(() => {
    if (!openApiJson.trim()) return true;
    try {
      const parsed = JSON.parse(openApiJson);
      return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
    } catch {
      return false;
    }
  }, [openApiJson]);

  const visibleFindings = useMemo(
    () =>
      severityFilter === 'ALL'
        ? report.findings
        : report.findings.filter((f) => f.severity === severityFilter),
    [report.findings, severityFilter],
  );

  const applyPreset = (preset: ArchAuditorPreset) => {
    setActivePresetId(preset.id);
    setSqlDdl(preset.sqlDdl);
    setOpenApiJson(preset.openApiJson);
    setTargetRps(preset.targetRps);
    setSeed(preset.seed);
    onUpdateRouteParams?.({ preset: preset.id, rps: String(preset.targetRps) });
  };

  const handleRpsChange = (nextRps: number) => {
    setTargetRps(nextRps);
    onUpdateRouteParams?.({ preset: activePresetId, rps: String(nextRps) });
  };

  const riskTone: 'emerald' | 'amber' | 'rose' =
    report.metrics.architectureRiskScore <= 20
      ? 'emerald'
      : report.metrics.architectureRiskScore <= 55
        ? 'amber'
        : 'rose';

  return (
    <div className="space-y-5" data-testid="structural-arch-auditor-tool">
      <ToolHeader
        code="37"
        accent="cyan"
        title={t(
          lang,
          'Kiểm Toán Kiến Trúc SQL DDL + OpenAPI 3.1',
          'SQL DDL + OpenAPI 3.1 Structural Architecture Auditor',
        )}
        subtitle={t(
          lang,
          'Phân tích AST SQL DDL và OpenAPI 3.1 ngay trên trình duyệt: bắt khóa ngoại thiếu Index, bảng tranh chấp nóng thiếu row_version, sinh CREATE INDEX CONCURRENTLY + Redis Lua 409 và dự toán FinOps $/tháng.',
          'Deterministic client-side SQL DDL & OpenAPI 3.1 AST auditor: flags unindexed foreign keys, unprotected hot-contention tables, emits runnable CREATE INDEX CONCURRENTLY + Redis Lua / 409 Conflict advisories, and sizes Cloud FinOps $/mo.',
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="auditor-export-md"
              onClick={() =>
                downloadTextFile(
                  `tvt-arch-audit-${activePresetId}.md`,
                  markdownExport,
                  'text/markdown;charset=utf-8',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-600/35 bg-[var(--accent-cyan-soft)] px-3 py-1.5 text-xs font-semibold text-accent-cyan cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>{t(lang, 'Xuất Markdown', 'Export .MD')}</span>
            </button>
            <button
              type="button"
              data-testid="auditor-export-json"
              onClick={() =>
                downloadTextFile(
                  `tvt-arch-audit-${activePresetId}.json`,
                  jsonExport,
                  'application/json;charset=utf-8',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>{t(lang, 'Xuất JSON', 'Export .JSON')}</span>
            </button>
          </div>
        }
      />

      {/* Preset Selector & Target RPS / SplitMix32 Seed Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 surface-panel rounded-xl p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {ARCH_AUDITOR_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`auditor-preset-${preset.id}`}
                onClick={() => applyPreset(preset)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {lang === 'vi' ? preset.labelVi : preset.labelEn}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-mono-num text-[var(--text-secondary)]">
            <span>TARGET RPS:</span>
            <input
              type="range"
              min={100}
              max={25000}
              step={100}
              value={targetRps}
              onChange={(e) => handleRpsChange(Number(e.target.value))}
              aria-label="Target RPS"
              data-testid="auditor-rps-slider"
              className="w-28 sm:w-36 accent-cyan-500 cursor-pointer"
            />
            <span className="font-bold text-[var(--text-primary)] min-w-[72px] text-right">
              {targetRps.toLocaleString('en-US')} RPS
            </span>
          </label>

          <button
            type="button"
            onClick={() => setSeed((s) => (s + 97) >>> 0)}
            data-testid="auditor-rotate-seed"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <IconRefresh className="w-3 h-3 text-accent-amber" />
            <span>{splitMixProof.fingerprintHex}</span>
          </button>
        </div>
      </div>

      {/* 4 Executive Telemetry KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label={t(lang, 'Điểm Rủi Ro Kiến Trúc', 'Architecture Risk Score')}
          value={`${report.metrics.architectureRiskScore}/100`}
          sub={`${report.findings.length} ${t(lang, 'phát hiện AST', 'AST findings')}`}
          tone={riskTone}
        />
        <StatTile
          label={t(lang, 'Kiểm Toán SQL AST', 'SQL DDL Structural AST')}
          value={`${report.metrics.tableCount} ${t(lang, 'bảng', 'tables')}`}
          sub={`${report.metrics.unindexedFkCount}/${report.metrics.fkCount} ${t(lang, 'FK chưa index', 'unindexed FKs')} · ${report.metrics.hotContentionWithoutTokenCount} ${t(lang, 'bảng nóng', 'hot locks')}`}
          tone={
            report.metrics.hotContentionWithoutTokenCount > 0
              ? 'rose'
              : report.metrics.unindexedFkCount > 0
                ? 'amber'
                : 'emerald'
          }
        />
        <StatTile
          label={t(lang, 'Hợp Đồng OpenAPI 3.1', 'OpenAPI 3.1 Contract')}
          value={`${report.metrics.endpointCount} ${t(lang, 'routes', 'routes')}`}
          sub={`${report.metrics.nonIdempotentPostCount} POST no-idemp · ${report.metrics.unpaginatedGetCount} GET unpaged`}
          tone={report.metrics.nonIdempotentPostCount > 0 ? 'amber' : 'cyan'}
        />
        <StatTile
          label={t(lang, 'Dự Toán FinOps & Nỗ Lực', 'Cloud FinOps & Delivery')}
          value={`$${report.finops.monthlyInfraUsd.toLocaleString('en-US')}/mo`}
          sub={`${report.finops.estimatedPersonDays} ${t(lang, 'ngày công', 'person-days')} · ${report.finops.redisTier}`}
          tone="emerald"
        />
      </div>

      {/* Dual AST Editors: SQL DDL + OpenAPI 3.1 JSON */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel
          title={t(lang, '1. Lược Đồ SQL DDL (PostgreSQL / SQL)', '1. SQL DDL Schema Input (PostgreSQL / ANSI)')}
          right={
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              {report.tables.length} tables · {report.indexes.length} indexes
            </span>
          }
        >
          <textarea
            rows={13}
            value={sqlDdl}
            onChange={(e) => setSqlDdl(e.target.value)}
            spellCheck={false}
            aria-label="SQL DDL Input"
            data-testid="auditor-sql-input"
            className="input-pro w-full rounded-lg p-3 font-mono-num text-[11.5px] leading-relaxed"
          />
        </Panel>

        <Panel
          title={t(lang, '2. Đặc Tả OpenAPI 3.1 JSON', '2. OpenAPI 3.1 JSON Contract Input')}
          right={
            <span
              className={`font-mono-num text-[11px] font-semibold ${
                openApiParseValid ? 'text-accent-emerald' : 'text-accent-rose'
              }`}
            >
              {openApiParseValid
                ? `${report.endpoints.length} endpoints`
                : t(lang, 'Lỗi cú pháp JSON', 'Invalid JSON')}
            </span>
          }
        >
          <textarea
            rows={13}
            value={openApiJson}
            onChange={(e) => setOpenApiJson(e.target.value)}
            spellCheck={false}
            aria-label="OpenAPI 3.1 JSON Input"
            data-testid="auditor-openapi-input"
            className="input-pro w-full rounded-lg p-3 font-mono-num text-[11.5px] leading-relaxed"
          />
        </Panel>
      </div>

      {/* Output Workbench Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedTabs<AuditorTab>
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: 'findings',
              label: t(lang, `Phát Hiện (${report.findings.length})`, `Findings (${report.findings.length})`),
            },
            {
              value: 'remediation',
              label: t(lang, 'SQL Migration & Redis Lua', 'SQL Remediation & Redis Lua'),
            },
            {
              value: 'ast',
              label: t(lang, 'Bảng AST & Chi Phí FinOps', 'Parsed AST & FinOps Sizing'),
            },
            {
              value: 'export',
              label: t(lang, 'SplitMix32 & Xuất Báo Cáo', 'SplitMix32 Proof & Export'),
            },
          ]}
        />

        {activeTab === 'findings' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-md font-mono-num text-[11px] font-bold border cursor-pointer ${
                  severityFilter === sev
                    ? 'border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab 1: Findings & Per-Item Remediation */}
      {activeTab === 'findings' && (
        <Panel
          title={t(lang, 'Danh Sách Phát Hiện Kiến Trúc & Khuyến Nghị Khắc Phục', 'Structural Findings & Engineering Remediation')}
        >
          {visibleFindings.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-600/35 bg-[var(--accent-emerald-soft)] p-4 text-sm font-semibold text-accent-emerald">
              <IconCheck className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  lang,
                  'Không phát hiện lỗi cấu trúc nào trong bộ lọc hiện tại. Schema & OpenAPI đạt chuẩn production.',
                  'Zero structural findings matched. Schema indexes, concurrency locks, and API contracts are hardened.',
                )}
              </span>
            </div>
          ) : (
            <div className="space-y-3" data-testid="auditor-findings-list">
              {visibleFindings.map((finding) => (
                <article
                  key={finding.id}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/55 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono-num text-[10px] font-extrabold ${SEVERITY_BADGE[finding.severity]}`}
                        >
                          {finding.severity}
                        </span>
                        <span className="font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
                          {finding.id}
                        </span>
                        <span className="font-mono-num text-[11px] text-accent-cyan">
                          {finding.target}
                        </span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                        {finding.title}
                      </h3>
                    </div>
                    <CopyButton
                      text={finding.remediationSqlOrSpec}
                      label={t(lang, 'Chép Fix', 'Copy Fix')}
                      copiedLabel={t(lang, 'Đã chép', 'Copied')}
                    />
                  </div>

                  <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border-hairline)] bg-[#0b101b] p-2.5 font-mono-num text-[11px] text-amber-300">
                    {finding.remediationSqlOrSpec}
                  </pre>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                    <span>
                      <strong className="text-[var(--text-primary)]">
                        {t(lang, 'Benchmark thực chiến:', 'Proven Benchmark:')}
                      </strong>{' '}
                      {finding.provenBenchmark}
                    </span>
                    <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
                      Ref: {finding.referenceRepo}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* Tab 2: Runnable SQL Migration + Redis Lua / 409 Conflict Advisory */}
      {activeTab === 'remediation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel
            title={t(lang, 'Script PostgreSQL Khắc Phục Zero-Downtime (.SQL)', 'Zero-Downtime PostgreSQL Remediation Script (.SQL)')}
            right={
              <div className="flex items-center gap-2">
                <CopyButton
                  text={sqlRemediation}
                  label={t(lang, 'Chép SQL', 'Copy SQL')}
                  copiedLabel={t(lang, 'Đã chép', 'Copied')}
                />
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `remediation-${activePresetId}.sql`,
                      sqlRemediation,
                      'text/sql;charset=utf-8',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <IconDownload className="w-3.5 h-3.5" />
                  <span>.SQL</span>
                </button>
              </div>
            }
          >
            <pre
              data-testid="auditor-remediation-sql"
              className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border-hairline)] bg-[#0b101b] p-3 font-mono-num text-[11px] leading-relaxed text-emerald-300"
            >
              {sqlRemediation}
            </pre>
          </Panel>

          <Panel
            title={t(lang, 'Tư Vấn Khóa Tranh Chấp: Redis Lua + HTTP 409 Conflict', 'Hot-Contention Advisory: Redis Lua Gate + HTTP 409 Conflict')}
            right={
              <CopyButton
                text={redisLuaSnippet}
                label={t(lang, 'Chép Lua', 'Copy Lua')}
                copiedLabel={t(lang, 'Đã chép', 'Copied')}
              />
            }
          >
            <div className="space-y-3">
              <div className="rounded-lg border border-amber-500/35 bg-[var(--accent-amber-soft)] p-3 text-xs text-[var(--text-primary)] leading-relaxed">
                {t(
                  lang,
                  `Phát hiện ${hotTableNames.length} bảng nóng (${hotTableNames.join(', ') || 'none'}). Kết hợp cổng Redis Lua nguyên tử + kiểm tra WHERE row_version = @expected trả HTTP 409 Conflict giúp loại trừ 100% double-spending ở 5,000+ RPS.`,
                  `Detected ${hotTableNames.length} hot-contention table(s) (${hotTableNames.join(', ') || 'none'}). Pair an atomic Redis Lua pre-gate with SQL optimistic WHERE row_version = @expected returning HTTP 409 Conflict to eliminate double-spending at 5,000+ RPS.`,
                )}
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border-hairline)] bg-[#0b101b] p-3 font-mono-num text-[11px] leading-relaxed text-cyan-300">
                {redisLuaSnippet}
              </pre>
            </div>
          </Panel>
        </div>
      )}

      {/* Tab 3: Parsed AST Tables, OpenAPI Routes & FinOps Sizing */}
      {activeTab === 'ast' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Panel
              title={t(lang, 'Chi Tiết Bảng SQL Đã Phân Tích (AST)', 'Parsed SQL Tables (AST)')}
              className="lg:col-span-7"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono-num text-xs">
                  <thead>
                    <tr className="hairline-b text-[10px] uppercase text-[var(--text-muted)]">
                      <th className="py-2 pr-3">Table</th>
                      <th className="py-2 pr-3">Cols</th>
                      <th className="py-2 pr-3">PK / UNIQUE</th>
                      <th className="py-2 pr-3">FKs</th>
                      <th className="py-2">Contention Guard</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {report.tables.map((tbl) => (
                      <tr key={tbl.name}>
                        <td className="py-2 pr-3 font-bold text-[var(--text-primary)]">{tbl.name}</td>
                        <td className="py-2 pr-3 text-[var(--text-secondary)]">{tbl.columns.length}</td>
                        <td className="py-2 pr-3 text-accent-cyan">
                          {[...tbl.primaryKeys, ...tbl.uniqueLeadingColumns].join(', ') || '-'}
                        </td>
                        <td className="py-2 pr-3 text-[var(--text-secondary)]">{tbl.foreignKeys.length}</td>
                        <td className="py-2">
                          {tbl.isHotContentionTable ? (
                            tbl.hasConcurrencyToken ? (
                              <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-[var(--accent-emerald-soft)] text-accent-emerald">
                                HOT · LOCKED
                              </span>
                            ) : (
                              <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-[var(--accent-rose-soft)] text-accent-rose">
                                HOT · MISSING TOKEN
                              </span>
                            )
                          ) : (
                            <span className="text-[var(--text-muted)]">STANDARD</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel
              title={t(lang, 'Cơ Cấu Chi Phí Cloud FinOps ($/tháng)', 'Cloud FinOps Monthly Cost Breakdown')}
              className="lg:col-span-5"
            >
              <div className="space-y-2.5 font-mono-num text-xs">
                <div className="flex justify-between py-1.5 hairline-b">
                  <span className="text-[var(--text-secondary)]">
                    App Tier ({report.finops.appInstances} instances)
                  </span>
                  <span className="font-bold text-[var(--text-primary)]">
                    ${finopsBreakdown.appCostUsd}/mo
                  </span>
                </div>
                <div className="flex justify-between py-1.5 hairline-b">
                  <span className="text-[var(--text-secondary)]">
                    PostgreSQL ({report.finops.postgresVcpu} vCPU + {report.tables.length} tables)
                  </span>
                  <span className="font-bold text-[var(--text-primary)]">
                    ${finopsBreakdown.postgresCostUsd}/mo
                  </span>
                </div>
                <div className="flex justify-between py-1.5 hairline-b">
                  <span className="text-[var(--text-secondary)]">
                    Cache ({report.finops.redisTier})
                  </span>
                  <span className="font-bold text-accent-amber">
                    ${finopsBreakdown.redisCostUsd}/mo
                  </span>
                </div>
                <div className="flex justify-between py-1.5 hairline-b">
                  <span className="text-[var(--text-secondary)]">
                    Observability (OTel / Prometheus)
                  </span>
                  <span className="font-bold text-[var(--text-primary)]">
                    ${finopsBreakdown.observabilityCostUsd}/mo
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-sm">
                  <span className="font-bold text-[var(--text-primary)]">TOTAL INFRA</span>
                  <span className="font-extrabold text-accent-emerald">
                    ${finopsBreakdown.totalMonthlyUsd.toLocaleString('en-US')}/mo
                  </span>
                </div>
                <div className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                  {t(
                    lang,
                    `Nỗ lực kỹ thuật ước tính: ${report.finops.estimatedPersonDays} ngày công (dựa trên số bảng, endpoint và phát hiện AST).`,
                    `Estimated delivery effort: ${report.finops.estimatedPersonDays} person-days derived deterministically from parsed AST complexity.`,
                  )}
                </div>
              </div>
            </Panel>
          </div>

          <Panel title={t(lang, 'Endpoints OpenAPI 3.1 Đã Kiểm Định', 'Parsed OpenAPI 3.1 Endpoints')}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {report.endpoints.map((ep) => (
                <div
                  key={`${ep.method}-${ep.path}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/55 px-3 py-2 font-mono-num text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded bg-[var(--accent-cyan-soft)] px-1.5 py-0.5 text-[10px] font-bold text-accent-cyan shrink-0">
                      {ep.method}
                    </span>
                    <span className="truncate text-[var(--text-primary)]">{ep.path}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[10px]">
                    {ep.method === 'GET' && ep.isCollectionPath && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-bold ${
                          ep.hasPaginationParam
                            ? 'bg-[var(--accent-emerald-soft)] text-accent-emerald'
                            : 'bg-[var(--accent-amber-soft)] text-accent-amber'
                        }`}
                      >
                        {ep.hasPaginationParam ? 'PAGED' : 'UNPAGED'}
                      </span>
                    )}
                    {ep.method === 'POST' && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-bold ${
                          ep.hasIdempotencyHeader
                            ? 'bg-[var(--accent-emerald-soft)] text-accent-emerald'
                            : 'bg-[var(--accent-rose-soft)] text-accent-rose'
                        }`}
                      >
                        {ep.hasIdempotencyHeader ? 'IDEMPOTENT' : 'NO IDEMP-KEY'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {/* Tab 4: SplitMix32 Cross-Runtime Parity & Markdown/JSON Export */}
      {activeTab === 'export' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel
            title={t(lang, 'Chứng Chỉ Đồng Nhất SplitMix32 (TS / Python / .NET 10)', 'SplitMix32 Cross-Runtime Parity Proof (TS / Python / .NET 10)')}
            right={
              <span className="font-mono-num text-[11px] font-bold text-accent-amber">
                {splitMixProof.fingerprintHex}
              </span>
            }
          >
            <div className="space-y-3 font-mono-num text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">BASE / DERIVED SEED</div>
                  <div className="font-bold text-[var(--text-primary)] mt-0.5">
                    {seed >>> 0} / 0x{splitMixProof.derivedSeed.toString(16).toUpperCase().padStart(8, '0')}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">64-DRAW XOR CHECKSUM</div>
                  <div className="font-bold text-accent-emerald mt-0.5">
                    0x{splitMixProof.batch.checksumXor.toString(16).toUpperCase().padStart(8, '0')}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#0b101b] border border-[var(--border-hairline)] p-3 text-[11px] text-cyan-300 space-y-1">
                <div className="text-[10px] text-slate-400">FIRST 5 BIT-EXACT UINT32 VECTORS:</div>
                {splitMixProof.batch.first5Uint32.map((val, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>draw[{idx}]</span>
                    <span>
                      {val} (0x{val.toString(16).toUpperCase().padStart(8, '0')})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>

          <Panel
            title={t(lang, 'Xem Trước Báo Cáo Markdown', 'Markdown Audit Report Preview')}
            right={
              <div className="flex items-center gap-2">
                <CopyButton
                  text={markdownExport}
                  label={t(lang, 'Chép MD', 'Copy MD')}
                  copiedLabel={t(lang, 'Đã chép', 'Copied')}
                />
                <CopyButton
                  text={jsonExport}
                  label={t(lang, 'Chép JSON', 'Copy JSON')}
                  copiedLabel={t(lang, 'Đã chép', 'Copied')}
                />
              </div>
            }
          >
            <pre className="max-h-[290px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border-hairline)] bg-[#0b101b] p-3 font-mono-num text-[10.5px] leading-relaxed text-slate-200">
              {markdownExport}
            </pre>
          </Panel>
        </div>
      )}
    </div>
  );
}

export default StructuralArchAuditorTool;
