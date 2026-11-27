import { useMemo, useState } from 'react';
import {
  calculateDecliningBalanceSchedule,
  calculateFlatRateSchedule,
  calculateStartupEconomics,
  exportAmortizationCsv,
  type AmortizationRow,
  type RunwayMonthPoint,
} from '../engines/financeLab';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload } from '../components/Icons';
import {
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

type FinanceTab = 'mortgage' | 'startup';

function fmtVnd(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} ₫`;
}

function fmtCompactVnd(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}K`;
  return `${sign}${Math.round(abs)}`;
}

function MortgageSvgChart({
  decliningRows,
  flatRows,
  lang,
}: {
  decliningRows: AmortizationRow[];
  flatRows: AmortizationRow[];
  lang: Lang;
}) {
  const width = 680;
  const height = 240;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxY = Math.max(
    1,
    ...decliningRows.map((r) => Math.max(r.remainingBalance, r.cumulativeInterest)),
    ...flatRows.map((r) => r.cumulativeInterest),
  );
  const totalMonths = Math.max(1, decliningRows.length);

  const toPath = (rows: AmortizationRow[], selector: (r: AmortizationRow) => number): string => {
    const step = Math.max(1, Math.floor(rows.length / 80));
    const sampled = rows.filter((_, i) => i % step === 0 || i === rows.length - 1);
    return sampled
      .map((r, idx) => {
        const x = padL + ((r.month - 1) / Math.max(1, totalMonths - 1)) * plotW;
        const y = padT + plotH - (selector(r) / maxY) * plotH;
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const balPath = toPath(decliningRows, (r) => r.remainingBalance);
  const intDeclPath = toPath(decliningRows, (r) => r.cumulativeInterest);
  const intFlatPath = toPath(flatRows, (r) => r.cumulativeInterest);

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="Mortgage Amortization Curve">
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + plotH * (1 - frac);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                opacity="0.55"
                fontFamily="JetBrains Mono, monospace"
              >
                {fmtCompactVnd(maxY * frac)}
              </text>
            </g>
          );
        })}

        <path d={balPath} fill="none" stroke="#06b6d4" strokeWidth="2.5" />
        <path d={intDeclPath} fill="none" stroke="#f59e0b" strokeWidth="2.5" />
        <path d={intFlatPath} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="5 4" />

        {[1, Math.round(totalMonths / 2), totalMonths].map((m) => {
          const x = padL + ((m - 1) / Math.max(1, totalMonths - 1)) * plotW;
          return (
            <text
              key={m}
              x={x}
              y={height - 8}
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
              opacity="0.6"
              fontFamily="JetBrains Mono, monospace"
            >
              M{m}
            </text>
          );
        })}
      </svg>

      <div className="flex flex-wrap gap-4 mt-2 text-xs font-mono-num text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-cyan-500 inline-block" />
          {t(lang, 'Dư nợ gốc còn lại', 'Remaining Principal')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-amber-500 inline-block" />
          {t(lang, 'Lãi lũy kế (Giảm dần)', 'Cumul. Interest (Declining)')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-rose-500 inline-block" />
          {t(lang, 'Lãi lũy kế (Lãi phẳng)', 'Cumul. Interest (Flat Rate)')}
        </span>
      </div>
    </div>
  );
}

