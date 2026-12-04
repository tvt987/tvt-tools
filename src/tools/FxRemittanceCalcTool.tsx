import { useMemo, useState } from 'react';
import {
  DEFAULT_MID_RATES,
  compareFxRemittanceRails,
  type SourceCurrency,
} from '../engines/v5/fxRemittanceEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

function fmtVnd(v: number): string {
  return `${Math.round(v).toLocaleString('en-US')} ₫`;
}

export function FxRemittanceCalcTool({ lang }: { lang: Lang }) {
  const [currency, setCurrency] = useState<SourceCurrency>('USD');
  const [amount, setAmount] = useState(5000);
  const [midRate, setMidRate] = useState(DEFAULT_MID_RATES.USD);
  const [transfersPerYear, setTransfersPerYear] = useState(12);

  const cmp = useMemo(
    () =>
      compareFxRemittanceRails({
        amount,
        currency,
        midMarketVndRate: midRate,
        transfersPerYear,
      }),
    [amount, currency, midRate, transfersPerYear],
  );

  const handleCurrencyChange = (next: SourceCurrency) => {
    setCurrency(next);
    setMidRate(DEFAULT_MID_RATES[next]);
  };

  const summaryText = useMemo(
    () =>
      [
        `FX Remittance Comparison: ${amount.toLocaleString('en-US')} ${currency} -> VND (Mid-Market ${midRate.toLocaleString('en-US')})`,
        ...cmp.rails.map(
          (r, i) => `#${i + 1} ${r.name}: ${fmtVnd(r.netReceivedVnd)} (Effective Fee ${r.effectiveCostPct}%, Annual Drag ${fmtVnd(r.annualDragVnd)})`,
        ),
      ].join('\n'),
    [amount, currency, midRate, cmp.rails],
  );

  return (
    <div className="space-y-5">
      <ToolHeader
        code="28"
        accent="amber"
        title={t(lang, 'So Sánh Kênh Chuyển Tiền Remote USD/EUR → VNĐ (Wise vs Deel vs Wire vs Payoneer)', 'Global Remote USD/EUR → VND Net-Payout Comparator (Wise vs Deel vs Wire vs Payoneer)')}
        subtitle={t(
          lang,
          'Tính chính xác số tiền VNĐ thực nhận về ngân hàng Việt Nam sau phí cố định, phí ngân hàng trung gian SWIFT và độ giãn tỷ giá FX của Wise, Deel, Wire và Payoneer.',
          'Compares real VND landed payout across Wise, Deel, International SWIFT Wire, and Payoneer — exposing hidden FX spreads, correspondent bank lifts, and annualized transfer drag.',
        )}
        actions={
          <CopyButton
            text={summaryText}
            label={t(lang, 'Chép Bảng So Sánh', 'Copy Rail Ranking')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Kênh Rút Tốt Nhất', 'Highest Payout Rail')} value={cmp.bestRail.name.split(' ')[0]} sub={`${fmtVnd(cmp.bestRail.netReceivedVnd)} (${cmp.bestRail.effectiveCostPct}% fee)`} tone="emerald" />
        <StatTile label={t(lang, 'Giá Trị Tỷ Giá Giữa (Mid)', 'Mid-Market Gross Value')} value={fmtVnd(cmp.grossMidMarketVnd)} sub={`1 ${currency} = ${midRate.toLocaleString('en-US')} ₫`} tone="cyan" />
        <StatTile label={t(lang, 'Tiết Kiệm Mỗi Năm (Best vs Worst)', 'Annual Savings (Best vs Worst)')} value={fmtVnd(cmp.annualSavingsBestVsWorstVnd)} sub={`${transfersPerYear} transfers/yr`} tone="amber" />
        <StatTile label={t(lang, 'Phí Kênh Đắt Nhất', 'Highest Fee Rail')} value={`${cmp.worstRail.effectiveCostPct}%`} sub={cmp.worstRail.name.split(' ')[0]} tone="rose" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Thông Số Giao Dịch Ngoại Tệ', 'Transfer & FX Parameters')} className="lg:col-span-4">
          <div className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Đồng Tiền Nguồn', 'Source Currency')}</label>
              <SegmentedTabs<SourceCurrency>
                value={currency}
                onChange={handleCurrencyChange}
                options={[
                  { value: 'USD', label: 'USD ($)' },
                  { value: 'EUR', label: 'EUR (€)' },
                ]}
              />
            </div>

            <div>
              <label className="block text-[var(--text-secondary)] mb-1">{t(lang, `Số Tiền Mỗi Đợt (${currency})`, `Invoice / Payout Amount (${currency})`)}</label>
              <input
                type="number"
                min={50}
                step={250}
                value={amount}
                onChange={(e) => setAmount(Math.max(50, Number(e.target.value) || 50))}
                className="input-pro w-full rounded-lg px-3 py-2 font-mono-num text-sm font-bold"
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {[1500, 3000, 5000, 8000, 15000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAmount(v)}
                    className="font-mono-num text-[10px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] cursor-pointer"
                  >
                    {v.toLocaleString('en-US')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[var(--text-secondary)] mb-1">{t(lang, `Tỷ Giá Thị Trường Giữa (${currency}/VNĐ)`, `Mid-Market Rate (${currency}/VND)`)}</label>
              <input
                type="number"
                step={50}
                value={midRate}
                onChange={(e) => setMidRate(Math.max(1000, Number(e.target.value) || 25450))}
                className="input-pro w-full rounded-lg px-3 py-1.5 font-mono-num"
              />
            </div>

            <div>
              <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Số Lần Rút Tiền / Năm', 'Payouts per Year')}</label>
              <input
                type="number"
                min={1}
                max={52}
                value={transfersPerYear}
                onChange={(e) => setTransfersPerYear(Math.max(1, Number(e.target.value) || 12))}
                className="input-pro w-full rounded-lg px-3 py-1.5 font-mono-num"
              />
            </div>
          </div>
        </Panel>

        <Panel title={t(lang, 'Bảng Xếp Hạng Thực Nhận VNĐ Theo Kênh', 'Ranked VND Landed Payout & Hidden FX Drag')} className="lg:col-span-8">
          <div className="space-y-4">
            <div className="space-y-2.5">
              {cmp.rails.map((rail, idx) => {
                const ratio = cmp.grossMidMarketVnd > 0 ? (rail.netReceivedVnd / cmp.grossMidMarketVnd) * 100 : 0;
                return (
                  <div key={rail.id} className="surface-elevated rounded-lg p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded ${rail.isBest ? 'bg-[var(--accent-emerald-soft)] text-accent-emerald' : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'}`}>
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">{rail.name}</span>
                      </div>
                      <span className={`font-mono-num text-sm font-bold ${rail.isBest ? 'text-accent-emerald' : 'text-[var(--text-primary)]'}`}>
                        {fmtVnd(rail.netReceivedVnd)}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${rail.isBest ? 'bg-emerald-500' : idx === 1 ? 'bg-cyan-500' : idx === 2 ? 'bg-amber-500' : 'bg-rose-500'}`}
                        style={{ width: `${Math.max(10, Math.min(100, ratio))}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 font-mono-num text-[11px] text-[var(--text-secondary)]">
                      <span>
                        FX: {rail.appliedVndRate.toLocaleString('en-US')} ₫ (spread {rail.fxMarkupPct}%) · Fixed: {rail.fixedFeeSource} {currency}
                      </span>
                      <span className={rail.isBest ? 'text-accent-emerald' : 'text-accent-rose'}>
                        {rail.isBest
                          ? `Best (${rail.effectiveCostPct}% total drag)`
                          : `-${fmtVnd(rail.deltaVsBestVnd)} vs Best (${rail.effectiveCostPct}%)`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
