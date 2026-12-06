# TVT Pro Tools Suite v9.0

Flagship 100% browser-local business & software engineering precision suite by **Truong Van Tinh (TVT Studio)** — **38 Free Pro Client-Side Engines** (**22 Engineering + 16 Business**), featuring a **3-Mode Pure WebGL2 + HiDPI Canvas2D Workbench Stage** (Structural Schema Blueprint, Cryptographic Entropy & OWASP 10V Lattice, Algorithmic Dataflow FinOps DAG), **Pro Tool #38 SRE Chaos, Gil Tene HDR Histogram & SLO Burn-Rate Lab** with WebCrypto SHA-256 signed `?replay=` proof bundles, **Pro Tool #37 SQL DDL + OpenAPI 3.1 Structural Architecture Auditor** with bit-exact **SplitMix32** cross-runtime parity, **Pinned Favorites & Recent 5 Tools**, upgraded **Fuzzy Category/Tag `Ctrl+K` Command Palette**, lazy `React.lazy` per-tool code-splitting (`<= 42 kB` initial entry JS, `<= 4` T=0 JS chunks), strict OWASP Content-Security-Policy, zero UI emojis, zero `innerHTML`/`eval`, zero `backdrop-blur`, `preserveDrawingBuffer: false`, full bilingual `VI / EN`, Obsidian Dark / Swiss Daylight Light themes, and zero server uploads.

