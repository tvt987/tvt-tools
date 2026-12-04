import { useMemo, useState } from 'react';
import {
  SAAS_PRESETS,
  calculateSaasUnitEconomics,
  type SaasUnitEconInput,
} from '../engines/v5/saasUnitEconEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, StatTile, ToolHeader } from '../components/UiPrimitives';

function fmtUsd(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

export function SaasUnitEconTool({ lang }: { lang: Lang }) {
  const [input, setInput] = useState<SaasUnitEconInput>({ ...SAAS_PRESETS[0].input });
  const res = useMemo(() => calculateSaasUnitEconomics(input), [input]);

  const maxCum = Math.max(input.cacUsd * 1.2, ...res.cohortTrajectory.map((c) => c.cumulativeGrossProfitUsd), 1);

  const summaryMarkdown = useMemo(
    () =>
      [
        `# SaaS Unit Economics Snapshot`,
        `- LTV / CAC: ${res.ltvCacRatio}x (${res.ltvCacTier}) | LTV ${fmtUsd(res.ltvUsd)} vs CAC ${fmtUsd(input.cacUsd)}`,
        `- CAC Payback: ${res.cacPaybackMonths} months (${res.paybackTier})`,
        `- NRR: ${res.nrrAnnualPct}% | GRR: ${res.grrAnnualPct}%`,
        `- Rule of 40: ${res.ruleOf40Score}% (${res.ruleOf40Pass ? 'PASS' : 'BELOW 40%'})`,
        `- SaaS Magic Number: ${res.magicNumber} (${res.magicTier}) | Burn Multiple: ${res.burnMultiple}x`,
      ].join('\n'),
    [input.cacUsd, res],
  );

  const updateField = <K extends keyof SaasUnitEconInput>(key: K, val: number) => {
    setInput((prev) => ({ ...prev, [key]: Number.isFinite(val) ? val : 0 }));
  };

  return (
    <div className="space-y-5">
      <ToolHeader
        code="24"
        accent="amber"
        title={t(lang, 'Chỉ Số Đơn Vị SaaS: LTV/CAC, Payback, Rule-of-40, NRR & Magic Number', 'SaaS Unit Economics: LTV/CAC, Payback, Rule-of-40, NRR & Magic Number')}
        subtitle={t(
          lang,
          'Bộ công cụ thẩm định chuẩn quỹ đầu tư VC cho doanh nghiệp SaaS B2B/PLG: đo LTV/CAC, tháng hoàn vốn CAC, giữ chân ròng NRR/GRR, Quy tắc 40 và Hiệu suất Sales Magic Number.',
          'VC-grade B2B/PLG SaaS metrics modeler computing LTV/CAC, gross-margin CAC Payback months, NRR/GRR retention compounding, Rule of 40, Burn Multiple, and Magic Number.',
        )}
        actions={
          <CopyButton
            text={summaryMarkdown}
            label={t(lang, 'Chép Tóm Tắt Board Deck', 'Copy Board Summary')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {SAAS_PRESETS.map((p) => (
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
        <StatTile label="LTV / CAC" value={`${res.ltvCacRatio}x`} sub={`${fmtUsd(res.ltvUsd)} · ${res.ltvCacTier}`} tone={res.ltvCacRatio >= 3 ? 'emerald' : 'rose'} />
        <StatTile label="CAC Payback" value={`${res.cacPaybackMonths} mo`} sub={res.paybackTier} tone={res.cacPaybackMonths <= 12 ? 'emerald' : res.cacPaybackMonths <= 18 ? 'amber' : 'rose'} />
        <StatTile label="Annual NRR" value={`${res.nrrAnnualPct}%`} sub={`GRR ${res.grrAnnualPct}%`} tone={res.nrrAnnualPct >= 110 ? 'emerald' : res.nrrAnnualPct >= 95 ? 'amber' : 'rose'} />
        <StatTile label="Rule of 40" value={`${res.ruleOf40Score}%`} sub={`Growth ${res.arrGrowthPct}% + EBITDA ${input.ebitdaMarginPct}%`} tone={res.ruleOf40Pass ? 'emerald' : 'amber'} />
        <StatTile label="Magic Number" value={String(res.magicNumber)} sub={`Burn Mult ${res.burnMultiple}x`} tone={res.magicNumber >= 0.75 ? 'cyan' : 'rose'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Thông Số Vận Hành SaaS', 'SaaS Financial & Growth Inputs')} className="lg:col-span-5">
          <div className="grid grid-cols-2 gap-3 text-xs">
            {(
              [
                ['ARPA / Month ($)', 'arpaMonthlyUsd'],
                ['Gross Margin (%)', 'grossMarginPct'],
                ['Monthly Churn (%)', 'monthlyLogoChurnPct'],
                ['Monthly Expansion (%)', 'monthlyExpansionPct'],
                ['Blended CAC ($)', 'cacUsd'],
                ['EBITDA Margin (%)', 'ebitdaMarginPct'],
                ['Ending ARR ($)', 'endingArrUsd'],
                ['Prior Year ARR ($)', 'priorYearArrUsd'],
                ['Qtr Net New ARR ($)', 'quarterlyNetNewArrUsd'],
                ['Prior Qtr S&M ($)', 'priorQuarterSmSpendUsd'],
              ] as const
            ).map(([label, key]) => (
              <div key={key}>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">{label}</label>
                <input
                  type="number"
                  step="any"
                  value={input[key]}
                  onChange={(e) => updateField(key, Number(e.target.value))}
                  className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                />
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={t(lang, 'Đường Cong Hoàn Vốn CAC 24 Tháng (Cohort Gross Profit)', '24-Month Cohort Cumulative Gross Profit vs CAC Payback')} className="lg:col-span-7">
          <div className="space-y-4">
            <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
              <svg viewBox="0 0 600 200" className="w-full h-auto block" role="img" aria-label="CAC Payback Recovery Chart">
                {/* CAC threshold line */}
                {(() => {
                  const cacY = 175 - (input.cacUsd / maxCum) * 155;
                  return (
                    <g>
                      <line x1="36" y1={cacY} x2="585" y2={cacY} stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="5 4" />
                      <text x="582" y={Math.max(14, cacY - 5)} textAnchor="end" fontSize="10" fill="#f43f5e" fontFamily="JetBrains Mono, monospace">
                        CAC {fmtUsd(input.cacUsd)}
                      </text>
                    </g>
                  );
                })()}
                {res.cohortTrajectory.map((pt, i) => {
                  const barW = 16;
                  const x = 42 + i * 22.5;
                  const h = Math.max(2, (pt.cumulativeGrossProfitUsd / maxCum) * 155);
                  const y = 175 - h;
                  return (
                    <g key={pt.month}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="3"
                        fill={pt.cacRecovered ? '#10b981' : '#f59e0b'}
                        opacity="0.88"
                      />
                      {pt.month % 3 === 0 && (
                        <text x={x + barW / 2} y="192" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.65" fontFamily="JetBrains Mono, monospace">
                          M{pt.month}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">VC Benchmark: LTV/CAC</div>
                <div className="font-mono-num font-bold text-sm mt-0.5 text-[var(--text-primary)]">&gt;= 3.0x Target</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {t(lang, 'Hiện tại:', 'Actual:')} {res.ltvCacRatio}x ({res.effectiveLifetimeMonths} mo life)
                </div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">VC Benchmark: Payback</div>
                <div className="font-mono-num font-bold text-sm mt-0.5 text-[var(--text-primary)]">&lt;= 12 Months</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  GP/user: {fmtUsd(res.monthlyGrossProfitPerUserUsd)}/mo
                </div>
              </div>
              <div className="surface-elevated rounded-lg p-3">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">VC Benchmark: Magic #</div>
                <div className="font-mono-num font-bold text-sm mt-0.5 text-[var(--text-primary)]">&gt;= 0.75 Efficient</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Status: {res.magicTier}
                </div>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
