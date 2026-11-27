import { useMemo, useState } from 'react';
import {
  TAX_REGIMES,
  compare2026Vs2025,
  compareContractorVsFullTime,
  exportPayslipCsv,
  type TaxRegime,
  type WageRegion,
} from '../engines/grossNetVn';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload, IconPrinter } from '../components/Icons';
import {
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

type SalaryMode = 'gross-to-net' | 'net-to-gross';
type SubView = 'breakdown' | 'contractor' | 'payslip';

const SALARY_PRESETS = [20_000_000, 35_000_000, 55_000_000, 80_000_000, 120_000_000] as const;

function vnd(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} ₫`;
}

function signedVnd(n: number): string {
  const prefix = n > 0 ? '+' : '';
  return `${prefix}${vnd(n)}`;
}

export function GrossNetVnTool({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState<SalaryMode>('gross-to-net');
  const [regime, setRegime] = useState<TaxRegime>('2026_LAW_109');
  const [subView, setSubView] = useState<SubView>('breakdown');

  const [amount, setAmount] = useState<number>(55_000_000);
  const [dependents, setDependents] = useState<number>(1);
  const [region, setRegion] = useState<WageRegion>(1);
  const [useCustomInsBase, setUseCustomInsBase] = useState(false);
  const [customInsBase, setCustomInsBase] = useState<number>(20_000_000);
  const [includeTradeUnion, setIncludeTradeUnion] = useState(true);
  const [monthsPerYear, setMonthsPerYear] = useState<number>(13);
  const [employeeName, setEmployeeName] = useState('Truong Van Tinh');

  const comparison = useMemo(
    () =>
      compare2026Vs2025(mode, {
        amount,
        dependents,
        region,
        customInsuranceBase: useCustomInsBase ? customInsBase : undefined,
        includeTradeUnion,
      }),
    [mode, amount, dependents, region, useCustomInsBase, customInsBase, includeTradeUnion],
  );

  const activeResult = regime === '2026_LAW_109' ? comparison.law2026 : comparison.law2025;
  const activeConfig = TAX_REGIMES[regime];

  const contractorCmp = useMemo(
    () => compareContractorVsFullTime(activeResult, monthsPerYear),
    [activeResult, monthsPerYear],
  );

  const netPct = activeResult.gross > 0 ? (activeResult.net / activeResult.gross) * 100 : 0;
  const insPct = activeResult.gross > 0 ? (activeResult.totalInsurance / activeResult.gross) * 100 : 0;
  const pitPct = activeResult.gross > 0 ? (activeResult.totalPit / activeResult.gross) * 100 : 0;

  const handleExportCsv = () => {
    const csv = exportPayslipCsv(activeResult, employeeName);
    downloadTextFile(`payslip-${regime.toLowerCase()}.csv`, csv, 'text/csv;charset=utf-8');
  };

  return (
    <div>
      <ToolHeader
        code="02"
        accent="amber"
        title={t(lang, 'Lương Gross ↔ Net & Thuế TNCN 2026', 'Vietnam Gross ↔ Net & PIT Law 2026')}
        subtitle={t(
          lang,
          'Đối chiếu trực tiếp Luật Thuế TNCN 109/2025/QH15 (5 bậc: 15.5tr / 6.2tr / trần 50.6tr) với Luật 2025 cũ (7 bậc), giải ngược Net → Gross chính xác 1 VNĐ.',
          'Exact Vietnam PIT engine comparing 2026 Law 109/2025 (5 brackets, 15.5M/6.2M, 50.6M cap) vs Legacy 2025 (7 brackets), inverse Net→Gross solver, and A4 payslip.',
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              {t(lang, 'Xuất CSV (BOM)', 'Export CSV (BOM)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSubView('payslip');
                window.setTimeout(() => window.print(), 60);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
            >
              <IconPrinter className="w-3.5 h-3.5" />
              {t(lang, 'In Phiếu Lương A4', 'Print A4 Payslip')}
            </button>
          </div>
        }
      />

      {/* 2026 Law 109 Savings Spotlight Banner */}
      <div className="no-print mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="text-xs font-mono-num uppercase tracking-wider text-emerald-500 font-semibold">
            {t(lang, 'LỢI ÍCH LUẬT THUẾ TNCN 2026 (109/2025/QH15) SO VỚI 2025', '2026 LAW 109/2025 BENEFIT VS 2025 LEGACY')}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">
            {mode === 'gross-to-net'
              ? t(
                  lang,
                  `Cùng mức Gross ${vnd(amount)}, người lao động nhận thêm mỗi tháng và giảm thuế TNCN rõ rệt.`,
                  `At identical Gross ${vnd(amount)}, Law 109/2025 raises take-home pay via 15.5M/6.2M deductions & 5 widened brackets.`,
                )
              : t(
                  lang,
                  `Cùng mục tiêu Net ${vnd(amount)}, doanh nghiệp tiết kiệm trực tiếp quỹ lương Gross mỗi tháng.`,
                  `For identical Net target ${vnd(amount)}, required Gross salary drops significantly under 2026 Law 109.`,
                )}
          </div>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {t(lang, 'Lợi thêm / tháng', 'Monthly Gain')}
            </div>
            <div className="font-mono-num text-base font-bold text-emerald-500">
              {signedVnd(comparison.monthlyNetGain)}
            </div>
          </div>
          <div className="pl-4 border-l border-emerald-500/25">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {t(lang, 'Tiết kiệm / năm (12T)', 'Annual Impact (12M)')}
            </div>
            <div className="font-mono-num text-base font-bold text-emerald-500">
              {signedVnd(comparison.annualNetGain)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Controls */}
        <div className="lg:col-span-4 space-y-4 no-print">
          <Panel title={t(lang, 'Tham số tính lương', 'Payroll Parameters')}>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t(lang, 'Chiều chuyển đổi', 'Calculation Direction')}
                </label>
                <SegmentedTabs<SalaryMode>
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'gross-to-net', label: 'Gross → Net' },
                    { value: 'net-to-gross', label: 'Net → Gross' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t(lang, 'Chế độ luật thuế hiển thị chính', 'Active Tax Law Regime')}
                </label>
                <SegmentedTabs<TaxRegime>
                  value={regime}
                  onChange={setRegime}
                  options={[
                    { value: '2026_LAW_109', label: t(lang, '2026 (5 bậc)', '2026 (5 tiers)') },
                    { value: '2025_LEGACY', label: t(lang, '2025 (7 bậc)', '2025 (7 tiers)') },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  {mode === 'gross-to-net'
                    ? t(lang, 'Thu nhập Gross (VNĐ/tháng)', 'Monthly Gross Salary (VND)')
                    : t(lang, 'Thu nhập Net mục tiêu (VNĐ/tháng)', 'Target Monthly Net Salary (VND)')}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1_000_000}
                  value={amount}
                  onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="input-pro w-full rounded-lg px-3 py-2 text-base font-mono-num font-semibold"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {SALARY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(preset)}
                      className={`px-2 py-1 rounded text-xs font-mono-num border cursor-pointer ${
                        amount === preset
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {preset / 1_000_000}M
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Người phụ thuộc', 'Dependents')}
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDependents((d) => Math.max(0, d - 1))}
                      className="w-8 h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-num font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="flex-1 text-center font-mono-num font-bold text-sm">
                      {dependents}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDependents((d) => Math.min(12, d + 1))}
                      className="w-8 h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-num font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Vùng lương tối thiểu', 'Wage Region')}
                  </label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(Number(e.target.value) as WageRegion)}
                    className="input-pro w-full rounded-lg px-2.5 py-2 text-sm font-mono-num"
                  >
                    <option value={1}>{t(lang, 'Vùng I', 'Region I')} ({(activeConfig.regionalMinWages[1] / 1e6).toFixed(2)}M)</option>
                    <option value={2}>{t(lang, 'Vùng II', 'Region II')} ({(activeConfig.regionalMinWages[2] / 1e6).toFixed(2)}M)</option>
                    <option value={3}>{t(lang, 'Vùng III', 'Region III')} ({(activeConfig.regionalMinWages[3] / 1e6).toFixed(2)}M)</option>
                    <option value={4}>{t(lang, 'Vùng IV', 'Region IV')} ({(activeConfig.regionalMinWages[4] / 1e6).toFixed(2)}M)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 hairline-t space-y-2.5">
                <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <span>{t(lang, 'Đóng BHXH trên mức lương khác', 'Custom Insurance Base')}</span>
                  <input
                    type="checkbox"
                    checked={useCustomInsBase}
                    onChange={(e) => setUseCustomInsBase(e.target.checked)}
                    className="accent-amber-500"
                  />
                </label>
                {useCustomInsBase && (
                  <input
                    type="number"
                    min={0}
                    step={500_000}
                    value={customInsBase}
                    onChange={(e) => setCustomInsBase(Math.max(0, Number(e.target.value) || 0))}
                    className="input-pro w-full rounded-lg px-3 py-1.5 text-sm font-mono-num"
                  />
                )}
                <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <span>{t(lang, 'Tính KPCĐ Doanh nghiệp (2%)', 'Employer Trade Union (2%)')}</span>
                  <input
                    type="checkbox"
                    checked={includeTradeUnion}
                    onChange={(e) => setIncludeTradeUnion(e.target.checked)}
                    className="accent-amber-500"
                  />
                </label>
              </div>

              <div className="rounded-lg bg-[var(--bg-elevated)] p-3 text-[11px] font-mono-num text-[var(--text-secondary)] space-y-1">
                <div className="flex justify-between">
                  <span>{t(lang, 'Giảm trừ bản thân', 'Self Deduction')}</span>
                  <span className="text-[var(--text-primary)]">{vnd(activeConfig.selfDeduction)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t(lang, 'Giảm trừ NPT', 'Per Dependent')}</span>
                  <span className="text-[var(--text-primary)]">{vnd(activeConfig.dependentDeduction)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t(lang, 'Trần BHXH/BHYT', 'BHXH/BHYT Cap')}</span>
                  <span className="text-[var(--text-primary)]">{vnd(activeConfig.bhxhBhytCap)}</span>
                </div>
              </div>
            </div>
          </Panel>
        </div>

        {/* Right Analytics & Views */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
            <StatTile
              label={t(lang, 'Lương Net Thực Nhận', 'Net Take-Home')}
              value={vnd(activeResult.net)}
              sub={`${netPct.toFixed(1)}% of Gross`}
              tone="emerald"
            />
            <StatTile
              label={t(lang, 'Thuế TNCN', 'Total PIT')}
              value={vnd(activeResult.totalPit)}
              sub={`${activeResult.effectiveTaxRate.toFixed(2)}% effective`}
              tone="amber"
            />
            <StatTile
              label={t(lang, 'Bảo hiểm (10.5%)', 'Employee Insurance')}
              value={vnd(activeResult.totalInsurance)}
              sub={`BHXH+BHYT+BHTN`}
              tone="cyan"
            />
            <StatTile
              label={t(lang, 'Tổng chi phí DN', 'Employer Cost')}
              value={vnd(activeResult.totalEmployerCost)}
              sub={`+${vnd(activeResult.totalEmployerCost - activeResult.gross)}`}
            />
          </div>

          <div className="no-print flex items-center justify-between flex-wrap gap-2">
            <SegmentedTabs<SubView>
              value={subView}
              onChange={setSubView}
              options={[
                { value: 'breakdown', label: t(lang, 'Chi tiết & Biểu thuế', 'Tax Breakdown & Compare') },
                { value: 'contractor', label: t(lang, 'Full-Time vs Contractor', 'Full-Time vs Contractor') },
                { value: 'payslip', label: t(lang, 'Phiếu Lương A4', 'A4 Payslip') },
              ]}
            />
          </div>

          {subView === 'breakdown' && (
            <>
              {/* Visual Composition Bar */}
              <Panel title={t(lang, 'Tỷ trọng phân bổ lương Gross', 'Gross Salary Composition')}>
                <div className="w-full h-5 rounded-full overflow-hidden flex bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
                  <div
                    className="bg-emerald-500 transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, netPct))}%` }}
                    title={`Net ${netPct.toFixed(1)}%`}
                  />
                  <div
                    className="bg-cyan-500 transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, insPct))}%` }}
                    title={`Insurance ${insPct.toFixed(1)}%`}
                  />
                  <div
                    className="bg-amber-500 transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, pitPct))}%` }}
                    title={`PIT ${pitPct.toFixed(1)}%`}
                  />
                </div>
                <div className="flex flex-wrap gap-4 mt-3 text-xs font-mono-num">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                    Net: {netPct.toFixed(1)}%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500" />
                    {t(lang, 'Bảo hiểm', 'Insurance')}: {insPct.toFixed(1)}%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                    {t(lang, 'Thuế TNCN', 'PIT')}: {pitPct.toFixed(1)}%
                  </span>
                </div>
              </Panel>

              {/* Progressive PIT Bracket Breakdown */}
              <Panel
                title={t(
                  lang,
                  `Chi tiết thuế lũy tiến từng phần — ${regime === '2026_LAW_109' ? 'Luật 2026 (5 bậc)' : 'Luật 2025 (7 bậc)'}`,
                  `Progressive PIT Brackets — ${regime === '2026_LAW_109' ? '2026 Law 109 (5 tiers)' : '2025 Legacy (7 tiers)'}`,
                )}
              >
                <div className="overflow-x-auto -mx-4">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="hairline-b text-[11px] font-mono-num uppercase text-[var(--text-muted)] bg-[var(--bg-elevated)]/60">
                        <th className="text-left px-4 py-2">{t(lang, 'Bậc thu nhập tính thuế', 'Taxable Bracket')}</th>
                        <th className="text-right px-4 py-2">{t(lang, 'Thuế suất', 'Rate')}</th>
                        <th className="text-right px-4 py-2">{t(lang, 'Phần chịu thuế', 'Taxable Slice')}</th>
                        <th className="text-right px-4 py-2">{t(lang, 'Tiền thuế', 'Tax Due')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeResult.pitBrackets.map((b) => (
                        <tr key={b.label} className="hairline-b hover:bg-[var(--bg-elevated)]/40">
                          <td className="px-4 py-2 font-mono-num font-medium">{b.label}</td>
                          <td className="px-4 py-2 text-right font-mono-num text-amber-500">
                            {(b.rate * 100).toFixed(0)}%
                          </td>
                          <td className="px-4 py-2 text-right font-mono-num text-[var(--text-secondary)]">
                            {vnd(b.taxableSlice)}
                          </td>
                          <td className="px-4 py-2 text-right font-mono-num font-semibold">
                            {vnd(b.taxAmount)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-[var(--bg-elevated)]/70 font-semibold">
                        <td className="px-4 py-2.5" colSpan={2}>
                          {t(lang, 'Tổng Thuế TNCN phải nộp', 'Total Monthly PIT')}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-num">
                          {vnd(activeResult.taxableIncome)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-num text-amber-500">
                          {vnd(activeResult.totalPit)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Panel>

              {/* Side-by-side 2026 vs 2025 Comparison Table */}
              <Panel title={t(lang, 'So sánh song song Luật 2026 vs Luật 2025', 'Side-by-Side: 2026 Law 109 vs 2025 Legacy')}>
                <div className="overflow-x-auto -mx-4">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="hairline-b text-[11px] font-mono-num uppercase text-[var(--text-muted)] bg-[var(--bg-elevated)]/60">
                        <th className="text-left px-4 py-2">{t(lang, 'Khoản mục', 'Line Item')}</th>
                        <th className="text-right px-4 py-2 text-emerald-500">2026 Law 109</th>
                        <th className="text-right px-4 py-2">2025 Legacy</th>
                        <th className="text-right px-4 py-2">{t(lang, 'Chênh lệch', 'Delta')}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {[
                        [t(lang, 'Lương Gross', 'Gross Salary'), comparison.law2026.gross, comparison.law2025.gross],
                        [t(lang, 'BHXH + BHYT + BHTN', 'Total Insurance'), comparison.law2026.totalInsurance, comparison.law2025.totalInsurance],
                        [t(lang, 'Thu nhập tính thuế', 'Taxable Income'), comparison.law2026.taxableIncome, comparison.law2025.taxableIncome],
                        [t(lang, 'Thuế TNCN', 'Monthly PIT'), comparison.law2026.totalPit, comparison.law2025.totalPit],
                        [t(lang, 'Lương Net thực nhận', 'Net Take-Home'), comparison.law2026.net, comparison.law2025.net],
                        [t(lang, 'Tổng chi phí DN', 'Total Employer Cost'), comparison.law2026.totalEmployerCost, comparison.law2025.totalEmployerCost],
                      ].map(([label, v26, v25]) => {
                        const diff = Number(v26) - Number(v25);
                        return (
                          <tr key={String(label)} className="hairline-b">
                            <td className="px-4 py-2 font-sans text-[var(--text-secondary)]">{label}</td>
                            <td className="px-4 py-2 text-right font-semibold">{vnd(Number(v26))}</td>
                            <td className="px-4 py-2 text-right text-[var(--text-secondary)]">{vnd(Number(v25))}</td>
                            <td className={`px-4 py-2 text-right font-semibold ${diff === 0 ? 'text-[var(--text-muted)]' : 'text-amber-500'}`}>
                              {signedVnd(diff)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </>
          )}

          {subView === 'contractor' && (
            <Panel
              title={t(lang, 'So sánh Full-Time vs Freelance / Remote Contractor', 'Full-Time Employment vs Remote Contractor')}
              right={
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[var(--text-secondary)]">{t(lang, 'Tháng thưởng/năm:', 'Paid months/yr:')}</span>
                  <SegmentedTabs<string>
                    value={String(monthsPerYear)}
                    onChange={(v) => setMonthsPerYear(Number(v))}
                    options={[
                      { value: '12', label: '12M' },
                      { value: '13', label: '13M' },
                      { value: '14', label: '14M' },
                    ]}
                  />
                </div>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                <StatTile
                  label={t(lang, 'Full-Time Net / tháng', 'Full-Time Net / mo')}
                  value={vnd(contractorCmp.fullTimeMonthlyNet)}
                  sub={`${t(lang, 'Năm', 'Annual')} (${monthsPerYear}M): ${vnd(contractorCmp.fullTimeAnnualNet)}`}
                />
                <StatTile
                  label={t(lang, 'Contractor Khấu trừ 10%', 'Contractor (10% PIT)')}
                  value={vnd(contractorCmp.contractorPit10MonthlyNet)}
                  sub={`${t(lang, 'Chênh/tháng', 'Delta/mo')}: ${signedVnd(contractorCmp.monthlyCashDeltaPit10)}`}
                  tone="amber"
                />
                <StatTile
                  label={t(lang, 'Hộ Kinh Doanh IT (7%)', 'HKD IT Service (7%)')}
                  value={vnd(contractorCmp.contractorHkd7MonthlyNet)}
                  sub="5% VAT + 2% PIT"
                  tone="emerald"
                />
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {t(
                  lang,
                  `Nếu doanh nghiệp chi ngân sách tương đương Tổng chi phí DN (${vnd(activeResult.totalEmployerCost)}/tháng) cho hợp đồng Contractor B2B, thu nhập thực nhận có thể cao hơn đáng kể nhưng cần tự cân đối BHXH tự nguyện và bảo hiểm sức khỏe.`,
                  `If an employer allocates their full Employer Cost budget (${vnd(activeResult.totalEmployerCost)}/mo) to a B2B contractor engagement, net cashflow rises further — offset by self-funded health coverage and zero statutory severance.`,
                )}
              </p>
            </Panel>
          )}

          {subView === 'payslip' && (
            <div className="space-y-3">
              <div className="no-print flex items-center gap-3">
                <label className="text-xs text-[var(--text-secondary)]">
                  {t(lang, 'Tên nhân sự in trên phiếu:', 'Employee Name on Payslip:')}
                </label>
                <input
                  type="text"
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  className="input-pro rounded-lg px-3 py-1.5 text-sm w-64"
                />
              </div>
              <div className="print-only-container rounded-xl bg-white text-slate-900 border border-slate-200 p-6 sm:p-8 shadow-lg">
                <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                  <div>
                    <div className="text-xs font-mono-num uppercase tracking-widest text-amber-600 font-bold">
                      TVT STUDIO · PAYROLL STATEMENT
                    </div>
                    <h2 className="font-display text-2xl font-bold mt-1">
                      {t(lang, 'PHIẾU LƯƠNG CHI TIẾT (A4)', 'MONTHLY PAYSLIP STATEMENT')}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {regime === '2026_LAW_109'
                        ? 'Vietnam PIT Law 109/2025/QH15 (Effective 2026)'
                        : 'Vietnam PIT Legacy Law (2025)'}
                    </p>
                  </div>
                  <div className="text-right font-mono-num text-xs">
                    <div className="font-bold text-slate-900">{employeeName}</div>
                    <div className="text-slate-500">Region {region} · {dependents} Dep.</div>
                  </div>
                </div>

                <div className="mt-5 space-y-2 text-sm">
                  {[
                    [t(lang, 'Lương Gross thỏa thuận', 'Contract Gross Salary'), vnd(activeResult.gross), false],
                    ['BHXH (8.0%)', `-${vnd(activeResult.bhxh)}`, false],
                    ['BHYT (1.5%)', `-${vnd(activeResult.bhyt)}`, false],
                    ['BHTN (1.0%)', `-${vnd(activeResult.bhtn)}`, false],
                    [t(lang, 'Thu nhập trước thuế', 'Income Before Tax'), vnd(activeResult.incomeBeforeTax), true],
                    [t(lang, 'Giảm trừ gia cảnh (Bản thân + NPT)', 'Total Family Deductions'), `-${vnd(activeResult.selfDeduction + activeResult.dependentDeduction)}`, false],
                    [t(lang, 'Thu nhập tính thuế', 'Taxable Income'), vnd(activeResult.taxableIncome), false],
                    [t(lang, 'Thuế Thu nhập Cá nhân (TNCN)', 'Personal Income Tax (PIT)'), `-${vnd(activeResult.totalPit)}`, false],
                  ].map(([k, v, bold]) => (
                    <div
                      key={String(k)}
                      className={`flex justify-between py-1.5 border-b border-slate-100 ${bold ? 'font-semibold bg-slate-50 px-2 rounded' : ''}`}
                    >
                      <span className="text-slate-700">{k}</span>
                      <span className="font-mono-num">{v}</span>
                    </div>
                  ))}
                  <div className="flex justify-between items-center pt-3 mt-2 border-t-2 border-slate-900 text-base font-bold">
                    <span>{t(lang, 'THỰC LĨNH (NET TAKE-HOME)', 'NET TAKE-HOME PAY')}</span>
                    <span className="font-mono-num text-xl text-emerald-700">{vnd(activeResult.net)}</span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200 grid grid-cols-2 gap-4 text-xs text-slate-600">
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">Employer Statutory Contributions</div>
                    <div>BHXH (17.5%): <span className="font-mono-num">{vnd(activeResult.employerBhxh)}</span></div>
                    <div>BHYT (3.0%): <span className="font-mono-num">{vnd(activeResult.employerBhyt)}</span></div>
                    <div>BHTN (1.0%): <span className="font-mono-num">{vnd(activeResult.employerBhtn)}</span></div>
                    <div>Trade Union (2.0%): <span className="font-mono-num">{vnd(activeResult.employerTradeUnion)}</span></div>
                  </div>
                  <div className="text-right flex flex-col justify-end">
                    <div className="text-slate-500">Total Employer Cost</div>
                    <div className="font-mono-num text-base font-bold text-slate-900">
                      {vnd(activeResult.totalEmployerCost)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
