import { useMemo, useState } from 'react';
import {
  B2B_CONTRACT_PRESETS,
  calculateB2bContractRoi,
  type B2bContractInput,
  type ContractCurrency,
  type PaymentRailId,
  type VnTaxRegime2026,
} from '../engines/v7/b2bContractRoiEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

function fmtUsd(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

function fmtVnd(v: number): string {
  return `${Math.round(v).toLocaleString('vi-VN')} d`;
}

export function B2bContractRoiTool({ lang }: { lang: Lang }) {
  const [input, setInput] = useState<B2bContractInput>({ ...B2B_CONTRACT_PRESETS[0].input });
  const res = useMemo(() => calculateB2bContractRoi(input), [input]);

  const updateNum = <K extends keyof B2bContractInput>(key: K, val: number) => {
    setInput((prev) => ({ ...prev, [key]: Number.isFinite(val) ? val : 0 }));
  };

  const maxNetUsd = Math.max(100, ...res.models.map((m) => m.netTakeHomeUsd));
  const maxHourly = Math.max(10, ...res.models.map((m) => m.effectiveNetHourlyUsd));
  const bestNetModel = res.models.find((m) => m.id === res.bestNetTotalModel) ?? res.models[0];
  const bestHourlyModel = res.models.find((m) => m.id === res.bestHourlyYieldModel) ?? res.models[0];

  return (
    <div className="space-y-5">
      <ToolHeader
        code="35"
        accent="amber"
        title={t(lang, 'So Sánh Lợi Nhuận SOW: Hourly vs Fixed-Bid vs Retainer (VN 2026)', 'Enterprise Freelance / Agency SOW & Retainer Profitability Calculator')}
        subtitle={t(
          lang,
          'Đối chiếu trực diện 3 mô hình hợp đồng (Tính Giờ T&M, Khoán Gọn Fixed-Bid, Retainer Tháng), đo hiệu suất $/giờ thực nhận, rủi ro Scope Creep và thực nhận đa tiền tệ USD/EUR/VNĐ sau thuế VN 2026 & phí FX.',
          'Compare Hourly T&M vs Fixed-Bid SOW vs Milestone Retainer side-by-side: effective net hourly yield, scope-creep risk buffer, break-even hours, and USD/EUR/VND take-home after VN 2026 taxes & FX fees.',
        )}
        actions={
          <CopyButton
            text={res.markdownMemo}
            label={t(lang, 'Chép Bản Tóm Tắt SOW', 'Copy SOW Memo')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {B2B_CONTRACT_PRESETS.map((p) => (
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
        <StatTile
          label={t(lang, 'Mô Hình Thực Nhận Cao Nhất', 'Highest Net Take-Home')}
          value={fmtUsd(bestNetModel.netTakeHomeUsd)}
          sub={`${lang === 'vi' ? bestNetModel.labelVi : bestNetModel.labelEn} · ${fmtVnd(bestNetModel.netTakeHomeVnd)}`}
          tone="emerald"
        />
        <StatTile
          label={t(lang, 'Hiệu Suất $/Giờ Tốt Nhất', 'Best Effective Net/Hr')}
          value={`$${bestHourlyModel.effectiveNetHourlyUsd}/hr`}
          sub={`${lang === 'vi' ? bestHourlyModel.labelVi : bestHourlyModel.labelEn} (${bestHourlyModel.netMarginPct}% margin)`}
          tone="amber"
        />
        <StatTile
          label={t(lang, 'Giá Khoán Khuyến Nghị (+Buffer)', 'Buffered Fixed Quote')}
          value={`${res.recommendedFixedQuoteWithBuffer.toLocaleString('en-US')} ${input.currency}`}
          sub={`+${input.scopeCreepBufferPct}% risk + ${input.nonBillableAdminPct}% admin`}
          tone="cyan"
        />
        <StatTile
          label={t(lang, 'Điểm Hòa Vốn Scope Creep', 'Fixed-Bid Break-Even')}
          value={`${res.fixedScopeCreepBreakevenHours} hrs`}
          sub={`Sim creep: +${res.scopeCreepHoursAdded}h (${input.simulatedScopeCreepPct}%)`}
          tone={input.baseDeliveryHours + res.scopeCreepHoursAdded > res.fixedScopeCreepBreakevenHours ? 'rose' : 'emerald'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Thông Số Hợp Đồng, Thuế VN 2026 & FX', 'Contract Terms, Scope Creep, FX & VN 2026 Tax')} className="lg:col-span-5">
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-secondary)]">{t(lang, 'Tiền Tệ Hợp Đồng', 'Contract Currency')}</span>
              <SegmentedTabs<ContractCurrency>
                value={input.currency}
                onChange={(c) => setInput((p) => ({ ...p, currency: c }))}
                options={[
                  { value: 'USD', label: 'USD' },
                  { value: 'EUR', label: 'EUR' },
                  { value: 'VND', label: 'VND' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  {t(lang, 'Kênh Nhận Tiền & Phí FX', 'Payment Rail & FX Drag')}
                </label>
                <select
                  value={input.paymentRail}
                  onChange={(e) => setInput((p) => ({ ...p, paymentRail: e.target.value as PaymentRailId }))}
                  className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="wise">Wise (~0.65% + $4)</option>
                  <option value="deel">Deel (~1.15% + $10)</option>
                  <option value="swift">SWIFT Wire (~1.55% + $45)</option>
                  <option value="local-vnd">Local VN Bank (0%)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  {t(lang, 'Chế Độ Thuế VN 2026', 'VN 2026 Tax Regime')}
                </label>
                <select
                  value={input.taxRegime}
                  onChange={(e) => setInput((p) => ({ ...p, taxRegime: e.target.value as VnTaxRegime2026 }))}
                  className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="hkd-export-2pct">HKD Export SW (0% VAT + 2% PIT)</option>
                  <option value="hkd-domestic-7pct">HKD Domestic IT (5% VAT + 2% PIT)</option>
                  <option value="sme-llc-15pct">SME LLC (15% CIT + 5% Div)</option>
                  <option value="pit-2026-law109">Personal PIT Law 109/2025</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['Duration (Months)', 'projectDurationMonths'],
                  ['Base Effort (Hours)', 'baseDeliveryHours'],
                  ['Admin Overhead (%)', 'nonBillableAdminPct'],
                  [`Hourly Rate (${input.currency})`, 'hourlyRate'],
                  [`Fixed-Bid Quote (${input.currency})`, 'fixedBidQuote'],
                  ['Scope Creep Buffer (%)', 'scopeCreepBufferPct'],
                  ['Sim. Scope Creep (%)', 'simulatedScopeCreepPct'],
                  [`Retainer / Mo (${input.currency})`, 'retainerMonthlyFee'],
                  ['Retainer Hrs / Mo', 'retainerIncludedHoursPerMonth'],
                  [`Overage Rate (${input.currency})`, 'retainerOverageRate'],
                  [`Direct Costs (${input.currency})`, 'directDeliveryCost'],
                  ['USD -> VND FX', 'usdToVnd'],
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
          <Panel title={t(lang, 'Biểu Đồ Đối Chiếu Thực Nhận & Hiệu Suất Giờ Làm', 'Net Take-Home (USD) & Effective Net Hourly Yield Comparison')}>
            <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
              <svg viewBox="0 0 600 185" className="w-full h-auto block" role="img" aria-label="B2B Contract Profitability Comparison">
                {res.models.map((m, idx) => {
                  const y = 26 + idx * 52;
                  const totalW = Math.max(8, (m.netTakeHomeUsd / maxNetUsd) * 240);
                  const hrW = Math.max(8, (m.effectiveNetHourlyUsd / maxHourly) * 140);
                  const barColor = m.id === 'hourly' ? '#06b6d4' : m.id === 'fixed' ? '#f59e0b' : '#10b981';
                  return (
                    <g key={m.id}>
                      <text x="10" y={y + 13} fontSize="11" fontWeight="700" fill="currentColor" fontFamily="Inter, sans-serif">
                        {lang === 'vi' ? m.labelVi : m.labelEn}
                      </text>
                      <rect x="165" y={y} width={totalW} height="18" rx="4" fill={barColor} opacity="0.88" />
                      <text x={172 + totalW} y={y + 13} fontSize="10.5" fontWeight="700" fill="currentColor" fontFamily="JetBrains Mono, monospace">
                        {fmtUsd(m.netTakeHomeUsd)}
                      </text>

                      <rect x="165" y={y + 22} width={hrW} height="10" rx="3" fill={barColor} opacity="0.45" />
                      <text x={172 + hrW} y={y + 31} fontSize="9.5" fill="currentColor" opacity="0.8" fontFamily="JetBrains Mono, monospace">
                        ${m.effectiveNetHourlyUsd}/hr net ({m.totalHoursWorked}h)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono-num text-[11px]">
                <thead>
                  <tr className="hairline-b text-[10px] uppercase text-[var(--text-muted)]">
                    <th className="py-2 pr-2">{t(lang, 'Mô Hình', 'Model')}</th>
                    <th className="py-2 px-2 text-right">Gross USD</th>
                    <th className="py-2 px-2 text-right">Net USD</th>
                    <th className="py-2 px-2 text-right">Net EUR</th>
                    <th className="py-2 px-2 text-right">Net VND</th>
                    <th className="py-2 pl-2 text-right">Net / Hr</th>
                  </tr>
                </thead>
                <tbody>
                  {res.models.map((m) => (
                    <tr key={m.id} className="hairline-b">
                      <td className="py-2 pr-2 font-semibold text-[var(--text-primary)]">{lang === 'vi' ? m.labelVi : m.labelEn}</td>
                      <td className="py-2 px-2 text-right text-[var(--text-secondary)]">{fmtUsd(m.grossUsd)}</td>
                      <td className="py-2 px-2 text-right font-bold text-accent-emerald">{fmtUsd(m.netTakeHomeUsd)}</td>
                      <td className="py-2 px-2 text-right text-[var(--text-secondary)]">EUR {m.netTakeHomeEur.toLocaleString('en-US')}</td>
                      <td className="py-2 px-2 text-right text-accent-amber">{fmtVnd(m.netTakeHomeVnd)}</td>
                      <td className="py-2 pl-2 text-right font-bold text-accent-cyan">${m.effectiveNetHourlyUsd}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title={t(lang, 'Lịch Thanh Toán Đề Xuất Fixed-Bid (30 / 40 / 30)', 'Recommended Fixed-Bid Milestone Split (30 / 40 / 30)')}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {res.fixedMilestones.map((ms) => (
                <div key={ms.labelEn} className="surface-elevated rounded-lg p-3">
                  <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {lang === 'vi' ? ms.labelVi : ms.labelEn}
                  </div>
                  <div className="font-mono-num text-base font-bold text-accent-amber mt-1">
                    {ms.amountContract.toLocaleString('en-US')} {input.currency}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--text-muted)] mt-0.5">
                    {fmtVnd(ms.amountVnd)}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
