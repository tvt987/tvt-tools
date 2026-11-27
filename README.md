# TVT Pro Tools Suite

Flagship 100% browser-local business & software engineering precision suite by **Truong Van Tinh (TVT Studio)**.

**Live App:** [https://tvt987.github.io/tvt-tools/](https://tvt987.github.io/tvt-tools/)

## 10 Included Precision Engines

1. **VietQR EMVCo Pro & Standee (`#/vietqr-pro`)** — Pure EMVCo TLV + CRC16-CCITT-FALSE payload builder, nested TLV tag inspector, live `img.vietqr.io` preview, printable A4 counter standee, and Batch CSV generator.
2. **Vietnam Gross ↔ Net & PIT 2026 (`#/gross-net-vn`)** — Dual-law calculator comparing Vietnam 2026 Law 109/2025/QH15 (5 brackets, 15.5M/6.2M deductions, 50.6M cap) vs Legacy 2025 (7 brackets), exact binary-search Net→Gross solver, Full-Time vs Contractor comparator, A4 payslip, and UTF-8 BOM CSV export.
3. **Commercial Invoice & Quote A4 (`#/invoice-a4`)** — Interactive A4 PDF invoice/quote builder with VAT 0/8/10%, discounts, VND/USD FX conversion, live embedded VietQR settlement block, local template storage, and Markdown export.
4. **Web Image Optimizer & Social Kit (`#/image-studio`)** — Zero-upload browser HTML5 Canvas WebP/JPEG/PNG optimizer with smart aspect-ratio cover crops (FB Cover, Square, OG Card, YouTube, 9:16 Story) and built-in benchmark artwork.
5. **Mortgage & Startup Economics Lab (`#/finance-lab`)** — Declining-balance (promo + floating) vs flat-rate amortization schedules with SVG charts and BOM CSV export, plus 24-month Startup Break-Even / LTV:CAC / Runway simulator.
6. **Schema Forge & JSONPath (`#/schema-forge`)** — Recursive JSON type inference generating TypeScript interfaces, C# .NET 10 sealed records, Python Pydantic v2 models, Zod schemas, plus live JSONPath evaluator.
7. **JWT HS256 & Web Crypto Lab (`#/crypto-lab`)** — Real `SubtleCrypto` HS256 JWT signer/verifier, SHA-256/512, HMAC-SHA256, RFC 9562 sortable UUID v7 / v4, Base64URL codec, and password entropy analyzer.
8. **Visual Regex & ReDoS Guard (`#/regex-lab`)** — Safe JSX match highlighting, capture group table, live replace preview, static ReDoS catastrophic-backtracking detector, and 12 VN/Dev presets.
9. **SQL Formatter, Linter & SVG ERD (`#/sql-studio`)** — SQL beautifier, static safety/performance linter, and automatic `CREATE TABLE` DDL parser rendering downloadable vector SVG ERD diagrams.
10. **OKLCH Palette, WCAG AAA & Tailwind v4 (`#/design-tokens`)** — 11-shade perceptually uniform OKLCH generator (50–950), WCAG 2.1 AA/AAA contrast matrix with hue-preserving 1-click auto-fix, glass/shadow tuner, and Tailwind v4 `@theme` export.

## Stack & Verification

- React 19 + TypeScript (strict) + Vite 6 + Tailwind CSS v4 (`@tailwindcss/vite`)
- Bilingual `VI / EN`, Obsidian Dark / Alabaster Light themes, `Ctrl+K` Command Palette
- 100% client-side execution — zero telemetry, zero server uploads

```bash
npm ci
npm test
npm run build
```
