export type CbamSectorId = 'steel' | 'aluminium' | 'cement' | 'fertilizer';
export type EuEtsQuarterId = 'Q1_2026' | 'Q2_2026' | 'Q3_2026' | 'CUSTOM';
export type CbamReportingMode = 'verified_actual' | 'default_10' | 'default_20' | 'default_30';

export interface EuEtsQuarterPrice {
  id: EuEtsQuarterId;
  label: string;
  priceEurPerTonne: number;
  noteEn: string;
  noteVi: string;
}

export interface CbamCnProduct {
  cnCode: string;
  sector: CbamSectorId;
  nameEn: string;
  nameVi: string;
  defaultSeeTco2PerTonne: number; // Country/EU default direct + indirect SEE
  typicalVnVerifiedSee: number; // Typical Vietnam accredited installation SEE
  euBenchmarkTco2PerTonne: number; // EU ETS free allocation benchmark
  typicalFobEurPerTonne: number;
}

export interface CbamCalculationInput {
  cnCode: string;
  exportTonnes: number;
  fobValuePerTonneEur: number;
  quarterId: EuEtsQuarterId;
  customEuEtsPriceEur: number;
  reportingYear: number; // 2026..2034
  reportingMode: CbamReportingMode;
  verifiedActualSee: number; // exporter's measured SEE (tCO2e / tonne)
  vnCarbonPriceEurPerTonne: number; // Vietnam Domestic ETS / Article 9 credit (EUR/tCO2e)
  vnEtsCoveragePct: number; // 0..100% of embedded emissions covered domestically
  applyOmnibus50tExemption: boolean; // EU CBAM 2025/2026 Omnibus <50t importer exemption
  eurToVndRate: number;
}

export interface CbamScenarioRow {
  mode: CbamReportingMode;
  labelEn: string;
  labelVi: string;
  markupPct: number;
  effectiveSee: number;
  chargeableSeePerTonne: number;
  grossCertificates: number;
  grossCostEur: number;
  article9CreditEur: number;
  netPayableEur: number;
  netPayableVnd: number;
  deltaVsVerifiedEur: number;
}

export interface CbamYearlyProjection {
  year: number;
  cbamPhaseInPct: number;
  freeAllocPct: number;
  verifiedNetEur: number;
  selectedModeNetEur: number;
  default30NetEur: number;
}

export interface CbamCalculationResult {
  product: CbamCnProduct;
  euEtsPriceEur: number;
  reportingYear: number;
  cbamPhaseInPct: number;
  freeAllocationPct: number;
  freeAllocationDeductionPerTonne: number;
  effectiveSeePerTonne: number;
  markupPct: number;
  chargeableSeePerTonne: number;
  totalEmbeddedEmissionsTco2: number;
  grossCertificates: number;
  grossCbamCostEur: number;
  article9CreditEur: number;
  article9CreditVnd: number;
  netPayableBeforeExemptionEur: number;
  isOmnibusExempt: boolean;
  effectivePayableEur: number;
  effectivePayableVnd: number;
  tariffPerTonneExportEur: number;
  totalFobValueEur: number;
  cbamBurdenPctOfFob: number;
  verificationSavingsVsDefault10Eur: number;
  verificationSavingsVsDefault30Eur: number;
  scenarios: CbamScenarioRow[];
  yearlyTrajectory: CbamYearlyProjection[];
}

export interface CbamPreset {
  id: string;
  labelEn: string;
  labelVi: string;
  input: CbamCalculationInput;
}

export const DEFAULT_EUR_TO_VND = 27_600;

