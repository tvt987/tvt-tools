import { useMemo, useState } from 'react';
import {
  ARCH_DIAGRAM_PRESETS,
  getDiagramThemePalette,
  parseArchitectureDsl,
  serializeDiagramToSvg,
  type DiagramTheme,
  type LayoutNode,
} from '../engines/v7/mermaidArchStudioEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload } from '../components/Icons';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader, downloadTextFile } from '../components/UiPrimitives';

export function MermaidArchStudioTool({ lang }: { lang: Lang }) {
  const [dsl, setDsl] = useState<string>(ARCH_DIAGRAM_PRESETS[0].dsl);
  const [svgTheme, setSvgTheme] = useState<DiagramTheme>('dark');
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const layout = useMemo(() => parseArchitectureDsl(dsl), [dsl]);
  const palette = useMemo(() => getDiagramThemePalette(svgTheme), [svgTheme]);
  const svgXml = useMemo(() => serializeDiagramToSvg(layout, svgTheme), [layout, svgTheme]);

  const selectedNode: LayoutNode | null = useMemo(
    () => layout.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [layout.nodes, selectedNodeId],
  );

  const handleDownloadSvg = () => {
    downloadTextFile(`tvt-architecture-${layout.kind}.svg`, svgXml, 'image/svg+xml;charset=utf-8');
  };

  return (
    <div className="space-y-5">
      <ToolHeader
        code="33"
        accent="cyan"
        title={t(lang, 'Trình Vẽ Sơ Đồ Kiến Trúc Zero-Server (Flowchart / Sequence / C4 / ERD)', 'Zero-Server Architecture Diagrammer (Flowchart / Sequence / C4 / ERD)')}
        subtitle={t(
          lang,
          'Bộ phân tích DSL nội bộ 100% (không CDN ngoài) biến cú pháp gọn thành sơ đồ kiến trúc SVG tương tác sắc nét cho Flowchart, Sequence, C4 Container và ERD kèm giao diện Dark/Light và tải .svg 1 chạm.',
          'Pure local DSL parser (zero external CDN) transforming concise Flowchart, Sequence, C4 Container, and ERD specs into crisp interactive SVG architecture diagrams with Dark/Light themes and 1-click .svg download.',
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={svgXml} label={t(lang, 'Chép Mã SVG', 'Copy SVG XML')} copiedLabel="OK" />
            <button
              type="button"
              onClick={handleDownloadSvg}
              data-testid="arch-download-svg"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-600/40 bg-[var(--accent-cyan-soft)] text-accent-cyan px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              {t(lang, 'Tải File .SVG', 'Download .SVG')}
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {ARCH_DIAGRAM_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setDsl(p.dsl);
              setSelectedNodeId(null);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
          >
            {lang === 'vi' ? p.labelVi : p.labelEn}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Loại Sơ Đồ', 'Diagram Type')} value={layout.kind.toUpperCase()} sub={`Direction ${layout.direction} · 0 CDN`} tone="cyan" />
        <StatTile label={t(lang, 'Số Khối / Thực Thể', 'Nodes / Entities')} value={String(layout.nodes.length)} sub={`${layout.groups.length} subgraphs`} tone="emerald" />
        <StatTile label={t(lang, 'Số Luồng / Kết Nối', 'Edges / Messages')} value={String(layout.edges.length)} sub={`${layout.notes.length} notes`} tone="amber" />
        <StatTile label="SVG Viewport" value={`${layout.width} x ${layout.height}`} sub={`Theme: ${svgTheme.toUpperCase()}`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Soạn Thảo DSL Kiến Trúc', 'Architecture DSL Editor')} className="lg:col-span-5">
          <div className="space-y-3">
            <textarea
              rows={16}
              value={dsl}
              onChange={(e) => setDsl(e.target.value)}
              spellCheck={false}
              aria-label="Architecture diagram DSL editor"
              className="input-pro w-full rounded-lg p-3 font-mono-num text-[11px] leading-relaxed"
            />
            {layout.warnings.length > 0 && (
              <div className="p-2.5 rounded-lg bg-[var(--accent-amber-soft)] border border-amber-500/30 font-mono-num text-[11px] text-accent-amber space-y-1">
                {layout.warnings.map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
            )}
            <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {t(
                lang,
                'Hỗ trợ: flowchart LR/TD ([Box], [(DB)], {Decision}, ((Event)), subgraph ... end), sequenceDiagram (->>, -->>, Note over), C4Container (Person, Container, ContainerDb, Rel), erDiagram.',
                'Supports: flowchart LR/TD ([Box], [(DB)], {Decision}, ((Event)), subgraph ... end), sequenceDiagram (->>, -->>, Note over), C4Container (Person, Container, ContainerDb, Rel), erDiagram.',
              )}
            </div>
          </div>
        </Panel>

        <Panel
          title={t(lang, 'Bản Vẽ SVG Tương Tác (Click Khối Để Soi)', 'Interactive SVG Blueprint (Click Any Node to Inspect)')}
          className="lg:col-span-7"
          right={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedTabs<DiagramTheme>
                value={svgTheme}
                onChange={setSvgTheme}
                options={[
                  { value: 'dark', label: 'Dark Blueprint' },
                  { value: 'light', label: 'Light Swiss' },
                ]}
              />
              <div className="inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-num text-[10px]">
                <button
                  type="button"
                  onClick={() => setZoomPct((z) => Math.max(70, z - 15))}
                  className="px-2 py-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  aria-label="Zoom out"
                >
                  -
                </button>
                <span className="px-1.5">{zoomPct}%</span>
                <button
                  type="button"
                  onClick={() => setZoomPct((z) => Math.min(145, z + 15))}
                  className="px-2 py-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  aria-label="Zoom in"
                >
                  +
                </button>
              </div>
            </div>
          }
        >
          <div className="space-y-3">
            <div
              className="rounded-xl border border-[var(--border-hairline)] overflow-auto max-h-[460px]"
              style={{ backgroundColor: palette.bg }}
            >
              <svg
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                style={{ width: `${zoomPct}%`, minWidth: '520px', height: 'auto' }}
                className="block"
                role="img"
                aria-label="Interactive Architecture Diagram"
                data-testid="arch-svg-canvas"
              >
                <defs>
                  <pattern id="liveArchGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <path d="M 28 0 L 0 0 0 28" fill="none" stroke={palette.grid} strokeWidth="1" />
                  </pattern>
                  <marker id="liveArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={palette.edgeStroke} />
                  </marker>
                </defs>
                <rect width="100%" height="100%" fill={palette.bg} />
                <rect width="100%" height="100%" fill="url(#liveArchGrid)" />

                {layout.groups.map((g) => (
                  <g key={g.id}>
                    <rect
                      x={g.x}
                      y={g.y}
                      width={g.w}
                      height={g.h}
                      rx="12"
                      fill={palette.groupBg}
                      stroke={palette.groupBorder}
                      strokeDasharray="6 4"
                      strokeWidth="1.5"
                    />
                    <text
                      x={g.x + 12}
                      y={g.y + 20}
                      fill={palette.textSecondary}
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {g.label.toUpperCase()}
                    </text>
                  </g>
                ))}

                {layout.lifelines.map((lf) => (
                  <line
                    key={lf.id}
                    x1={lf.x}
                    y1={lf.topY + lf.boxH}
                    x2={lf.x}
                    y2={lf.bottomY}
                    stroke={palette.groupBorder}
                    strokeDasharray="5 5"
                    strokeWidth="1.5"
                  />
                ))}

                {layout.edges.map((e) => {
                  const d =
                    e.cx !== undefined && e.cy !== undefined && layout.kind !== 'sequence'
                      ? `M ${e.x1} ${e.y1} Q ${e.cx} ${e.cy} ${e.x2} ${e.y2}`
                      : `M ${e.x1} ${e.y1} L ${e.x2} ${e.y2}`;
                  const mx = e.cx ?? (e.x1 + e.x2) / 2;
                  const my = (e.cy ?? (e.y1 + e.y2) / 2) - (layout.kind === 'sequence' ? 10 : 4);
                  const txt = e.stepNumber ? `${e.stepNumber}. ${e.label}` : e.label;
                  const bw = txt ? Math.min(260, txt.length * 6.4 + 14) : 0;
                  return (
                    <g key={e.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={palette.edgeStroke}
                        strokeWidth={e.style === 'thick' ? 3 : 1.8}
                        strokeDasharray={e.style === 'dashed' ? '6 4' : undefined}
                        markerEnd="url(#liveArrow)"
                      />
                      {txt && (
                        <>
                          <rect
                            x={Math.round(mx - bw / 2)}
                            y={Math.round(my - 11)}
                            width={Math.round(bw)}
                            height="18"
                            rx="4"
                            fill={palette.labelBg}
                            stroke={palette.groupBorder}
                            strokeWidth="0.8"
                          />
                          <text
                            x={Math.round(mx)}
                            y={Math.round(my + 2)}
                            textAnchor="middle"
                            fill={palette.textPrimary}
                            fontFamily="JetBrains Mono, monospace"
                            fontSize="10"
                          >
                            {txt}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}

                {layout.notes.map((note) => (
                  <g key={note.id}>
                    <rect
                      x={note.x}
                      y={note.y}
                      width={note.w}
                      height={note.h}
                      rx="6"
                      fill={palette.noteBg}
                      stroke={palette.accentHex.amber}
                      strokeWidth="1.2"
                    />
                    <text
                      x={Math.round(note.x + note.w / 2)}
                      y={Math.round(note.y + 19)}
                      textAnchor="middle"
                      fill={palette.textPrimary}
                      fontFamily="Inter, sans-serif"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {note.text}
                    </text>
                  </g>
                ))}

                {layout.nodes.map((n) => {
                  const stroke = palette.accentHex[n.accent];
                  const isSel = selectedNodeId === n.id;
                  return (
                    <g
                      key={n.id}
                      onClick={() => setSelectedNodeId(isSel ? null : n.id)}
                      className="cursor-pointer"
                    >
                      {layout.kind === 'erd' ? (
                        <>
                          <rect
                            x={n.x}
                            y={n.y}
                            width={n.w}
                            height={n.h}
                            rx="8"
                            fill={palette.cardBg}
                            stroke={stroke}
                            strokeWidth={isSel ? 3 : 1.8}
                          />
                          <rect x={n.x} y={n.y} width={n.w} height="30" rx="8" fill={stroke} />
                          <text x={n.x + 12} y={n.y + 20} fill="#FFFFFF" fontFamily="JetBrains Mono, monospace" fontSize="12" fontWeight="700">
                            {n.label}
                          </text>
                          {(n.fields ?? []).map((f, fi) => {
                            const fy = n.y + 48 + fi * 22;
                            return (
                              <g key={`${n.id}-${f.name}`}>
                                <text
                                  x={n.x + 12}
                                  y={fy}
                                  fill={f.keyType === 'PK' ? palette.accentHex.amber : palette.textPrimary}
                                  fontFamily="JetBrains Mono, monospace"
                                  fontSize="11"
                                >
                                  {f.keyType ? `${f.keyType} ` : ''}{f.name}
                                </text>
                                <text
                                  x={n.x + n.w - 12}
                                  y={fy}
                                  textAnchor="end"
                                  fill={palette.textSecondary}
                                  fontFamily="JetBrains Mono, monospace"
                                  fontSize="10"
                                >
                                  {f.dataType}
                                </text>
                              </g>
                            );
                          })}
                        </>
                      ) : n.shape === 'diamond' ? (
                        <>
                          <polygon
                            points={`${n.x + n.w / 2},${n.y - 6} ${n.x + n.w + 4},${n.y + n.h / 2} ${n.x + n.w / 2},${n.y + n.h + 6} ${n.x - 4},${n.y + n.h / 2}`}
                            fill={palette.cardBg}
                            stroke={stroke}
                            strokeWidth={isSel ? 3 : 1.8}
                          />
                          <text
                            x={n.x + n.w / 2}
                            y={n.y + n.h / 2 + 4}
                            textAnchor="middle"
                            fill={palette.textPrimary}
                            fontFamily="Inter, sans-serif"
                            fontSize="11"
                            fontWeight="600"
                          >
                            {n.label}
                          </text>
                        </>
                      ) : (
                        <>
                          <rect
                            x={n.x}
                            y={n.y}
                            width={n.w}
                            height={n.h}
                            rx={n.shape === 'circle' ? 28 : n.shape === 'round' || n.shape === 'db' ? 12 : 6}
                            fill={palette.cardBg}
                            stroke={stroke}
                            strokeWidth={isSel ? 3 : 1.8}
                          />
                          {n.shape === 'db' && (
                            <ellipse
                              cx={n.x + n.w / 2}
                              cy={n.y + 10}
                              rx={n.w / 2 - 4}
                              ry="6"
                              fill="none"
                              stroke={stroke}
                              strokeWidth="1.2"
                              opacity="0.65"
                            />
                          )}
                          {n.badge ? (
                            <>
                              <text x={n.x + n.w / 2} y={n.y + 20} textAnchor="middle" fill={stroke} fontFamily="JetBrains Mono, monospace" fontSize="9.5" fontWeight="700">
                                {n.badge}
                              </text>
                              <text x={n.x + n.w / 2} y={n.y + 42} textAnchor="middle" fill={palette.textPrimary} fontFamily="Inter, sans-serif" fontSize="12" fontWeight="700">
                                {n.label}
                              </text>
                              {n.sublabel && (
                                <text x={n.x + n.w / 2} y={n.y + 62} textAnchor="middle" fill={palette.textSecondary} fontFamily="Inter, sans-serif" fontSize="10">
                                  {n.sublabel}
                                </text>
                              )}
                            </>
                          ) : (
                            <text
                              x={n.x + n.w / 2}
                              y={n.y + n.h / 2 + 4}
                              textAnchor="middle"
                              fill={palette.textPrimary}
                              fontFamily="Inter, sans-serif"
                              fontSize="11.5"
                              fontWeight="600"
                            >
                              {n.label}
                            </text>
                          )}
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {selectedNode && (
              <div className="surface-elevated rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono-num text-[10px] uppercase text-accent-cyan font-bold">
                    NODE INSPECTOR · {selectedNode.id}
                  </span>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {selectedNode.label} {selectedNode.badge ? `(${selectedNode.badge})` : ''}
                  </div>
                </div>
                <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  Shape: {selectedNode.shape} · Pos: ({selectedNode.x}, {selectedNode.y}) · Outbound:{' '}
                  {layout.edges.filter((e) => e.from === selectedNode.id).length} · Inbound:{' '}
                  {layout.edges.filter((e) => e.to === selectedNode.id).length}
                </div>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
