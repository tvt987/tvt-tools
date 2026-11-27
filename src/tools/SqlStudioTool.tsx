import { useMemo, useState } from 'react';
import {
  SAMPLE_SQL_DDL,
  formatSql,
  layoutErdDiagram,
  lintSql,
  parseSqlDdlToErd,
  renderErdToStandaloneSvg,
} from '../engines/sqlStudio';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconCheck, IconDownload } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

const ANTI_PATTERN_QUERY = `select * from orders o left join customers c on o.customer_id = c.id where year(o.created_at) = 2026 and c.email like '%@gmail.com' and o.id not in (select order_id from refunds) order by o.id desc limit 50 offset 10000;

CREATE TABLE legacy_invoices (
  invoice_code VARCHAR(32),
  total_amount FLOAT
);

DELETE FROM audit_logs;`;

export function SqlStudioTool({ lang }: { lang: Lang }) {
  const [sql, setSql] = useState(SAMPLE_SQL_DDL);
  const [zoom, setZoom] = useState<'85' | '100' | '120'>('100');

  const lintIssues = useMemo(() => lintSql(sql), [sql]);
  const erdSchema = useMemo(() => parseSqlDdlToErd(sql), [sql]);
  const erdLayout = useMemo(() => layoutErdDiagram(erdSchema), [erdSchema]);

  const handleFormat = () => {
    setSql(formatSql(sql));
  };

  const handleDownloadSvg = () => {
    const svg = renderErdToStandaloneSvg(erdLayout);
    downloadTextFile('tvt-erd-diagram.svg', svg, 'image/svg+xml;charset=utf-8');
  };

  const errorCount = lintIssues.filter((i) => i.severity === 'ERROR').length;
  const warnCount = lintIssues.filter((i) => i.severity === 'WARN').length;

  return (
    <div>
      <ToolHeader
        code="09"
        accent="cyan"
        title={t(lang, 'SQL Formatter, Linter & Sơ Đồ SVG ERD', 'SQL Formatter, Linter & SVG ERD Studio')}
        subtitle={t(
          lang,
          'Chuẩn hóa câu lệnh SQL, bắt lỗi hiệu năng & an toàn (SELECT *, LIKE wildcard, FLOAT tiền tệ, DELETE thiếu WHERE) và tự động vẽ sơ đồ ERD xuất file SVG.',
          'Deterministic SQL beautifier, static safety & performance linter, and automatic CREATE TABLE DDL parser generating vector SVG Entity-Relationship Diagrams.',
        )}
        actions={
          <>
            <button
              type="button"
              onClick={() => setSql(SAMPLE_SQL_DDL)}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              {t(lang, 'Mẫu ERD 4 Bảng', 'E-Commerce ERD')}
            </button>
            <button
              type="button"
              onClick={() => setSql(ANTI_PATTERN_QUERY)}
              className="rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              {t(lang, 'Mẫu Lỗi Linter', 'Anti-Pattern Sample')}
            </button>
            <button
              type="button"
              onClick={handleFormat}
              className="rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
            >
              Format SQL
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <StatTile
          label={t(lang, 'Bảng DDL đã nhận diện', 'Tables Parsed')}
          value={String(erdSchema.tables.length)}
          tone="cyan"
        />
        <StatTile
          label={t(lang, 'Quan hệ Foreign Key', 'FK Relations')}
          value={String(erdSchema.relations.length)}
          tone="amber"
        />
        <StatTile
          label="Linter Errors"
          value={String(errorCount)}
          tone={errorCount > 0 ? 'rose' : 'emerald'}
        />
        <StatTile
          label="Linter Warnings"
          value={String(warnCount)}
          tone={warnCount > 0 ? 'amber' : 'emerald'}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left SQL Editor + Linter */}
        <div className="xl:col-span-5 space-y-4">
          <Panel
            title={t(lang, 'Trình biên tập SQL / DDL', 'SQL Query & DDL Input')}
            right={<CopyButton text={sql} label="Copy SQL" copiedLabel="Copied" />}
          >
            <textarea
              rows={16}
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              spellCheck={false}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs leading-relaxed"
            />
          </Panel>

          <Panel
            title={t(lang, `Kết quả Kiểm định Tĩnh (${lintIssues.length})`, `Static Linter Audit (${lintIssues.length})`)}
          >
            {lintIssues.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-500 py-2">
                <IconCheck className="w-4 h-4 shrink-0" />
                <span>
                  {t(
                    lang,
                    'Không phát hiện lỗi hiệu năng hay an toàn dữ liệu — Chuẩn Production!',
                    'Zero static performance or safety issues detected — Production Ready.',
                  )}
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {lintIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className={`rounded-lg border p-3 text-xs space-y-1 ${
                      issue.severity === 'ERROR'
                        ? 'border-rose-500/40 bg-rose-500/10'
                        : issue.severity === 'WARN'
                          ? 'border-amber-500/40 bg-amber-500/10'
                          : 'border-cyan-500/35 bg-cyan-500/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-bold">
                        [{issue.severity}] {issue.rule}
                      </span>
                      <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                        {issue.id}
                      </span>
                    </div>
                    <div className="text-[var(--text-secondary)]">{issue.message}</div>
                    <div className="text-emerald-500 font-medium">Tip: {issue.suggestion}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        {/* Right Live Interactive SVG ERD */}
        <div className="xl:col-span-7">
          <Panel
            title={t(lang, 'Sơ đồ Thực thể Quan hệ SVG ERD (Tự động bố cục)', 'Live Vector SVG ERD Canvas')}
            right={
              <div className="flex items-center gap-2">
                <SegmentedTabs<'85' | '100' | '120'>
                  value={zoom}
                  onChange={setZoom}
                  options={[
                    { value: '85', label: '85%' },
                    { value: '100', label: '100%' },
                    { value: '120', label: '120%' },
                  ]}
                />
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  disabled={erdSchema.tables.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
                >
                  <IconDownload className="w-3.5 h-3.5" />
                  .SVG
                </button>
              </div>
            }
          >
            {erdSchema.tables.length === 0 ? (
              <div className="py-16 text-center text-xs text-[var(--text-muted)]">
                {t(
                  lang,
                  'Chưa có lệnh CREATE TABLE trong đoạn SQL để dựng sơ đồ ERD. Bấm "Mẫu ERD 4 Bảng" để xem demo.',
                  'No CREATE TABLE statements found to render ERD. Click "E-Commerce ERD" to load a multi-table DDL schema.',
                )}
              </div>
            ) : (
              <div className="overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[#090b10] grid-backdrop p-2 max-h-[600px]">
                <svg
                  width={Math.round(((erdLayout.width + 48) * Number(zoom)) / 100)}
                  height={Math.round((erdLayout.height * Number(zoom)) / 100)}
                  viewBox={`0 0 ${erdLayout.width + 48} ${erdLayout.height}`}
                  className="block"
                  role="img"
                  aria-label="Entity Relationship Diagram"
                >
                  {erdLayout.edges.map((edge, idx) => (
                    <g key={`edge-${idx}`}>
                      <path
                        d={edge.path}
                        fill="none"
                        stroke="#06b6d4"
                        strokeWidth="2"
                        strokeOpacity="0.85"
                      />
                      <circle cx={edge.x1} cy={edge.y1} r="4" fill="#f59e0b" />
                      <circle cx={edge.x2} cy={edge.y2} r="4" fill="#06b6d4" />
                    </g>
                  ))}

                  {erdLayout.nodes.map((node) => (
                    <g key={node.table.name}>
                      <rect
                        x={node.x}
                        y={node.y}
                        width={node.width}
                        height={node.height}
                        rx="10"
                        fill="#0f1219"
                        stroke="#334155"
                        strokeWidth="1.2"
                      />
                      <path
                        d={`M ${node.x} ${node.y + 10} Q ${node.x} ${node.y} ${node.x + 10} ${node.y} H ${node.x + node.width - 10} Q ${node.x + node.width} ${node.y} ${node.x + node.width} ${node.y + 10} V ${node.y + 38} H ${node.x} Z`}
                        fill="#171d2a"
                      />
                      <line
                        x1={node.x}
                        y1={node.y + 38}
                        x2={node.x + node.width}
                        y2={node.y + 38}
                        stroke="#334155"
                        strokeWidth="1"
                      />
                      <text
                        x={node.x + 12}
                        y={node.y + 24}
                        fill="#f8fafc"
                        fontFamily="Space Grotesk, sans-serif"
                        fontSize="13"
                        fontWeight="700"
                      >
                        {node.table.name}
                      </text>
                      {node.table.columns.map((col, ci) => {
                        const cy = node.y + 38 + ci * 26 + 17;
                        const badge = col.isPrimaryKey ? 'PK' : col.isForeignKey ? 'FK' : '';
                        return (
                          <g key={`${node.table.name}-${col.name}`}>
                            {badge && (
                              <text
                                x={node.x + 12}
                                y={cy}
                                fill={col.isPrimaryKey ? '#f59e0b' : '#06b6d4'}
                                fontFamily="JetBrains Mono, monospace"
                                fontSize="10"
                                fontWeight="700"
                              >
                                {badge}
                              </text>
                            )}
                            <text
                              x={node.x + 36}
                              y={cy}
                              fill="#e2e8f0"
                              fontFamily="JetBrains Mono, monospace"
                              fontSize="11.5"
                            >
                              {col.name}
                            </text>
                            <text
                              x={node.x + node.width - 12}
                              y={cy}
                              textAnchor="end"
                              fill="#64748b"
                              fontFamily="JetBrains Mono, monospace"
                              fontSize="10.5"
                            >
                              {col.type}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  ))}
                </svg>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