export const EU_ETS_2026_QUARTERS: readonly EuEtsQuarterPrice[] = [
  {
    id: 'Q1_2026',
    label: 'Q1 2026',
    priceEurPerTonne: 75.36,
    noteEn: 'Q1 2026 EU ETS Quarterly CBAM Certificate Price (€75.36/tCO2e)',
    noteVi: 'Giá chứng chỉ CBAM EU ETS Quý 1/2026 (€75.36/tCO2e)',
  },
  {
    id: 'Q2_2026',
    label: 'Q2 2026',
    priceEurPerTonne: 75.28,
    noteEn: 'Q2 2026 EU ETS Quarterly CBAM Certificate Price (€75.28/tCO2e)',
    noteVi: 'Giá chứng chỉ CBAM EU ETS Quý 2/2026 (€75.28/tCO2e)',
  },
  {
    id: 'Q3_2026',
    label: 'Q3 2026',
    priceEurPerTonne: 82.32,
    noteEn: 'Q3 2026 EU ETS Quarterly CBAM Certificate Price (€82.32/tCO2e)',
    noteVi: 'Giá chứng chỉ CBAM EU ETS Quý 3/2026 (€82.32/tCO2e)',
  },
  {
    id: 'CUSTOM',
    label: 'Custom €',
    priceEurPerTonne: 85.0,
    noteEn: 'Custom EU ETS forward auction price simulation',
    noteVi: 'Mô phỏng giá EU ETS tùy chỉnh theo hợp đồng kỳ hạn',
  },
];

// Regulation (EU) 2023/956 Art. 31 CBAM phase-in / Free Allocation phase-out schedule
export const CBAM_PHASE_IN_BY_YEAR: Readonly<Record<number, number>> = {
  2026: 2.5,
  2027: 5.0,
  2028: 10.0,
  2029: 22.5,
  2030: 48.5,
  2031: 61.0,
  2032: 73.5,
  2033: 86.0,
  2034: 100.0,
};

