import { describe, expect, it } from 'vitest';
import {
  buildVietQrImageUrl,
  buildVietQrPayload,
  crc16CcittFalse,
  decodeEmvTlv,
  parseBatchCsvLines,
} from './vietqr';
import {
  calculateGrossToNet,
  calculateNetToGross,
  calculateProgressivePit,
  compare2026Vs2025,
  compareContractorVsFullTime,
  exportPayslipCsv,
  TAX_REGIMES,
} from './grossNetVn';
import {
  calculateInvoiceTotals,
  DEFAULT_INVOICE,
  exportInvoiceMarkdown,
} from './invoice';
import {
  calculateSavingsPercent,
  computeCoverCrop,
  formatFileSize,
} from './imageStudio';
import {
  calculateAnnuityPmt,
  calculateDecliningBalanceSchedule,
  calculateFlatRateSchedule,
  calculateStartupEconomics,
  exportAmortizationCsv,
} from './financeLab';
import {
  evaluateJsonPath,
  formatJson,
  generateCSharpDotNet10,
  generatePydanticV2,
  generateTypeScript,
  generateZodSchema,
  minifyJson,
  SAMPLE_JSON_PAYLOAD,
} from './schemaForge';
import {
  analyzePasswordEntropy,
  base64UrlDecode,
  base64UrlEncode,
  computeHash,
  computeHmacSha256Hex,
  decodeJwt,
  generateUuidV4,
  generateUuidV7,
  signJwtHs256,
  verifyJwtHs256,
} from './cryptoLab';
import {
  analyzeRedosRisk,
  executeRegex,
  REGEX_PRESETS,
} from './regexLab';
import {
  formatSql,
  layoutErdDiagram,
  lintSql,
  parseSqlDdlToErd,
  renderErdToStandaloneSvg,
  SAMPLE_SQL_DDL,
} from './sqlStudio';
import {
  autoFixContrast,
  buildElevationShadowCss,
  buildGlassmorphismCss,
  contrastRatio,
  evaluateWcag,
  generateOklchScale,
  generateTailwindV4Theme,
} from './designTokens';

describe('1. VietQR EMVCo Pro Engine', () => {
  it('computes standard CRC16-CCITT-FALSE check value 29B1 for "123456789"', () => {
    expect(crc16CcittFalse('123456789')).toBe('29B1');
  });

  it('builds valid dynamic EMVCo VietQR payload with NAPAS GUID A000000727 and valid CRC', () => {
    const payload = buildVietQrPayload({
      bankBin: '970407',
      accountNumber: '19077742964012',
      accountName: 'TRUONG VAN TINH',
      amount: 1_500_000,
      memo: 'Thanh toán TVTORD9821',
    });

    expect(payload.startsWith('000201010212')).toBe(true);
    expect(payload).toContain('A000000727');
    expect(payload).toContain('970407');
    expect(payload).toContain('19077742964012');
    expect(payload).toContain('QRIBFTTA');
    expect(payload).toContain('5303704');
    expect(payload).toContain('54071500000');

    const decoded = decodeEmvTlv(payload);
    expect(decoded.crcValid).toBe(true);
    expect(decoded.bankBin).toBe('970407');
    expect(decoded.accountNumber).toBe('19077742964012');
    expect(decoded.amount).toBe(1_500_000);
    expect(decoded.memo).toBe('Thanh toan TVTORD9821');
  });

  it('builds static QR (Tag 01 = 11) with no amount tag when amount is 0', () => {
    const payload = buildVietQrPayload({
      bankBin: '970436',
      accountNumber: '0071001234567',
      accountName: 'TEST USER',
      amount: 0,
    });
    expect(payload.startsWith('000201010211')).toBe(true);
    const decoded = decodeEmvTlv(payload);
    expect(decoded.amount).toBeUndefined();
    expect(decoded.crcValid).toBe(true);
  });

  it('detects tampered EMVCo payload CRC mismatch', () => {
    const payload = buildVietQrPayload({
      bankBin: '970407',
      accountNumber: '19077742964012',
      accountName: 'TRUONG VAN TINH',
      amount: 500_000,
    });
    const tampered = payload.slice(0, -1) + (payload.endsWith('0') ? '1' : '0');
    const decoded = decodeEmvTlv(tampered);
    expect(decoded.crcValid).toBe(false);
  });

  it('parses Batch CSV lines into valid VietQR items and builds img.vietqr.io URLs', () => {
    const csv = [
      'OrderCode,Amount,Note',
      'TVTORD1001,250000,Goi Pro',
      'TVTORD1002,1200000',
      '# comment line',
      'INVALID,abc',
    ].join('\n');
    const items = parseBatchCsvLines(csv, '970407', '19077742964012', 'TRUONG VAN TINH');
    expect(items).toHaveLength(2);
    expect(items[0].orderCode).toBe('TVTORD1001');
    expect(items[0].amount).toBe(250_000);
    expect(decodeEmvTlv(items[0].payload).crcValid).toBe(true);
    expect(items[0].imageUrl).toContain('https://img.vietqr.io/image/970407-19077742964012-compact2.png');
    expect(buildVietQrImageUrl({ bankBin: '970407', accountNumber: '19077742964012', accountName: 'TRUONG VAN TINH', amount: 100000 })).toContain('amount=100000');
  });
});

