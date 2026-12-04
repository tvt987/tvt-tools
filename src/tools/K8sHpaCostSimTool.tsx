import { useMemo, useState } from 'react';
import {
  K8S_NODE_PROFILES,
  K8S_SIM_PRESETS,
  simulateK8sHpaCost,
  type K8sPricingTier,
  type K8sSimInput,
} from '../engines/v7/k8sHpaCostSimEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

type YamlMode = 'hpa' | 'vpa';

export function K8sHpaCostSimTool({ lang }: { lang: Lang }) {
  const [input, setInput] = useState<K8sSimInput>({ ...K8S_SIM_PRESETS[0].input });
  const [yamlMode, setYamlMode] = useState<YamlMode>('hpa');

  const res = useMemo(() => simulateK8sHpaCost(input), [input]);

  const updateNum = <K extends keyof K8sSimInput>(key: K, val: number) => {
    setInput((prev) => ({ ...prev, [key]: Number.isFinite(val) ? val : 0 }));
  };

  const applyVpaRightSizing = () => {
    setInput((prev) => ({
      ...prev,
      cpuRequestMillicores: res.vpa.recommendedCpuRequestMillicores,
      cpuLimitMillicores: res.vpa.recommendedCpuLimitMillicores,
      memRequestMiB: res.vpa.recommendedMemRequestMiB,
      memLimitMiB: res.vpa.recommendedMemLimitMiB,
      minReplicas: res.vpa.recommendedMinReplicas,
      maxReplicas: res.vpa.recommendedMaxReplicas,
    }));
  };

  const maxRps = Math.max(100, ...res.ticks.map((tk) => tk.rps));
  const maxPods = Math.max(4, ...res.ticks.map((tk) => Math.max(tk.desiredReplicas, tk.readyReplicas)));
  const rpsPoints = res.ticks
    .map((tk, idx) => {
      const x = 36 + (idx / 59) * 560;
      const y = 178 - (tk.rps / maxRps) * 144;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const readyPoints = res.ticks
    .map((tk, idx) => {
      const x = 36 + (idx / 59) * 560;
      const y = 178 - (tk.readyReplicas / maxPods) * 144;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const desiredPoints = res.ticks
    .map((tk, idx) => {
      const x = 36 + (idx / 59) * 560;
      const y = 178 - (tk.desiredReplicas / maxPods) * 144;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const activeYaml = yamlMode === 'hpa' ? res.hpaYaml : res.vpaYaml;
  const gradeTone =
    res.stabilityGrade === 'A' || res.stabilityGrade === 'B'
      ? 'emerald'
      : res.stabilityGrade === 'C'
        ? 'amber'
        : 'rose';

  return (
    <div className="space-y-5">
      <ToolHeader
        code="32"
        accent="cyan"
        title={t(lang, 'Mô Phỏng Kubernetes HPA / VPA, OOMKill & Chi Phí EKS/GKE', 'Kubernetes HPA / VPA Right-Sizing, OOMKill & EKS/GKE Cost Simulator')}
        subtitle={t(
          lang,
          'Mô phỏng đợt tăng tải RPS đột biến, độ trễ khởi động Pod (cold-start), CPU throttling, ngưỡng sập OOMKill và bài toán bin-packing chi phí cụm AWS EKS / GKE theo giờ và tháng.',
          'Simulate RPS traffic bursts, pod cold-start scaling lag, CPU throttling, memory OOMKill cascades, VPA right-sizing, and AWS EKS / GKE node bin-packing hourly & monthly FinOps costs.',
        )}
        actions={
          <button
            type="button"
            onClick={applyVpaRightSizing}
            className="px-3 py-1.5 rounded-lg border border-emerald-600/40 bg-[var(--accent-emerald-soft)] text-accent-emerald text-xs font-semibold cursor-pointer"
          >
            {t(lang, 'Áp Dụng Cấu Hình VPA Tối Ưu', 'Apply VPA Right-Sizing')}
          </button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {K8S_SIM_PRESETS.map((p) => (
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
          label={t(lang, 'Xếp Hạng Ổn Định', 'Stability Grade')}
          value={`Grade ${res.stabilityGrade}`}
          sub={`OOMKills: ${res.totalOomKills} · Throttled: ${res.throttledMinutes}m`}
          tone={gradeTone}
        />
        <StatTile
          label={t(lang, 'Chi Phí Tháng (730h)', 'Est. Monthly Cost')}
          value={`$${res.monthlyEstimatedCostUsd.toLocaleString('en-US')}`}
          sub={`$${res.hourlyAvgCostUsd}/hr avg · $${res.hourlyPeakCostUsd}/hr peak`}
          tone="amber"
        />
        <StatTile
          label={t(lang, 'Quy Mô Node Bin-Pack', 'Node Bin-Packing')}
          value={`${res.baselineNodes} -> ${res.peakNodes} nodes`}
          sub={`Max ${res.maxPodsPerNode} pods/node · Slack ${res.avgClusterSlackPct}%`}
          tone="cyan"
        />
        <StatTile
          label={t(lang, 'Đỉnh Pod HPA', 'Peak HPA Replicas')}
          value={`${res.peakReadyReplicas} / ${res.peakDesiredReplicas}`}
          sub={`Cold-start lag: ${res.coldStartDegradedMinutes}m`}
          tone={res.coldStartDegradedMinutes > 3 ? 'rose' : 'emerald'}
        />
        <StatTile
          label={t(lang, 'Gợi Ý VPA', 'VPA Right-Sized')}
          value={`${res.vpa.recommendedCpuRequestMillicores}m / ${res.vpa.recommendedMemLimitMiB}Mi`}
          sub={`Est. $${res.vpa.projectedMonthlyCostUsd}/mo`}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Tham Số Tải RPS, Pod & Cụm Node', 'Traffic Burst, Pod Spec & Node Pool Inputs')} className="lg:col-span-5">
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                {t(lang, 'Loại Node AWS EKS / GKE', 'AWS EKS / GKE Node Instance')}
              </label>
              <select
                value={input.nodeProfileId}
                onChange={(e) => setInput((prev) => ({ ...prev, nodeProfileId: e.target.value }))}
                className="input-pro w-full rounded-lg px-2.5 py-2 font-mono-num text-xs"
              >
                {K8S_NODE_PROFILES.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label} — ${n.hourlyOnDemandUsd}/hr
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--text-secondary)]">{t(lang, 'Gói Giá Cloud', 'Pricing Tier')}</span>
              <SegmentedTabs<K8sPricingTier>
                value={input.pricingTier}
                onChange={(v) => setInput((prev) => ({ ...prev, pricingTier: v }))}
                options={[
                  { value: 'on-demand', label: 'On-Demand' },
                  { value: 'savings-1yr', label: '1-Yr -32%' },
                  { value: 'spot', label: 'Spot -65%' },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['Baseline RPS', 'baselineRps'],
                  ['Peak Burst RPS', 'peakBurstRps'],
                  ['CPU Request (m)', 'cpuRequestMillicores'],
                  ['CPU Limit (m)', 'cpuLimitMillicores'],
                  ['Mem Request (MiB)', 'memRequestMiB'],
                  ['Mem Limit (MiB)', 'memLimitMiB'],
                  ['Cold-Start Lag (sec)', 'podColdStartSec'],
                  ['HPA Target CPU (%)', 'targetCpuUtilizationPct'],
                  ['Min Replicas', 'minReplicas'],
                  ['Max Replicas', 'maxReplicas'],
                  ['CPU / RPS (m)', 'cpuPerRpsMillicores'],
                  ['Mem Leak (MiB/m)', 'memLeakMiBPerMin'],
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
          <Panel title={t(lang, 'Biểu Đồ 60 Phút: Đợt Burst RPS, HPA Replicas & Sự Cố OOMKill / Throttle', '60-Minute Timeline: RPS Burst, Ready vs Desired Pods, Throttling & OOMKills')}>
            <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
              <svg viewBox="0 0 620 212" className="w-full h-auto block" role="img" aria-label="Kubernetes HPA Simulation Timeline">
                {[0, 1, 2, 3].map((row) => {
                  const y = 34 + row * 48;
                  return (
                    <line
                      key={row}
                      x1="36"
                      y1={y}
                      x2="596"
                      y2={y}
                      stroke="currentColor"
                      opacity="0.1"
                      strokeDasharray="4 4"
                    />
                  );
                })}
                {/* Throttling / OOMKill vertical markers */}
                {res.ticks.map((tk, idx) => {
                  const x = 36 + (idx / 59) * 560;
                  return (
                    <g key={tk.minute}>
                      {tk.cpuThrottledPct > 0 && (
                        <rect x={x - 3} y="34" width="6" height="144" fill="#f59e0b" opacity="0.18" />
                      )}
                      {tk.oomKillEvent && (
                        <circle cx={x} cy="24" r="4.5" fill="#f43f5e" />
                      )}
                    </g>
                  );
                })}
                {/* RPS Curve */}
                <polyline fill="none" stroke="#06b6d4" strokeWidth="2.2" points={rpsPoints} />
                {/* Desired Replicas (dashed amber) */}
                <polyline fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 3" points={desiredPoints} />
                {/* Ready Replicas (solid emerald) */}
                <polyline fill="none" stroke="#10b981" strokeWidth="2.4" points={readyPoints} />
                {[0, 15, 30, 45, 59].map((m) => (
                  <text
                    key={m}
                    x={36 + (m / 59) * 560}
                    y="198"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="currentColor"
                    opacity="0.65"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    T+{m}m
                  </text>
                ))}
              </svg>
              <div className="flex flex-wrap items-center gap-4 mt-2 pt-2 hairline-t font-mono-num text-[10px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-cyan-500 inline-block" /> RPS Load (Peak {maxRps})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-500 inline-block" /> HPA Desired Pods
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" /> Ready Pods
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> OOMKill Event ({res.totalOomKills})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 text-xs">
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Allocatable / Node</div>
                <div className="font-mono-num font-bold mt-0.5">
                  {res.allocatableCpuPerNodeMillicores}m / {Math.round(res.allocatableMemPerNodeMiB / 1024)} GiB
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Kubelet overhead deducted
                </div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Control Plane Fee</div>
                <div className="font-mono-num font-bold mt-0.5">${res.controlPlaneMonthlyUsd}/mo</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">$0.10/hr cluster SLA</div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">VPA Protection</div>
                <div className="font-mono-num font-bold mt-0.5 text-accent-emerald">
                  {res.vpa.eliminatesOomKills ? '0 OOMKill Target' : 'Review Mem Leak'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Min {res.vpa.recommendedMinReplicas} - Max {res.vpa.recommendedMaxReplicas} pods
                </div>
              </div>
            </div>
          </Panel>

          <Panel
            title={t(lang, 'Xuất Manifest YAML (HPA v2 & VPA)', 'Production Manifest Export (HPA v2 & VPA)')}
            right={
              <div className="flex items-center gap-2">
                <SegmentedTabs<YamlMode>
                  value={yamlMode}
                  onChange={setYamlMode}
                  options={[
                    { value: 'hpa', label: 'HPA autoscaling/v2' },
                    { value: 'vpa', label: 'VPA Right-Size' },
                  ]}
                />
                <CopyButton text={activeYaml} label="Copy YAML" copiedLabel="OK" className="py-1 px-2 text-[11px]" />
              </div>
            }
          >
            <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] overflow-x-auto max-h-[220px] leading-relaxed">
              {activeYaml}
            </pre>
          </Panel>
        </div>
      </div>
    </div>
  );
}