export const CBAM_CN_CATALOG: readonly CbamCnProduct[] = [
  // STEEL
  {
    cnCode: '7208',
    sector: 'steel',
    nameEn: 'Hot-Rolled Flat Steel (HRC)',
    nameVi: 'Thép cuộn cán nóng (HRC)',
    defaultSeeTco2PerTonne: 2.21,
    typicalVnVerifiedSee: 1.92,
    euBenchmarkTco2PerTonne: 1.37,
    typicalFobEurPerTonne: 580,
  },
  {
    cnCode: '7214',
    sector: 'steel',
    nameEn: 'Carbon Steel Bars & Rebar',
    nameVi: 'Thép thanh vằn & Thép xây dựng',
    defaultSeeTco2PerTonne: 1.98,
    typicalVnVerifiedSee: 1.48,
    euBenchmarkTco2PerTonne: 1.28,
    typicalFobEurPerTonne: 560,
  },
  {
    cnCode: '7219',
    sector: 'steel',
    nameEn: 'Stainless Steel Flat-Rolled',
    nameVi: 'Thép không gỉ cán phẳng (Inox)',
    defaultSeeTco2PerTonne: 3.45,
    typicalVnVerifiedSee: 2.85,
    euBenchmarkTco2PerTonne: 2.15,
    typicalFobEurPerTonne: 2350,
  },
  {
    cnCode: '7308',
    sector: 'steel',
    nameEn: 'Steel Structures & Wind Towers',
    nameVi: 'Kết cấu thép & Tháp điện gió',
    defaultSeeTco2PerTonne: 2.38,
    typicalVnVerifiedSee: 1.98,
    euBenchmarkTco2PerTonne: 1.42,
    typicalFobEurPerTonne: 1450,
  },
  // ALUMINIUM
  {
    cnCode: '7601',
    sector: 'aluminium',
    nameEn: 'Unwrought Primary Aluminium',
    nameVi: 'Nhôm nguyên sinh chưa gia công',
    defaultSeeTco2PerTonne: 11.8,
    typicalVnVerifiedSee: 9.4,
    euBenchmarkTco2PerTonne: 1.464,
    typicalFobEurPerTonne: 2450,
  },
  {
    cnCode: '7604',
    sector: 'aluminium',
    nameEn: 'Extruded Aluminium Bars & Profiles',
    nameVi: 'Nhôm thanh định hình ép đùn',
    defaultSeeTco2PerTonne: 8.95,
    typicalVnVerifiedSee: 6.2,
    euBenchmarkTco2PerTonne: 1.65,
    typicalFobEurPerTonne: 3200,
  },
  {
    cnCode: '7606',
    sector: 'aluminium',
    nameEn: 'Aluminium Plates, Sheets & Strip',
    nameVi: 'Nhôm tấm, lá & cuộn',
    defaultSeeTco2PerTonne: 9.4,
    typicalVnVerifiedSee: 6.8,
    euBenchmarkTco2PerTonne: 1.72,
    typicalFobEurPerTonne: 3050,
  },
  // CEMENT
  {
    cnCode: '2523 10',
    sector: 'cement',
    nameEn: 'Grey Cement Clinker',
    nameVi: 'Clinker xi măng xám',
    defaultSeeTco2PerTonne: 0.91,
    typicalVnVerifiedSee: 0.83,
    euBenchmarkTco2PerTonne: 0.766,
    typicalFobEurPerTonne: 58,
  },
  {
    cnCode: '2523 29',
    sector: 'cement',
    nameEn: 'Portland Cement (Other)',
    nameVi: 'Xi măng Portland xuất khẩu',
    defaultSeeTco2PerTonne: 0.78,
    typicalVnVerifiedSee: 0.69,
    euBenchmarkTco2PerTonne: 0.65,
    typicalFobEurPerTonne: 72,
  },
  // FERTILIZER
  {
    cnCode: '3102 10',
    sector: 'fertilizer',
    nameEn: 'Urea Fertilizer',
    nameVi: 'Phân đạm Urê',
    defaultSeeTco2PerTonne: 2.12,
    typicalVnVerifiedSee: 1.78,
    euBenchmarkTco2PerTonne: 1.57,
    typicalFobEurPerTonne: 370,
  },
  {
    cnCode: '3102 30',
    sector: 'fertilizer',
    nameEn: 'Ammonium Nitrate',
    nameVi: 'Phân bón Amoni Nitrat',
    defaultSeeTco2PerTonne: 2.85,
    typicalVnVerifiedSee: 2.35,
    euBenchmarkTco2PerTonne: 1.95,
    typicalFobEurPerTonne: 340,
  },
  {
    cnCode: '3105 20',
    sector: 'fertilizer',
    nameEn: 'NPK Mineral Fertilizers',
    nameVi: 'Phân bón khoáng hỗn hợp NPK',
    defaultSeeTco2PerTonne: 1.64,
    typicalVnVerifiedSee: 1.32,
    euBenchmarkTco2PerTonne: 1.15,
    typicalFobEurPerTonne: 460,
  },
];

export function getCbamProduct(cnCode: string): CbamCnProduct {
  return CBAM_CN_CATALOG.find((p) => p.cnCode === cnCode) ?? CBAM_CN_CATALOG[0];
}

export function getEuEtsPriceForQuarter(quarterId: EuEtsQuarterId, customPriceEur: number): number {
  if (quarterId === 'CUSTOM') {
    return Math.max(0, customPriceEur);
  }
  const found = EU_ETS_2026_QUARTERS.find((q) => q.id === quarterId);
  return found ? found.priceEurPerTonne : 75.36;
}

export function getCbamPhaseInPct(year: number): number {
  const clamped = Math.max(2026, Math.min(2034, Math.round(year)));
  return CBAM_PHASE_IN_BY_YEAR[clamped] ?? 2.5;
}

export function getMarkupPctForMode(mode: CbamReportingMode): number {
  switch (mode) {
    case 'verified_actual': return 0;
    case 'default_10': return 10;
    case 'default_20': return 20;
    case 'default_30': return 30;
  }
}