describe('2. Vietnam Gross <-> Net Salary & Tax Pro 2026 Engine', () => {
  it('charges 0 PIT under 2026 Law 109/2025 when income after insurance is <= 15.5M VND', () => {
    const res = calculateGrossToNet({
      amount: 17_000_000,
      dependents: 0,
      region: 1,
      regime: '2026_LAW_109',
    });
    expect(res.totalPit).toBe(0);
    expect(res.taxableIncome).toBe(0);
    expect(res.net).toBe(res.incomeBeforeTax);
  });

  it('computes exact 5-bracket progressive PIT under 2026 Law 109/2025 on 80M taxable income', () => {
    const { total, breakdown } = calculateProgressivePit(
      80_000_000,
      TAX_REGIMES['2026_LAW_109'].brackets,
    );
    // 10M*5% (0.5M) + 20M*10% (2M) + 30M*20% (6M) + 20M*30% (6M) = 14.5M
    expect(breakdown).toHaveLength(5);
    expect(total).toBe(14_500_000);
  });

  it('applies 2026 insurance caps: BHXH/BHYT capped at 50.6M and Region I BHTN at 106.2M', () => {
    const res = calculateGrossToNet({
      amount: 150_000_000,
      dependents: 1,
      region: 1,
      regime: '2026_LAW_109',
    });
    expect(res.bhxh).toBe(Math.round(50_600_000 * 0.08));
    expect(res.bhyt).toBe(Math.round(50_600_000 * 0.015));
    expect(res.bhtn).toBe(Math.round(5_310_000 * 20 * 0.01));
    expect(res.dependentDeduction).toBe(6_200_000);
  });

  it('proves 2026 Law 109/2025 saves meaningful PIT compared to Legacy 2025 Law', () => {
    const cmp = compare2026Vs2025('gross-to-net', {
      amount: 45_000_000,
      dependents: 1,
      region: 1,
    });
    expect(cmp.law2026.totalPit).toBeLessThan(cmp.law2025.totalPit);
    expect(cmp.monthlyNetGain).toBeGreaterThan(1_000_000);
    expect(cmp.annualNetGain).toBe(cmp.monthlyNetGain * 12);
  });

  it('solves Net -> Gross via binary search accurate within <= 1 VND across salary tiers', () => {
    for (const targetNet of [18_000_000, 45_000_000, 115_000_000]) {
      const solved = calculateNetToGross({
        amount: targetNet,
        dependents: 1,
        region: 1,
        regime: '2026_LAW_109',
      });
      expect(Math.abs(solved.net - targetNet)).toBeLessThanOrEqual(1);
    }
  });

  it('computes contractor vs full-time comparison and UTF-8 BOM CSV export', () => {
    const ft = calculateGrossToNet({
      amount: 50_000_000,
      dependents: 0,
      region: 1,
      regime: '2026_LAW_109',
    });
    const cmp = compareContractorVsFullTime(ft, 13);
    expect(cmp.contractorPit10MonthlyNet).toBe(45_000_000);
    expect(cmp.contractorHkd7MonthlyNet).toBe(46_500_000);
    const csv = exportPayslipCsv(ft);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Net Take-Home Salary');
  });
});

