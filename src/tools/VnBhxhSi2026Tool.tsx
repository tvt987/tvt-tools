import { useMemo, useState } from 'react';
import {
  VN_2026_REGION_MIN_WAGE,
  calculateVnEmployerCost2026,
  exportVnEmployerCostCsv,
  type BhxhCapPolicy,
  type VnEmployerCostInput,
  type VnRegionId,
} from '../engines/v5/vnBhxhSi2026Engine';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload } from '../components/Icons';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader, downloadTextFile } from '../components/UiPrimitives';

function fmtVnd(v: number): string {
  return `${Math.round(v).toLocaleString('en-US')} ₫`;
}

export function VnBhxhSi2026Tool({ lang }: { lang: Lang }) {
  const [input, setInput] = useState<VnEmployerCostInput>({
    grossSalaryVnd: 45_000_000,
    insurableSalaryOverrideVnd: null,
    dependents: 1,
    region: 1,
    capPolicy: 'STATUTORY_46_8M',
    headcount: 5,
    bonusMonthsPerYear: 13,
    includeTradeUnion: true,
  });

  const res = useMemo(() => calculateVnEmployerCost2026(input), [input]);
  const csv = useMemo(() => exportVnEmployerCostCsv(res, input.headcount), [res, input.headcount]);

  const segments = [
    { label: t(lang, 'Thực Nhận Nhân Viên (Net)', 'Employee Net'), val: res.employeeNetVnd, color: '#10b981' },
    { label: t(lang, 'Thuế TNCN 2026', 'PIT 2026'), val: res.pit2026Vnd, color: '#f43f5e' },
    { label: t(lang, 'BH Nhân Viên (10.5%)', 'Employee SI (10.5%)'), val: res.employeeInsuranceTotalVnd, color: '#06b6d4' },
    { label: t(lang, 'BH + KPCĐ Công Ty (23.5%)', 'Employer SI+KPCD (23.5%)'), val: res.employerTotalStatutoryVnd, color: '#f59e0b' },
  ];
  const totalCost = Math.max(1, res.employerTotalMonthlyCostVnd);

  return (
    <div className="space-y-5">
      <ToolHeader
        code="27"
        accent="amber"
        title={t(lang, 'Chi Phí Chủ Doanh Nghiệp VN 2026 (BHXH 17.5% / BHYT 3% / BHTN 1% / KPCĐ 2%)', 'Vietnam 2026 Employer Total Cost (BHXH 17.5% / BHYT 3% / BHTN 1% / KPCD 2%)')}
        subtitle={t(
          lang,
          'Bóc tách toàn bộ ngân sách tuyển dụng 2026 tại Việt Nam: 23.5% nghĩa vụ doanh nghiệp (14% Hưu trí, 3% Ốm đau, 0.5% TNLĐ, 3% BHYT, 1% BHTN, 2% KPCĐ), trần vùng & thực nhận Net theo Luật TNCN 109/2025.',
          'Complete Vietnam 2026 Employer Cost-to-Company (CTC) calculator modeling statutory 23.5% employer payroll burden (BHXH 17.5%, BHYT 3%, BHTN 1%, KPCD 2%), regional caps, Law 109/2025 Net, and annual team budget.',
        )}
        actions={
          <div className="flex items-center gap-2">
            <CopyButton text={csv} label={t(lang, 'Chép CSV', 'Copy CSV')} copiedLabel={t(lang, 'Đã chép', 'Copied')} />
            <button
              type="button"
              onClick={() => downloadTextFile('vn-2026-employer-ctc.csv', csv, 'text/csv;charset=utf-8')}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-600/35 bg-[var(--accent-amber-soft)] text-accent-amber px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Tổng Chi Phí Công Ty / Tháng', 'Employer Total Cost / Mo')} value={fmtVnd(res.employerTotalMonthlyCostVnd)} sub={`+${fmtVnd(res.employerTotalStatutoryVnd)} (23.5% statutory)`} tone="amber" />
        <StatTile label={t(lang, 'Thực Nhận Nhân Viên (Net)', 'Employee Net Take-Home')} value={fmtVnd(res.employeeNetVnd)} sub={`${res.employeeNetShareOfCostPct}% of employer cost`} tone="emerald" />
        <StatTile label={t(lang, 'Hệ Số Chi Phí / Thực Nhận', 'Cost-to-Net Multiplier')} value={`${res.costToNetMultiplier}x`} sub={`${res.stateAndInsuranceSharePct}% tax & SI wedge`} tone="rose" />
        <StatTile label={t(lang, `Ngân Sách Team (${input.headcount} NS / Năm)`, `Annual Team Budget (${input.headcount} Staff)`)} value={`${(res.annualTeamEmployerCostVnd / 1_000_000_000).toFixed(2)}B ₫`} sub={`${input.bonusMonthsPerYear} months incl. Tet`} tone="cyan" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Thông Số Lương & Chính Sách BHXH 2026', 'Salary & 2026 Statutory Parameters')} className="lg:col-span-5">
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Lương Gross Hàng Tháng (VNĐ)', 'Monthly Gross Salary (VND)')}</label>
              <input
                type="number"
                step={1_000_000}
                min={0}
                value={input.grossSalaryVnd}
                onChange={(e) => setInput((p) => ({ ...p, grossSalaryVnd: Math.max(0, Number(e.target.value) || 0) }))}
                className="input-pro w-full rounded-lg px-3 py-2 font-mono-num text-sm font-semibold"
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {[20_000_000, 35_000_000, 55_000_000, 80_000_000, 120_000_000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setInput((p) => ({ ...p, grossSalaryVnd: v }))}
                    className="font-mono-num text-[10px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] cursor-pointer"
                  >
                    {v / 1_000_000}tr
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Vùng Lương Tối Thiểu', 'Minimum Wage Region')}</label>
                <select
                  value={input.region}
                  onChange={(e) => setInput((p) => ({ ...p, region: Number(e.target.value) as VnRegionId }))}
                  className="input-pro w-full rounded-lg px-2 py-1.5 font-mono-num"
                >
                  {([1, 2, 3, 4] as const).map((r) => (
                    <option key={r} value={r}>
                      {lang === 'vi' ? VN_2026_REGION_MIN_WAGE[r].labelVi : VN_2026_REGION_MIN_WAGE[r].labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Người Phụ Thuộc', 'Dependents')}</label>
                <input type="number" min={0} max={15} value={input.dependents} onChange={(e) => setInput((p) => ({ ...p, dependents: Math.max(0, Number(e.target.value) || 0) }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Quy Mô Team (NS)', 'Team Headcount')}</label>
                <input type="number" min={1} max={500} value={input.headcount} onChange={(e) => setInput((p) => ({ ...p, headcount: Math.max(1, Number(e.target.value) || 1) }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Số Tháng Lương/Năm', 'Pay Months / Year')}</label>
                <input type="number" min={12} max={18} step={0.5} value={input.bonusMonthsPerYear} onChange={(e) => setInput((p) => ({ ...p, bonusMonthsPerYear: Math.max(12, Number(e.target.value) || 12) }))} className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num" />
              </div>
            </div>

            <div>
              <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Trần Mức Tham Chiếu BHXH (20x)', 'BHXH Reference Cap (20x)')}</label>
              <SegmentedTabs<BhxhCapPolicy>
                value={input.capPolicy}
                onChange={(capPolicy) => setInput((p) => ({ ...p, capPolicy }))}
                options={[
                  { value: 'STATUTORY_46_8M', label: '46.8M (2.34tr x 20)' },
                  { value: 'PROJECTED_50_6M', label: '50.6M (2026 Proj.)' },
                ]}
              />
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={input.includeTradeUnion}
                onChange={(e) => setInput((p) => ({ ...p, includeTradeUnion: e.target.checked }))}
              />
              <span>{t(lang, 'Bao gồm Kinh Phí Công Đoàn (KPCĐ 2.0%)', 'Include Statutory Trade Union Fee (KPCD 2.0%)')}</span>
            </label>
          </div>
        </Panel>

        <Panel title={t(lang, 'Cấu Trúc Chi Phí Doanh Nghiệp & Khấu Trừ Chi Tiết', 'Employer CTC Stack & Statutory Line Items')} className="lg:col-span-7">
          <div className="space-y-4">
            {/* Stacked visual bar */}
            <div className="space-y-2">
              <div className="h-7 rounded-lg overflow-hidden flex bg-[var(--bg-elevated)]">
                {segments.map((s) => (
                  <div
                    key={s.label}
                    style={{ width: `${(s.val / totalCost) * 100}%`, backgroundColor: s.color }}
                    title={`${s.label}: ${fmtVnd(s.val)}`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                {segments.map((s) => (
                  <div key={s.label} className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="truncate text-[var(--text-secondary)]">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono-num border-collapse">
                <thead>
                  <tr className="hairline-b text-[var(--text-muted)] text-left">
                    <th className="py-2 pr-2">{t(lang, 'KHOẢN MỤC NGHĨA VỤ', 'STATUTORY COMPONENT')}</th>
                    <th className="py-2 pr-2 text-right">{t(lang, 'TỶ LỆ', 'RATE')}</th>
                    <th className="py-2 pr-2 text-right">{t(lang, 'MỨC ĐÓNG', 'CAP BASE')}</th>
                    <th className="py-2 text-right">{t(lang, 'SỐ TIỀN (VNĐ)', 'AMOUNT (VND)')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  <tr>
                    <td className="py-2 pr-2 font-sans font-semibold text-[var(--text-primary)]">{t(lang, 'Lương Gross hợp đồng', 'Contract Gross Salary')}</td>
                    <td className="py-2 pr-2 text-right">100.0%</td>
                    <td className="py-2 pr-2 text-right">-</td>
                    <td className="py-2 text-right font-bold">{fmtVnd(res.grossSalaryVnd)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans">{t(lang, 'DN · BHXH Hưu trí & Tử tuất', 'Employer · BHXH Retirement')}</td>
                    <td className="py-2 pr-2 text-right text-accent-amber">14.0%</td>
                    <td className="py-2 pr-2 text-right text-[var(--text-muted)]">{fmtVnd(res.bhxhBaseVnd)}</td>
                    <td className="py-2 text-right">{fmtVnd(res.employerBhxhRetirementVnd)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans">{t(lang, 'DN · BHXH Ốm đau, Thai sản & TNLĐ', 'Employer · BHXH Sickness + Accident')}</td>
                    <td className="py-2 pr-2 text-right text-accent-amber">3.5%</td>
                    <td className="py-2 pr-2 text-right text-[var(--text-muted)]">{fmtVnd(res.bhxhBaseVnd)}</td>
                    <td className="py-2 text-right">{fmtVnd(res.employerBhxhSicknessVnd + res.employerBhxhAccidentVnd)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans">{t(lang, 'DN · Bảo hiểm Y tế (BHYT)', 'Employer · Health Insurance (BHYT)')}</td>
                    <td className="py-2 pr-2 text-right text-accent-amber">3.0%</td>
                    <td className="py-2 pr-2 text-right text-[var(--text-muted)]">{fmtVnd(res.bhxhBaseVnd)}</td>
                    <td className="py-2 text-right">{fmtVnd(res.employerBhytVnd)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans">{t(lang, 'DN · Bảo hiểm Thất nghiệp (BHTN)', 'Employer · Unemployment (BHTN)')}</td>
                    <td className="py-2 pr-2 text-right text-accent-amber">1.0%</td>
                    <td className="py-2 pr-2 text-right text-[var(--text-muted)]">{fmtVnd(res.bhtnBaseVnd)}</td>
                    <td className="py-2 text-right">{fmtVnd(res.employerBhtnVnd)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans">{t(lang, 'DN · Kinh phí Công đoàn (KPCĐ)', 'Employer · Trade Union (KPCD)')}</td>
                    <td className="py-2 pr-2 text-right text-accent-amber">{input.includeTradeUnion ? '2.0%' : '0.0%'}</td>
                    <td className="py-2 pr-2 text-right text-[var(--text-muted)]">{fmtVnd(res.bhxhBaseVnd)}</td>
                    <td className="py-2 text-right">{fmtVnd(res.employerKpcdVnd)}</td>
                  </tr>
                  <tr className="bg-[var(--accent-amber-soft)]/50">
                    <td className="py-2 pr-2 font-sans font-bold text-accent-amber">{t(lang, 'TỔNG CHI PHÍ CÔNG TY / THÁNG', 'TOTAL EMPLOYER COST / MONTH')}</td>
                    <td className="py-2 pr-2 text-right font-bold text-accent-amber">+23.5%</td>
                    <td className="py-2 pr-2 text-right">-</td>
                    <td className="py-2 text-right font-bold text-accent-amber">{fmtVnd(res.employerTotalMonthlyCostVnd)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans">{t(lang, 'NLĐ · BHXH+BHYT+BHTN (10.5%) + TNCN 2026', 'Employee · SI (10.5%) + PIT 2026')}</td>
                    <td className="py-2 pr-2 text-right text-accent-rose">-</td>
                    <td className="py-2 pr-2 text-right text-[var(--text-muted)]">Tax: {fmtVnd(res.pit2026Vnd)}</td>
                    <td className="py-2 text-right text-accent-rose">-{fmtVnd(res.employeeInsuranceTotalVnd + res.pit2026Vnd)}</td>
                  </tr>
                  <tr className="bg-[var(--accent-emerald-soft)]/45">
                    <td className="py-2 pr-2 font-sans font-bold text-accent-emerald">{t(lang, 'THỰC NHẬN NHÂN VIÊN (NET)', 'EMPLOYEE NET TAKE-HOME')}</td>
                    <td className="py-2 pr-2 text-right font-bold text-accent-emerald">{res.employeeNetShareOfCostPct}%</td>
                    <td className="py-2 pr-2 text-right">-</td>
                    <td className="py-2 text-right font-bold text-accent-emerald">{fmtVnd(res.employeeNetVnd)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