function computeSingleModeLiability(params: {
  mode: CbamReportingMode;
  product: CbamCnProduct;
  exportTonnes: number;
  euEtsPriceEur: number;
  freeAllocDeductionPerTonne: number;
  verifiedActualSee: number;
  vnCarbonPriceEurPerTonne: number;
  vnCoverageRatio: number;
  eurToVndRate: number;
}) {
  const markupPct = getMarkupPctForMode(params.mode);
  const effectiveSee =
    params.mode === 'verified_actual'
      ? Math.max(0, params.verifiedActualSee)
      : params.product.defaultSeeTco2PerTonne * (1 + markupPct / 100);

  const chargeableSeePerTonne = Math.max(0, effectiveSee - params.freeAllocDeductionPerTonne);
  const grossCertificates = params.exportTonnes * chargeableSeePerTonne;
  const grossCostEur = grossCertificates * params.euEtsPriceEur;

  // Article 9 Foreign Carbon Price Paid Credit (Vietnam Domestic ETS / Carbon Fee)
  const rawArticle9Credit =
    grossCertificates * params.vnCoverageRatio * Math.max(0, params.vnCarbonPriceEurPerTonne);
  const article9CreditEur = Math.min(grossCostEur, rawArticle9Credit);
  const netPayableEur = Math.max(0, grossCostEur - article9CreditEur);
  const netPayableVnd = netPayableEur * params.eurToVndRate;

  return {
    markupPct,
    effectiveSee,
    chargeableSeePerTonne,
    grossCertificates,
    grossCostEur,
    article9CreditEur,
    netPayableEur,
    netPayableVnd,
  };
}

const MODE_LABELS: Readonly<Record<CbamReportingMode, { en: string; vi: string }>> = {
  verified_actual: { en: 'Verified Actuals (0% Markup)', vi: 'Số liệu Kiểm định Thực tế (0% Phạt)' },
  default_10: { en: 'Default Values +10% (2026)', vi: 'Giá trị Mặc định +10% (2026)' },
  default_20: { en: 'Default Values +20% (2027)', vi: 'Giá trị Mặc định +20% (2027)' },
  default_30: { en: 'Default Values +30% (2028+)', vi: 'Giá trị Mặc định +30% (2028+)' },
};

