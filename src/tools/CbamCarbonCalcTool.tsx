import { useEffect, useMemo, useState } from 'react';
import {
  CBAM_CN_CATALOG,
  CBAM_PRESETS,
  EU_ETS_2026_QUARTERS,
  buildCbamCustomsSummaryMarkdown,
  buildCbamScheduleCsv,
  calculateCbamTariff,
  type CbamCalculationInput,
  type CbamCalculationResult,
  type CbamReportingMode,
  type CbamSectorId,
  type EuEtsQuarterId,
} from '../engines/cbamCarbonEngine';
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

function fmtEur(val: number, digits = 0): string {
  const sign = val < 0 ? '-' : '';
  return `${sign}€${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(val))}`;
}

function fmtCompactVnd(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)} tỷ ₫`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)} tr ₫`;
  return `${sign}${new Intl.NumberFormat('vi-VN').format(Math.round(abs))} ₫`;
}

function PhaseInTrajectorySvg({ result, lang }: { result: CbamCalculationResult; lang: Lang }) {
  const w = 660;
  const h = 210;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const data = result.yearlyTrajectory;
  const maxVal = Math.max(
    100,
    ...data.map((d) => Math.max(d.default30NetEur, d.selectedModeNetEur, d.verifiedNetEur)),
  );

  const xAt = (idx: number) => padL + (idx / Math.max(1, data.length - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const toPath = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`).join(' ');

  const default30Path = toPath(data.map((d) => d.default30NetEur));
  const selectedPath = toPath(data.map((d) => d.selectedModeNetEur));
  const verifiedPath = toPath(data.map((d) => d.verifiedNetEur));

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="space-y-2.5">
      <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto block"
          role="img"
          aria-label="EU CBAM 2026 to 2034 Liability Phase-In Trajectory"
        >
          {ticks.map((frac) => {
            const y = padT + plotH * (1 - frac);
            const labelVal = maxVal * frac;
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="currentColor"
                  opacity="0.1"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="currentColor"
                  opacity="0.6"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {labelVal >= 1000 ? `€${(labelVal / 1000).toFixed(0)}k` : `€${Math.round(labelVal)}`}
                </text>
              </g>
            );
          })}

          <path d={default30Path} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="5 3" />
          <path d={selectedPath} fill="none" stroke="#f59e0b" strokeWidth="2.75" />
          <path d={verifiedPath} fill="none" stroke="#10b981" strokeWidth="2.25" />

          {data.map((d, i) => {
            const x = xAt(i);
            const isSelectedYear = d.year === result.reportingYear;
            return (
              <g key={d.year}>
                {isSelectedYear && (
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + plotH}
                    stroke="#f59e0b"
                    strokeWidth="1.2"
                    opacity="0.55"
                  />
                )}
                <circle cx={x} cy={yAt(d.selectedModeNetEur)} r={isSelectedYear ? 4.5 : 2.8} fill="#f59e0b" />
                <circle cx={x} cy={yAt(d.verifiedNetEur)} r={2.5} fill="#10b981" />
                <text
                  x={x}
                  y={h - 14}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isSelectedYear ? '700' : '400'}
                  fill="currentColor"
                  opacity={isSelectedYear ? '0.95' : '0.6'}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {d.year}
                </text>
                <text
                  x={x}
                  y={h - 3}
                  textAnchor="middle"
                  fontSize="8.5"
                  fill="currentColor"
                  opacity="0.45"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {d.cbamPhaseInPct}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
          {t(lang, 'Kiểm định thực tế (0% phạt)', 'Verified Actuals (0% markup)')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-amber-500 inline-block" />
          {t(lang, 'Chế độ đang chọn', 'Selected Reporting Mode')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-rose-500 inline-block" />
          {t(lang, 'Mặc định +30% (2028+)', 'Default +30% Penalty')}
        </span>
      </div>
    </div>
  );
}

export function CbamCarbonCalcTool({
  lang,
  routeParams,
  onUpdateRouteParams,
}: {
  lang: Lang;
  routeParams?: Record<string, string>;
  onUpdateRouteParams?: (params: Record<string, string | undefined | null>) => void;
}) {
  const initialPreset =
    CBAM_PRESETS.find((p) => p.id === routeParams?.preset) ?? CBAM_PRESETS[0];

  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [input, setInput] = useState<CbamCalculationInput>({ ...initialPreset.input });
  const [sectorFilter, setSectorFilter] = useState<CbamSectorId>(() => {
    const prod = CBAM_CN_CATALOG.find((p) => p.cnCode === initialPreset.input.cnCode);
    return prod?.sector ?? 'steel';
  });

  useEffect(() => {
    if (routeParams?.preset) {
      const found = CBAM_PRESETS.find((p) => p.id === routeParams.preset);
      if (found && found.id !== activePresetId) {
        setActivePresetId(found.id);
        setInput({ ...found.input });
        const prod = CBAM_CN_CATALOG.find((p) => p.cnCode === found.input.cnCode);
        if (prod) setSectorFilter(prod.sector);
      }
    }
  }, [routeParams?.preset, activePresetId]);

  const result = useMemo(() => calculateCbamTariff(input), [input]);
  const summaryMd = useMemo(() => buildCbamCustomsSummaryMarkdown(input, result), [input, result]);
  const scheduleCsv = useMemo(() => buildCbamScheduleCsv(result), [result]);

  const sectorProducts = useMemo(
    () => CBAM_CN_CATALOG.filter((p) => p.sector === sectorFilter),
    [sectorFilter],
  );

  const handleSelectPreset = (presetId: string) => {
    const found = CBAM_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setInput({ ...found.input });
    const prod = CBAM_CN_CATALOG.find((p) => p.cnCode === found.input.cnCode);
    if (prod) setSectorFilter(prod.sector);
    onUpdateRouteParams?.({ preset: found.id });
  };

  const handleSelectSector = (nextSector: CbamSectorId) => {
    setSectorFilter(nextSector);
    const firstProd = CBAM_CN_CATALOG.find((p) => p.sector === nextSector);
    if (firstProd) {
      setInput((prev) => ({
        ...prev,
        cnCode: firstProd.cnCode,
        verifiedActualSee: firstProd.typicalVnVerifiedSee,
        fobValuePerTonneEur: firstProd.typicalFobEurPerTonne,
      }));
    }
  };

  const handleSelectCnCode = (cnCode: string) => {
    const prod = CBAM_CN_CATALOG.find((p) => p.cnCode === cnCode);
    if (!prod) return;
    setInput((prev) => ({
      ...prev,
      cnCode: prod.cnCode,
      verifiedActualSee: prod.typicalVnVerifiedSee,
      fobValuePerTonneEur: prod.typicalFobEurPerTonne,
    }));
  };

  return (
    <div className="space-y-5">
      <ToolHeader
        code="15"
        accent="amber"
        title={t(
          lang,
          'Ước Tính Thuế Carbon EU CBAM 2026 & Xuất Khẩu Việt Nam',
          'EU CBAM 2026 Carbon Tariff & Vietnam Export Estimator',
        )}
        subtitle={t(
          lang,
          'Giá EU ETS Q1–Q3/2026 (€75.36 / €75.28 / €82.32), mã CN Thép/Nhôm/Xi măng/Phân bón, so sánh phạt mặc định +10%/+20%/+30% vs kiểm định thực tế và khấu trừ tín chỉ ETS Việt Nam Điều 9.',
          'Real Q1–Q3 2026 EU ETS prices (€75.36 / €75.28 / €82.32), Steel/Aluminium/Cement/Fertilizer CN codes, +10%/+20%/+30% default markup vs verified actuals, and Vietnam Domestic ETS Article 9 credit deduction.',
        )}
        actions={
          <>
            <CopyButton
              text={summaryMd}
              label={t(lang, 'Chép Tóm Tắt Hải Quan', 'Copy Customs MD')}
              copiedLabel={t(lang, 'Đã chép', 'Copied')}
            />
            <button
              type="button"
              onClick={() =>
                downloadTextFile(`cbam-2026-2034-cn-${input.cnCode.replace(/\s+/g, '')}.csv`, scheduleCsv, 'text/csv;charset=utf-8')
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>CSV 2026–2034</span>
            </button>
          </>
        }
      />

      {/* Preset Bar */}
      <div className="flex flex-wrap gap-2">
        {CBAM_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleSelectPreset(preset.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              activePresetId === preset.id
                ? 'border-amber-600/45 bg-[var(--accent-amber-soft)] text-accent-amber'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {lang === 'vi' ? preset.labelVi : preset.labelEn}
          </button>
        ))}
      </div>

      {/* Top KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label={t(lang, 'Nghĩa Vụ CBAM Phải Nộp', 'Net CBAM Payable')}
          value={result.isOmnibusExempt ? '€0 (EXEMPT)' : fmtEur(result.effectivePayableEur, 0)}
          sub={
            result.isOmnibusExempt
              ? t(lang, 'Miễn trừ Omnibus <50 tấn/năm', 'Omnibus <50t/yr De Minimis')
              : `${fmtCompactVnd(result.effectivePayableVnd)} · ${result.grossCertificates.toFixed(0)} certs`
          }
          tone={result.isOmnibusExempt ? 'emerald' : 'amber'}
        />
        <StatTile
          label={t(lang, 'Tỷ Trọng Thuế / Giá Trị FOB', 'Tariff Burden % of FOB')}
          value={`${result.cbamBurdenPctOfFob.toFixed(2)}%`}
          sub={`${fmtEur(result.tariffPerTonneExportEur, 2)} / ${t(lang, 'tấn xuất khẩu', 'tonne exported')}`}
          tone={result.cbamBurdenPctOfFob > 8 ? 'rose' : 'cyan'}
        />
        <StatTile
          label={t(lang, 'Khấu Trừ ETS Việt Nam (Điều 9)', 'VN ETS Art. 9 Credit')}
          value={`-${fmtEur(result.article9CreditEur, 0)}`}
          sub={`${fmtCompactVnd(result.article9CreditVnd)} (${input.vnEtsCoveragePct}% @ €${input.vnCarbonPriceEurPerTonne.toFixed(2)}/t)`}
          tone="emerald"
        />
        <StatTile
          label={t(lang, 'Tiết Kiệm Khi Kiểm Định Thực Tế', 'Verified Actuals Savings')}
          value={fmtEur(result.verificationSavingsVsDefault10Eur, 0)}
          sub={`vs +10% · ${fmtEur(result.verificationSavingsVsDefault30Eur, 0)} vs +30%`}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left Configuration Column */}
        <div className="xl:col-span-5 space-y-4 min-w-0">
          <Panel title={t(lang, 'Thông Số Lô Hàng Xuất Khẩu & Giá EU ETS 2026', 'Export Shipment & 2026 EU ETS Parameters')}>
            <div className="space-y-4">
              {/* Sector Tabs */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Nhóm Hàng Chịu CBAM', 'CBAM Covered Sector')}
                </label>
                <SegmentedTabs<CbamSectorId>
                  value={sectorFilter}
                  onChange={handleSelectSector}
                  options={[
                    { value: 'steel', label: t(lang, 'Thép', 'Steel') },
                    { value: 'aluminium', label: t(lang, 'Nhôm', 'Aluminium') },
                    { value: 'cement', label: t(lang, 'Xi măng', 'Cement') },
                    { value: 'fertilizer', label: t(lang, 'Phân bón', 'Fertilizer') },
                  ]}
                />
              </div>

              {/* CN Code Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Mã Hải Quan EU (CN Code)', 'EU Combined Nomenclature (CN Code)')}
                </label>
                <select
                  value={input.cnCode}
                  onChange={(e) => handleSelectCnCode(e.target.value)}
                  className="input-pro w-full rounded-lg px-3 py-2 text-xs font-mono-num"
                >
                  {sectorProducts.map((p) => (
                    <option key={p.cnCode} value={p.cnCode}>
                      CN {p.cnCode} — {lang === 'vi' ? p.nameVi : p.nameEn} (Def {p.defaultSeeTco2PerTonne} tCO2/t)
                    </option>
                  ))}
                </select>
              </div>

              {/* EU ETS 2026 Quarter Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Giá Chứng Chỉ EU ETS 2026 (€/tCO2e)', 'EU ETS 2026 Certificate Price (€/tCO2e)')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {EU_ETS_2026_QUARTERS.map((q) => {
                    const active = input.quarterId === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() =>
                          setInput((prev) => ({ ...prev, quarterId: q.id as EuEtsQuarterId }))
                        }
                        className={`rounded-lg border px-2 py-1.5 text-center transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-600/45 bg-[var(--accent-amber-soft)] text-accent-amber font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <div className="text-[11px]">{q.label}</div>
                        <div className="font-mono-num text-[11px] font-bold">
                          €{q.id === 'CUSTOM' ? input.customEuEtsPriceEur.toFixed(0) : q.priceEurPerTonne.toFixed(2)}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {input.quarterId === 'CUSTOM' && (
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    value={input.customEuEtsPriceEur}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        customEuEtsPriceEur: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-3 py-1.5 font-mono-num text-xs mt-1.5"
                    aria-label="Custom EU ETS EUR per tonne"
                  />
                )}
              </div>

              {/* Export Volume, FOB & Year */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'Sản lượng (tấn)', 'Export Tonnes')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={input.exportTonnes}
                    onChange={(e) =>
                      setInput((prev) => ({ ...prev, exportTonnes: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'Giá FOB (€/tấn)', 'FOB Price (€/t)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={input.fobValuePerTonneEur}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        fobValuePerTonneEur: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'Năm khai báo', 'Reporting Year')}
                  </label>
                  <select
                    value={input.reportingYear}
                    onChange={(e) =>
                      setInput((prev) => ({ ...prev, reportingYear: Number(e.target.value) }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  >
                    {[2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034].map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Reporting Basis (+10/+20/+30 vs Verified) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t(lang, 'Phương Pháp Khai Báo Phát Thải (SEE)', 'Emissions Reporting Basis (SEE)')}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['verified_actual', t(lang, 'Kiểm định (0%)', 'Verified Actuals')],
                      ['default_10', t(lang, 'Mặc định +10%', 'Default +10% (2026)')],
                      ['default_20', t(lang, 'Mặc định +20%', 'Default +20% (2027)')],
                      ['default_30', t(lang, 'Mặc định +30%', 'Default +30% (2028+)')],
                    ] as [CbamReportingMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setInput((prev) => ({ ...prev, reportingMode: mode }))}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                        input.reportingMode === mode
                          ? mode === 'verified_actual'
                            ? 'border-emerald-600/45 bg-[var(--accent-emerald-soft)] text-accent-emerald'
                            : 'border-rose-600/45 bg-[var(--accent-rose-soft)] text-accent-rose'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Verified SEE & Vietnam Article 9 Credit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'SEE thực tế (tCO2/t)', 'Verified SEE (t/t)')}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={input.verifiedActualSee}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        verifiedActualSee: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'VN ETS Điều 9 (€/t)', 'VN ETS Art.9 (€/t)')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={input.vnCarbonPriceEurPerTonne}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        vnCarbonPriceEurPerTonne: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">
                    {t(lang, 'Độ phủ VN ETS (%)', 'VN ETS Coverage %')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    value={input.vnEtsCoveragePct}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        vnEtsCoveragePct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      }))
                    }
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
              </div>

              {/* Omnibus 50t Checkbox */}
              <label className="flex items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/50 px-3 py-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.applyOmnibus50tExemption}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      applyOmnibus50tExemption: e.target.checked,
                    }))
                  }
                  className="accent-amber-500"
                />
                <span className="text-[var(--text-secondary)]">
                  {t(
                    lang,
                    'Áp dụng ngưỡng miễn trừ CBAM Omnibus (< 50 tấn/năm)',
                    'Apply EU CBAM Omnibus De Minimis exemption (< 50 tonnes/yr)',
                  )}
                </span>
              </label>
            </div>
          </Panel>
        </div>

        {/* Right Analytics Column */}
        <div className="xl:col-span-7 space-y-4 min-w-0">
          {/* 4-Scenario Comparison Table */}
          <Panel
            title={t(lang, 'So Sánh Kiểm Định Thực Tế vs Phạt Mặc Định (+10% / +20% / +30%)', 'Verified Actuals vs Default Markup Penalty (+10% / +20% / +30%)')}
            right={
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                EU Bench {result.product.euBenchmarkTco2PerTonne} · Free {result.freeAllocationPct.toFixed(1)}%
              </span>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="hairline-b text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-mono-num">
                    <th className="py-2 pr-3">{t(lang, 'Chế Độ Khai Báo', 'Reporting Basis')}</th>
                    <th className="py-2 pr-3">SEE (t/t)</th>
                    <th className="py-2 pr-3">{t(lang, 'Tính Thuế', 'Chargeable')}</th>
                    <th className="py-2 pr-3">Art. 9 Credit</th>
                    <th className="py-2 pr-3">{t(lang, 'Phải Nộp (€)', 'Net Payable')}</th>
                    <th className="py-2">{t(lang, 'Chênh vs Thực tế', 'Penalty Delta')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num">
                  {result.scenarios.map((row) => {
                    const active = row.mode === input.reportingMode;
                    return (
                      <tr
                        key={row.mode}
                        onClick={() => setInput((prev) => ({ ...prev, reportingMode: row.mode }))}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-[var(--accent-amber-soft)]' : 'hover:bg-[var(--bg-elevated)]/60'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-sans font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {lang === 'vi' ? row.labelVi : row.labelEn}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{row.effectiveSee.toFixed(3)}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{row.chargeableSeePerTonne.toFixed(3)}</td>
                        <td className="py-2.5 pr-3 text-accent-emerald whitespace-nowrap">
                          -{fmtEur(row.article9CreditEur, 0)}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-[var(--text-primary)] whitespace-nowrap">
                          {fmtEur(row.netPayableEur, 0)}
                        </td>
                        <td className="py-2.5 whitespace-nowrap">
                          {row.mode === 'verified_actual' ? (
                            <span className="inline-flex items-center gap-1 text-accent-emerald">
                              <IconCheck className="w-3.5 h-3.5" />
                              BASE
                            </span>
                          ) : (
                            <span className="text-accent-rose font-semibold">
                              +{fmtEur(row.deltaVsVerifiedEur, 0)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* 2026-2034 Free Allocation Phase-Out Trajectory SVG */}
          <Panel
            title={t(lang, 'Lộ Trình Tăng Thuế CBAM 2026 → 2034 (Khi Bỏ Hạn Ngạch Miễn Phí EU)', '2026 → 2034 CBAM Free-Allocation Phase-Out Trajectory')}
            right={
              <span className="font-mono-num text-[11px] text-accent-amber">
                {result.reportingYear}: {result.cbamPhaseInPct}% Phase-In
              </span>
            }
          >
            <PhaseInTrajectorySvg result={result} lang={lang} />
          </Panel>

          {/* Formula Audit Breakdown */}
          <Panel title={t(lang, 'Chi Tiết Công Thức Hải Quan EU 2023/956 & Điều 9', 'Regulation (EU) 2023/956 & Article 9 Audit Breakdown')}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-lg bg-[var(--bg-elevated)]/55 border border-[var(--border-hairline)] p-2.5">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">
                  {t(lang, 'Tổng Phát Thải Nhúng', 'Total Embedded')}
                </div>
                <div className="font-mono-num font-bold text-[var(--text-primary)] mt-1">
                  {result.totalEmbeddedEmissionsTco2.toFixed(1)} tCO2e
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-elevated)]/55 border border-[var(--border-hairline)] p-2.5">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">
                  {t(lang, 'Trừ Miễn Phí EU', 'Free Alloc Ded.')}
                </div>
                <div className="font-mono-num font-bold text-accent-cyan mt-1">
                  -{result.freeAllocationDeductionPerTonne.toFixed(3)} t/t
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-elevated)]/55 border border-[var(--border-hairline)] p-2.5">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">
                  {t(lang, 'Chi Phí CBAM Gộp', 'Gross CBAM Cost')}
                </div>
                <div className="font-mono-num font-bold text-accent-amber mt-1">
                  {fmtEur(result.grossCbamCostEur, 0)}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-elevated)]/55 border border-[var(--border-hairline)] p-2.5">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">
                  {t(lang, 'Tổng Giá Trị FOB', 'Total FOB Value')}
                </div>
                <div className="font-mono-num font-bold text-[var(--text-primary)] mt-1">
                  {fmtEur(result.totalFobValueEur, 0)}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
