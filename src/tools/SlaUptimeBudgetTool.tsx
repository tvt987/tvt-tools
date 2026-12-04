import { useMemo, useState } from 'react';
import {
  DEFAULT_COMPOSITE_DEPS,
  SLA_TIERS,
  calculateSlaUptimeBudget,
  type CompositeDependency,
} from '../engines/v5/slaUptimeBudgetEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, StatTile, ToolHeader } from '../components/UiPrimitives';

export function SlaUptimeBudgetTool({ lang }: { lang: Lang }) {
  const [slaPct, setSlaPct] = useState(99.95);
  const [monthlyReqs, setMonthlyReqs] = useState(50_000_000);
  const [incidentMinutes, setIncidentMinutes] = useState(6);
  const [serviceName, setServiceName] = useState('checkout-api');
  const [deps, setDeps] = useState<CompositeDependency[]>([...DEFAULT_COMPOSITE_DEPS]);

  const res = useMemo(
    () => calculateSlaUptimeBudget(slaPct, monthlyReqs, incidentMinutes, deps, serviceName),
    [slaPct, monthlyReqs, incidentMinutes, deps, serviceName],
  );

  const monthWin = res.windows.find((w) => w.period === 'month')!;
  const yearWin = res.windows.find((w) => w.period === 'year')!;

  return (
    <div className="space-y-5">
      <ToolHeader
        code="26"
        accent="amber"
        title={t(lang, 'SRE SLA Uptime (99.9%–99.999%) & Cảnh Báo Error Budget Burn-Rate', 'SRE SLA Uptime & Multi-Window Error Budget Burn-Rate Calculator')}
        subtitle={t(
          lang,
          'Tính thời gian downtime cho phép theo Ngày/Tháng/Năm, mô phỏng độ sẵn sàng tổ hợp nối tiếp/song song (Composite SLA) và sinh Prometheus Multi-Window Burn-Rate Alert YAML chuẩn Google SRE.',
          'Computes allowed downtime across Day/Month/Year, models serial vs active-active composite SLA dependencies, tracks monthly error budget remaining, and outputs Google SRE Prometheus burn-rate rules.',
        )}
        actions={
          <CopyButton
            text={res.prometheusAlertYaml}
            label={t(lang, 'Chép Prometheus Alert YAML', 'Copy Prometheus YAML')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {SLA_TIERS.map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => setSlaPct(tier)}
            className={`px-3 py-1.5 rounded-lg font-mono-num text-xs font-semibold border cursor-pointer ${
              slaPct === tier
                ? 'border-amber-600/50 bg-[var(--accent-amber-soft)] text-accent-amber'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            {tier}%
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Ngân Sách Tháng (30d)', '30-Day Error Budget')} value={monthWin.formattedDowntime} sub={`${res.errorBudgetPct}% error budget`} tone="amber" />
        <StatTile label={t(lang, 'Ngân Sách Cả Năm', 'Annual Downtime Cap')} value={yearWin.formattedDowntime} sub={`${monthWin.allowedFailedRequests.toLocaleString('en-US')} failed req/mo`} tone="cyan" />
        <StatTile
          label={t(lang, 'Ngân Sách Còn Lại', 'Remaining Budget')}
          value={`${res.remainingBudgetPct}%`}
          sub={`${res.incidentMinutesUsed}m / ${res.monthlyBudgetMinutes}m used`}
          tone={res.budgetExhausted ? 'rose' : res.remainingBudgetPct < 30 ? 'amber' : 'emerald'}
        />
        <StatTile
          label={t(lang, 'SLA Tổ Hợp Hệ Thống', 'Composite System SLA')}
          value={`${res.compositeSlaPct}%`}
          sub={`${res.compositeMonthlyDowntimeFormatted} / 30d`}
          tone={res.compositeSlaPct >= slaPct ? 'emerald' : 'rose'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Mục Tiêu SLA & Cửa Sổ Downtime', 'SLA Target & Allowed Downtime Matrix')} className="lg:col-span-6">
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">SLA Target (%)</label>
                <input type="number" step="0.001" min={90} max={99.9999} value={slaPct} onChange={(e) => setSlaPct(Number(e.target.value) || 99.9)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Monthly Requests</label>
                <input type="number" min={1000} step={1000000} value={monthlyReqs} onChange={(e) => setMonthlyReqs(Number(e.target.value) || 0)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">Incident Used (min)</label>
                <input type="number" min={0} step={0.5} value={incidentMinutes} onChange={(e) => setIncidentMinutes(Number(e.target.value) || 0)} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
            </div>

            {/* Budget Burn Bar */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono-num text-[11px]">
                <span className="text-[var(--text-secondary)]">{t(lang, 'Mức tiêu thụ Error Budget 30 ngày', '30-Day Error Budget Remaining')}</span>
                <span className={res.budgetExhausted ? 'text-accent-rose font-bold' : 'text-accent-emerald font-bold'}>
                  {res.remainingBudgetPct}%
                </span>
              </div>
              <div className="h-3.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className={`h-full transition-all ${res.budgetExhausted ? 'bg-rose-500' : res.remainingBudgetPct < 30 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.max(2, res.remainingBudgetPct)}%` }}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono-num border-collapse">
                <thead>
                  <tr className="hairline-b text-[var(--text-muted)] text-left">
                    <th className="py-2 pr-2">WINDOW</th>
                    <th className="py-2 pr-2 text-right">ALLOWED DOWNTIME</th>
                    <th className="py-2 text-right">ALLOWED 5XX REQS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {res.windows.map((w) => (
                    <tr key={w.period}>
                      <td className="py-2 pr-2 font-sans">{lang === 'vi' ? w.labelVi : w.labelEn}</td>
                      <td className="py-2 pr-2 text-right font-bold text-accent-amber">{w.formattedDowntime}</td>
                      <td className="py-2 text-right text-[var(--text-secondary)]">{w.allowedFailedRequests.toLocaleString('en-US')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>

        <div className="lg:col-span-6 space-y-4">
          <Panel title={t(lang, 'Cảnh Báo Multi-Window Burn-Rate (Google SRE)', 'Google SRE Multi-Window Burn-Rate Alerts')}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono-num border-collapse">
                <thead>
                  <tr className="hairline-b text-[var(--text-muted)] text-left">
                    <th className="py-2 pr-2">SEVERITY</th>
                    <th className="py-2 pr-2 text-right">BURN</th>
                    <th className="py-2 pr-2 text-right">WINDOWS</th>
                    <th className="py-2 pr-2 text-right">ERR RATE</th>
                    <th className="py-2 text-right">EXHAUSTS IN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {res.burnRateTiers.map((tier) => (
                    <tr key={tier.id}>
                      <td className={`py-2 pr-2 font-bold ${tier.severity === 'PAGE_CRITICAL' ? 'text-accent-rose' : tier.severity === 'PAGE_URGENT' ? 'text-accent-amber' : 'text-accent-cyan'}`}>
                        {tier.severity}
                      </td>
                      <td className="py-2 pr-2 text-right">{tier.burnRate}x</td>
                      <td className="py-2 pr-2 text-right">{tier.longWindow} / {tier.shortWindow}</td>
                      <td className="py-2 pr-2 text-right">&gt;{tier.triggerErrorRatePct}%</td>
                      <td className="py-2 text-right">{tier.exhaustionHours}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title={t(lang, 'Phụ Thuộc Tổ Hợp (Serial vs Parallel Active-Active)', 'Composite Dependency Availability')}>
            <div className="space-y-2 text-xs">
              {deps.map((d, idx) => (
                <div key={d.id} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-5 truncate font-medium">{d.name}</span>
                  <input
                    type="number"
                    step="0.01"
                    min={90}
                    max={99.999}
                    value={d.slaPct}
                    onChange={(e) =>
                      setDeps((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, slaPct: Number(e.target.value) || 99.9 } : item)),
                      )
                    }
                    className="input-pro col-span-4 rounded px-2 py-1 font-mono-num text-right"
                  />
                  <select
                    value={d.redundantReplicas}
                    onChange={(e) =>
                      setDeps((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, redundantReplicas: Number(e.target.value) } : item)),
                      )
                    }
                    className="input-pro col-span-3 rounded px-1.5 py-1 font-mono-num"
                  >
                    <option value={1}>1x SPOF</option>
                    <option value={2}>2x HA</option>
                    <option value={3}>3x HA</option>
                  </select>
                </div>
              ))}
              <div className="pt-2 hairline-t flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  className="input-pro w-40 rounded px-2 py-1 font-mono-num text-[11px]"
                  aria-label="Prometheus service name"
                />
                <span className="font-mono-num text-[11px] text-[var(--text-muted)]">Prometheus Rule Ready</span>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