function StartupRunwayChart({ points, lang }: { points: RunwayMonthPoint[]; lang: Lang }) {
  const width = 680;
  const height = 240;
  const padL = 62;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = points.flatMap((p) => [p.cashBalance, p.mrr, p.totalCost, 0]);
  const minY = Math.min(...allVals);
  const maxY = Math.max(1, ...allVals);
  const span = Math.max(1, maxY - minY);

  const yOf = (v: number) => padT + plotH - ((v - minY) / span) * plotH;
  const xOf = (idx: number) => padL + (idx / Math.max(1, points.length - 1)) * plotW;

  const lineOf = (sel: (p: RunwayMonthPoint) => number) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(sel(p)).toFixed(1)}`).join(' ');

  const zeroY = yOf(0);

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="Startup 24-Month Cash and MRR Chart">
        <line x1={padL} y1={zeroY} x2={width - padR} y2={zeroY} stroke="#64748b" strokeWidth="1" strokeDasharray="4 4" />
        {[minY, (minY + maxY) / 2, maxY].map((val, i) => (
          <text
            key={i}
            x={padL - 8}
            y={yOf(val) + 4}
            textAnchor="end"
            fontSize="10"
            fill="currentColor"
            opacity="0.6"
            fontFamily="JetBrains Mono, monospace"
          >
            {fmtCompactVnd(val)}
          </text>
        ))}

        <path d={lineOf((p) => p.cashBalance)} fill="none" stroke="#10b981" strokeWidth="2.5" />
        <path d={lineOf((p) => p.mrr)} fill="none" stroke="#06b6d4" strokeWidth="2" />
        <path d={lineOf((p) => p.totalCost)} fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />

        {[1, 6, 12, 18, 24].map((m) => (
          <text
            key={m}
            x={xOf(m - 1)}
            y={height - 8}
            textAnchor="middle"
            fontSize="10"
            fill="currentColor"
            opacity="0.6"
            fontFamily="JetBrains Mono, monospace"
          >
            M{m}
          </text>
        ))}
      </svg>

      <div className="flex flex-wrap gap-4 mt-2 text-xs font-mono-num text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
          {t(lang, 'Tiền mặt cuối kỳ (Cash)', 'Cash Balance')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-cyan-500 inline-block" />
          MRR
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-amber-500 inline-block" />
          {t(lang, 'Tổng chi phí tháng', 'Monthly Total Cost')}
        </span>
      </div>
    </div>
  );
}

export function FinanceLabTool({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<FinanceTab>('mortgage');

  // Mortgage state
  const [principal, setPrincipal] = useState(2_500_000_000);
  const [termYears, setTermYears] = useState(15);
  const [promoMonths, setPromoMonths] = useState(12);
  const [promoRatePct, setPromoRatePct] = useState(6.5);
  const [floatingRatePct, setFloatingRatePct] = useState(10.5);
  const [showAllRows, setShowAllRows] = useState(false);

  // Startup unit economics state (VND)
  const [fixedMonthlyCost, setFixedMonthlyCost] = useState(180_000_000);
  const [arpu, setArpu] = useState(1_200_000);
  const [variableCostPerUser, setVariableCostPerUser] = useState(180_000);
  const [cac, setCac] = useState(3_500_000);
  const [monthlyChurnPct, setMonthlyChurnPct] = useState(4.5);
  const [startingCash, setStartingCash] = useState(2_200_000_000);
  const [initialCustomers, setInitialCustomers] = useState(45);
  const [monthlyNewCustomers, setMonthlyNewCustomers] = useState(22);

  const declining = useMemo(
    () =>
      calculateDecliningBalanceSchedule({
        principal,
        annualRatePct: floatingRatePct,
        termMonths: termYears * 12,
        promoMonths,
        promoRatePct,
      }),
    [principal, termYears, promoMonths, promoRatePct, floatingRatePct],
  );

  const flat = useMemo(
    () =>
      calculateFlatRateSchedule({
        principal,
        annualRatePct: floatingRatePct,
        termMonths: termYears * 12,
      }),
    [principal, termYears, floatingRatePct],
  );

  const startup = useMemo(
    () =>
      calculateStartupEconomics({
        fixedMonthlyCost,
        arpu,
        variableCostPerUser,
        cac,
        monthlyChurnPct,
        startingCash,
        initialCustomers,
        monthlyNewCustomers,
      }),
    [
      fixedMonthlyCost,
      arpu,
      variableCostPerUser,
      cac,
      monthlyChurnPct,
      startingCash,
      initialCustomers,
      monthlyNewCustomers,
    ],
  );

  const visibleRows = showAllRows ? declining.rows : declining.rows.slice(0, 24);
  const interestSavedVsFlat = flat.totalInterest - declining.totalInterest;

  const handleExportMortgageCsv = () => {
    const csv = exportAmortizationCsv(declining.rows);
    downloadTextFile(`mortgage-schedule-${termYears}y.csv`, csv, 'text/csv;charset=utf-8');
  };

  return (
    <div>
      <ToolHeader
        code="05"
        accent="amber"
        title={t(lang, 'Lịch Trả Nợ Vay & Break-Even Startup', 'Mortgage Amortization & Startup Economics')}
        subtitle={t(
          lang,
          'So sánh vay dư nợ giảm dần (lãi ưu đãi + thả nổi) với lãi suất phẳng, biểu đồ SVG trực quan, xuất CSV BOM và mô phỏng Runway / LTV:CAC 24 tháng.',
          'Declining-balance mortgage engine with promo-to-floating transitions vs flat rate, interactive SVG curves, BOM CSV schedule, and 24-month Startup Break-Even / Runway simulator.',
        )}
        actions={
          <>
            <SegmentedTabs<FinanceTab>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'mortgage', label: t(lang, 'Vay & Trả Nợ', 'Mortgage PMT') },
                { value: 'startup', label: t(lang, 'Break-Even & LTV/CAC', 'Startup Runway') },
              ]}
            />
            {tab === 'mortgage' && (
              <button
                type="button"
                onClick={handleExportMortgageCsv}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
              >
                <IconDownload className="w-3.5 h-3.5" />
                CSV (BOM)
              </button>
            )}
          </>
        }
      />

      {tab === 'mortgage' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-4">
            <Panel title={t(lang, 'Thông số khoản vay', 'Loan Parameters')}>
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Số tiền vay (VNĐ)', 'Loan Principal (VND)')}
                  </label>
                  <input
                    type="number"
                    step={100_000_000}
                    min={10_000_000}
                    value={principal}
                    onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value) || 0))}
                    className="input-pro w-full rounded-lg px-3 py-2 text-sm font-mono-num font-semibold"
                  />
                  <div className="flex gap-1.5 mt-2">
                    {[1_000_000_000, 2_500_000_000, 5_000_000_000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setPrincipal(v)}
                        className={`px-2 py-1 rounded text-xs font-mono-num border cursor-pointer ${
                          principal === v
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {v / 1e9}B
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--text-secondary)]">{t(lang, 'Thời hạn vay', 'Loan Term')}</span>
                    <span className="font-mono-num font-bold text-amber-500">
                      {termYears} {t(lang, 'năm', 'yrs')} ({termYears * 12}M)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    value={termYears}
                    onChange={(e) => setTermYears(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Lãi ưu đãi (%/năm)', 'Promo Rate (%)')}
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={30}
                      value={promoRatePct}
                      onChange={(e) => setPromoRatePct(Math.max(0, Number(e.target.value) || 0))}
                      className="input-pro w-full rounded-lg px-2.5 py-1.5 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Số tháng ưu đãi', 'Promo Months')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={termYears * 12}
                      value={promoMonths}
                      onChange={(e) => setPromoMonths(Math.max(0, Number(e.target.value) || 0))}
                      className="input-pro w-full rounded-lg px-2.5 py-1.5 text-sm font-mono-num"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Lãi thả nổi sau ưu đãi (%/năm)', 'Floating Rate After Promo (%)')}
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={30}
                    value={floatingRatePct}
                    onChange={(e) => setFloatingRatePct(Math.max(0, Number(e.target.value) || 0))}
                    className="input-pro w-full rounded-lg px-3 py-1.5 text-sm font-mono-num"
                  />
                </div>
              </div>
            </Panel>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatTile
                label={t(lang, 'Trả tháng đầu', 'Month 1 Payment')}
                value={fmtVnd(declining.firstMonthPayment)}
                sub={`Peak: ${fmtVnd(declining.maxMonthlyPayment)}`}
                tone="amber"
              />
              <StatTile
                label={t(lang, 'Tổng tiền lãi (Giảm dần)', 'Declining Interest')}
                value={fmtVnd(declining.totalInterest)}
                sub={`${declining.interestToPrincipalRatio}% of principal`}
                tone="cyan"
              />
              <StatTile
                label={t(lang, 'Tổng lãi phẳng', 'Flat Rate Interest')}
                value={fmtVnd(flat.totalInterest)}
                sub={`PMT: ${fmtVnd(flat.firstMonthPayment)}`}
                tone="rose"
              />
              <StatTile
                label={t(lang, 'Tiết kiệm vs Phẳng', 'Saved vs Flat')}
                value={fmtVnd(interestSavedVsFlat)}
                tone="emerald"
              />
            </div>

            <Panel title={t(lang, 'Biểu đồ dư nợ & Lãi lũy kế (SVG)', 'Amortization & Cumulative Interest Curve')}>
              <MortgageSvgChart decliningRows={declining.rows} flatRows={flat.rows} lang={lang} />
            </Panel>

            <Panel
              title={t(lang, `Lịch trả nợ chi tiết (${declining.rows.length} kỳ)`, `Amortization Schedule (${declining.rows.length} months)`)}
              right={
                <button
                  type="button"
                  onClick={() => setShowAllRows((v) => !v)}
                  className="text-xs font-medium text-amber-500 hover:underline cursor-pointer"
                >
                  {showAllRows
                    ? t(lang, 'Thu gọn 24 kỳ đầu', 'Show First 24 Months')
                    : t(lang, `Xem tất cả ${declining.rows.length} kỳ`, `Show All ${declining.rows.length} Months`)}
                </button>
              }
            >
              <div className="overflow-x-auto max-h-[320px] -mx-4">
                <table className="w-full text-xs font-mono-num">
                  <thead className="sticky top-0 bg-[var(--bg-elevated)] hairline-b text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="text-left px-3 py-2">#</th>
                      <th className="text-right px-3 py-2">Rate</th>
                      <th className="text-right px-3 py-2">{t(lang, 'Tổng trả', 'Payment')}</th>
                      <th className="text-right px-3 py-2">{t(lang, 'Trả gốc', 'Principal')}</th>
                      <th className="text-right px-3 py-2">{t(lang, 'Trả lãi', 'Interest')}</th>
                      <th className="text-right px-3 py-2">{t(lang, 'Dư nợ cuối', 'Balance')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => (
                      <tr key={row.month} className="hairline-b hover:bg-[var(--bg-elevated)]/40">
                        <td className="px-3 py-1.5 text-[var(--text-muted)]">M{row.month}</td>
                        <td className="px-3 py-1.5 text-right">{row.ratePct.toFixed(1)}%</td>
                        <td className="px-3 py-1.5 text-right font-semibold">{fmtVnd(row.payment)}</td>
                        <td className="px-3 py-1.5 text-right text-cyan-500">{fmtVnd(row.principalPaid)}</td>
                        <td className="px-3 py-1.5 text-right text-amber-500">{fmtVnd(row.interestPaid)}</td>
                        <td className="px-3 py-1.5 text-right">{fmtVnd(row.remainingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-4">
            <Panel title={t(lang, 'Chỉ số Unit Economics SaaS / Startup', 'Startup Unit Economics Inputs')}>
              <div className="grid grid-cols-1 gap-3 text-xs">
                {[
                  [t(lang, 'Chi phí cố định / tháng (VNĐ)', 'Fixed Monthly Cost (VND)'), fixedMonthlyCost, setFixedMonthlyCost, 10_000_000],
                  [t(lang, 'Doanh thu / khách (ARPU)', 'ARPU / Month (VND)'), arpu, setArpu, 100_000],
                  [t(lang, 'Biến phí / khách (COGS)', 'Variable Cost / User'), variableCostPerUser, setVariableCostPerUser, 50_000],
                  [t(lang, 'Chi phí tìm 1 khách (CAC)', 'Customer Acquisition Cost (CAC)'), cac, setCac, 250_000],
                  [t(lang, 'Tỷ lệ rời bỏ / tháng (Churn %)', 'Monthly Churn (%)'), monthlyChurnPct, setMonthlyChurnPct, 0.5],
                  [t(lang, 'Tiền mặt ban đầu (Cash)', 'Starting Cash Balance'), startingCash, setStartingCash, 100_000_000],
                  [t(lang, 'Khách hàng ban đầu', 'Initial Active Customers'), initialCustomers, setInitialCustomers, 5],
                  [t(lang, 'Khách mới / tháng', 'New Customers / Month'), monthlyNewCustomers, setMonthlyNewCustomers, 2],
                ].map(([label, val, setter, step]) => (
                  <div key={String(label)}>
                    <label className="block text-[var(--text-secondary)] mb-1">{label as string}</label>
                    <input
                      type="number"
                      step={step as number}
                      min={0}
                      value={val as number}
                      onChange={(e) => (setter as (n: number) => void)(Math.max(0, Number(e.target.value) || 0))}
                      className="input-pro w-full rounded-lg px-3 py-1.5 text-sm font-mono-num"
                    />
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatTile
                label={t(lang, 'Điểm hòa vốn', 'Break-Even Users')}
                value={Number.isFinite(startup.breakEvenCustomers) ? `${startup.breakEvenCustomers} users` : 'N/A'}
                sub={`MRR: ${fmtCompactVnd(startup.breakEvenMrr)}`}
                tone="amber"
              />
              <StatTile
                label="LTV : CAC"
                value={`${startup.ltvCacRatio}x`}
                sub={`LTV: ${fmtCompactVnd(startup.ltv)}`}
                tone={startup.ltvCacRatio >= 3 ? 'emerald' : 'rose'}
              />
              <StatTile
                label="CAC Payback"
                value={Number.isFinite(startup.cacPaybackMonths) ? `${startup.cacPaybackMonths}M` : '∞'}
                sub={`Margin: ${startup.grossMarginPct}%`}
                tone="cyan"
              />
              <StatTile
                label={t(lang, 'Runway / Hòa dòng tiền', 'Cash Runway')}
                value={startup.runwayMonths === null ? t(lang, 'Tự sống (∞)', 'Self-Sustaining') : `${startup.runwayMonths}M`}
                sub={startup.breakEvenMonth ? `CF+ at Month ${startup.breakEvenMonth}` : t(lang, 'Chưa dương dòng tiền', 'Burning > 24M')}
                tone={startup.runwayMonths === null ? 'emerald' : 'rose'}
              />
            </div>

            <Panel title={t(lang, 'Dự phóng Dòng tiền & MRR 24 tháng', '24-Month Cash Balance & MRR Projection')}>
              <StartupRunwayChart points={startup.projection} lang={lang} />
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
