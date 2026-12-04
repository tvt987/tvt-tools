# TVT Pro Tools Suite v4.0

Flagship 100% browser-local business & software engineering precision suite by **Truong Van Tinh (TVT Studio)** — featuring **15 Free Pro Client-Side Engines**, an **OWASP LLM01 Prompt-Injection & MCP Manifest SHA-256 Pinning Scanner**, an **LLM GPU VRAM & Serving Cost FinOps Calculator (RTX 4090 → B200)**, an **EU CBAM 2026 Carbon Tariff & Vietnam Export Estimator**, a **60fps Interactive SQL ERD & OWASP API Attack Probe Workbench**, lazy `React.lazy` code-splitting, strict OWASP Content-Security-Policy, and zero server uploads.

**Live App:** [https://tvt987.github.io/tvt-tools/](https://tvt987.github.io/tvt-tools/)

## Architecture & Lazy Code-Splitting

```text
+-------------------------------------------------------------------+
|  Hub Shell, Shareable Hash Router & Shortcuts (index.js ~50 kB)   |
|  - Canonical #/<slug>?preset=&tab= + Legacy #/tool/<slug> aliases |
|  - Swiss Daylight Light (#F8F7F4) / Obsidian Dark (#090B10)       |
|  - Full Bilingual VI / EN & Strict OWASP CSP + Referrer-Policy    |
+---------------------+---------------------------------------------+
                      | React.lazy + Suspense on route / Ctrl+K / ?
      +---------------+------------------+--------------------+
      v                                  v                    v
+-------------------+          +-------------------+  +---------------+
| 15 Lazy Tool UIs  |          | CommandPalette &  |  | QrCodeSvg.js  |
| + 60fps Workbench |          | ShortcutsModal    |  | + qrcode.js   |
+---------+---------+          +-------------------+  +---------------+
          |
          v
+-------------------------------------------------------------------+
|  Pure Deterministic Engine Layer (engines.js lazy shared chunk)   |
|  0 DOM deps · 161 Vitest Unit Tests · 100% Client-Side Execution  |
+-------------------------------------------------------------------+
```

## What's New in v4.0 (3 Frontier 2026 Engines)

- **Engine 13 · OWASP LLM01 Prompt-Injection & MCP Manifest SHA-256 Pinning Scanner (`#/prompt-guard-lint`):** Scans untrusted prompts & RAG chunks for indirect prompt injection, delimiter breakouts, Markdown exfiltration beacons, invisible zero-width / BiDi Trojan Source / Unicode Tag Block (`U+E0000–U+E007F`) smuggling, recursive multi-layer Base64 obfuscated payloads, and PII/API keys — plus computes deterministic RFC-8785 canonical SHA-256 pins of MCP tool JSON schemas to catch supply-chain rug-pulls and `<IMPORTANT>` tool poisoning.
- **Engine 14 · LLM GPU VRAM & Serving Cost FinOps Quick-Calc (`#/gpu-vram-finops`):** Instant local cluster sizing across **RTX 4090 / A100 / H100 / H200 / B200** for **Qwen-3 32B, Llama-3.3 70B & DeepSeek-R1 671B MoE** (`FP16 / FP8 / INT4 / NVFP4`), modeling PagedAttention KV-cache (both GQA and DeepSeek MLA compressed latent KV), roofline decode `tok/s`, `$/1M` output token FinOps vs hosted API break-even, 5-GPU comparison matrix, and copy-ready `vllm serve` CLI commands.
- **Engine 15 · EU CBAM 2026 Carbon Tariff & Vietnam Export Estimator (`#/cbam-carbon-calc`):** Authentic Q1–Q3 2026 EU ETS carbon prices (`€75.36 / €75.28 / €82.32`), Steel / Aluminium / Cement / Fertilizer CN codes (`7208`, `7601`, `2523 29`, `3102 10`, etc.), `+10% / +20% / +30%` default markup penalty vs verified actuals savings, Regulation (EU) 2023/956 Art. 31 2026–2034 free-allocation phase-out SVG trajectory, Omnibus `<50t` de minimis check, and **Vietnam Domestic ETS Article 9 foreign-carbon-price credit deduction**.

## 15 Free Pro Precision Engines

### Business & Finance (7 Engines)
1. **VietQR EMVCo Pro & Standee (`#/vietqr-pro`)** — Pure EMVCo TLV + CRC16-CCITT-FALSE payload builder, nested TLV tag inspector, live preview, printable A4 standee, and Batch CSV generator.
2. **Vietnam Gross ↔ Net & PIT 2026 (`#/gross-net-vn`)** — Dual-law calculator comparing Vietnam 2026 Law 109/2025/QH15 (5 brackets, 15.5M/6.2M deductions) vs Legacy 2025, exact binary-search Net→Gross solver, Contractor comparator, A4 payslip, and BOM CSV export.
3. **Commercial Invoice & Quote A4 (`#/invoice-a4`)** — Interactive A4 PDF invoice/quote builder with VAT 0/8/10%, discounts, VND/USD FX conversion, live embedded VietQR settlement block, and Markdown export.
4. **Web Image Optimizer & Social Kit (`#/image-studio`)** — Zero-upload browser HTML5 Canvas WebP/JPEG/PNG optimizer with smart aspect-ratio cover crops and benchmark artwork.
5. **Mortgage & Startup Economics Lab (`#/finance-lab`)** — Declining-balance vs flat-rate amortization schedules with SVG charts and BOM CSV export, plus 24-month Startup Break-Even / LTV:CAC / Runway simulator.
6. **Remote B2B Contractor Rate, FX/Deel Fee & Net Margin Lab (`#/freelance-b2b-calc`)** — Models USD/EUR → VND net take-home across Deel, Wise, Payoneer & SWIFT rails, Vietnam tax profiles, SVG breakdown bar, and 30/40/30 milestone quote builder.
15. **EU CBAM 2026 Carbon Tariff & Vietnam Export Estimator (`#/cbam-carbon-calc`)** — Real Q1–Q3 2026 EU ETS prices (`€75.36 / €75.28 / €82.32`), Steel/Aluminium/Cement/Fertilizer CN codes, `+10%/+20%/+30%` default penalty vs verified actuals, 2026–2034 phase-out trajectory, and Vietnam ETS Article 9 credit deduction.

### Engineering & Dev (8 Engines)
7. **Schema Forge & JSONPath (`#/schema-forge`)** — Recursive JSON type inference generating TypeScript interfaces, C# .NET 10 sealed records, Python Pydantic v2 models, Zod schemas, plus live JSONPath evaluator.
8. **JWT HS256 & Web Crypto Lab (`#/crypto-lab`)** — Real `SubtleCrypto` HS256 JWT signer/verifier, SHA-256/512, HMAC-SHA256, RFC 9562 sortable UUID v7/v4, Base64URL codec, and password entropy analyzer.
9. **Visual Regex & ReDoS Guard (`#/regex-lab`)** — Safe JSX match highlighting, capture group table, live replace preview, static ReDoS catastrophic-backtracking detector, and 12 VN/Dev presets.
10. **SQL Formatter, Linter & SVG ERD (`#/sql-studio`)** — SQL beautifier, static safety/performance linter, and automatic `CREATE TABLE` DDL parser rendering downloadable vector SVG ERD diagrams.
11. **OKLCH Palette, WCAG AAA & Tailwind v4 (`#/design-tokens`)** — 11-shade perceptually uniform OKLCH generator (50–950), WCAG 2.1 AA/AAA contrast matrix with 1-click hue-preserving auto-fix, and Tailwind v4 `@theme` export.
12. **JSON / OpenAPI Diff, SLA Waterfall & OpenAPI 3.1 Security Linter (`#/api-diff-lab`)** — Recursive structural JSON/OpenAPI breaking-change diff, 6-stage `P50 / P95 / P99` SVG Latency Waterfall with Apdex, and 10-rule OWASP OpenAPI 3.1 REST maturity auditor.
13. **OWASP LLM01 Prompt-Injection & MCP SHA-256 Pinning Scanner (`#/prompt-guard-lint`)** — Scans prompts/RAG docs for indirect injection, Unicode zero-width/BiDi/Tag smuggling, recursive Base64 obfuscation, PII/API keys, and pins canonical RFC-8785 SHA-256 hashes of MCP manifests to detect supply-chain rug-pulls.
14. **LLM GPU VRAM & Serving Cost Quick-Calc (`#/gpu-vram-finops`)** — Local RTX 4090 / A100 / H100 / H200 / B200 sizing for Qwen-3 32B / Llama-3.3 70B / DeepSeek-R1 671B MoE with FP16/FP8/INT4/NVFP4, PagedAttention KV-cache (GQA & MLA), FinOps `$/1M` tokens, and `vllm serve` CLI copy.

## Stack, Security & Verification

- **Frontend:** React 19 + TypeScript (strict) + Vite 6 (`manualChunks`: `react`, `engines`, `qrcode`) + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Security:** Strict OWASP `Content-Security-Policy` (`script-src 'self'`, `object-src 'none'`, `form-action 'self'`, zero `unsafe-eval`) + `Referrer-Policy`, `0` `dangerouslySetInnerHTML`/`innerHTML`/`eval`, `0` UI emojis, 100% browser-local execution (0 KB uploaded)
- **UX:** Bilingual `VI / EN`, Obsidian Dark / Swiss Daylight Light themes, lazy-loaded `Ctrl+K` Command Palette & `?` Keyboard Shortcuts overlay, shareable URL presets, responsive `0px` horizontal overflow (`390px` mobile to `1440px+` desktop)

| Verification Gate | Result |
| --- | --- |
| Unit Tests (`npm test`) | **161 / 161 passing** (9 test files covering all 15 engines + 60fps Workbench + OpenAPI 3.1 + URL router) |
| Production Build (`npm run build`) | **0 TS/Vite errors** — Lean initial entry JS (`React.lazy` per tool) |
| Live Playwright E2E (`1440x900` & `390x844`) | `HTTP 200`, `0` console/CSP/page errors, `0px` horizontal overflow across Hub & all 3 new v4.0 frontier tools |

```bash
npm ci
npm test
npm run build
npm run preview
```