describe('3. Commercial Invoice & Quote PDF A4 Builder Engine', () => {
  it('computes subtotal, discount, VAT, and grand total accurately', () => {
    const totals = calculateInvoiceTotals({
      ...DEFAULT_INVOICE,
      discountPercent: 10,
      vatRate: 8,
    });
    // Default subtotal: 2*18.5M + 12M + 6.5M = 55.5M
    expect(totals.subtotal).toBe(55_500_000);
    expect(totals.discountAmount).toBe(5_550_000);
    expect(totals.taxableAmount).toBe(49_950_000);
    expect(totals.vatAmount).toBe(3_996_000);
    expect(totals.grandTotal).toBe(53_946_000);
  });

  it('converts USD invoice total into VND equivalent for VietQR settlement', () => {
    const totals = calculateInvoiceTotals({
      ...DEFAULT_INVOICE,
      currency: 'USD',
      usdToVndRate: 25_000,
      vatRate: 0,
      discountPercent: 0,
      items: [{ id: '1', description: 'Consulting', unit: 'Hr', quantity: 10, unitPrice: 100 }],
    });
    expect(totals.grandTotal).toBe(1000);
    expect(totals.grandTotalVnd).toBe(25_000_000);
  });

  it('exports commercial invoice markdown with UTF-8 BOM and VietQR bank metadata', () => {
    const totals = calculateInvoiceTotals(DEFAULT_INVOICE);
    const md = exportInvoiceMarkdown(DEFAULT_INVOICE, totals);
    expect(md.startsWith('\uFEFF')).toBe(true);
    expect(md).toContain(DEFAULT_INVOICE.invoiceNumber);
    expect(md).toContain('19077742964012');
  });
});

describe('4. Web Image Optimizer & Social Kit Engine', () => {
  it('center-crops landscape 1600x900 into 1200x1200 square', () => {
    const crop = computeCoverCrop(1600, 900, 1200, 1200);
    expect(crop.sw).toBe(900);
    expect(crop.sh).toBe(900);
    expect(crop.sx).toBe(350);
    expect(crop.sy).toBe(0);
    expect(crop.dw).toBe(1200);
    expect(crop.dh).toBe(1200);
  });

  it('center-crops portrait 1000x2000 into 1640x624 Facebook cover', () => {
    const crop = computeCoverCrop(1000, 2000, 1640, 624);
    expect(crop.sx).toBe(0);
    expect(crop.sw).toBe(1000);
    expect(crop.sh).toBeLessThan(400);
    expect(crop.sy).toBeGreaterThan(700);
  });

  it('formats byte sizes and savings percentage cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(153_600)).toBe('150.0 KB');
    expect(calculateSavingsPercent(500_000, 125_000)).toBe(75);
  });
});

