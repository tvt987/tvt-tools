import { useMemo, useState } from 'react';
import {
  SAMPLE_GQL_NEW,
  SAMPLE_GQL_OLD,
  SAMPLE_GQL_QUERY,
  analyzeGraphqlQuery,
  diffGraphqlSchemas,
} from '../engines/v5/graphqlSchemaDiffEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

type GqlTab = 'diff' | 'query';

export function GraphqlSchemaDiffTool({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<GqlTab>('diff');
  const [oldSdl, setOldSdl] = useState(SAMPLE_GQL_OLD);
  const [newSdl, setNewSdl] = useState(SAMPLE_GQL_NEW);
  const [queryText, setQueryText] = useState(SAMPLE_GQL_QUERY);
  const [maxDepth, setMaxDepth] = useState(5);
  const [maxComplexity, setMaxComplexity] = useState(150);

  const diffReport = useMemo(() => diffGraphqlSchemas(oldSdl, newSdl), [oldSdl, newSdl]);
  const queryReport = useMemo(
    () => analyzeGraphqlQuery(queryText, maxDepth, maxComplexity),
    [queryText, maxDepth, maxComplexity],
  );

  const diffMarkdown = useMemo(
    () =>
      [
        `# GraphQL Schema Diff (${diffReport.status})`,
        `Breaking: ${diffReport.breakingCount} | Dangerous: ${diffReport.dangerousCount} | Safe: ${diffReport.nonBreakingCount}`,
        ...diffReport.changes.map((c) => `- [${c.severity}] ${c.path}: ${c.messageEn}`),
      ].join('\n'),
    [diffReport],
  );

  return (
    <div className="space-y-5">
      <ToolHeader
        code="22"
        accent="cyan"
        title={t(lang, 'So Sánh Breaking-Change GraphQL SDL & Phân Tích Độ Sâu Query', 'GraphQL SDL Breaking-Change Diff & Query Depth/Complexity Analyzer')}
        subtitle={t(
          lang,
          'Bắt chính xác Breaking Change giữa 2 phiên bản GraphQL Schema (xóa field/enum, đổi kiểu, thêm input/arg bắt buộc) và kiểm soát truy vấn sâu gây DoS.',
          'Detects breaking and dangerous GraphQL SDL schema mutations (removed fields/enums, required input/args, incompatible type shifts) and guards queries against depth/alias DoS.',
        )}
        actions={
          <CopyButton
            text={diffMarkdown}
            label={t(lang, 'Chép Báo Cáo Diff', 'Copy Diff Report')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <SegmentedTabs<GqlTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'diff', label: t(lang, 'So Sánh Schema SDL', 'SDL Breaking-Change Diff') },
          { value: 'query', label: t(lang, 'Đo Độ Sâu & Độ Phức Tạp Query', 'Query Depth & Complexity Guard') },
        ]}
      />

      {tab === 'diff' ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label={t(lang, 'Trạng Thái Hợp Đồng', 'Contract Verdict')}
              value={diffReport.status}
              sub={`${diffReport.beforeStats.types}→${diffReport.afterStats.types} types · ${diffReport.beforeStats.fields}→${diffReport.afterStats.fields} fields`}
              tone={diffReport.status === 'BREAKING' ? 'rose' : diffReport.status === 'DANGEROUS' ? 'amber' : 'emerald'}
            />
            <StatTile label="BREAKING" value={String(diffReport.breakingCount)} sub={t(lang, 'Làm hỏng client cũ', 'Breaks existing clients')} tone={diffReport.breakingCount > 0 ? 'rose' : 'emerald'} />
            <StatTile label="DANGEROUS" value={String(diffReport.dangerousCount)} sub={t(lang, 'Cảnh báo enum / switch', 'Caution required')} tone={diffReport.dangerousCount > 0 ? 'amber' : 'default'} />
            <StatTile label="NON-BREAKING" value={String(diffReport.nonBreakingCount)} sub={t(lang, 'Tương thích ngược', 'Backwards-safe')} tone="cyan" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel title={t(lang, 'Schema Gốc (Production v1)', 'Baseline SDL (v1)')}>
              <textarea
                rows={12}
                value={oldSdl}
                onChange={(e) => setOldSdl(e.target.value)}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
              />
            </Panel>
            <Panel title={t(lang, 'Schema Đề Xuất (Candidate v2)', 'Proposed SDL (v2)')}>
              <textarea
                rows={12}
                value={newSdl}
                onChange={(e) => setNewSdl(e.target.value)}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
              />
            </Panel>
          </div>

          <Panel title={t(lang, 'Chi Tiết Thay Đổi Schema', 'Detected Schema Mutations')}>
            <div className="space-y-2">
              {diffReport.changes.length === 0 ? (
                <div className="text-xs text-accent-emerald">{t(lang, 'Hai schema giống nhau hoàn toàn.', 'Both SDL schemas are structurally identical.')}</div>
              ) : (
                diffReport.changes.map((c, idx) => (
                  <div
                    key={`${c.code}-${c.path}-${idx}`}
                    className={`px-3 py-2 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      c.severity === 'BREAKING'
                        ? 'bg-[var(--accent-rose-soft)] border-rose-500/35'
                        : c.severity === 'DANGEROUS'
                          ? 'bg-[var(--accent-amber-soft)] border-amber-500/35'
                          : 'bg-[var(--accent-emerald-soft)] border-emerald-600/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-mono-num font-bold mr-2">[{c.severity}]</span>
                      <span className="font-mono-num text-[var(--text-primary)] font-semibold">{c.path}</span>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {lang === 'vi' ? c.messageVi : c.messageEn}
                      </div>
                    </div>
                    <span className="font-mono-num text-[10px] px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0">
                      {c.code}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Panel title={t(lang, 'Truy Vấn GraphQL & Ngưỡng Chặn DoS', 'GraphQL Operation & Budget Caps')} className="lg:col-span-6">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[var(--text-secondary)] mb-1">Max Depth Cap</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={maxDepth}
                    onChange={(e) => setMaxDepth(Math.max(1, Number(e.target.value) || 1))}
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-secondary)] mb-1">Max Complexity Budget</label>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={maxComplexity}
                    onChange={(e) => setMaxComplexity(Math.max(10, Number(e.target.value) || 10))}
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num"
                  />
                </div>
              </div>
              <textarea
                rows={13}
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
              />
            </div>
          </Panel>

          <Panel title={t(lang, 'Đánh Giá Bảo Vệ Gateway', 'Gateway Complexity Verdict')} className="lg:col-span-6">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <StatTile
                label="Gateway Verdict"
                value={queryReport.verdict}
                sub={`${queryReport.operationType} ${queryReport.operationName}`}
                tone={queryReport.verdict === 'BLOCK' ? 'rose' : queryReport.verdict === 'WARN' ? 'amber' : 'emerald'}
              />
              <StatTile label="Nesting Depth" value={`${queryReport.maxDepth} / ${maxDepth}`} sub="Brace depth" tone={queryReport.maxDepth > maxDepth ? 'rose' : 'cyan'} />
              <StatTile label="Complexity Score" value={`${queryReport.complexityScore} / ${maxComplexity}`} sub={`${queryReport.totalFields} fields · ${queryReport.aliasCount} aliases`} tone={queryReport.complexityScore > maxComplexity ? 'rose' : 'amber'} />
              <StatTile label="List Fan-Out Factor" value={`${queryReport.listMultiplierRisk}x`} sub="From first/limit args" />
            </div>

            {!queryReport.valid && queryReport.error && (
              <div className="p-3 rounded-lg bg-[var(--accent-rose-soft)] text-accent-rose text-xs mb-3">{queryReport.error}</div>
            )}

            <div className="space-y-2">
              {queryReport.warnings.length === 0 && queryReport.valid ? (
                <div className="p-3 rounded-lg bg-[var(--accent-emerald-soft)] text-accent-emerald text-xs font-medium">
                  {t(lang, 'Truy vấn an toàn, nằm trong hạn mức độ sâu và độ phức tạp.', 'Operation is within depth and complexity budgets.')}
                </div>
              ) : (
                queryReport.warnings.map((w) => (
                  <div key={w.code} className="p-3 rounded-lg bg-[var(--accent-rose-soft)] border border-rose-500/30 text-xs">
                    <div className="font-mono-num font-bold text-accent-rose">{w.code}</div>
                    <div className="text-[var(--text-primary)] mt-0.5">{lang === 'vi' ? w.messageVi : w.messageEn}</div>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
