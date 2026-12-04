import { describe, expect, it } from 'vitest';
import {
  CBAM_CN_CATALOG,
  CBAM_PRESETS,
  DEFAULT_EUR_TO_VND,
  EU_ETS_2026_QUARTERS,
  buildCbamCustomsSummaryMarkdown,
  buildCbamScheduleCsv,
  calculateCbamTariff,
  getCbamPhaseInPct,
  getEuEtsPriceForQuarter,
  type CbamCalculationInput,
} from '../cbamCarbonEngine';

const BASE_STEEL_INPUT: CbamCalculationInput = {
  cnCode: '7208',
  exportTonnes: 2500,
  fobValuePerTonneEur: 580,
  quarterId: 'Q3_2026',
  customEuEtsPriceEur: 85,
  reportingYear: 2026,
  reportingMode: 'verified_actual',
  verifiedActualSee: 1.92,
  vnCarbonPriceEurPerTonne: 0,
  vnEtsCoveragePct: 100,
  applyOmnibus50tExemption: true,
  eurToVndRate: DEFAULT_EUR_TO_VND,
};

describe('Engine 15: EU CBAM 2026 Carbon Tariff & Vietnam Export Estimator', () => {
  it('uses authentic Q1-Q3 2026 EU ETS carbon prices (€75.36 / €75.28 / €82.32) and supports custom override', () => {
    expect(getEuEtsPriceForQuarter('Q1_2026', 90)).toBe(75.36);
    expect(getEuEtsPriceForQuarter('Q2_2026', 90)).toBe(75.28);
    expect(getEuEtsPriceForQuarter('Q3_2026', 90)).toBe(82.32);
    expect(getEuEtsPriceForQuarter('CUSTOM', 105.5)).toBe(105.5);
    expect(EU_ETS_2026_QUARTERS).toHaveLength(4);
  });

  it('covers all 4 required EU CBAM industrial sectors with authentic CN codes', () => {
    const sectors = new Set(CBAM_CN_CATALOG.map((p) => p.sector));
    expect(sectors).toEqual(new Set(['steel', 'aluminium', 'cement', 'fertilizer']));
    expect(CBAM_CN_CATALOG.some((p) => p.cnCode === '7208')).toBe(true);
    expect(CBAM_CN_CATALOG.some((p) => p.cnCode === '7601')).toBe(true);
    expect(CBAM_CN_CATALOG.some((p) => p.cnCode === '2523 29')).toBe(true);
    expect(CBAM_CN_CATALOG.some((p) => p.cnCode === '3102 10')).toBe(true);
  });

  it('follows the Regulation (EU) 2023/956 Art. 31 CBAM phase-in schedule from 2026 (2.5%) to 2034 (100%)', () => {
    expect(getCbamPhaseInPct(2026)).toBe(2.5);
    expect(getCbamPhaseInPct(2027)).toBe(5.0);
    expect(getCbamPhaseInPct(2028)).toBe(10.0);
    expect(getCbamPhaseInPct(2030)).toBe(48.5);
    expect(getCbamPhaseInPct(2034)).toBe(100.0);
  });

  it('computes exact hand-verified CBAM liability for Vietnam HRC Steel CN 7208 in Q3 2026', () => {
    const res = calculateCbamTariff(BASE_STEEL_INPUT);
    // Free alloc deduction = 1.37 * 0.975 = 1.33575
    // Chargeable SEE = 1.92 - 1.33575 = 0.58425 tCO2e/t
    // Certificates = 2500 * 0.58425 = 1460.625
    // Cost = 1460.625 * 82.32 = 120,238.65 EUR
    expect(res.freeAllocationDeductionPerTonne).toBeCloseTo(1.33575, 5);
    expect(res.chargeableSeePerTonne).toBeCloseTo(0.58425, 5);
    expect(res.grossCertificates).toBeCloseTo(1460.625, 4);
    expect(res.effectivePayableEur).toBeCloseTo(120238.65, 2);
  });

  it('increases CBAM liability monotonically across Verified < Default +10% < +20% < +30%', () => {
    const res = calculateCbamTariff(BASE_STEEL_INPUT);
    const [verified, d10, d20, d30] = res.scenarios;
    expect(verified.markupPct).toBe(0);
    expect(d10.markupPct).toBe(10);
    expect(d20.markupPct).toBe(20);
    expect(d30.markupPct).toBe(30);

    expect(verified.netPayableEur).toBeLessThan(d10.netPayableEur);
    expect(d10.netPayableEur).toBeLessThan(d20.netPayableEur);
    expect(d20.netPayableEur).toBeLessThan(d30.netPayableEur);
  });

  it('computes exact verification savings vs +10% and +30% default penalty tiers', () => {
    const res = calculateCbamTariff(BASE_STEEL_INPUT);
    const [verified, d10, , d30] = res.scenarios;
    expect(res.verificationSavingsVsDefault10Eur).toBeCloseTo(
      d10.netPayableEur - verified.netPayableEur,
      4,
    );
    expect(res.verificationSavingsVsDefault30Eur).toBeCloseTo(
      d30.netPayableEur - verified.netPayableEur,
      4,
    );
    expect(res.verificationSavingsVsDefault30Eur).toBeGreaterThan(
      res.verificationSavingsVsDefault10Eur,
    );
  });

  it('deducts Vietnam Domestic ETS Article 9 foreign-carbon-price credit accurately', () => {
    const noCredit = calculateCbamTariff({ ...BASE_STEEL_INPUT, vnCarbonPriceEurPerTonne: 0 });
    const withCredit = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      vnCarbonPriceEurPerTonne: 5.0,
      vnEtsCoveragePct: 80,
    });
    const expectedCredit = noCredit.grossCertificates * 0.8 * 5.0;
    expect(withCredit.article9CreditEur).toBeCloseTo(expectedCredit, 2);
    expect(withCredit.effectivePayableEur).toBeCloseTo(
      noCredit.grossCbamCostEur - expectedCredit,
      2,
    );
  });

  it('caps Vietnam Article 9 credit at gross CBAM cost so net payable is never negative', () => {
    const res = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      vnCarbonPriceEurPerTonne: 150, // higher than EU ETS €82.32
      vnEtsCoveragePct: 100,
    });
    expect(res.article9CreditEur).toBeCloseTo(res.grossCbamCostEur, 4);
    expect(res.effectivePayableEur).toBe(0);
  });

  it('applies EU CBAM Omnibus <50 tonnes de minimis exemption when enabled', () => {
    const smallExempt = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      exportTonnes: 49,
      applyOmnibus50tExemption: true,
    });
    expect(smallExempt.isOmnibusExempt).toBe(true);
    expect(smallExempt.effectivePayableEur).toBe(0);
    expect(smallExempt.netPayableBeforeExemptionEur).toBeGreaterThan(0);

    const threshold50 = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      exportTonnes: 50,
      applyOmnibus50tExemption: true,
    });
    expect(threshold50.isOmnibusExempt).toBe(false);
    expect(threshold50.effectivePayableEur).toBeGreaterThan(0);
  });

  it('bills <50 tonnes shipments normally when Omnibus exemption toggle is disabled', () => {
    const res = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      exportTonnes: 30,
      applyOmnibus50tExemption: false,
    });
    expect(res.isOmnibusExempt).toBe(false);
    expect(res.effectivePayableEur).toBeGreaterThan(0);
  });

  it('handles zero export tonnes gracefully without NaN or Infinity', () => {
    const res = calculateCbamTariff({ ...BASE_STEEL_INPUT, exportTonnes: 0 });
    expect(res.effectivePayableEur).toBe(0);
    expect(res.cbamBurdenPctOfFob).toBe(0);
    expect(res.tariffPerTonneExportEur).toBe(0);
    expect(Number.isFinite(res.effectivePayableVnd)).toBe(true);
  });

  it('converts net payable to VND and calculates accurate FOB tariff burden percentage', () => {
    const res = calculateCbamTariff(BASE_STEEL_INPUT);
    expect(res.effectivePayableVnd).toBeCloseTo(res.effectivePayableEur * DEFAULT_EUR_TO_VND, 2);
    expect(res.totalFobValueEur).toBe(2500 * 580);
    expect(res.cbamBurdenPctOfFob).toBeCloseTo(
      (res.effectivePayableEur / res.totalFobValueEur) * 100,
      5,
    );
  });

  it('prices carbon-intensive primary aluminium (CN 7601) strictly higher per tonne than Portland cement', () => {
    const alu = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      cnCode: '7601',
      reportingMode: 'default_10',
      exportTonnes: 1000,
    });
    const cem = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      cnCode: '2523 29',
      reportingMode: 'default_10',
      exportTonnes: 1000,
    });
    expect(alu.tariffPerTonneExportEur).toBeGreaterThan(cem.tariffPerTonneExportEur * 10);
  });

  it('projects a 9-year (2026-2034) monotonically rising trajectory as EU free allocation phases out', () => {
    const res = calculateCbamTariff(BASE_STEEL_INPUT);
    expect(res.yearlyTrajectory).toHaveLength(9);
    expect(res.yearlyTrajectory[0].year).toBe(2026);
    expect(res.yearlyTrajectory[8].year).toBe(2034);
    for (let i = 1; i < res.yearlyTrajectory.length; i += 1) {
      expect(res.yearlyTrajectory[i].verifiedNetEur).toBeGreaterThan(
        res.yearlyTrajectory[i - 1].verifiedNetEur,
      );
    }
  });

  it('yields higher CBAM liability in Q3 2026 (€82.32) than Q1 (€75.36) and Q2 (€75.28)', () => {
    const q1 = calculateCbamTariff({ ...BASE_STEEL_INPUT, quarterId: 'Q1_2026' }).effectivePayableEur;
    const q2 = calculateCbamTariff({ ...BASE_STEEL_INPUT, quarterId: 'Q2_2026' }).effectivePayableEur;
    const q3 = calculateCbamTariff({ ...BASE_STEEL_INPUT, quarterId: 'Q3_2026' }).effectivePayableEur;
    expect(q3).toBeGreaterThan(q1);
    expect(q1).toBeGreaterThan(q2);
  });

  it('exports Markdown customs summary with CN code, EU ETS price, Article 9 credit & scenario table', () => {
    const res = calculateCbamTariff({
      ...BASE_STEEL_INPUT,
      vnCarbonPriceEurPerTonne: 4.5,
    });
    const md = buildCbamCustomsSummaryMarkdown(
      { ...BASE_STEEL_INPUT, vnCarbonPriceEurPerTonne: 4.5 },
      res,
    );
    expect(md).toContain('CN 7208');
    expect(md).toContain('€82.32');
    expect(md).toContain('Article 9');
    expect(md).toContain('Default Values +30%');
  });

  it('exports 2026-2034 trajectory CSV with UTF-8 BOM and 10 lines (header + 9 years)', () => {
    const res = calculateCbamTariff(BASE_STEEL_INPUT);
    const csv = buildCbamScheduleCsv(res);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(10);
    expect(lines[1].startsWith('2026,2.5,97.5')).toBe(true);
    expect(lines[9].startsWith('2034,100.0,0.0')).toBe(true);
  });

  it('validates all 4 built-in Vietnam export presets cleanly', () => {
    expect(CBAM_PRESETS).toHaveLength(4);
    for (const preset of CBAM_PRESETS) {
      const r = calculateCbamTariff(preset.input);
      expect(r.effectivePayableEur).toBeGreaterThan(0);
      expect(r.article9CreditEur).toBeGreaterThan(0);
      expect(r.scenarios).toHaveLength(4);
    }
  });
});
