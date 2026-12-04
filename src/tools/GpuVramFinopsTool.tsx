import { useEffect, useMemo, useState } from 'react';
import {
  GPU_FINOPS_PRESETS,
  GPU_SPECS,
  LLM_MODEL_SPECS,
  QUANT_SPECS,
  calculateGpuVramFinops,
  compareAllGpusForConfig,
  type GpuFinopsInput,
  type GpuFinopsResult,
  type GpuId,
  type KvCacheDtype,
  type LlmModelId,
  type QuantPrecisionId,
} from '../engines/gpuVramFinopsEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconAlert } from '../components/Icons';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

function fmtUsd(val: number, digits = 2): string {
  const sign = val < 0 ? '-' : '';
  return `${sign}$${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(val))}`;
}

function VramBreakdownSvg({ result, lang }: { result: GpuFinopsResult; lang: Lang }) {
  const capGb = Math.max(result.totalClusterVramGb, result.totalRequiredVramGb);
  const barW = 680;
  const barH = 42;
  const usableX = (result.usableClusterVramGb / capGb) * barW;

  const segments = [
    {
      key: 'weights',
      label: t(lang, 'Trọng số Model (Weights)', 'Model Weights'),
      gb: result.weightsVramGb,
      color: '#06b6d4',
      dot: 'bg-cyan-500',
    },
    {
      key: 'kv',
      label: t(lang, 'PagedAttention KV-Cache', 'PagedAttention KV-Cache'),
      gb: result.kvCacheTotalGb,
      color: '#f59e0b',
      dot: 'bg-amber-500',
    },
    {
      key: 'cuda',
      label: t(lang, 'CUDA / NCCL / Activation', 'CUDA & NCCL Overhead'),
      gb: result.cudaOverheadGb,
      color: '#f43f5e',
      dot: 'bg-rose-500',
    },
    {
      key: 'free',
      label: t(lang, 'Dự phòng VRAM (Headroom)', 'Available Headroom'),
      gb: Math.max(0, result.totalClusterVramGb - result.totalRequiredVramGb),
      color: '#10b981',
      dot: 'bg-emerald-500',
    },
  ];

  let cursor = 0;

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
        <svg
          viewBox={`0 0 ${barW} ${barH + 26}`}
          className="w-full h-auto block"
          role="img"
          aria-label="GPU Cluster VRAM Allocation Breakdown"
        >
          <clipPath id="vram-bar-clip">
            <rect x="0" y="6" width={barW} height={barH} rx="8" />
          </clipPath>
          <g clipPath="url(#vram-bar-clip)">
            {segments.map((seg) => {
              const segW = (seg.gb / capGb) * barW;
              const x = cursor;
              cursor += segW;
              return (
                <g key={seg.key}>
                  <rect x={x} y="6" width={Math.max(0, segW)} height={barH} fill={seg.color} />
                  {segW >= 62 && (
                    <text
                      x={x + segW / 2}
                      y={6 + barH / 2 + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#090b10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {seg.gb.toFixed(1)}G
                    </text>
                  )}
                </g>
              );
            })}
          </g>
          {/* Usable vLLM gpu_memory_utilization marker */}
          <line
            x1={usableX}
            y1="0"
            x2={usableX}
            y2={barH + 12}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <text
            x={Math.min(barW - 4, Math.max(60, usableX - 4))}
            y={barH + 23}
            textAnchor="end"
            fontSize="10"
            fill="currentColor"
            opacity="0.7"
            fontFamily="JetBrains Mono, monospace"
          >
            vLLM cap {result.usableClusterVramGb.toFixed(0)} GB / {result.totalClusterVramGb} GB
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {segments.map((seg) => (
          <div
            key={seg.key}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 px-2.5 py-2"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${seg.dot}`} />
              <span className="truncate">{seg.label}</span>
            </div>
            <div className="font-mono-num text-sm font-bold text-[var(--text-primary)] mt-1">
              {seg.gb.toFixed(1)} GB
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CONTEXT_STEPS = [4096, 8192, 16384, 32768, 65536, 131072] as const;

export function GpuVramFinopsTool({
  lang,
  routeParams,
  onUpdateRouteParams,
}: {
  lang: Lang;
  routeParams?: Record<string, string>;
  onUpdateRouteParams?: (params: Record<string, string | undefined | null>) => void;
}) {
  const initialPreset =
    GPU_FINOPS_PRESETS.find((p) => p.id === routeParams?.preset) ?? GPU_FINOPS_PRESETS[0];

  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [input, setInput] = useState<GpuFinopsInput>({ ...initialPreset.input });

  useEffect(() => {
    if (routeParams?.preset) {
      const found = GPU_FINOPS_PRESETS.find((p) => p.id === routeParams.preset);
      if (found && found.id !== activePresetId) {
        setActivePresetId(found.id);
        setInput({ ...found.input });
      }
    }
  }, [routeParams?.preset, activePresetId]);

  const result = useMemo(() => calculateGpuVramFinops(input), [input]);
  const gpuComparison = useMemo(() => compareAllGpusForConfig(input), [input]);

  const lowestCostGpuId = useMemo(() => {
    const fitting = gpuComparison.filter((r) => r.fitStatus !== 'OOM');
    if (fitting.length === 0) return null;
    return [...fitting].sort((a, b) => a.costPer1MOutputTokensUsd - b.costPer1MOutputTokensUsd)[0]
      .gpu.id;
  }, [gpuComparison]);

  const handleSelectPreset = (presetId: string) => {
    const found = GPU_FINOPS_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setInput({ ...found.input });
    onUpdateRouteParams?.({ preset: found.id });
  };

  const fitTone =
    result.fitStatus === 'OOM' ? 'rose' : result.fitStatus === 'TIGHT' ? 'amber' : 'emerald';

  return (
    <div className="space-y-5">
      <ToolHeader
        code="14"
        accent="cyan"
        title={t(
          lang,
          'Tính VRAM GPU LLM & Chi Phí Serving FinOps',
          'LLM GPU VRAM & Serving Cost Quick-Calc',
        )}
        subtitle={t(
          lang,
          'Mô phỏng tức thì RTX 4090 / A100 / H100 / H200 / B200 cho Qwen-3 32B, Llama-3.3 70B & DeepSeek-R1 671B MoE (FP16/FP8/INT4/NVFP4, PagedAttention KV-Cache & lệnh vllm serve).',
          'Instant local sizing for RTX 4090 / A100 / H100 / H200 / B200 across Qwen-3 32B, Llama-3.3 70B & DeepSeek-R1 671B MoE (FP16 / FP8 / INT4 / NVFP4 + PagedAttention KV-cache + vllm serve CLI).',
        )}
        actions={
          <CopyButton
            text={result.vllmServeCommand}
            label={t(lang, 'Chép lệnh vllm serve', 'Copy vllm serve CLI')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      {/* Preset Selector */}
      <div className="flex flex-wrap gap-2">
        {GPU_FINOPS_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleSelectPreset(preset.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              activePresetId === preset.id
                ? 'border-cyan-600/45 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {lang === 'vi' ? preset.labelVi : preset.labelEn}
          </button>
        ))}
      </div>

      {/* Top KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label={t(lang, 'Cụm GPU & Trạng Thái VRAM', 'GPU Cluster & Fit Status')}
          value={`${result.gpuCount}x ${result.gpu.name.split(' ')[0]} · ${result.fitStatus}`}
          sub={`${result.totalRequiredVramGb.toFixed(1)} / ${result.totalClusterVramGb} GB (${result.vramUtilizationPct.toFixed(0)}%)`}
          tone={fitTone}
        />
        <StatTile
          label={t(lang, 'Thông Lượng Decode Ước Tính', 'Roofline Decode Speed')}
          value={`${Math.round(result.aggregateDecodeTokPerSec).toLocaleString('en-US')} tok/s`}
          sub={`${result.perUserDecodeTokPerSec.toFixed(1)} tok/s/user · TTFT ~${Math.round(result.estimatedTtftMs)}ms`}
          tone="cyan"
        />
        <StatTile
          label={t(lang, 'Chi Phí Cụm Theo Tháng', 'Monthly Cluster Run-Rate')}
          value={fmtUsd(result.monthlyClusterUsd, 0)}
          sub={`${fmtUsd(result.hourlyClusterUsd, 2)}/hr · ${result.clusterPowerKw.toFixed(1)} kW TDP`}
          tone="amber"
        />
        <StatTile
          label={t(lang, 'Giá Thành / 1M Output Tokens', 'Cost / 1M Output Tokens')}
          value={fmtUsd(result.costPer1MOutputTokensUsd, 3)}
          sub={`API ref ${fmtUsd(result.hostedApiPricePer1MUsd, 2)}/1M · BE ${result.breakEvenMonthlyOutputM.toFixed(0)}M tok`}
          tone={result.costPer1MOutputTokensUsd < result.hostedApiPricePer1MUsd ? 'emerald' : 'amber'}
        />
      </div>

      {/* Warnings Banner */}
      {result.warnings.length > 0 && (
        <div className="space-y-2">
          {result.warnings.map((w) => (
            <div
              key={w.code}
              className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-xs ${
                w.severity === 'ERROR'
                  ? 'border-rose-600/40 bg-[var(--accent-rose-soft)] text-accent-rose'
                  : 'border-amber-600/40 bg-[var(--accent-amber-soft)] text-accent-amber'
              }`}
            >
              <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{lang === 'vi' ? w.messageVi : w.messageEn}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Controls */}
        <div className="xl:col-span-5 space-y-4 min-w-0">
          <Panel title={t(lang, 'Cấu Hình Model, GPU & Lượng Tử Hóa', 'Model, GPU & Quantization Spec')}>
            <div className="space-y-4">
              {/* Model Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Mô Hình LLM Frontier', 'Frontier LLM Model')}
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {LLM_MODEL_SPECS.map((m) => {
                    const active = input.modelId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setInput((prev) => ({ ...prev, modelId: m.id as LlmModelId }))}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-cyan-600/45 bg-[var(--accent-cyan-soft)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/50 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{m.name}</div>
                          <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                            {m.totalParamsB}B total · {m.activeParamsB}B active · {m.kvArchitecture}
                          </div>
                        </div>
                        <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0">
                          {m.isMoe ? 'MoE' : 'Dense'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GPU Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Phần Cứng GPU', 'Target GPU Hardware')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {GPU_SPECS.map((g) => {
                    const active = input.gpuId === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          setInput((prev) => ({
                            ...prev,
                            gpuId: g.id as GpuId,
                            hourlyRateOverrideUsd: null,
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-600/45 bg-[var(--accent-amber-soft)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/50 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{g.name.replace(' SXM', '')}</div>
                        <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                          {g.vramGb}GB · ${(g.defaultHourlyUsd).toFixed(2)}/h
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weight Precision */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Độ Chính Xác Trọng Số (Quantization)', 'Weight Precision')}
                </label>
                <SegmentedTabs<QuantPrecisionId>
                  value={input.precision}
                  onChange={(precision) => setInput((prev) => ({ ...prev, precision }))}
                  options={QUANT_SPECS.map((q) => ({ value: q.id, label: q.id }))}
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  {lang === 'vi' ? result.quant.noteVi : result.quant.noteEn}
                </p>
              </div>

              {/* KV-Cache Dtype & GPU Count Override */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    KV-Cache Dtype
                  </label>
                  <SegmentedTabs<KvCacheDtype>
                    value={input.kvCacheDtype}
                    onChange={(kvCacheDtype) => setInput((prev) => ({ ...prev, kvCacheDtype }))}
                    options={[
                      { value: 'fp8', label: 'FP8 (1B)' },
                      { value: 'fp16', label: 'FP16 (2B)' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t(lang, 'Số GPU (TP Size)', 'GPU Count (TP)')}
                  </label>
                  <select
                    value={input.gpuCountOverride === null ? 'auto' : String(input.gpuCountOverride)}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        gpuCountOverride: e.target.value === 'auto' ? null : Number(e.target.value),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-2 text-xs font-mono-num"
                  >
                    <option value="auto">
                      {t(lang, `Tự động (${result.recommendedGpuCount}x GPU)`, `Auto Min (${result.recommendedGpuCount}x GPU)`)}
                    </option>
                    {[1, 2, 4, 8, 16].map((n) => (
                      <option key={n} value={n}>
                        {n}x {result.gpu.name} ({n * result.gpu.vramGb} GB)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Context Length Buttons */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t(lang, 'Độ Dài Ngữ Cảnh (Context Len)', 'Context Length')}
                  </span>
                  <span className="font-mono-num font-bold text-accent-cyan">
                    {(input.contextLength / 1024).toFixed(0)}K tokens
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {CONTEXT_STEPS.map((ctx) => (
                    <button
                      key={ctx}
                      type="button"
                      onClick={() => setInput((prev) => ({ ...prev, contextLength: ctx }))}
                      className={`py-1.5 rounded-md font-mono-num text-[11px] border cursor-pointer ${
                        input.contextLength === ctx
                          ? 'border-cyan-600/45 bg-[var(--accent-cyan-soft)] text-accent-cyan font-bold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {ctx / 1024}K
                    </button>
                  ))}
                </div>
              </div>

              {/* Concurrency & Utilization Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--text-muted)]">
                      {t(lang, 'User đồng thời', 'Concurrent Seqs')}
                    </span>
                    <span className="font-mono-num font-bold text-[var(--text-primary)]">
                      {input.concurrentUsers}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={128}
                    value={input.concurrentUsers}
                    onChange={(e) =>
                      setInput((prev) => ({ ...prev, concurrentUsers: Number(e.target.value) }))
                    }
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--text-muted)]">
                      {t(lang, 'Tải trung bình (%)', 'Avg Traffic Load')}
                    </span>
                    <span className="font-mono-num font-bold text-[var(--text-primary)]">
                      {input.trafficUtilizationPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    step={5}
                    value={input.trafficUtilizationPct}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        trafficUtilizationPct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'Giá thuê $/GPU/giờ', 'Cloud Rate $/GPU/hr')}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    value={input.hourlyRateOverrideUsd ?? result.gpu.defaultHourlyUsd}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        hourlyRateOverrideUsd: Math.max(0.05, Number(e.target.value) || 0.05),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'Giờ chạy / ngày', 'Active Hours / Day')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={input.hoursPerDay}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        hoursPerDay: Math.max(1, Math.min(24, Number(e.target.value) || 24)),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
              </div>
            </div>
          </Panel>
        </div>

        {/* Right: VRAM Bar + vLLM CLI + Comparison Matrix */}
        <div className="xl:col-span-7 space-y-4 min-w-0">
          <Panel
            title={t(lang, 'Phân Bổ Bộ Nhớ VRAM & PagedAttention KV-Cache', 'Cluster VRAM & PagedAttention KV-Cache Allocation')}
            right={
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {result.model.kvArchitecture === 'MLA'
                  ? 'DeepSeek MLA Compressed KV'
                  : `GQA ${result.model.numQueryHeads}:${result.model.numKvHeads}`}
              </span>
            }
          >
            <VramBreakdownSvg result={result} lang={lang} />
          </Panel>

          <Panel
            title={t(lang, 'Lệnh Triển Khai vLLM Production (Sẵn Sàng Chép)', 'Production vLLM Serve Command')}
            right={
              <CopyButton
                text={result.vllmServeCommand}
                label={t(lang, 'Chép CLI', 'Copy CLI')}
                copiedLabel={t(lang, 'Đã chép', 'Copied')}
              />
            }
          >
            <pre className="rounded-lg bg-[#090b10] text-cyan-300 border border-[var(--border-hairline)] p-3.5 font-mono-num text-xs overflow-x-auto leading-relaxed">
              {result.vllmServeCommand}
            </pre>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] px-3 py-2">
                <div className="text-[var(--text-muted)]">
                  {t(lang, 'Sản lượng tháng (tại tải TB)', 'Monthly Output Volume')}
                </div>
                <div className="font-mono-num font-bold text-[var(--text-primary)] mt-0.5">
                  {result.monthlyOutputTokensM.toFixed(0)}M tokens/mo
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] px-3 py-2">
                <div className="text-[var(--text-muted)]">
                  {t(lang, 'Điểm hòa vốn vs API Hosted', 'Break-Even vs Hosted API')}
                </div>
                <div className="font-mono-num font-bold text-accent-cyan mt-0.5">
                  {result.breakEvenMonthlyOutputM.toFixed(0)}M tokens/mo
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] px-3 py-2">
                <div className="text-[var(--text-muted)]">
                  {t(lang, 'Chênh lệch vs API / tháng', 'Delta vs Hosted API / mo')}
                </div>
                <div
                  className={`font-mono-num font-bold mt-0.5 ${
                    result.monthlySavingsVsApiUsd >= 0 ? 'text-accent-emerald' : 'text-accent-rose'
                  }`}
                >
                  {result.monthlySavingsVsApiUsd >= 0 ? '+' : ''}
                  {fmtUsd(result.monthlySavingsVsApiUsd, 0)}
                </div>
              </div>
            </div>
          </Panel>

          <Panel title={t(lang, 'So Sánh 5 Dòng GPU (RTX 4090 → B200)', '5-GPU Hardware Comparison Matrix')}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="hairline-b text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-mono-num">
                    <th className="py-2 pr-3">GPU</th>
                    <th className="py-2 pr-3">{t(lang, 'Số GPU', 'Min GPUs')}</th>
                    <th className="py-2 pr-3">VRAM %</th>
                    <th className="py-2 pr-3">Agg tok/s</th>
                    <th className="py-2 pr-3">$/hr</th>
                    <th className="py-2">$/1M tok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num">
                  {gpuComparison.map((row) => {
                    const selected = row.gpu.id === input.gpuId;
                    const best = row.gpu.id === lowestCostGpuId;
                    return (
                      <tr
                        key={row.gpu.id}
                        onClick={() =>
                          setInput((prev) => ({
                            ...prev,
                            gpuId: row.gpu.id,
                            gpuCountOverride: null,
                            hourlyRateOverrideUsd: null,
                          }))
                        }
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[var(--accent-cyan-soft)]'
                            : 'hover:bg-[var(--bg-elevated)]/60'
                        }`}
                      >
                        <td className="py-2 pr-3 font-sans font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          <span>{row.gpu.name}</span>
                          {best && (
                            <span className="ml-1.5 font-mono-num text-[9px] px-1.5 py-0.5 rounded bg-[var(--accent-emerald-soft)] text-accent-emerald border border-emerald-600/35">
                              BEST $/1M
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">{row.minGpuCount}x</td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          <span
                            className={
                              row.fitStatus === 'OOM'
                                ? 'text-accent-rose font-bold'
                                : row.fitStatus === 'TIGHT'
                                  ? 'text-accent-amber'
                                  : 'text-accent-emerald'
                            }
                          >
                            {row.vramUtilizationPct.toFixed(0)}%
                          </span>
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          {Math.round(row.aggregateDecodeTokPerSec).toLocaleString('en-US')}
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">{fmtUsd(row.hourlyClusterUsd, 2)}</td>
                        <td className="py-2 font-bold text-accent-cyan whitespace-nowrap">
                          {fmtUsd(row.costPer1MOutputTokensUsd, 3)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
