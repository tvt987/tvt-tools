# TVT Pro Tools Suite v2.0

Flagship 100% browser-local business & software engineering precision suite by **Truong Van Tinh (TVT Studio)** — featuring **12 pure TypeScript engines**, lazy route code-splitting, strict Content-Security-Policy, and zero server uploads.

**Live App:** [https://tvt987.github.io/tvt-tools/](https://tvt987.github.io/tvt-tools/)

## Architecture & Lazy Code-Splitting

```text
+-------------------------------------------------------------------+
|  Hub Shell & Hash Router (index.js ~40 kB / 12.9 kB gzip)         |
|  - Obsidian Dark / Alabaster Light themes                         |
|  - Full Bilingual VI / EN & Strict CSP + Referrer-Policy          |
+---------------------+---------------------------------------------+
                      | React.lazy + Suspense on route / Ctrl+K
      +---------------+------------------+--------------------+
      v                                  v                    v
+-------------------+          +-------------------+  +---------------+
| 12 Lazy Tool UIs  |          | CommandPalette.js |  | QrCodeSvg.js  |
| (5 - 21 kB each)  |          | (~5 kB on Ctrl+K) |  | + qrcode.js   |
+---------+---------+          +-------------------+  +---------------+
          |
          v
+-------------------------------------------------------------------+
|  Pure Deterministic Engine Layer (engines.js ~80 kB shared chunk) |
|  0 DOM deps · 73 Vitest Unit Tests · 100% Client-Side Execution   |
+-------------------------------------------------------------------+
```

## 12 Precision Engines

### 01–06 Business & Finance
1. **VietQR EMVCo Pro & Standee (`#/vietqr-pro`)** — Pure EMVCo TLV + CRC16-CCITT-FALSE payload builder, nested TLV tag inspector, live `img.vietqr.io` preview, printable A4 counter standee, and Batch CSV generator.
2. **Vietnam Gross ↔ Net & PIT 2026 (`#/gross-net-vn`)** — Dual-law calculator comparing Vietnam 2026 Law 109/2025/QH15 (5 brackets, 15.5M/6.2M deductions, 50.6M cap) vs Legacy 2025 (7 brackets), exact binary-search Net→Gross solver, Full-Time vs Contractor comparator, A4 payslip, and UTF-8 BOM CSV export.
3. **Commercial Invoice & Quote A4 (`#/invoice-a4`)** — Interactive A4 PDF invoice/quote builder with VAT 0/8/10%, discounts, VND/USD FX conversion, live embedded VietQR settlement block, local template storage, and Markdown export.
4. **Web Image Optimizer & Social Kit (`#/image-studio`)** — Zero-upload browser HTML5 Canvas WebP/JPEG/PNG optimizer with smart aspect-ratio cover crops (FB Cover, Square, OG Card, YouTube, 9:16 Story) and built-in benchmark artwork.
5. **Mortgage & Startup Economics Lab (`#/finance-lab`)** — Declining-balance (promo + floating) vs flat-rate amortization schedules with SVG charts and BOM CSV export, plus 24-month Startup Break-Even / LTV:CAC / Runway simulator.
6. **Remote B2B Contractor Rate, FX/Deel Fee & Net Margin Calculator (`#/freelance-b2b-calc`)** — Models USD/EUR → VND net take-home across Deel Contract, Wise Business, Payoneer & SWIFT Wire rails, Vietnam tax profiles (Software Export 0% VAT / 7% HKD, LLC CIT 20%, Law 109/2025 PIT), interactive SVG stacked breakdown bar, side-by-side rail savings table, and Fixed-Scope Sprint / Retainer Quote Builder with 20% risk buffer, 30%/40%/30% milestone split, and 1-click English B2B Rate Card copy.

### 07–12 Engineering & Dev
7. **Schema Forge & JSONPath (`#/schema-forge`)** — Recursive JSON type inference generating TypeScript interfaces, C# .NET 10 sealed records, Python Pydantic v2 models, Zod schemas, plus live JSONPath evaluator.
8. **JWT HS256 & Web Crypto Lab (`#/crypto-lab`)** — Real `SubtleCrypto` HS256 JWT signer/verifier, SHA-256/512, HMAC-SHA256, RFC 9562 sortable UUID v7 / v4, Base64URL codec, and password entropy analyzer.
9. **Visual Regex & ReDoS Guard (`#/regex-lab`)** — Safe JSX match highlighting, capture group table, live replace preview, static ReDoS catastrophic-backtracking detector, and 12 VN/Dev presets.
10. **SQL Formatter, Linter & SVG ERD (`#/sql-studio`)** — SQL beautifier, static safety/performance linter, and automatic `CREATE TABLE` DDL parser rendering downloadable vector SVG ERD diagrams.
11. **OKLCH Palette, WCAG AAA & Tailwind v4 (`#/design-tokens`)** — 11-shade perceptually uniform OKLCH generator (50–950), WCAG 2.1 AA/AAA contrast matrix with hue-preserving 1-click auto-fix, glass/shadow tuner, and Tailwind v4 `@theme` export.
12. **JSON / OpenAPI Payload Diff & SLA Latency Budget Inspector (`#/api-diff-lab`)** — Dual-tab workbench featuring recursive structural JSON/OpenAPI contract diffing with automatic breaking-change detection, payload wire/gzip delta, PR Review Markdown table export, and an interactive 6-stage `P50 / P95 / P99` SVG Latency Waterfall with statistical Apdex scoring and prioritized Staff-Engineer optimization recommendations.

## Stack, Security & Verification

- **Frontend:** React 19 + TypeScript (strict) + Vite 6 (`manualChunks`: `react`, `engines`, `qrcode`) + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Security:** Strict `Content-Security-Policy` + `Referrer-Policy` headers, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, 100% browser-local execution (0 KB uploaded)
- **UX:** Bilingual `VI / EN`, Obsidian Dark / Alabaster Light themes, lazy-loaded `Ctrl+K` Command Palette, responsive `0px` horizontal overflow (`390px` mobile to `1440px+` desktop)

| Verification Gate | Result |
| --- | --- |
| Unit Tests (`npm test`) | **73 / 73 passing** (3 test files across all 12 engines) |
| Production Build (`npm run build`) | **0 TS/Vite errors** — Hub entry JS `40.32 kB` (`12.93 kB` gzip) |
| Playwright E2E (`1440x900` & `390x844`) | `0` console/page/network errors, `0px` overflow, all live engines verified |

```bash
npm ci
npm test
npm run build
npm run preview
```
