import { useMemo, useState } from 'react';
import {
  ESOP_PRESETS,
  calculateEsopModel,
  type EquityTaxRegime,
  type EsopInput,
} from '../engines/v5/equityEsopEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, StatTile, ToolHeader } from '../components/UiPrimitives';

function fmtUsd(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

export function EquityEsopModelTool({ lang }: { lang: Lang }) {
  const [input, setInput] = useState<EsopInput>({ ...ESOP_PRESETS[0].input });
  const res = useMemo(() => calculateEsopModel(input), [input]);

  const exit3x = res.exitScenarios.find((s) => s.multiple === 3);
  const exit10x = res.exitScenarios.find((s) => s.multiple === 10);

  const summaryText = useMemo(
    () =>
      [
        `# ESOP Vesting & Exit Model (${input.totalOptions.toLocaleString('en-US')} options @ $${input.strikePriceUsd} strike)`,
        `- Ownership: ${res.initialOwnershipPct}% initial -> ${res.finalDilutedOwnershipPct}% post-dilution (-${res.totalDilutionPct}%)`,
        ...res.exitScenarios.map(
          (s) => `- ${s.multiple}x Exit: Net Take-Home ${fmtUsd(s.netTakeHomeUsd)} (Tax ${fmtUsd(s.estimatedTaxUsd)}, Annualized ${fmtUsd(s.annualized4YrUsd)}/yr)`,
        ),
      ].join('\n'),
    [input.totalOptions, input.strikePriceUsd, res],
  );

  const maxVested = Math.max(input.totalOptions, 1);

  return (
    <div className="space-y-5">
      <ToolHeader
        code="29"
        accent="amber"
        title={t(lang, 'Mô Phỏng ESOP 48 Tháng, Thác Pha Loãng & Thuế Exit 3x–10x', 'Startup ESOP 48-Month Vesting, Dilution Waterfall & 3x–10x Exit Tax Estimator')}
        subtitle={t(
          lang,
          'Tính lịch mở khóa cổ phiếu ESOP chuẩn 4 năm / cliff 12 tháng, pha loãng qua các vòng gọi vốn Series A/B/C và ước tính tiền mặt thực nhận sau thuế ở kịch bản Exit 1x đến 10x.',
          'Models standard 48-month / 12-month cliff ESOP vesting schedules, multi-round Series A/B/C dilution waterfalls, strike exercise costs, and post-tax net cash across 1x–10x exit multiples.',
        )}
        actions={
          <CopyButton
            text={summaryText}
            label={t(lang, 'Chép Kịch Bản ESOP', 'Copy ESOP Model')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {ESOP_PRESETS.map((p) => (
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Tỷ Lệ Sở Hữu Sau Pha Loãng', 'Diluted Ownership')} value={`${res.finalDilutedOwnershipPct}%`} sub={`${res.initialOwnershipPct}% initial (-${res.totalDilutionPct}%)`} tone="cyan" />
        <StatTile label={t(lang, 'Chi Phí Thực Hiện Quyền Mua', 'Total Exercise Cost')} value={fmtUsd(res.exerciseCostTotalUsd)} sub={`${input.totalOptions.toLocaleString('en-US')} × $${input.strikePriceUsd}`} tone="amber" />
        <StatTile label={t(lang, 'Thực Nhận Tại Exit 3x', '3x Exit Net Cash')} value={fmtUsd(exit3x?.netTakeHomeUsd ?? 0)} sub={`${fmtUsd(exit3x?.annualized4YrUsd ?? 0)} / yr (4yr)`} tone="emerald" />
        <StatTile label={t(lang, 'Thực Nhận Tại Exit 10x', '10x Exit Net Cash')} value={fmtUsd(exit10x?.netTakeHomeUsd ?? 0)} sub={`Tax: ${fmtUsd(exit10x?.estimatedTaxUsd ?? 0)}`} tone="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Tham Số Gói ESOP & Vòng Gọi Vốn', 'Grant Terms & Dilution Rounds')} className="lg:col-span-5">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Options Granted</label>
              <input type="number" step={1000} min={0} value={input.totalOptions} onChange={(e) => setInput((p) => ({ ...p, totalOptions: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Total Shares</label>
              <input type="number" step={500000} min={1} value={input.companyTotalShares} onChange={(e) => setInput((p) => ({ ...p, companyTotalShares: Math.max(1, Number(e.target.value) || 1) }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Strike Price ($)</label>
              <input type="number" step={0.1} min={0} value={input.strikePriceUsd} onChange={(e) => setInput((p) => ({ ...p, strikePriceUsd: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Current 409A / Pref ($)</label>
              <input type="number" step={0.25} min={0.01} value={input.currentSharePriceUsd} onChange={(e) => setInput((p) => ({ ...p, currentSharePriceUsd: Number(e.target.value) || 0.01 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Series A Dilution (%)</label>
              <input type="number" min={0} max={70} value={input.seriesADilutionPct} onChange={(e) => setInput((p) => ({ ...p, seriesADilutionPct: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Series B Dilution (%)</label>
              <input type="number" min={0} max={70} value={input.seriesBDilutionPct} onChange={(e) => setInput((p) => ({ ...p, seriesBDilutionPct: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Series C Dilution (%)</label>
              <input type="number" min={0} max={70} value={input.seriesCDilutionPct} onChange={(e) => setInput((p) => ({ ...p, seriesCDilutionPct: Number(e.target.value) || 0 }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Cliff / Vesting (mo)</label>
              <div className="flex gap-1.5">
                <input type="number" min={0} max={24} value={input.cliffMonths} onChange={(e) => setInput((p) => ({ ...p, cliffMonths: Number(e.target.value) || 0 }))} className="input-pro w-1/2 rounded-lg px-2 py-1.5 font-mono-num" />
                <input type="number" min={12} max={60} value={input.vestingMonths} onChange={(e) => setInput((p) => ({ ...p, vestingMonths: Number(e.target.value) || 48 }))} className="input-pro w-1/2 rounded-lg px-2 py-1.5 font-mono-num" />
              </div>
            </div>
            <div className="col-span-2">
              <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Chế Độ Thuế Chuyển Nhượng / Exit', 'Exit Tax Regime')}</label>
              <select
                value={input.taxRegime}
                onChange={(e) => setInput((p) => ({ ...p, taxRegime: e.target.value as EquityTaxRegime }))}
                className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num"
              >
                <option value="VN_SECURITIES_0_1_PCT">Vietnam Listed Securities Transfer (0.1% gross)</option>
                <option value="VN_CAPITAL_GAIN_20_PCT">Vietnam Private Equity Gain (20% gain)</option>
                <option value="US_LTCG_20_PCT">US Federal Long-Term Capital Gain (20%)</option>
                <option value="US_ORDINARY_35_PCT">US NSO Ordinary Income / Short-Term (35%)</option>
              </select>
            </div>
          </div>
        </Panel>

        <div className="lg:col-span-7 space-y-4">
          <Panel title={t(lang, 'Đồ Thị Vesting 48 Tháng (Cliff 12 Tháng)', '48-Month Vesting Curve & Cliff Unlock')}>
            <svg viewBox="0 0 580 155" className="w-full h-auto block" role="img" aria-label="ESOP 48-Month Vesting Curve">
              {res.vestingSchedule.map((m, idx) => {
                const bw = 38;
                const gap = (540 - res.vestingSchedule.length * bw) / Math.max(1, res.vestingSchedule.length - 1);
                const x = 20 + idx * (bw + Math.max(4, gap));
                const h = Math.max(2, (m.vestedShares / maxVested) * 110);
                const y = 130 - h;
                return (
                  <g key={m.month}>
                    <rect x={x} y={y} width={bw} height={h} rx="4" fill={m.month === input.cliffMonths ? '#f59e0b' : '#10b981'} opacity="0.88" />
                    <text x={x + bw / 2} y="146" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.7" fontFamily="JetBrains Mono, monospace">
                      M{m.month}
                    </text>
                    <text x={x + bw / 2} y={Math.max(12, y - 4)} textAnchor="middle" fontSize="9" fill="currentColor" fontFamily="JetBrains Mono, monospace">
                      {m.vestedPct}%
                    </text>
                  </g>
                );
              })}
            </svg>
          </Panel>

          <Panel title={t(lang, 'Ma Trận Kịch Bản Exit 1x – 10x (Sau Pha Loãng & Thuế)', '1x–10x Diluted Exit & Post-Tax Payout Matrix')}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono-num border-collapse">
                <thead>
                  <tr className="hairline-b text-[var(--text-muted)] text-left">
                    <th className="py-2 pr-2">EXIT</th>
                    <th className="py-2 pr-2 text-right">DILUTED $/SH</th>
                    <th className="py-2 pr-2 text-right">GROSS</th>
                    <th className="py-2 pr-2 text-right">TAX</th>
                    <th className="py-2 pr-2 text-right">NET CASH</th>
                    <th className="py-2 text-right">ANNUAL (4Y)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {res.exitScenarios.map((s) => (
                    <tr key={s.multiple}>
                      <td className="py-2 pr-2 font-bold text-accent-amber">{s.multiple}x</td>
                      <td className="py-2 pr-2 text-right">${s.dilutedSharePriceUsd.toFixed(2)}</td>
                      <td className="py-2 pr-2 text-right">{fmtUsd(s.grossProceedsUsd)}</td>
                      <td className="py-2 pr-2 text-right text-accent-rose">{fmtUsd(s.estimatedTaxUsd)}</td>
                      <td className={`py-2 pr-2 text-right font-bold ${s.isUnderwater ? 'text-accent-rose' : 'text-accent-emerald'}`}>
                        {s.isUnderwater ? 'UNDERWATER' : fmtUsd(s.netTakeHomeUsd)}
                      </td>
                      <td className="py-2 text-right text-[var(--text-secondary)]">{fmtUsd(s.annualized4YrUsd)}/yr</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
