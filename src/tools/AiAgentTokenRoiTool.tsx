import { useMemo, useState } from 'react';
import {
  AI_AGENT_TOKEN_PRESETS,
  VLLM_GPU_CLUSTERS,
  calculateAiAgentTokenRoi,
  type AiAgentTokenRoiInput,
} from '../engines/v7/aiAgentTokenRoiEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, StatTile, ToolHeader } from '../components/UiPrimitives';

function fmtUsd(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

function fmtCompactReq(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

export function AiAgentTokenRoiTool({ lang }: { lang: Lang }) {
  const [input, setInput] = useState<AiAgentTokenRoiInput>({ ...AI_AGENT_TOKEN_PRESETS[0].input });
  const res = useMemo(() => calculateAiAgentTokenRoi(input), [input]);

  const updateNum = <K extends keyof AiAgentTokenRoiInput>(key: K, val: number) => {
    setInput((prev) => ({ ...prev, [key]: Number.isFinite(val) ? val : 0 }));
  };

  const flagship = res.apiTiers[0];
  const balanced = res.apiTiers[1];

  const maxCurveUsd = Math.max(
    1000,
    ...res.curve.map((pt) => Math.max(pt.flagshipUsd, pt.balancedUsd, pt.vllmUsd)),
  );
  const toPolyline = (picker: (pt: (typeof res.curve)[number]) => number) =>
    res.curve
      .map((pt, i) => {
        const x = 44 + (i / Math.max(1, res.curve.length - 1)) * 540;
        const y = 176 - (picker(pt) / maxCurveUsd) * 144;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="space-y-5">
      <ToolHeader
        code="36"
        accent="amber"
        title={t(lang, 'Kinh Tế Token AI Multi-Agent, Prompt Caching & Điểm Hòa Vốn vLLM', 'Enterprise LLM / Multi-Agent Token Economics, Caching & vLLM ROI Modeler')}
        subtitle={t(
          lang,
          'So sánh chi phí các tầng Frontier API với cụm GPU tự chủ vLLM (H100/H200/B200/L40S), tính tỷ lệ tiết kiệm Prompt Caching, chi phí ngữ cảnh RAG, vòng lặp Agent đa bước và lưu lượng hòa vốn hàng tháng.',
          'Compare Frontier LLM API tiers against self-hosted vLLM GPU clusters modeling Prompt Caching hit-rates, RAG chunk overhead, multi-step agent loop context growth, and exact monthly break-even volume.',
        )}
        actions={
          <CopyButton
            text={res.executiveSummaryMd}
            label={t(lang, 'Chép Báo Cáo FinOps', 'Copy FinOps Report')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {AI_AGENT_TOKEN_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setInput({ ...p.input })}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
          >
            {lang === 'vi' ? p.labelVi : p.labelEn}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile
          label={t(lang, 'Kiến Trúc Tối Ưu Nhất', 'Lowest-Cost Tier')}
          value={lang === 'vi' ? res.cheapestOptionLabelVi : res.cheapestOptionLabelEn}
          sub={`${res.monthlyTotalTokensBillions}B tok/mo`}
          tone="emerald"
        />
        <StatTile
          label={t(lang, 'Tiết Kiệm Prompt Cache', 'Prompt Cache Savings')}
          value={`-${fmtUsd(flagship.monthlyCacheSavingsUsd)}/mo`}
          sub={`-${flagship.cacheSavingsPct}% on Flagship (${input.promptCacheHitRatePct}% hit)`}
          tone="cyan"
        />
        <StatTile
          label={t(lang, 'Tổng Token / Agent Run', 'Tokens / Agent Run')}
          value={(res.tokensPerRunTotalInput + res.tokensPerRunTotalOutput).toLocaleString('en-US')}
          sub={`${input.agentLoopSteps} steps · RAG ${res.tokensPerRunRag} tok`}
          tone="amber"
        />
        <StatTile
          label={t(lang, 'Cụm Tự Chủ vLLM', 'Self-Hosted vLLM')}
          value={`${fmtUsd(res.vllmMonthlyTotalUsd)}/mo`}
          sub={`${res.vllmReplicasNeeded}x node · Peak ${res.vllmRequiredPeakTokensPerSec} tok/s`}
          tone="amber"
        />
        <StatTile
          label={t(lang, 'Hòa Vốn vLLM (Balanced)', 'vLLM Break-Even Vol')}
          value={balanced.breakEvenMonthlyRequestsVsVllm ? `${fmtCompactReq(balanced.breakEvenMonthlyRequestsVsVllm)} req` : 'N/A'}
          sub={`Flagship BE: ${flagship.breakEvenMonthlyRequestsVsVllm ? fmtCompactReq(flagship.breakEvenMonthlyRequestsVsVllm) : 'N/A'}`}
          tone="cyan"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Tải Agent, Ngữ Cảnh RAG, Caching & Cụm vLLM', 'Agent Workload, RAG Overhead, Caching & vLLM Cluster')} className="lg:col-span-5">
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">
                {t(lang, 'Cấu Hình Cụm GPU vLLM', 'Self-Hosted vLLM GPU Node')}
              </label>
              <select
                value={input.vllmClusterId}
                onChange={(e) => setInput((p) => ({ ...p, vllmClusterId: e.target.value }))}
                className="input-pro w-full rounded-lg px-2.5 py-2 font-mono-num text-xs"
              >
                {VLLM_GPU_CLUSTERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} — ${c.hourlyUsd}/hr
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['Monthly Agent Runs', 'monthlyRequests'],
                  ['Agent Loop Depth (Steps)', 'agentLoopSteps'],
                  ['Prompt Cache Hit (%)', 'promptCacheHitRatePct'],
                  ['System Prompt Tokens', 'systemPromptTokens'],
                  ['User Prompt Tokens', 'userPromptTokens'],
                  ['RAG Chunks / Run', 'ragChunksCount'],
                  ['Tokens / RAG Chunk', 'tokensPerRagChunk'],
                  ['Output Tokens / Step', 'outputTokensPerStep'],
                  ['Tool Obs Tokens / Step', 'toolObservationTokensPerStep'],
                  ['vLLM Duty (Hrs/Day)', 'vllmHoursPerDay'],
                  ['MLOps Overhead ($/mo)', 'vllmMonthlyOpsOverheadUsd'],
                  ['Peak / Avg Traffic Ratio', 'peakToAvgTrafficRatio'],
                ] as const
              ).map(([lbl, key]) => (
                <div key={key}>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-1">{lbl}</label>
                  <input
                    type="number"
                    step="any"
                    value={input[key]}
                    onChange={(e) => updateNum(key, Number(e.target.value))}
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <div className="lg:col-span-7 space-y-4">
          <Panel title={t(lang, 'Đường Cong Hòa Vốn Chi Phí Hàng Tháng (API vs Self-Hosted vLLM)', 'Monthly Break-Even Cost Curve (Frontier API Tiers vs Self-Hosted vLLM)')}>
            <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
              <svg viewBox="0 0 610 206" className="w-full h-auto block" role="img" aria-label="AI Token Economics Break-Even Curve">
                {[0, 1, 2, 3].map((row) => {
                  const y = 32 + row * 48;
                  const usdTick = Math.round(maxCurveUsd * (1 - row / 3));
                  return (
                    <g key={row}>
                      <line x1="44" y1={y} x2="584" y2={y} stroke="currentColor" opacity="0.1" strokeDasharray="4 4" />
                      <text x="40" y={y + 3} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.6" fontFamily="JetBrains Mono, monospace">
                        ${usdTick >= 1000 ? `${Math.round(usdTick / 1000)}k` : usdTick}
                      </text>
                    </g>
                  );
                })}
                <polyline fill="none" stroke="#f43f5e" strokeWidth="2.2" points={toPolyline((p) => p.flagshipUsd)} />
                <polyline fill="none" stroke="#f59e0b" strokeWidth="2.2" points={toPolyline((p) => p.balancedUsd)} />
                <polyline fill="none" stroke="#06b6d4" strokeWidth="2" points={toPolyline((p) => p.miniUsd)} />
                <polyline fill="none" stroke="#10b981" strokeWidth="2.8" strokeDasharray="6 3" points={toPolyline((p) => p.vllmUsd)} />
                {res.curve
                  .filter((_, idx) => idx % 2 === 1 || idx === 0)
                  .map((pt) => {
                    const idx = res.curve.indexOf(pt);
                    const x = 44 + (idx / Math.max(1, res.curve.length - 1)) * 540;
                    return (
                      <text key={pt.monthlyRequests} x={x} y="196" textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.7" fontFamily="JetBrains Mono, monospace">
                        {fmtCompactReq(pt.monthlyRequests)}
                      </text>
                    );
                  })}
              </svg>
              <div className="flex flex-wrap items-center gap-4 mt-2 pt-2 hairline-t font-mono-num text-[10px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-rose-500 inline-block" /> Frontier Flagship
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-500 inline-block" /> Balanced Reasoning
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-cyan-500 inline-block" /> Flash / Mini
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" /> Self-Hosted vLLM Cluster
                </span>
              </div>
            </div>
          </Panel>

          <Panel title={t(lang, 'Bảng Đối Chiếu TCO Hàng Tháng & Điểm Hòa Vốn vLLM', 'Monthly Cost Matrix, Caching Savings & vLLM Break-Even Volume')}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono-num text-[11px]">
                <thead>
                  <tr className="hairline-b text-[10px] uppercase text-[var(--text-muted)]">
                    <th className="py-2 pr-2">{t(lang, 'Nền Tảng / Tier', 'Tier / Deployment')}</th>
                    <th className="py-2 px-2 text-right">No Cache</th>
                    <th className="py-2 px-2 text-right">With Cache</th>
                    <th className="py-2 px-2 text-right">$/1k Runs</th>
                    <th className="py-2 pl-2 text-right">vLLM Break-Even</th>
                  </tr>
                </thead>
                <tbody>
                  {res.apiTiers.map((tier) => (
                    <tr key={tier.id} className="hairline-b">
                      <td className="py-2 pr-2 font-semibold text-[var(--text-primary)]">{lang === 'vi' ? tier.labelVi : tier.labelEn}</td>
                      <td className="py-2 px-2 text-right text-[var(--text-muted)]">{fmtUsd(tier.monthlyCostNoCacheUsd)}</td>
                      <td className="py-2 px-2 text-right font-bold text-accent-amber">{fmtUsd(tier.monthlyCostWithCacheUsd)}</td>
                      <td className="py-2 px-2 text-right text-[var(--text-secondary)]">${tier.costPer1kRunsUsd}</td>
                      <td className="py-2 pl-2 text-right text-accent-cyan">
                        {tier.breakEvenMonthlyRequestsVsVllm ? `${fmtCompactReq(tier.breakEvenMonthlyRequestsVsVllm)}/mo` : '-'}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[var(--accent-emerald-soft)]/50">
                    <td className="py-2 pr-2 font-bold text-accent-emerald">
                      Self-Hosted vLLM ({res.vllmReplicasNeeded}x {res.vllmCluster.id.toUpperCase()})
                    </td>
                    <td className="py-2 px-2 text-right text-[var(--text-muted)]">GPU {fmtUsd(res.vllmMonthlyGpuUsd)}</td>
                    <td className="py-2 px-2 text-right font-bold text-accent-emerald">{fmtUsd(res.vllmMonthlyTotalUsd)}</td>
                    <td className="py-2 px-2 text-right font-bold text-accent-emerald">${res.vllmCostPer1kRunsUsd}</td>
                    <td className="py-2 pl-2 text-right text-[var(--text-secondary)]">
                      {fmtUsd(res.vllmAnnualTotalUsd)}/yr
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