export function calculateCbamTariff(input: CbamCalculationInput): CbamCalculationResult {
  const product = getCbamProduct(input.cnCode);
  const exportTonnes = Math.max(0, input.exportTonnes);
  const fobPerTonne = Math.max(0, input.fobValuePerTonneEur);
  const euEtsPriceEur = getEuEtsPriceForQuarter(input.quarterId, input.customEuEtsPriceEur);
  const reportingYear = Math.max(2026, Math.min(2034, Math.round(input.reportingYear)));
  const cbamPhaseInPct = getCbamPhaseInPct(reportingYear);
  const freeAllocationPct = 100 - cbamPhaseInPct;
  const freeAllocationDeductionPerTonne =
    product.euBenchmarkTco2PerTonne * (freeAllocationPct / 100);
  const vnCoverageRatio = Math.max(0, Math.min(100, input.vnEtsCoveragePct)) / 100;
  const eurToVndRate = Math.max(1, input.eurToVndRate);

  const modes: CbamReportingMode[] = [
    'verified_actual',
    'default_10',
    'default_20',
    'default_30',
  ];

  const verifiedCalc = computeSingleModeLiability({
    mode: 'verified_actual',
    product,
    exportTonnes,
    euEtsPriceEur,
    freeAllocDeductionPerTonne: freeAllocationDeductionPerTonne,
    verifiedActualSee: input.verifiedActualSee,
    vnCarbonPriceEurPerTonne: input.vnCarbonPriceEurPerTonne,
    vnCoverageRatio,
    eurToVndRate,
  });

  const scenarios: CbamScenarioRow[] = modes.map((mode) => {
    const calc = computeSingleModeLiability({
      mode,
      product,
      exportTonnes,
      euEtsPriceEur,
      freeAllocDeductionPerTonne: freeAllocationDeductionPerTonne,
      verifiedActualSee: input.verifiedActualSee,
      vnCarbonPriceEurPerTonne: input.vnCarbonPriceEurPerTonne,
      vnCoverageRatio,
      eurToVndRate,
    });
    return {
      mode,
      labelEn: MODE_LABELS[mode].en,
      labelVi: MODE_LABELS[mode].vi,
      ...calc,
      deltaVsVerifiedEur: calc.netPayableEur - verifiedCalc.netPayableEur,
    };
  });

  const selected = scenarios.find((s) => s.mode === input.reportingMode) ?? scenarios[0];
  const default10 = scenarios.find((s) => s.mode === 'default_10')!;
  const default30 = scenarios.find((s) => s.mode === 'default_30')!;

  const isOmnibusExempt = input.applyOmnibus50tExemption && exportTonnes < 50;
  const effectivePayableEur = isOmnibusExempt ? 0 : selected.netPayableEur;
  const effectivePayableVnd = effectivePayableEur * eurToVndRate;
  const totalFobValueEur = exportTonnes * fobPerTonne;
  const cbamBurdenPctOfFob =
    totalFobValueEur > 0 ? (effectivePayableEur / totalFobValueEur) * 100 : 0;
  const tariffPerTonneExportEur = exportTonnes > 0 ? effectivePayableEur / exportTonnes : 0;

  // Build 2026..2034 free allocation phase-out trajectory
  const yearlyTrajectory: CbamYearlyProjection[] = [];
  for (let year = 2026; year <= 2034; year += 1) {
    const phaseIn = getCbamPhaseInPct(year);
    const freePct = 100 - phaseIn;
    const freeDed = product.euBenchmarkTco2PerTonne * (freePct / 100);

    const vYear = computeSingleModeLiability({
      mode: 'verified_actual',
      product,
      exportTonnes,
      euEtsPriceEur,
      freeAllocDeductionPerTonne: freeDed,
      verifiedActualSee: input.verifiedActualSee,
      vnCarbonPriceEurPerTonne: input.vnCarbonPriceEurPerTonne,
      vnCoverageRatio,
      eurToVndRate,
    });
    const selYear = computeSingleModeLiability({
      mode: input.reportingMode,
      product,
      exportTonnes,
      euEtsPriceEur,
      freeAllocDeductionPerTonne: freeDed,
      verifiedActualSee: input.verifiedActualSee,
      vnCarbonPriceEurPerTonne: input.vnCarbonPriceEurPerTonne,
      vnCoverageRatio,
      eurToVndRate,
    });
    const d30Year = computeSingleModeLiability({
      mode: 'default_30',
      product,
      exportTonnes,
      euEtsPriceEur,
      freeAllocDeductionPerTonne: freeDed,
      verifiedActualSee: input.verifiedActualSee,
      vnCarbonPriceEurPerTonne: input.vnCarbonPriceEurPerTonne,
      vnCoverageRatio,
      eurToVndRate,
    });

    yearlyTrajectory.push({
      year,
      cbamPhaseInPct: phaseIn,
      freeAllocPct: freePct,
      verifiedNetEur: isOmnibusExempt ? 0 : vYear.netPayableEur,
      selectedModeNetEur: isOmnibusExempt ? 0 : selYear.netPayableEur,
      default30NetEur: isOmnibusExempt ? 0 : d30Year.netPayableEur,
    });
  }

  return {
    product,
    euEtsPriceEur,
    reportingYear,
    cbamPhaseInPct,
    freeAllocationPct,
    freeAllocationDeductionPerTonne,
    effectiveSeePerTonne: selected.effectiveSee,
    markupPct: selected.markupPct,
    chargeableSeePerTonne: selected.chargeableSeePerTonne,
    totalEmbeddedEmissionsTco2: exportTonnes * selected.effectiveSee,
    grossCertificates: selected.grossCertificates,
    grossCbamCostEur: selected.grossCostEur,
    article9CreditEur: selected.article9CreditEur,
    article9CreditVnd: selected.article9CreditEur * eurToVndRate,
    netPayableBeforeExemptionEur: selected.netPayableEur,
    isOmnibusExempt,
    effectivePayableEur,
    effectivePayableVnd,
    tariffPerTonneExportEur,
    totalFobValueEur,
    cbamBurdenPctOfFob,
    verificationSavingsVsDefault10Eur: Math.max(0, default10.netPayableEur - verifiedCalc.netPayableEur),
    verificationSavingsVsDefault30Eur: Math.max(0, default30.netPayableEur - verifiedCalc.netPayableEur),
    scenarios,
    yearlyTrajectory,
  };
}