describe('5. Finance Lab (Mortgage & Startup Unit Economics) Engine', () => {
  it('calculates exact monthly annuity PMT for 1B VND @ 12% over 12 months', () => {
    const pmt = calculateAnnuityPmt(1_000_000_000, 0.01, 12);
    expect(Math.round(pmt)).toBe(88_848_789);
  });

  it('amortizes declining balance loan to 0 with teaser rate step-up', () => {
    const res = calculateDecliningBalanceSchedule({
      principal: 2_000_000_000,
      annualRatePct: 10.5,
      termMonths: 120,
      promoMonths: 12,
      promoRatePct: 6.5,
    });
    expect(res.rows).toHaveLength(120);
    expect(res.rows[0].ratePct).toBe(6.5);
    expect(res.rows[12].ratePct).toBe(10.5);
    expect(res.rows[119].remainingBalance).toBe(0);
    expect(res.rows[119].equityPct).toBeCloseTo(100, 0);
  });

  it('shows flat-rate loans cost materially more interest than declining-balance loans', () => {
    const input = { principal: 1_000_000_000, annualRatePct: 10, termMonths: 60 };
    const declining = calculateDecliningBalanceSchedule(input);
    const flat = calculateFlatRateSchedule(input);
    expect(flat.totalInterest).toBeGreaterThan(declining.totalInterest * 1.6);
    const csv = exportAmortizationCsv(declining.rows);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(61);
  });

  it('computes Startup Unit Economics Break-Even, LTV:CAC, Payback, and Runway', () => {
    const res = calculateStartupEconomics({
      fixedMonthlyCost: 20_000,
      arpu: 100,
      variableCostPerUser: 20,
      cac: 240,
      monthlyChurnPct: 4,
      startingCash: 120_000,
      initialCustomers: 100,
      monthlyNewCustomers: 45,
    });
    // Contribution margin = 80, Gross Margin = 80%, BreakEven = 250 users, LTV = 80/0.04 = 2000, LTV:CAC = 8.33
    expect(res.contributionMargin).toBe(80);
    expect(res.grossMarginPct).toBe(80);
    expect(res.breakEvenCustomers).toBe(250);
    expect(res.ltv).toBe(2000);
    expect(res.ltvCacRatio).toBeCloseTo(8.33, 2);
    expect(res.cacPaybackMonths).toBe(3);
    expect(res.projection).toHaveLength(24);
  });
});

describe('6. Schema Forge (JSON -> TS / C# .NET 10 / Pydantic v2 / Zod) Engine', () => {
  const parsed = JSON.parse(SAMPLE_JSON_PAYLOAD);

  it('generates TypeScript interfaces with inferred optional field on heterogeneous arrays', () => {
    const ts = generateTypeScript(parsed, 'OrderPayload');
    expect(ts).toContain('export interface OrderPayload');
    expect(ts).toContain('export interface Customer');
    expect(ts).toContain('discountCode?: string;');
  });

  it('generates C# .NET 10 sealed records with JsonPropertyName and DateTimeOffset', () => {
    const cs = generateCSharpDotNet10(parsed, 'OrderPayload');
    expect(cs).toContain('public sealed record OrderPayload(');
    expect(cs).toContain('[property: JsonPropertyName("createdAt")] DateTimeOffset CreatedAt');
    expect(cs).toContain('IReadOnlyList<Item>');
  });

  it('generates Python Pydantic v2 BaseModel with snake_case Field aliases', () => {
    const py = generatePydanticV2(parsed, 'OrderPayload');
    expect(py).toContain('class OrderPayload(BaseModel):');
    expect(py).toContain('order_id: str = Field(alias="orderId")');
    expect(py).toContain('discount_code: str | None = Field(default=None, alias="discountCode")');
  });

  it('generates Zod schemas with z.object, z.array, and z.infer types', () => {
    const zod = generateZodSchema(parsed, 'OrderPayload');
    expect(zod).toContain('export const OrderPayloadSchema = z.object(');
    expect(zod).toContain('z.string().datetime()');
    expect(zod).toContain('z.string().optional()');
    expect(zod).toContain('export type OrderPayload = z.infer<typeof OrderPayloadSchema>;');
  });

  it('evaluates JSONPath queries including wildcards, recursive descent, and filters', () => {
    const allSkus = evaluateJsonPath(parsed, '$.items[*].sku');
    expect(allSkus.matches).toEqual(['NET8-ARCH', 'REDIS-LOCK']);

    const expensive = evaluateJsonPath(parsed, '$.items[?(@.unitPrice > 4000000)].sku');
    expect(expensive.matches).toEqual(['NET8-ARCH']);

    const deepEmail = evaluateJsonPath(parsed, '$..email');
    expect(deepEmail.matches).toEqual(['tinhkun102@gmail.com']);

    expect(formatJson('{"a":1}').output).toBe('{\n  "a": 1\n}');
    expect(minifyJson('{\n  "a": 1\n}').output).toBe('{"a":1}');
  });
});

