import { useMemo, useState } from 'react';
import {
  CLOUD_FINOPS_PRESETS,
  calculateCloudFinopsTco,
  type CloudCommitment,
  type CloudFinopsInput,
  type CloudGpuTier,
} from '../engines/v5/cloudFinopsTcoEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

function fmtUsd(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

export function CloudFinopsTcoTool({ lang }: { lang: Lang }) {
  const [input, setInput] = useState<CloudFinopsInput>({ ...CLOUD_FINOPS_PRESETS[0].input });
  const res = useMemo(() => calculateCloudFinopsTco(input), [input]);

  const maxTco = Math.max(...res.providers.map((p) => p.threeYearTcoUsd), 1);

  const summaryText = useMemo(
    () =>
      [
        `# 3-Year Cloud FinOps TCO (${input.vcpuCount} vCPU, ${input.gpuCount}x ${input.gpuTier}, ${input.egressTbPerMonth}TB Egress/mo)`,
        ...res.providers.map(
          (p) => `- ${p.name}: ${fmtUsd(p.totalMonthlyUsd)}/mo | 3-Yr TCO ${fmtUsd(p.threeYearTcoUsd)} (Egress ${p.egressSharePct}%, vs AWS ${p.savingsVsAwsPct}%)`,
        ),
      ].join('\n'),
    [input, res],
  );

  return (
    <div className="space-y-5">
      <ToolHeader
        code="25"
        accent="amber"
        title={t(lang, 'So Sánh Chi Phí 3 Năm (TCO): AWS vs GCP vs Azure vs Bare-Metal GPU/K8s', 'AWS vs GCP vs Azure vs Bare-Metal GPU/K8s 3-Year TCO Comparator')}
        subtitle={t(
          lang,
          'Mô phỏng chi phí hạ tầng 36 tháng bao gồm Compute, GPU (L40S/H100/B200), NVMe, băng thông Egress (thuế ẩn Cloud) và nhân sự vận hành Bare-Metal SRE.',
          '36-month infrastructure TCO modeling compute, GPU clusters (L40S/H100/B200), NVMe storage, cloud egress tax shock, commitment discounts, and bare-metal SRE FTE overhead.',
        )}
        actions={
          <CopyButton
            text={summaryText}
            label={t(lang, 'Chép Bảng TCO', 'Copy TCO Matrix')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CLOUD_FINOPS_PRESETS.map((p) => (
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
        <SegmentedTabs<CloudCommitment>
          value={input.commitment}
          onChange={(commitment) => setInput((prev) => ({ ...prev, commitment }))}
          options={[
            { value: 'ON_DEMAND', label: 'On-Demand' },
            { value: '1YR_RI', label: '1-Yr Commit' },
            { value: '3YR_SP', label: '3-Yr Savings' },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Nền Tảng Tối Ưu Nhất', 'Lowest 3-Yr TCO Winner')} value={res.cheapestProvider.name.split(' ')[0]} sub={`${fmtUsd(res.cheapestProvider.threeYearTcoUsd)} / 3 yrs`} tone="emerald" />
        <StatTile label={t(lang, 'Tiết Kiệm Tối Đa vs AWS', 'Max 3-Yr Savings vs AWS')} value={fmtUsd(res.maxThreeYearSavingsUsd)} sub={`${res.cheapestProvider.savingsVsAwsPct}% cheaper`} tone="amber" />
        <StatTile label="AWS 3-Yr Baseline" value={fmtUsd(res.awsBaselineThreeYearUsd)} sub={`${fmtUsd(res.awsBaselineThreeYearUsd / 36)} / mo`} tone="cyan" />
        <StatTile
          label={t(lang, 'Hoàn Vốn CapEx Bare-Metal', 'Owned Hardware Payback')}
          value={res.bareMetalPaybackMonths ? `${res.bareMetalPaybackMonths} mo` : 'N/A'}
          sub={t(lang, 'So với thuê AWS hàng tháng', 'CapEx break-even vs AWS')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Cấu Hình Cụm Hạ Tầng', 'Cluster Sizing Inputs')} className="lg:col-span-4">
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Total vCPUs</label>
                <input type="number" min={0} value={input.vcpuCount} onChange={(e) => setInput((p) => ({ ...p, vcpuCount: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Total RAM (GB)</label>
                <input type="number" min={0} value={input.ramGb} onChange={(e) => setInput((p) => ({ ...p, ramGb: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">GPU Tier</label>
                <select
                  value={input.gpuTier}
                  onChange={(e) => setInput((p) => ({ ...p, gpuTier: e.target.value as CloudGpuTier }))}
                  className="input-pro w-full rounded-lg px-2 py-1.5 font-mono-num"
                >
                  <option value="NONE">CPU Only</option>
                  <option value="L40S">NVIDIA L40S 48GB</option>
                  <option value="H100_80G">NVIDIA H100 80GB</option>
                  <option value="B200_192G">NVIDIA B200 192GB</option>
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">GPU Count</label>
                <input type="number" min={0} max={256} value={input.gpuCount} onChange={(e) => setInput((p) => ({ ...p, gpuCount: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">NVMe Storage (TB)</label>
                <input type="number" min={0} value={input.nvmeStorageTb} onChange={(e) => setInput((p) => ({ ...p, nvmeStorageTb: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Egress (TB/mo)</label>
                <input type="number" min={0} value={input.egressTbPerMonth} onChange={(e) => setInput((p) => ({ ...p, egressTbPerMonth: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Bare-Metal FTE</label>
                <input type="number" step="0.1" min={0} max={10} value={input.bareMetalOpsFte} onChange={(e) => setInput((p) => ({ ...p, bareMetalOpsFte: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">SRE Salary ($/mo)</label>
                <input type="number" min={0} value={input.opsMonthlySalaryUsd} onChange={(e) => setInput((p) => ({ ...p, opsMonthlySalaryUsd: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
            </div>
          </div>
        </Panel>

        <Panel title={t(lang, 'So Sánh Trực Quan TCO 36 Tháng & Bảng Chi Tiết', '36-Month TCO Visual Comparison & Breakdown')} className="lg:col-span-8">
          <div className="space-y-4">
            <div className="space-y-2.5">
              {res.providers.map((p) => {
                const pct = (p.threeYearTcoUsd / maxTco) * 100;
                const winner = p.id === res.cheapestProvider.id;
                return (
                  <div key={p.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono-num">
                      <span className={`font-semibold ${winner ? 'text-accent-emerald' : 'text-[var(--text-primary)]'}`}>
                        {p.name} {winner ? '[BEST]' : ''}
                      </span>
                      <span className="font-bold">{fmtUsd(p.threeYearTcoUsd)} ({fmtUsd(p.totalMonthlyUsd)}/mo)</span>
                    </div>
                    <div className="h-5 rounded-md bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className={`h-full rounded-md transition-all ${winner ? 'bg-emerald-500' : p.id === 'aws' ? 'bg-amber-500' : 'bg-cyan-500/80'}`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="overflow-x-auto pt-2 hairline-t">
              <table className="w-full text-xs font-mono-num border-collapse">
                <thead>
                  <tr className="hairline-b text-[var(--text-muted)] text-left">
                    <th className="py-2 pr-3">PROVIDER</th>
                    <th className="py-2 pr-3 text-right">CPU+GPU/MO</th>
                    <th className="py-2 pr-3 text-right">EGRESS/MO</th>
                    <th className="py-2 pr-3 text-right">OPS/K8S</th>
                    <th className="py-2 pr-3 text-right">3-YR TCO</th>
                    <th className="py-2 text-right">VS AWS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {res.providers.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 font-sans font-medium">{p.name}</td>
                      <td className="py-2 pr-3 text-right">{fmtUsd(p.computeMonthlyUsd + p.gpuMonthlyUsd)}</td>
                      <td className="py-2 pr-3 text-right text-accent-rose">{fmtUsd(p.egressMonthlyUsd)} ({p.egressSharePct}%)</td>
                      <td className="py-2 pr-3 text-right">{fmtUsd(p.k8sAndOpsMonthlyUsd)}</td>
                      <td className="py-2 pr-3 text-right font-bold">{fmtUsd(p.threeYearTcoUsd)}</td>
                      <td className={`py-2 text-right font-semibold ${p.savingsVsAwsPct > 0 ? 'text-accent-emerald' : 'text-[var(--text-muted)]'}`}>
                        {p.savingsVsAwsPct > 0 ? `-${p.savingsVsAwsPct}%` : `${p.savingsVsAwsPct}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