export function buildCbamCustomsSummaryMarkdown(
  input: CbamCalculationInput,
  result: CbamCalculationResult,
): string {
  const lines = [
    '# EU CBAM 2026 Carbon Tariff & Vietnam Export Customs Summary',
    '',
    `- **CN Code & Product:** \`CN ${result.product.cnCode}\` — ${result.product.nameEn} (${result.product.sector.toUpperCase()})`,
    `- **Export Volume:** ${input.exportTonnes.toLocaleString('en-US')} tonnes (FOB €${result.totalFobValueEur.toLocaleString('en-US', { maximumFractionDigits: 0 })})`,
    `- **EU ETS Reference Price (${input.quarterId}):** €${result.euEtsPriceEur.toFixed(2)} / tCO2e`,
    `- **Reporting Year / Free Allocation:** ${result.reportingYear} (${result.freeAllocationPct.toFixed(1)}% EU Benchmark free allocation, ${result.cbamPhaseInPct.toFixed(1)}% CBAM phase-in)`,
    `- **Effective SEE:** ${result.effectiveSeePerTonne.toFixed(3)} tCO2e/t (Markup: +${result.markupPct}%)`,
    `- **Chargeable SEE after Free Allocation:** ${result.chargeableSeePerTonne.toFixed(3)} tCO2e/t`,
    `- **Gross CBAM Certificates:** ${result.grossCertificates.toFixed(1)} certificates (€${result.grossCbamCostEur.toLocaleString('en-US', { maximumFractionDigits: 2 })})`,
    `- **Vietnam Domestic ETS Credit (Article 9):** -€${result.article9CreditEur.toLocaleString('en-US', { maximumFractionDigits: 2 })} (${input.vnEtsCoveragePct}% coverage @ €${input.vnCarbonPriceEurPerTonne.toFixed(2)}/t)`,
    `- **Net CBAM Payable:** **€${result.effectivePayableEur.toLocaleString('en-US', { maximumFractionDigits: 2 })}** (${Math.round(result.effectivePayableVnd).toLocaleString('vi-VN')} VND · ${result.cbamBurdenPctOfFob.toFixed(2)}% of FOB)`,
    `- **Omnibus <50t Exemption:** ${result.isOmnibusExempt ? 'APPLIED (€0 Payable)' : 'Not Exempt (>= 50 tonnes)'}`,
    '',
    '## Default Markup Penalty Comparison',
    '',
    '| Mode | Effective SEE | Certificates | Art. 9 Credit | Net Payable (€) |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...result.scenarios.map(
      (s) =>
        `| ${s.labelEn} | ${s.effectiveSee.toFixed(3)} | ${s.grossCertificates.toFixed(1)} | -€${s.article9CreditEur.toFixed(0)} | €${s.netPayableEur.toFixed(2)} |`,
    ),
    '',
    '_Generated 100% locally by TVT Pro Tools v4.0 (Engine 15 · cbam-carbon-calc)._',
  ];
  return lines.join('\n');
}

