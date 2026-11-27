# TVT Pro Tools Suite v2.5

Flagship 100% browser-local business & software engineering precision suite by **Truong Van Tinh (TVT Studio)** — featuring **12 pure TypeScript engines**, an **OpenAPI 3.1 OWASP Security & REST Maturity Auditor**, **Shareable URL State Presets**, **Swiss Daylight Studio Light Mode**, lazy route code-splitting, strict Content-Security-Policy, and zero server uploads.

**Live App:** [https://tvt987.github.io/tvt-tools/](https://tvt987.github.io/tvt-tools/)

## Architecture & Lazy Code-Splitting

```text
+-------------------------------------------------------------------+
|  Hub Shell, Shareable Hash Router & Shortcuts (index.js < 48 kB)  |
|  - Canonical #/<slug>?preset=&tab= + Legacy #/tool/<slug> aliases |
|  - Swiss Daylight Light (#F8F7F4) / Obsidian Dark (#090B10)       |
|  - Full Bilingual VI / EN & Strict CSP + Referrer-Policy          |
+---------------------+---------------------------------------------+
                      | React.lazy + Suspense on route / Ctrl+K / ?
      +---------------+------------------+--------------------+
      v                                  v                    v
+-------------------+          +-------------------+  +---------------+
| 12 Lazy Tool UIs  |          | CommandPalette &  |  | QrCodeSvg.js  |
| (5 - 29 kB each)  |          | ShortcutsModal    |  | + qrcode.js   |
+---------+---------+          +-------------------+  +---------------+
          |
          v
+-------------------------------------------------------------------+
|  Pure Deterministic Engine Layer (engines.js lazy shared chunk)   |
|  0 DOM deps · 95 Vitest Unit Tests · 100% Client-Side Execution   |
+-------------------------------------------------------------------+
```

## What's New in v2.5

- **OpenAPI 3.1 Security & REST Maturity Linter (Engine #12 · Tab 3):** Paste any OpenAPI 3.1 JSON spec (or load 3 built-in real-world presets: *Production Hardened `.NET 10` API*, *Leaky Legacy Startup API with OWASP API1–API4 Flaws*, *Multi-Tenant Stripe Webhook Spec*) to run 10 deterministic OWASP API Security & REST Maturity rules (`HTTPS-only servers`, `Global/Route securitySchemes`, `Idempotency-Key on POST payments/orders`, `RFC 7807 ProblemDetails`, `Pagination limits on GET collections`, `No sensitive tokens in query params`, `/api/v1/` versioning prefix, `Explicit 429 rate-limit response`, `Strict maxLength/enum bounds`, `Health/Readiness probes`), scoring **0–100 (`Grade A+..F`)** with exact failing JSON paths and 1-click `.md` Audit Report export.
- **Shareable URL State & Legacy Route Compatibility:** `parseHashRoute()` supports both `#/<slug>` and `#/tool/<slug>` aliases while preserving query presets (`#/freelance-b2b-calc?preset=us-dotnet`, `#/api-diff-lab?tab=linter&preset=leaky-startup`), paired with a 1-click **Copy Shareable Link** button in the top utility bar.
- **Keyboard-First Studio Overlay (`?`):** Instant shortcuts modal and live bindings for `Ctrl+K` Quick Jump, `Esc` Home/Close, `T` Toggle Theme, `L` Toggle VI/EN, and `?` Shortcuts.
- **Swiss Daylight Studio Light Mode:** Crisp Warm Paper `#F8F7F4` canvas, pure `#FFFFFF` surface panels, `#E4E2DC` hairline borders, `#111318` deep obsidian ink, and high-contrast Amber (`#B45309`) & Cyan (`#0E7490`) accents.

## 12 Precision Engines

### 01–06 Business & Finance
1. **VietQR EMVCo Pro & Standee (`#/vietqr-pro`)** — Pure EMVCo TLV + CRC16-CCITT-FALSE payload builder, nested TLV tag inspector, live `img.vietqr.io` preview, printable A4 counter standee, and Batch CSV generator.
2. **Vietnam Gross ↔ Net & PIT 2026 (`#/gross-net-vn`)** — Dual-law calculator comparing Vietnam 2026 Law 109/2025/QH15 (5 brackets, 15.5M/6.2M deductions, 50.6M cap) vs Legacy 2025 (7 brackets), exact binary-search Net→Gross solver, Full-Time vs Contractor comparator, A4 payslip, and UTF-8 BOM CSV export.
3. **Commercial Invoice & Quote A4 (`#/invoice-a4`)** — Interactive A4 PDF invoice/quote builder with VAT 0/8/10%, discounts, VND/USD FX conversion, live embedded VietQR settlement block, local template storage, and Markdown export.
4. **Web Image Optimizer & Social Kit (`#/image-studio`)** — Zero-upload browser HTML5 Canvas WebP/JPEG/PNG optimizer with smart aspect-ratio cover crops (FB Cover, Square, OG Card, YouTube, 9:16 Story) and built-in benchmark artwork.
5. **Mortgage & Startup Economics Lab (`#/finance-lab`)** — Declining-balance (promo + floating) vs flat-rate amortization schedules with SVG charts and BOM CSV export, plus 24-month Startup Break-Even / LTV:CAC / Runway simulator.
6. **Remote B2B Contractor Rate, FX/Deel Fee & Net Margin Calculator (`#/freelance-b2b-calc`)** — Models USD/EUR → VND net take-home across Deel Contract, Wise Business, Payoneer & SWIFT Wire rails, Vietnam tax profiles (Software Export 0% VAT / 7% HKD, LLC CIT 20%, Law 109/2025 PIT), interactive SVG stacked breakdown bar, side-by-side rail savings table, shareable `?preset=` links, and Fixed-Scope Sprint / Retainer Quote Builder with 20% risk buffer, 30%/40%/30% milestone split, and 1-click English B2B Rate Card copy.

### 07–12 Engineering & Dev
7. **Schema Forge & JSONPath (`#/schema-forge`)** — Recursive JSON type inference generating TypeScript interfaces, C# .NET 10 sealed records, Python Pydantic v2 models, Zod schemas, plus live JSONPath evaluator.
8. **JWT HS256 & Web Crypto Lab (`#/crypto-lab`)** — Real `SubtleCrypto` HS256 JWT signer/verifier, SHA-256/512, HMAC-SHA256, RFC 9562 sortable UUID v7 / v4, Base64URL codec, and password entropy analyzer.
9. **Visual Regex & ReDoS Guard (`#/regex-lab`)** — Safe JSX match highlighting, capture group table, live replace preview, static ReDoS catastrophic-backtracking detector, and 12 VN/Dev presets.
10. **SQL Formatter, Linter & SVG ERD (`#/sql-studio`)** — SQL beautifier, static safety/performance linter, and automatic `CREATE TABLE` DDL parser rendering downloadable vector SVG ERD diagrams.
11. **OKLCH Palette, WCAG AAA & Tailwind v4 (`#/design-tokens`)** — 11-shade perceptually uniform OKLCH generator (50–950), WCAG 2.1 AA/AAA contrast matrix with hue-preserving 1-click auto-fix, glass/shadow tuner, and Tailwind v4 `@theme` export.
12. **JSON / OpenAPI Diff, SLA Waterfall & OpenAPI 3.1 Security Linter (`#/api-diff-lab`)** — 3-tab API workbench featuring recursive structural JSON/OpenAPI contract diffing with breaking-change detection & PR Markdown export, 6-stage `P50 / P95 / P99` SVG Latency Waterfall with statistical Apdex scoring, and deterministic 10-rule OWASP API Security & OpenAPI 3.1 REST maturity auditing (`0–100`, `Grade A+..F`).

## Stack, Security & Verification

- **Frontend:** React 19 + TypeScript (strict) + Vite 6 (`manualChunks`: `react`, `engines`, `qrcode`) + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Security:** Strict `Content-Security-Policy` + `Referrer-Policy` headers, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, 100% browser-local execution (0 KB uploaded)
- **UX:** Bilingual `VI / EN`, Obsidian Dark / Swiss Daylight Light themes, lazy-loaded `Ctrl+K` Command Palette & `?` Keyboard Shortcuts overlay, shareable URL presets, responsive `0px` horizontal overflow (`390px` mobile to `1440px+` desktop)

| Verification Gate | Result |
| --- | --- |
| Unit Tests (`npm test`) | **95 / 95 passing** (5 test files across all 12 engines + OpenAPI 3.1 Linter + URL router) |
| Production Build (`npm run build`) | **0 TS/Vite errors** — Hub entry JS `47.0 kB` (`< 55 kB` budget) |
| Playwright E2E (`1440x900` & `390x844`) | `0` console/page/network errors, `0px` overflow in Dark & Light modes, legacy `#/tool/vietqr-pro`, shareable presets & OpenAPI Linter verified live |

```bash
npm ci
npm test
npm run build
npm run preview
```
