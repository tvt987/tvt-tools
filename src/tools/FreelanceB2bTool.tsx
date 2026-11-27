import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_EUR_VND,
  DEFAULT_USD_VND,
  FREELANCE_B2B_PRESETS,
  PAYOUT_RAILS,
  VN_TAX_PROFILES,
  buildB2bRateCardMarkdown,
  calculateFreelanceB2b,
  type BillingCurrency,
  type FreelanceB2bInput,
  type FreelanceB2bResult,
  type PayoutRailId,
  type VnTaxProfileId,
} from '../engines/freelanceB2bEngine';
import { resolveFreelancePresetAlias } from '../engines/urlPresetState';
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

function fmtUsd(n: number, decimals = 0): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(n))}`;
}

function fmtNative(n: number, currency: BillingCurrency, decimals = 0): string {
  const sym = currency === 'EUR' ? '€' : '$';
  const sign = n < 0 ? '-' : '';
  return `${sign}${sym}${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(n))}`;
}

function fmtVnd(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} ₫`;
}

function fmtCompactVnd(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)} tỷ ₫`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)} tr ₫`;
  return fmtVnd(n);
}

type SegmentKey = 'net' | 'tax' | 'fx' | 'overhead';

function RevenueBreakdownSvg({
  result,
  lang,
}: {
  result: FreelanceB2bResult;
  lang: Lang;
}) {
  const [hovered, setHovered] = useState<SegmentKey | null>(null);
  const { netPct, taxPct, fxFeePct, overheadPct } = result.breakdownShares;

  const segments: {
    key: SegmentKey;
    label: string;
    pct: number;
    usd: number;
    vnd: number;
    color: string;
    dotClass: string;
  }[] = [
    {
      key: 'net',
      label: t(lang, 'Thực nhận Ròng (Net)', 'Net Take-Home'),
      pct: netPct,
      usd: result.netAnnualUsd,
      vnd: result.netAnnualVnd,
      color: '#10b981',
      dotClass: 'bg-emerald-500',
    },
    {
      key: 'tax',
      label: t(lang, 'Thuế tại Việt Nam', 'VN Tax'),
      pct: taxPct,
      usd: result.taxAnnualUsd,
      vnd: result.taxAnnualVnd,
      color: '#f59e0b',
      dotClass: 'bg-amber-500',
    },
    {
      key: 'fx',
      label: t(lang, 'Phí chuyển & Chênh FX', 'FX & Rail Fees'),
      pct: fxFeePct,
      usd: result.payoutFeeAnnualUsd,
      vnd: result.payoutFeeAnnualVnd,
      color: '#f43f5e',
      dotClass: 'bg-rose-500',
    },
    {
      key: 'overhead',
      label: t(lang, 'Chi phí vận hành (Cloud/SaaS)', 'Operating Overhead'),
      pct: overheadPct,
      usd: result.overheadAnnualUsd,
      vnd: result.overheadAnnualVnd,
      color: '#06b6d4',
      dotClass: 'bg-cyan-500',
    },
  ];

  const barW = 680;
  const barH = 44;
  let cursor = 0;

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
        <svg
          viewBox={`0 0 ${barW} ${barH + 22}`}
          className="w-full h-auto block"
          role="img"
          aria-label="Annual Revenue Breakdown Stacked Bar"
        >
          <rect
            x="0"
            y="0"
            width={barW}
            height={barH}
            rx="8"
            fill="currentColor"
            opacity="0.08"
          />
          <clipPath id="b2b-stacked-clip">
            <rect x="0" y="0" width={barW} height={barH} rx="8" />
          </clipPath>
          <g clipPath="url(#b2b-stacked-clip)">
            {segments.map((seg) => {
              const segW = (Math.max(0, seg.pct) / 100) * barW;
              const x = cursor;
              cursor += segW;
              const dimmed = hovered !== null && hovered !== seg.key;
              return (
                <g
                  key={seg.key}
                  onMouseEnter={() => setHovered(seg.key)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer transition-opacity"
                  opacity={dimmed ? 0.35 : 1}
                >
                  <rect x={x} y="0" width={Math.max(0, segW)} height={barH} fill={seg.color} />
                  {segW >= 54 && (
                    <text
                      x={x + segW / 2}
                      y={barH / 2 + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#090b10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {seg.pct.toFixed(1)}%
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {[0, 25, 50, 75, 100].map((tick) => (
            <text
              key={tick}
              x={tick === 0 ? 2 : tick === 100 ? barW - 2 : (tick / 100) * barW}
              y={barH + 16}
              textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'}
              fontSize="10"
              fill="currentColor"
              opacity="0.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {tick}%
            </text>
          ))}
        </svg>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {segments.map((seg) => {
          const active = hovered === seg.key;
          return (
            <div
              key={seg.key}
              onMouseEnter={() => setHovered(seg.key)}
              onMouseLeave={() => setHovered(null)}
              className={`rounded-lg border px-3 py-2.5 transition-colors cursor-default ${
                active
                  ? 'border-amber-500/50 bg-[var(--bg-elevated)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${seg.dotClass}`} />
                  <span className="truncate">{seg.label}</span>
                </span>
                <span className="font-mono-num font-bold text-[var(--text-primary)]">
                  {seg.pct.toFixed(1)}%
                </span>
              </div>
              <div className="font-mono-num text-sm font-bold text-[var(--text-primary)] mt-1">
                {fmtUsd(seg.usd, 0)}
                <span className="text-[11px] font-normal text-[var(--text-muted)]"> /yr</span>
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {fmtCompactVnd(seg.vnd)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FreelanceB2bTool({
  lang,
  routeParams,
  onUpdateRouteParams,
}: {
  lang: Lang;
  routeParams?: Record<string, string>;
  onUpdateRouteParams?: (params: Record<string, string | undefined | null>) => void;
}) {
  const initialPresetId =
    resolveFreelancePresetAlias(routeParams?.preset) ?? FREELANCE_B2B_PRESETS[0].id;
  const initialPreset =
    FREELANCE_B2B_PRESETS.find((p) => p.id === initialPresetId) ?? FREELANCE_B2B_PRESETS[0];

  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [roleTitle, setRoleTitle] = useState<string>(initialPreset.roleTitleEn);
  const [input, setInput] = useState<FreelanceB2bInput>({ ...initialPreset.input });

  useEffect(() => {
    const resolvedId = resolveFreelancePresetAlias(routeParams?.preset);
    if (resolvedId && resolvedId !== activePresetId) {
      const found = FREELANCE_B2B_PRESETS.find((p) => p.id === resolvedId);
      if (found) {
        setActivePresetId(found.id);
        setRoleTitle(found.roleTitleEn);
        setInput({ ...found.input });
      }
    }
  }, [routeParams?.preset]);

  const result = useMemo(() => calculateFreelanceB2b(input), [input]);
  const rateCardMd = useMemo(
    () => buildB2bRateCardMarkdown(input, result, 'Truong Van Tinh (TVT Studio)', roleTitle),
    [input, result, roleTitle],
  );

  const updateField = <K extends keyof FreelanceB2bInput>(key: K, value: FreelanceB2bInput[K]) => {
    setActivePresetId('');
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (presetId: string) => {
    const found = FREELANCE_B2B_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setRoleTitle(found.roleTitleEn);
    setInput({ ...found.input });
    onUpdateRouteParams?.({ preset: found.id });
  };

  const handleDownloadRateCard = () => {
    downloadTextFile('tvt-b2b-rate-card.md', `\uFEFF${rateCardMd}`, 'text/markdown;charset=utf-8');
  };

  return (
    <div>
      <ToolHeader
        code="06"
        accent="amber"
        title={t(
          lang,
          'Tính Rate Freelance B2B, Phí FX/Deel & Lợi Nhuận Ròng',
          'Remote B2B Contractor Rate, FX/Deel Fee & Net Margin Calculator',
        )}
        subtitle={t(
          lang,
          'Tính thu nhập ròng USD/EUR → VNĐ sau phí Deel, Wise, Payoneer, SWIFT và 3 chế độ thuế VN (HKD 7%, LLC 20%, Luật 109/2025), kèm trình dựng Báo giá Sprint 30/40/30.',
          'Model exact remote B2B take-home margin across Deel, Wise, Payoneer & SWIFT rails, Vietnam tax regimes, stacked SVG revenue breakdown, and 30/40/30 milestone quotes.',
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {FREELANCE_B2B_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-mono-num font-medium transition-colors cursor-pointer ${
                  activePresetId === preset.id
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {lang === 'vi' ? preset.labelVi : preset.labelEn}
              </button>
            ))}
            <CopyButton
              text={rateCardMd}
              label={t(lang, 'Chép Rate Card (EN)', 'Copy EN Rate Card')}
              copiedLabel={t(lang, 'Đã chép', 'Copied')}
              className="border-amber-500/40 bg-amber-500/15 text-amber-500"
            />
          </div>
        }
      />

      {/* Top 4 KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatTile
          label={t(lang, 'Thực nhận / Tháng (Net)', 'Net Monthly Take-Home')}
          value={fmtUsd(result.netMonthlyUsd, 0)}
          sub={fmtCompactVnd(result.netMonthlyVnd)}
          tone="emerald"
        />
        <StatTile
          label={t(lang, 'Thực nhận / Năm (Net)', 'Net Annual Take-Home')}
          value={fmtUsd(result.netAnnualUsd, 0)}
          sub={fmtCompactVnd(result.netAnnualVnd)}
          tone="amber"
        />
        <StatTile
          label={t(lang, 'Rate Giờ Thực Nhận', 'Effective Hourly Net')}
          value={`${fmtUsd(result.effectiveHourlyNetUsd, 2)}/hr`}
          sub={`${result.netMarginPct.toFixed(1)}% ${t(lang, 'biên ròng', 'net margin')}`}
          tone="cyan"
        />
        <StatTile
          label={t(lang, 'Tổng Phí FX + Thuế / Năm', 'Annual FX + Tax Drag')}
          value={fmtUsd(result.payoutFeeAnnualUsd + result.taxAnnualUsd, 0)}
          sub={`FX ${result.payoutFeePct.toFixed(2)}% · Tax ${result.effectiveTaxPct.toFixed(1)}%`}
          tone="rose"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Control Column */}
        <div className="lg:col-span-4 space-y-4">
          <Panel title={t(lang, 'Thông Số Hợp Đồng B2B', 'Contract & Billing Parameters')}>
            <div className="space-y-3.5">
              {/* Currency & Hourly Rate */}
              <div className="flex items-end gap-2.5">
                <div className="flex-1 min-w-0">
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Đơn giá giờ (Hourly Rate)', 'Hourly Billing Rate')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    step={5}
                    aria-label="Hourly Billing Rate"
                    value={input.hourlyRate}
                    onChange={(e) => updateField('hourlyRate', Math.max(0, Number(e.target.value) || 0))}
                    className="input-pro w-full rounded-lg px-3 py-2 text-sm font-mono-num font-bold"
                  />
                </div>
                <div className="shrink-0">
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Tiền tệ', 'Currency')}
                  </label>
                  <SegmentedTabs<BillingCurrency>
                    value={input.currency}
                    onChange={(val) => updateField('currency', val)}
                    options={[
                      { value: 'USD', label: 'USD $' },
                      { value: 'EUR', label: 'EUR €' },
                    ]}
                  />
                </div>
              </div>

              {/* Hours / Week Slider */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--text-secondary)]">
                    {t(lang, 'Giờ billable / tuần', 'Billable Hours / Week')}
                  </span>
                  <span className="font-mono-num font-bold text-amber-500">
                    {input.billableHoursPerWeek} hrs/wk
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={50}
                  step={1}
                  aria-label="Billable Hours Per Week"
                  value={input.billableHoursPerWeek}
                  onChange={(e) => updateField('billableHoursPerWeek', Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              {/* Weeks / Year Slider */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--text-secondary)]">
                    {t(lang, 'Số tuần làm việc / năm', 'Billable Weeks / Year')}
                  </span>
                  <span className="font-mono-num font-bold text-amber-500">
                    {input.billableWeeksPerYear} wks ({result.billableHoursPerYear}h/yr)
                  </span>
                </div>
                <input
                  type="range"
                  min={36}
                  max={52}
                  step={1}
                  aria-label="Billable Weeks Per Year"
                  value={input.billableWeeksPerYear}
                  onChange={(e) => updateField('billableWeeksPerYear', Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              {/* Payout Rail */}
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  {t(lang, 'Kênh nhận tiền quốc tế', 'International Payout Rail')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYOUT_RAILS.map((rail) => {
                    const active = input.payoutRail === rail.id;
                    return (
                      <button
                        key={rail.id}
                        type="button"
                        onClick={() => updateField('payoutRail', rail.id)}
                        className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-500/50 bg-amber-500/15 text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{rail.name}</div>
                        <div className="font-mono-num text-[10px] text-[var(--text-muted)] mt-0.5">
                          ${rail.fixedFeePerPayoutUsd} + {rail.fxSpreadPct}% FX
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FX Mid-Market Rates */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    USD / VND FX
                  </label>
                  <input
                    type="number"
                    min={15_000}
                    max={40_000}
                    step={50}
                    value={input.usdToVnd}
                    onChange={(e) =>
                      updateField('usdToVnd', Math.max(1, Number(e.target.value) || DEFAULT_USD_VND))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    EUR / VND FX
                  </label>
                  <input
                    type="number"
                    min={15_000}
                    max={45_000}
                    step={50}
                    value={input.eurToVnd}
                    onChange={(e) =>
                      updateField('eurToVnd', Math.max(1, Number(e.target.value) || DEFAULT_EUR_VND))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs font-mono-num"
                  />
                </div>
              </div>

              {/* Monthly Overhead */}
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {t(lang, 'Chi phí Cloud / SaaS / Coworking (USD/tháng)', 'Monthly Overhead — SaaS / Cloud / Office (USD)')}
                </label>
                <input
                  type="number"
                  min={0}
                  max={10_000}
                  step={20}
                  value={input.monthlyOverheadUsd}
                  onChange={(e) =>
                    updateField('monthlyOverheadUsd', Math.max(0, Number(e.target.value) || 0))
                  }
                  className="input-pro w-full rounded-lg px-3 py-1.5 text-sm font-mono-num"
                />
              </div>

              {/* VN Tax Profile */}
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  {t(lang, 'Cơ chế Thuế Việt Nam', 'Vietnam Tax Profile')}
                </label>
                <div className="space-y-1.5">
                  {VN_TAX_PROFILES.map((prof) => {
                    const active = input.taxProfile === prof.id;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => updateField('taxProfile', prof.id as VnTaxProfileId)}
                        className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-500/50 bg-amber-500/15'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            {lang === 'vi' ? prof.nameVi : prof.nameEn}
                          </span>
                          <span className="font-mono-num text-[10px] text-amber-500 shrink-0">
                            {prof.shortLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {lang === 'vi' ? prof.noteVi : prof.noteEn}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {input.taxProfile === 'pit_law_109' && (
                  <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3 py-2">
                    <span className="text-xs text-[var(--text-secondary)]">
                      {t(lang, 'Số người phụ thuộc (6.2tr/người)', 'Tax Dependents (6.2M/ea)')}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={input.dependents ?? 0}
                      onChange={(e) =>
                        updateField('dependents', Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                      }
                      className="input-pro w-16 rounded-md px-2 py-1 text-xs font-mono-num text-center"
                    />
                  </div>
                )}
              </div>
            </div>
          </Panel>
        </div>

        {/* Right Analytics & Quote Column */}
        <div className="lg:col-span-8 space-y-4">
          {/* Revenue Summary & Stacked SVG Breakdown */}
          <Panel
            title={t(lang, 'Phân Bổ Doanh Thu Năm (Net vs Thuế vs Phí FX vs Overhead)', 'Annual Revenue Breakdown (Net vs Tax vs FX Fees vs Overhead)')}
            right={
              <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                Gross:{' '}
                <strong className="text-[var(--text-primary)]">
                  {fmtNative(result.grossAnnualNative, input.currency, 0)}
                </strong>{' '}
                ({fmtCompactVnd(result.grossAnnualVnd)})
              </span>
            }
          >
            <RevenueBreakdownSvg result={result} lang={lang} />
          </Panel>

          {/* Side-by-Side Payout Rail Savings Table */}
          <Panel
            title={t(lang, 'So Sánh Kênh Nhận Tiền (Deel vs Wise vs Payoneer vs SWIFT)', 'Side-by-Side Payout Rail Savings Table')}
            right={
              <span className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-500">
                {t(lang, 'Tiết kiệm tối đa', 'Max Spread Savings')}: {fmtUsd(result.maxRailSavingsUsd, 0)}/yr
              </span>
            }
          >
            <div className="overflow-x-auto -mx-4">
              <table className="w-full text-xs font-mono-num">
                <thead className="bg-[var(--bg-elevated)] hairline-b text-[11px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left px-3 py-2">{t(lang, 'Kênh nhận', 'Payout Rail')}</th>
                    <th className="text-right px-3 py-2">{t(lang, 'Phí + FX / năm', 'Annual Fee')}</th>
                    <th className="text-right px-3 py-2">Drag %</th>
                    <th className="text-right px-3 py-2">{t(lang, 'Net / năm', 'Annual Net')}</th>
                    <th className="text-right px-3 py-2">{t(lang, 'Chênh vs Đang chọn', 'vs Selected')}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.railComparison.map((row) => (
                    <tr
                      key={row.railId}
                      onClick={() => updateField('payoutRail', row.railId as PayoutRailId)}
                      className={`hairline-b transition-colors cursor-pointer ${
                        row.isSelected
                          ? 'bg-amber-500/10'
                          : 'hover:bg-[var(--bg-elevated)]/50'
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-sans font-semibold text-[var(--text-primary)]">
                            {row.name}
                          </span>
                          {row.isSelected && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-500">
                              ACTIVE
                            </span>
                          )}
                          {row.isCheapest && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500">
                              <IconCheck className="w-2.5 h-2.5" />
                              BEST
                            </span>
                          )}
                        </div>
                        <div className="font-sans text-[10px] text-[var(--text-muted)]">
                          {lang === 'vi' ? row.settlementTimeVi : row.settlementTimeEn}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right text-rose-500">
                        -{fmtUsd(row.annualFeeUsd, 0)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[var(--text-secondary)]">
                        {row.feeDragPct.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {fmtUsd(row.annualNetUsd, 0)}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {fmtCompactVnd(row.annualNetVnd)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">
                        {row.isSelected ? (
                          <span className="text-[var(--text-muted)]">—</span>
                        ) : row.savingsVsSelectedUsd > 0 ? (
                          <span className="text-emerald-500">
                            +{fmtUsd(row.savingsVsSelectedUsd, 0)}
                          </span>
                        ) : (
                          <span className="text-rose-500">
                            {fmtUsd(row.savingsVsSelectedUsd, 0)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Fixed-Scope Sprint & Monthly Retainer Quote Builder */}
          <Panel
            title={t(lang, 'Trình Dựng Báo Giá Sprint & Retainer (Buffer Rủi Ro + 30/40/30)', 'Fixed-Scope Sprint & Retainer Quote Builder (Risk Buffer + 30/40/30)')}
            right={
              <div className="flex items-center gap-1.5">
                <CopyButton
                  text={rateCardMd}
                  label={t(lang, 'Chép Rate Card', 'Copy Rate Card')}
                  copiedLabel={t(lang, 'Đã chép', 'Copied')}
                />
                <button
                  type="button"
                  onClick={handleDownloadRateCard}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-2.5 py-1.5 text-xs cursor-pointer"
                >
                  <IconDownload className="w-3.5 h-3.5" />
                  .MD
                </button>
              </div>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {t(lang, 'Thời lượng Sprint (tuần)', 'Sprint Duration (weeks)')}
                </label>
                <div className="flex gap-1.5">
                  {[2, 4, 6, 8].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => updateField('sprintWeeks', w)}
                      className={`flex-1 py-1.5 rounded-md border font-mono-num text-xs font-semibold cursor-pointer ${
                        (input.sprintWeeks ?? 4) === w
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {w}w
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--text-secondary)]">
                    {t(lang, 'Dự phòng rủi ro', 'Risk Buffer')}
                  </span>
                  <span className="font-mono-num font-bold text-amber-500">
                    {input.riskBufferPct ?? 20}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={35}
                  step={5}
                  value={input.riskBufferPct ?? 20}
                  onChange={(e) => updateField('riskBufferPct', Number(e.target.value))}
                  className="w-full accent-amber-500 mt-1"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {t(lang, 'Chức danh trên Rate Card', 'Rate Card Role Title')}
                </label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <div className="surface-elevated rounded-lg px-3.5 py-2.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Gói Retainer / Tháng', 'Monthly Retainer')}
                </div>
                <div className="font-mono-num text-lg font-bold text-cyan-500 mt-0.5">
                  {fmtNative(result.quoteBuilder.monthlyRetainerNative, input.currency, 0)}/mo
                </div>
                <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  {fmtCompactVnd(result.quoteBuilder.monthlyRetainerVnd)}
                </div>
              </div>

              <div className="surface-elevated rounded-lg px-3.5 py-2.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, `Sprint Trọn Gói (${result.quoteBuilder.sprintWeeks}w)`, `Fixed Sprint (${result.quoteBuilder.sprintWeeks}w)`)}
                </div>
                <div className="font-mono-num text-lg font-bold text-amber-500 mt-0.5">
                  {fmtNative(result.quoteBuilder.fixedSprintTotalNative, input.currency, 0)}
                </div>
                <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  {result.quoteBuilder.baseHours}h + {result.quoteBuilder.riskBufferPct}% buffer
                </div>
              </div>

              <div className="surface-elevated rounded-lg px-3.5 py-2.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Phí dự phòng Scope', 'Risk Buffer Cushion')}
                </div>
                <div className="font-mono-num text-lg font-bold text-emerald-500 mt-0.5">
                  +{fmtNative(result.quoteBuilder.riskBufferNative, input.currency, 0)}
                </div>
                <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  Base: {fmtNative(result.quoteBuilder.baseAmountNative, input.currency, 0)}
                </div>
              </div>
            </div>

            {/* 30% / 40% / 30% Milestones */}
            <div className="overflow-x-auto -mx-4">
              <table className="w-full text-xs font-mono-num">
                <thead className="bg-[var(--bg-elevated)] hairline-b text-[11px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left px-3 py-2">Milestone</th>
                    <th className="text-left px-3 py-2">{t(lang, 'Cổng nghiệm thu', 'Deliverable Gate')}</th>
                    <th className="text-right px-3 py-2">Split</th>
                    <th className="text-right px-3 py-2">{input.currency}</th>
                    <th className="text-right px-3 py-2">VND</th>
                  </tr>
                </thead>
                <tbody>
                  {result.quoteBuilder.milestones.map((m) => (
                    <tr key={m.index} className="hairline-b">
                      <td className="px-3 py-2 font-bold text-amber-500">M{m.index}</td>
                      <td className="px-3 py-2 font-sans text-[var(--text-primary)]">
                        {lang === 'vi' ? m.titleVi : m.titleEn}
                      </td>
                      <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                        {m.percent}%
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-[var(--text-primary)]">
                        {fmtNative(m.amountNative, input.currency, 0)}
                      </td>
                      <td className="px-3 py-2 text-right text-[var(--text-muted)]">
                        {fmtVnd(m.amountVnd)}
                      </td>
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