export function buildCbamScheduleCsv(result: CbamCalculationResult): string {
  const header = 'Year,CBAM_PhaseIn_Pct,Free_Alloc_Pct,Verified_Actual_EUR,Selected_Mode_EUR,Default_30pct_EUR';
  const rows = result.yearlyTrajectory.map(
    (y) =>
      `${y.year},${y.cbamPhaseInPct.toFixed(1)},${y.freeAllocPct.toFixed(1)},${y.verifiedNetEur.toFixed(2)},${y.selectedModeNetEur.toFixed(2)},${y.default30NetEur.toFixed(2)}`,
  );
  return `\uFEFF${header}\n${rows.join('\n')}\n`;
}

export const CBAM_PRESETS: readonly CbamPreset[] = [
  {
    id: 'vn-steel-hrc-2500t',
    labelEn: 'VN Steel HRC 2,500t (Q3 2026)',
    labelVi: 'Thép HRC VN 2.500 tấn (Q3 2026)',
    input: {
      cnCode: '7208',
      exportTonnes: 2500,
      fobValuePerTonneEur: 580,
      quarterId: 'Q3_2026',
      customEuEtsPriceEur: 85,
      reportingYear: 2026,
      reportingMode: 'default_10',
      verifiedActualSee: 1.92,
      vnCarbonPriceEurPerTonne: 4.5,
      vnEtsCoveragePct: 100,
      applyOmnibus50tExemption: true,
      eurToVndRate: DEFAULT_EUR_TO_VND,
    },
  },
  {
    id: 'vn-aluminium-400t',
    labelEn: 'VN Extruded Aluminium 400t (Q2 2026)',
    labelVi: 'Nhôm định hình VN 400 tấn (Q2 2026)',
    input: {
      cnCode: '7604',
      exportTonnes: 400,
      fobValuePerTonneEur: 3200,
      quarterId: 'Q2_2026',
      customEuEtsPriceEur: 85,
      reportingYear: 2026,
      reportingMode: 'verified_actual',
      verifiedActualSee: 6.2,
      vnCarbonPriceEurPerTonne: 4.5,
      vnEtsCoveragePct: 80,
      applyOmnibus50tExemption: true,
      eurToVndRate: DEFAULT_EUR_TO_VND,
    },
  },
  {
    id: 'vn-cement-10000t',
    labelEn: 'VN Portland Cement 10,000t (Q1 2026)',
    labelVi: 'Xi măng Portland VN 10.000 tấn (Q1 2026)',
    input: {
      cnCode: '2523 29',
      exportTonnes: 10000,
      fobValuePerTonneEur: 72,
      quarterId: 'Q1_2026',
      customEuEtsPriceEur: 85,
      reportingYear: 2026,
      reportingMode: 'default_20',
      verifiedActualSee: 0.69,
      vnCarbonPriceEurPerTonne: 3.8,
      vnEtsCoveragePct: 100,
      applyOmnibus50tExemption: true,
      eurToVndRate: DEFAULT_EUR_TO_VND,
    },
  },
  {
    id: 'vn-urea-fertilizer-1500t',
    labelEn: 'VN Urea Fertilizer 1,500t (2030 Phase-In)',
    labelVi: 'Phân đạm Urê VN 1.500 tấn (Mốc 2030)',
    input: {
      cnCode: '3102 10',
      exportTonnes: 1500,
      fobValuePerTonneEur: 370,
      quarterId: 'Q3_2026',
      customEuEtsPriceEur: 95,
      reportingYear: 2030,
      reportingMode: 'default_30',
      verifiedActualSee: 1.78,
      vnCarbonPriceEurPerTonne: 8.0,
      vnEtsCoveragePct: 100,
      applyOmnibus50tExemption: true,
      eurToVndRate: DEFAULT_EUR_TO_VND,
    },
  },
];