describe('7. Crypto Lab (JWT HS256, WebCrypto Hash, UUID v7, Entropy) Engine', () => {
  it('round-trips UTF-8 Vietnamese text in Base64URL', () => {
    const sample = 'Trương Văn Tình — TVT Studio 2026';
    const encoded = base64UrlEncode(sample);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(base64UrlDecode(encoded)).toBe(sample);
  });

  it('signs and verifies real HS256 JWT tokens via Web Crypto Subtle', async () => {
    const secret = 'tvt-super-secret-signing-key-2026';
    const token = await signJwtHs256(
      { alg: 'HS256', typ: 'JWT' },
      { sub: 'tvt987', role: 'architect', exp: Math.floor(Date.now() / 1000) + 3600 },
      secret,
    );
    const decoded = decodeJwt(token);
    expect(decoded.validFormat).toBe(true);
    expect(decoded.payload?.sub).toBe('tvt987');
    expect(decoded.isExpired).toBe(false);

    expect(await verifyJwtHs256(token, secret)).toBe(true);
    expect(await verifyJwtHs256(token, 'wrong-secret')).toBe(false);
    // Tamper payload
    const [h, , s] = token.split('.');
    const tampered = `${h}.${base64UrlEncode('{"sub":"hacker"}')}.${s}`;
    expect(await verifyJwtHs256(tampered, secret)).toBe(false);
  });

  it('computes exact FIPS SHA-256 and HMAC-SHA256 digests', async () => {
    const sha256 = await computeHash('SHA-256', 'abc');
    expect(sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    const hmac = await computeHmacSha256Hex('payload', 'secret');
    expect(hmac).toHaveLength(64);
  });

  it('generates valid UUID v4 and chronologically sortable RFC 9562 UUID v7', () => {
    const u4 = generateUuidV4();
    expect(u4).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

    const u7Early = generateUuidV7(1_700_000_000_000);
    const u7Late = generateUuidV7(1_700_000_005_000);
    expect(u7Early).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(u7Early < u7Late).toBe(true);
  });

  it('analyzes password entropy and flags weak/common patterns', () => {
    const weak = analyzePasswordEntropy('password123');
    expect(weak.tier === 'CRITICAL' || weak.tier === 'WEAK').toBe(true);
    expect(weak.warnings.length).toBeGreaterThan(0);

    const strong = analyzePasswordEntropy('K9#vQ2!mX7$pL4@zR8&wN1');
    expect(strong.tier).toBe('FORT_KNOX');
    expect(strong.entropyBits).toBeGreaterThan(100);
  });
});

describe('8. Regex Lab & ReDoS Safety Analyzer Engine', () => {
  it('extracts matches, numbered capture groups, and runs replacement preview', () => {
    const res = executeRegex('(\\w+)=(\\d+)', 'g', 'rps=5000, latency=45', '$1:[$2]');
    expect(res.valid).toBe(true);
    expect(res.matches).toHaveLength(2);
    expect(res.matches[0].groups).toEqual(['rps', '5000']);
    expect(res.replacedText).toBe('rps:[5000], latency:[45]');
  });

  it('detects CRITICAL nested quantifier and HIGH overlapping alternation ReDoS patterns', () => {
    const crit = analyzeRedosRisk('^(a+)+$');
    expect(crit.level).toBe('CRITICAL');
    expect(crit.score).toBeGreaterThanOrEqual(90);

    const high = analyzeRedosRisk('(a|aa)+');
    expect(high.level).toBe('HIGH');

    const safe = analyzeRedosRisk('^\\d{10}$');
    expect(safe.level).toBe('SAFE');
    expect(safe.score).toBe(0);
  });

  it('validates all 12 curated VN + Dev regex presets compile and match their sample text', () => {
    expect(REGEX_PRESETS).toHaveLength(12);
    for (const preset of REGEX_PRESETS) {
      const res = executeRegex(preset.pattern, preset.flags, preset.sample);
      expect(res.valid, `Preset ${preset.id} failed to compile`).toBe(true);
      expect(res.matches.length, `Preset ${preset.id} matched 0 times`).toBeGreaterThan(0);
    }
  });
});

describe('9. SQL Studio (Formatter, Linter & Live SVG ERD) Engine', () => {
  it('formats SELECT and CREATE TABLE statements deterministically', () => {
    const formatted = formatSql("select id, email from users where status = 'ACTIVE' and tier = 'PRO' order by id desc");
    expect(formatted).toContain('SELECT\n  id,\n  email\nFROM users\nWHERE');
    expect(formatted).toContain('ORDER BY id desc');
  });

  it('lints SELECT *, unbounded DELETE, leading wildcard LIKE, and FLOAT monetary columns', () => {
    const issues = lintSql(
      "SELECT * FROM orders WHERE email LIKE '%gmail.com'; DELETE FROM audit_logs; CREATE TABLE bad_tbl (total_amount FLOAT);",
    );
    const ids = issues.map((i) => i.id);
    expect(ids).toContain('SQL-001');
    expect(ids).toContain('SQL-002');
    expect(ids).toContain('SQL-003');
    expect(ids).toContain('SQL-007');
    expect(ids.some((id) => id.startsWith('SQL-008'))).toBe(true);
  });

  it('parses CREATE TABLE DDL into ERD schema, lays out diagram, and renders valid standalone SVG', () => {
    const schema = parseSqlDdlToErd(SAMPLE_SQL_DDL);
    expect(schema.tables).toHaveLength(4);
    expect(schema.relations).toHaveLength(3);

    const orders = schema.tables.find((t) => t.name === 'orders');
    expect(orders?.columns.find((c) => c.name === 'id')?.isPrimaryKey).toBe(true);
    expect(orders?.columns.find((c) => c.name === 'customer_id')?.isForeignKey).toBe(true);

    const layout = layoutErdDiagram(schema);
    expect(layout.nodes).toHaveLength(4);
    expect(layout.edges).toHaveLength(3);

    const svg = renderErdToStandaloneSvg(layout);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('order_vouchers');
    expect(svg).toContain('</svg>');
  });
});

describe('10. Design Tokens (OKLCH Scale, WCAG 2.1 AAA, Tailwind v4) Engine', () => {
  it('generates 11 monotonically ordered OKLCH shades from 50 to 950', () => {
    const scale = generateOklchScale('#f59e0b');
    expect(scale).toHaveLength(11);
    expect(scale[0].step).toBe(50);
    expect(scale[10].step).toBe(950);
    for (let i = 1; i < scale.length; i++) {
      expect(scale[i].luminance).toBeLessThan(scale[i - 1].luminance);
    }
    expect(scale[5].oklchCss).toMatch(/^oklch\(/);
  });

  it('computes exact WCAG 2.1 contrast ratios and grades', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
    expect(evaluateWcag(7.5)).toBe('AAA');
    expect(evaluateWcag(4.8)).toBe('AA');
    expect(evaluateWcag(3.2)).toBe('AA Large');
    expect(evaluateWcag(2.1)).toBe('FAIL');
  });

  it('auto-fixes low contrast foreground colors while preserving hue to pass AA and AAA', () => {
    const fixedDark = autoFixContrast('#334155', '#090b10', 4.5);
    expect(fixedDark.changed).toBe(true);
    expect(fixedDark.ratio).toBeGreaterThanOrEqual(4.5);

    const fixedLightAaa = autoFixContrast('#f59e0b', '#ffffff', 7.0);
    expect(fixedLightAaa.changed).toBe(true);
    expect(fixedLightAaa.ratio).toBeGreaterThanOrEqual(7.0);
  });

  it('generates Tailwind v4 @theme tokens, glassmorphism CSS, and layered elevation shadows', () => {
    const scale = generateOklchScale('#06b6d4');
    const tw = generateTailwindV4Theme('cyanBrand', scale);
    expect(tw).toContain('@theme {');
    expect(tw).toContain('--color-cyanbrand-500: oklch(');

    const glass = buildGlassmorphismCss({
      blurPx: 16,
      bgOpacity: 0.14,
      borderOpacity: 0.18,
      saturationPct: 160,
      tintHex: '#0f172a',
    });
    expect(glass).toContain('backdrop-filter: blur(16px)');

    const shadow = buildElevationShadowCss({
      offsetY: 20,
      blur: 40,
      spread: -8,
      opacity: 0.35,
      layers: 3,
    });
    expect(shadow).toContain('box-shadow:');
  });
});