**Live App:** [https://tvt987.github.io/tvt-tools/](https://tvt987.github.io/tvt-tools/)

## Architecture & Lazy Code-Splitting

```text
+-------------------------------------------------------------------+
|  Hub Shell, Shareable Hash Router & Shortcuts (index.js <= 42 kB) |
|  - Canonical #/<slug>?preset=&tab= + Legacy #/tool/<slug> aliases |
|  - Swiss Daylight Light (#F8F7F4) / Obsidian Dark (#090B10)       |
|  - Full Bilingual VI / EN & Strict OWASP CSP + Referrer-Policy    |
+---------------------+---------------------------------------------+
                      | React.lazy + Suspense on route / Ctrl+K / ?
      +---------------+------------------+--------------------+
      v                                  v                    v
+-------------------+          +-------------------+  +---------------+
| 38 Lazy Tool UIs  |          | CommandPalette &  |  | QrCodeSvg.js  |
| + WebGL2/2D Stage |          | ShortcutsModal    |  | + qrcode.js   |
+---------+---------+          +-------------------+  +---------------+
          |
          v
+-------------------------------------------------------------------+
|  Pure Deterministic Engine Layer (0 DOM deps · Per-Tool Chunks)   |
|  Vitest Unit & Security Guard Suite · 100% Local Execution        |
+-------------------------------------------------------------------+
```

## 38 Free Pro Precision Engines

### Engineering & Dev (22 Engines)
7. **Schema Forge & JSONPath (`#/schema-forge`)** — Recursive JSON type inference generating TypeScript interfaces, C# .NET 10 sealed records, Python Pydantic v2 models, Zod schemas, plus live JSONPath evaluator.
8. **JWT HS256 & Web Crypto Lab (`#/crypto-lab`)** — Real `SubtleCrypto` HS256 JWT signer/verifier, SHA-256/512, HMAC-SHA256, RFC 9562 sortable UUID v7/v4, Base64URL codec, and password entropy analyzer.
9. **Visual Regex & ReDoS Guard (`#/regex-lab`)** — Safe JSX match highlighting, capture group table, live replace preview, static ReDoS catastrophic-backtracking detector, and 12 VN/Dev presets.
10. **SQL Formatter, Linter & SVG ERD (`#/sql-studio`)** — SQL beautifier, static safety/performance linter, and automatic `CREATE TABLE` DDL parser rendering downloadable vector SVG ERD diagrams.
11. **OKLCH Palette, WCAG AAA & Tailwind v4 (`#/design-tokens`)** — 11-shade perceptually uniform OKLCH generator (50–950), WCAG 2.1 AA/AAA contrast matrix with 1-click hue-preserving auto-fix, and Tailwind v4 `@theme` export.
12. **JSON / OpenAPI Diff, SLA Waterfall & OpenAPI 3.1 Linter (`#/api-diff-lab`)** — Recursive structural JSON/OpenAPI breaking-change diff, 6-stage `P50 / P95 / P99` SVG Latency Waterfall with Apdex, and 10-rule OWASP OpenAPI 3.1 auditor.
13. **OWASP LLM01 Prompt-Injection & MCP SHA-256 Scanner (`#/prompt-guard-lint`)** — Scans prompts/RAG docs for indirect injection, Unicode zero-width/BiDi/Tag smuggling, recursive Base64 obfuscation, PII/API keys, and pins canonical RFC-8785 SHA-256 hashes of MCP manifests.
14. **LLM GPU VRAM & Serving Cost FinOps (`#/gpu-vram-finops`)** — Local RTX 4090 / A100 / H100 / H200 / B200 sizing for Qwen-3 32B / Llama-3.3 70B / DeepSeek-R1 671B MoE with FP16/FP8/INT4/NVFP4, PagedAttention KV-cache, and `vllm serve` CLI copy.
16. **CIDR Subnet Planner, VLSM Splitter & Overlap Viz (`#/cidr-subnet-viz`)** — Real 32-bit IPv4 & 128-bit `BigInt` IPv6 bitwise planner, automated non-overlapping VLSM allocator with SVG address bar, and VPC CIDR overlap detector.
17. **Cron / K8s CronJob & Next-20 Multi-TZ Simulator (`#/cron-quartz-sim`)** — Translates 5-field UNIX/K8s and 6-field Quartz (`L`, `#`) cron expressions, projects the next 20 timestamps across 6 global timezones, and generates `batch/v1` K8s CronJob YAML.
18. **SemVer 2.0 Range Resolver & Conventional Commits Changelog (`#/semver-changelog-lint`)** — Full SemVer 2.0 range resolver (`^`, `~`, `||`, hyphen, prereleases) paired with Conventional Commits 1.0 linter, automatic version bump calculator, and `CHANGELOG.md` generator.
19. **Binary Hex-Dump, Base64URL, Protobuf Varint & CRC32 (`#/base64-hex-codec`)** — Canonical 16-byte Hex-Dump viewer, UTF-8/Hex/Base64/Base64URL codec, Protobuf LEB128/ZigZag wire decoder, and IEEE 802.3 CRC32 + Castagnoli CRC32C inspector.
20. **Strict OWASP CSP, CORS & Security Headers Grader (`#/csp-cors-builder`)** — Interactive CSP, CORS & HSTS policy builder with automated 0–100 (`A+..F`) risk grading and ready-to-deploy Nginx, Cloudflare `_headers`, ASP.NET Core, and HTML snippets.
21. **Dockerfile & Docker Compose Security/Size Linter (`#/docker-compose-lint`)** — Static CIS Docker Benchmark & Hadolint linter catching root users, hardcoded secrets, `curl|sh`, missing multi-stage builds, `privileged: true`, `docker.sock` mounts, and open DB ports.
22. **GraphQL SDL Breaking-Change Diff & Query Depth/Complexity Guard (`#/graphql-schema-diff`)** — Classifies Breaking/Dangerous/Safe SDL schema mutations and guards operations against recursive nesting depth, alias batching, and list fan-out DoS.
23. **WebCrypto Hash, HMAC, SRI Integrity & UUIDv7 Workbench (`#/hash-hmac-workbench`)** — Hardware-accelerated `crypto.subtle` SHA-256/384/512 digests, constant-time HMAC webhook signing/verification, W3C SRI `<script integrity>` tags, and monotonic RFC 9562 UUIDv7 batching + timestamp decoder.
31. **OpenAPI 3.0/3.1 Mock Studio & Instant Client Codegen (`#/openapi-mock-studio`)** — Zero-dependency YAML/JSON OpenAPI 3.0/3.1 parser, interactive endpoint explorer, schema validator, seeded deterministic mock JSON generator, and instant `curl`, `fetch`, C# `HttpClient`, and Python `httpx` snippets.
32. **Kubernetes HPA / VPA Right-Sizing & OOMKill Simulator (`#/k8s-hpa-cost-sim`)** — 60-minute RPS burst simulator with pod cold-start lag, CPU throttling, memory leak OOMKill cascades, VPA right-sizing recommendations, AWS EKS / GKE node bin-packing cost, and `autoscaling/v2` YAML export.
33. **Zero-Server Interactive Architecture Diagrammer (`#/mermaid-arch-studio`)** — Pure local DSL parser (0 external CDN) turning Flowchart, Sequence, C4 Container, and ERD specs into crisp Dark/Light interactive SVG diagrams with 1-click `.svg` download.
34. **OAuth 2.1 / OIDC PKCE & JWKS Security Lab (`#/jwt-oauth-pkce-lab`)** — Real WebCrypto SHA-256 `S256` PKCE `code_verifier -> code_challenge` generator/verifier, interactive Authorization Code + PKCE attack-defense simulator, and OIDC Discovery / RFC 7638 JWKS thumbprint auditor.
37. **SQL DDL + OpenAPI 3.1 Structural Architecture Auditor (`#/arch-auditor`)** — Deterministic quote-aware SQL DDL & OpenAPI 3.1 AST auditor detecting unindexed foreign keys, hot-contention tables lacking optimistic concurrency tokens (`row_version`/`etag`), unpaginated collection GETs, and non-idempotent POSTs, emitting runnable `CREATE INDEX CONCURRENTLY` scripts, Redis Lua / `HTTP 409 Conflict` advisories, Cloud FinOps `$/mo` & person-days estimates, and bit-exact `SplitMix32` Markdown/JSON exports.
38. **SRE Chaos, HDR Histogram & SLO Burn-Rate Lab (`#/chaos-slo-lab`)** — Deterministic 4-vector SRE chaos injector (packet loss, split-brain partition, CPU thermal throttle, M/M/1 noisy neighbor) powered by pure bitwise Gil Tene HDR latency histograms (`p50/p95/p99/p99.9`, `2,560` `BigUint64Array` buckets), Google SRE `2x/6x/14.4x` multi-window burn-rate alerts, monotonic integer-ms MTTR, and WebCrypto SHA-256 signed `?replay=` proof bundles.

### Business & Finance (16 Engines)
1. **VietQR EMVCo Pro & Standee (`#/vietqr-pro`)** — Pure EMVCo TLV + CRC16-CCITT-FALSE payload builder, nested TLV tag inspector, live preview, printable A4 standee, and Batch CSV generator.
2. **Vietnam Gross ↔ Net & PIT 2026 (`#/gross-net-vn`)** — Dual-law calculator comparing Vietnam 2026 Law 109/2025/QH15 (5 brackets, 15.5M/6.2M deductions) vs Legacy 2025, binary-search Net→Gross solver, Contractor comparator, A4 payslip, and BOM CSV export.
3. **Commercial Invoice & Quote A4 (`#/invoice-a4`)** — Interactive A4 PDF invoice/quote builder with VAT 0/8/10%, discounts, VND/USD FX conversion, live embedded VietQR settlement block, and Markdown export.
4. **Web Image Optimizer & Social Kit (`#/image-studio`)** — Zero-upload browser HTML5 Canvas WebP/JPEG/PNG optimizer with smart aspect-ratio cover crops and benchmark artwork.
5. **Mortgage & Startup Economics Lab (`#/finance-lab`)** — Declining-balance vs flat-rate amortization schedules with SVG charts and BOM CSV export, plus 24-month Startup Break-Even / Runway simulator.
6. **Remote B2B Contractor Rate, FX/Deel Fee & Net Margin Lab (`#/freelance-b2b-calc`)** — Models USD/EUR → VND net take-home across Deel, Wise, Payoneer & SWIFT rails, Vietnam tax profiles, SVG breakdown bar, and 30/40/30 milestone quote builder.
15. **EU CBAM 2026 Carbon Tariff & Vietnam Export Estimator (`#/cbam-carbon-calc`)** — Q1–Q3 2026 EU ETS prices (`€75.36 / €75.28 / €82.32`), Steel/Aluminium/Cement/Fertilizer CN codes, default markup vs verified actuals, and Vietnam ETS Article 9 credit.
24. **SaaS Unit Economics (`#/saas-unit-econ`)** — VC-grade SaaS LTV/CAC, gross-margin CAC Payback Months, compounded GRR/NRR, Rule of 40, Burn Multiple, SaaS Magic Number, and 24-month cohort payback SVG chart.
25. **AWS vs GCP vs Azure vs Bare-Metal GPU/K8s 3-Year TCO (`#/cloud-finops-tco`)** — 36-month infrastructure TCO comparator modeling compute, GPU clusters (`L40S / H100 / B200`), NVMe, cloud egress tax shock, commitment discounts, and bare-metal SRE FTE payback.
26. **SRE SLA Uptime & Error Budget Burn-Rate (`#/sla-uptime-budget`)** — Exact allowed downtime from `99.0%` to `99.999%`, serial vs active-active composite SLA calculator, monthly budget burn tracker, and Google SRE multi-window Prometheus alert YAML.
27. **Vietnam 2026 Employer Total Cost & BHXH/KPCĐ (`#/vn-bhxh-si-2026`)** — Full statutory 23.5% employer payroll burden (`BHXH 17.5%` / `BHYT 3%` / `BHTN 1%` / `KPCD 2%`), regional caps, Law 109/2025 employee Net breakdown, team annual budget, and UTF-8 BOM CSV export.
28. **Global Remote USD/EUR → VND FX Remittance Comparator (`#/fx-remittance-calc`)** — Ranked landed VND payout across Wise, Deel, SWIFT Bank Wire, and Payoneer, exposing FX spreads, correspondent fees, and annual fee drag.
29. **Startup ESOP 48-Month Vesting, Dilution & Exit Tax Model (`#/equity-esop-model`)** — 48-month / 12-month cliff vesting SVG curve, Series A/B/C dilution waterfall, strike exercise cost, and `1x–10x` post-tax exit cash estimator across VN and US tax regimes.
30. **Global Remote Team Timezone Overlap Planner (`#/meeting-tz-overlap`)** — DST-aware 24-hour overlap matrix across `VN / US-EST / US-PST / EU-CET / SGP / TYO`, golden core-hour scoring (0–100), custom working hours, and 1-click calendar invite export.
35. **Enterprise B2B SOW & Retainer Profitability Calculator (`#/b2b-contract-roi`)** — Side-by-side Hourly T&M vs Fixed-Bid SOW vs Milestone Retainer yield comparator with scope-creep risk buffer, break-even hours, and USD/EUR/VND net take-home after VN 2026 tax & FX rail fees.
36. **Enterprise LLM / Multi-Agent Token Economics & vLLM ROI Modeler (`#/ai-agent-token-roi`)** — Compares Frontier API tiers against self-hosted vLLM GPU clusters modeling Prompt Caching hit-rates, RAG context overhead, multi-step agent loop growth, and exact monthly break-even request volume.

## Stack, Security & Verification

- **Frontend:** React 19 + TypeScript (strict) + Vite 6 (`React.lazy` per-tool chunking, `<= 42 kB` entry JS, `<= 4` T=0 JS chunks) + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Security:** Strict OWASP `Content-Security-Policy` (`script-src 'self'`, `object-src 'none'`, `form-action 'self'`, zero `unsafe-eval`) + `Referrer-Policy`, `0` `dangerouslySetInnerHTML`/`innerHTML`/`eval`, `0` UI emojis, 100% browser-local execution (0 KB uploaded)
- **UX:** Bilingual `VI / EN`, Obsidian Dark / Swiss Daylight Light themes, lazy-loaded `Ctrl+K` Command Palette & `?` Keyboard Shortcuts overlay, shareable URL presets, responsive `0px` horizontal overflow (`390px` mobile to `1440px+` desktop)

```bash
npm ci
npm test
npm run build
npm run preview
```
