export type Lang = 'vi' | 'en';
export type Theme = 'dark' | 'light';

export type ToolSlug =
  | 'vietqr-pro'
  | 'gross-net-vn'
  | 'invoice-a4'
  | 'image-studio'
  | 'finance-lab'
  | 'freelance-b2b-calc'
  | 'schema-forge'
  | 'crypto-lab'
  | 'regex-lab'
  | 'sql-studio'
  | 'design-tokens'
  | 'api-diff-lab'
  | 'prompt-guard-lint'
  | 'gpu-vram-finops'
  | 'cbam-carbon-calc'
  | 'cidr-subnet-viz'
  | 'cron-quartz-sim'
  | 'semver-changelog-lint'
  | 'base64-hex-codec'
  | 'csp-cors-builder'
  | 'docker-compose-lint'
  | 'graphql-schema-diff'
  | 'hash-hmac-workbench'
  | 'saas-unit-econ'
  | 'cloud-finops-tco'
  | 'sla-uptime-budget'
  | 'vn-bhxh-si-2026'
  | 'fx-remittance-calc'
  | 'equity-esop-model'
  | 'meeting-tz-overlap'
  | 'openapi-mock-studio'
  | 'k8s-hpa-cost-sim'
  | 'mermaid-arch-studio'
  | 'jwt-oauth-pkce-lab'
  | 'b2b-contract-roi'
  | 'ai-agent-token-roi'
  | 'arch-auditor'
  | 'chaos-slo-lab';

export type ToolCategory = 'business' | 'engineering';
export type ToolGroup = 'BUSINESS' | 'ENGINEERING';

export interface ToolMeta {
  slug: ToolSlug;
  index: string;
  group: ToolGroup;
  category: ToolCategory;
  nameVi: string;
  nameEn: string;
  navVi: string;
  navEn: string;
  shortVi: string;
  shortEn: string;
  descVi: string;
  descEn: string;
  badges: readonly string[];
  accent: 'amber' | 'cyan';
  keywords: readonly string[];
}

type ToolTuple = readonly [
  slug: ToolSlug,
  index: string,
  groupCode: 0 | 1, // 0 = BUSINESS, 1 = ENGINEERING
  nameVi: string,
  nameEn: string,
  navVi: string,
  navEn: string,
  shortVi: string,
  shortEn: string,
  descVi: string,
  descEn: string,
  badgesPipe: string,
  keywordsSpace: string,
];

const RAW_TOOLS: readonly ToolTuple[] = [
  ['vietqr-pro', '01', 0, 'VietQR EMVCo Pro & Standee', 'VietQR EMVCo Pro & Standee', 'VietQR EMVCo Pro', 'VietQR EMVCo Pro', 'Tạo mã VietQR chuẩn EMVCo, Standee A4 & Batch CSV', 'EMVCo TLV CRC16 VietQR, A4 Standee & Batch CSV', 'Sinh chuỗi NAPAS VietQR chuẩn CRC16-CCITT, giải mã bảng TLV, in Standee A4 và tạo QR hàng loạt từ CSV.', 'EMVCo TLV + CRC16-CCITT payload builder, tag decoder, live VietQR preview, A4 Standee print & Batch CSV.', 'EMVCo TLV|CRC16|Batch CSV', 'vietqr emvco crc16 napas bank standee payment qr'],
  ['gross-net-vn', '02', 0, 'Lương Gross ↔ Net & Thuế TNCN 2026', 'Vietnam Gross ↔ Net & Tax 2026', 'Lương Gross-Net 2026', 'VN Gross-Net 2026', 'Luật 109/2025/QH15 (5 bậc) vs 2025 & Contractor', 'Law 109/2025 (5 brackets) vs 2025 & Contractor', 'Tính Gross↔Net theo Luật Thuế TNCN 2026 (15.5tr/6.2tr), so sánh luật 2025, phiếu lương A4 và xuất CSV.', 'Dual-law Vietnam PIT engine (2026 Law 109/2025 vs 2025), binary-search Net→Gross, Contractor compare & A4 payslip.', 'Law 109/2025|Net→Gross|A4 Payslip', 'gross net salary luong thue tncn pit bhxh 2026'],
  ['invoice-a4', '03', 0, 'Hóa Đơn & Báo Giá PDF A4', 'Commercial Invoice & Quote A4', 'Hóa Đơn PDF A4', 'Invoice & Quote A4', 'Biên tập dòng hàng, VAT 0/8/10%, nhúng VietQR & in A4', 'Line-items, VAT 0/8/10%, Embedded VietQR & A4 PDF', 'Soạn báo giá & hóa đơn (VNĐ/USD), tự động nhúng VietQR đúng số tiền, lưu mẫu local và in PDF A4.', 'Commercial invoice & quote builder with VAT 0/8/10%, VND/USD FX, embedded VietQR, and A4 PDF / Markdown export.', 'A4 Print|VietQR Auto|VNĐ / USD', 'invoice quote hoa don bao gia vat pdf a4'],
  ['image-studio', '04', 0, 'Tối Ưu Ảnh Web & Bộ Social Kit', 'Web Image Optimizer & Social Kit', 'Tối Ưu Ảnh & Social', 'Web Image Studio', 'Nén WebP/JPEG/PNG ngay trên Canvas + Cắt khung Social', 'Client Canvas WebP/JPEG/PNG + Smart Social Crop', 'Chuyển định dạng & nén dung lượng ảnh trên trình duyệt không upload server, kèm preset FB/OG/YouTube.', 'Zero-upload browser Canvas optimizer with smart cover-crop social presets (FB, Square, OG, YouTube) & live KB savings.', 'Canvas API|WebP / JPG|Social Crop', 'image webp png jpeg compress resize crop social'],
  ['finance-lab', '05', 0, 'Lịch Trả Nợ Vay & Break-Even Startup', 'Mortgage & Startup Break-Even Lab', 'Vay & Break-Even', 'Mortgage & Runway', 'Dư nợ giảm dần vs Lãi phẳng, Biểu đồ SVG & Runway', 'Declining vs Flat Amortization, SVG Chart & Runway', 'Mô phỏng vay mua nhà lãi ưu đãi/thả nổi, xuất CSV lịch trả nợ và tính Break-Even / Runway 24 tháng.', 'Declining-balance vs flat-rate mortgage amortization with teaser rates, SVG curves, CSV export & 24-mo Runway simulator.', 'PMT Engine|SVG Chart|Runway 24m', 'mortgage loan vay amortization startup breakeven runway'],
  ['freelance-b2b-calc', '06', 0, 'Tính Rate Freelance B2B & Phí FX/Deel', 'Remote B2B Rate, FX & Margin Lab', 'Rate Freelance B2B', 'Remote B2B Rate', 'Phí Deel/Wise/Payoneer/SWIFT, thuế VN & Báo giá Sprint', 'Deel/Wise/Payoneer/SWIFT Fee Drag, VN Tax & Rate Card', 'Tính thực nhận USD/EUR → VNĐ sau phí rút, đối chiếu 3 chế độ thuế VN (HKD 7%, LLC 20%, 109/2025) và tạo Rate Card.', 'Remote contractor margin engine comparing Deel/Wise/Payoneer/SWIFT fee drag, VN tax profiles & 30/40/30 sprint quotes.', 'Deel / Wise|VN Tax / FX|Rate Card', 'freelance b2b contractor rate deel wise payoneer swift fx'],
  ['schema-forge', '07', 1, 'JSON → TS / C# .NET 10 / Pydantic / Zod', 'Schema Forge & JSONPath Studio', 'JSON → TS / C# / Zod', 'Schema Forge DTO', 'Sinh DTO đa ngôn ngữ tự động + Formatter & JSONPath', 'Multi-Target Codegen (TS, C# 10, Pydantic v2, Zod)', 'Dán JSON lồng nhau sinh TypeScript interface, C# .NET 10 sealed record, Pydantic v2, Zod và truy vấn JSONPath.', 'Recursive JSON type inference generating TypeScript, C# .NET 10 sealed records, Pydantic v2, Zod & live JSONPath.', 'TS / C# 10|Pydantic v2|JSONPath', 'json typescript csharp dotnet pydantic zod schema jsonpath'],
  ['crypto-lab', '08', 1, 'JWT HS256 & Web Crypto Security Lab', 'JWT Signer & Web Crypto Lab', 'JWT & WebCrypto', 'JWT & WebCrypto', 'Ký/Xác thực JWT HS256, SHA-256/512, UUID v7 & Entropy', 'WebCrypto HS256 JWT Sign/Verify, SHA & Entropy', 'Giải mã, ký và kiểm chứng JWT HS256 bằng Web Crypto Subtle, băm SHA, sinh UUID và đo entropy mật khẩu.', 'Real SubtleCrypto HS256 JWT signer & verifier, SHA/HMAC digests, UUID v4/v7, Base64URL & password entropy analyzer.', 'SubtleCrypto|JWT HS256|Entropy', 'jwt hs256 hmac sha256 uuid base64 entropy crypto'],
  ['regex-lab', '09', 1, 'Trình Gỡ Lỗi Regex & Cảnh Báo ReDoS', 'Visual Regex & ReDoS Analyzer', 'Regex & ReDoS Lab', 'Regex & ReDoS Lab', 'Highlight khớp nhóm, Replace trực tiếp & Quét lỗi ReDoS', 'Capture Highlights, Replace Preview & ReDoS Guard', 'Kiểm thử biểu thức chính quy với bảng capture groups, xem trước Replace, phát hiện ReDoS và 12 mẫu chuẩn.', 'Interactive regex workbench with inline highlights, capture table, replace preview, static ReDoS detector & 12 presets.', 'ReDoS Guard|12 Presets|Capture Table', 'regex regexp redos backtracking cccd semver match'],
  ['sql-studio', '10', 1, 'SQL Formatter, Linter & Sơ Đồ SVG ERD', 'SQL Formatter, Linter & SVG ERD', 'SQL Lint & SVG ERD', 'SQL Lint & SVG ERD', 'Định dạng SQL, Bắt lỗi truy vấn & Vẽ ERD tự động từ DDL', 'SQL Beautifier, Perf Linter & Auto-Layout SVG ERD', 'Chuẩn hóa SQL, quét anti-pattern (SELECT *, LIKE wildcard, FLOAT tiền tệ) và tự dựng sơ đồ ERD xuất SVG.', 'Deterministic SQL formatter, static perf & safety linter, and CREATE TABLE DDL parser rendering downloadable SVG ERD.', 'DDL → ERD|Perf Linter|Export SVG', 'sql erd ddl postgres sqlserver formatter linter svg'],
  ['design-tokens', '11', 1, 'Bảng Màu OKLCH, WCAG AAA & Tailwind v4', 'OKLCH Scale, WCAG AAA & Tailwind v4', 'OKLCH & WCAG AAA', 'OKLCH & WCAG AAA', '11 sắc độ OKLCH, Ma trận tương phản & Auto-Fix WCAG', '11-Shade OKLCH Scale, Contrast Matrix & @theme', 'Sinh dải màu 50–950 đồng nhất theo OKLCH, ma trận tương phản WCAG AA/AAA có nút tự sửa và xuất Tailwind v4.', 'Perceptually uniform 11-shade OKLCH generator, WCAG 2.1 AA/AAA matrix with 1-click auto-fix & Tailwind v4 @theme.', 'OKLCH 50-950|WCAG AAA|Tailwind v4', 'oklch color palette wcag contrast aaa tailwind tokens'],
  ['api-diff-lab', '12', 1, 'So Sánh JSON/OpenAPI, SLA & Kiểm Toán 3.1', 'API Diff, SLA Waterfall & OpenAPI 3.1 Linter', 'API Diff & SLA P99', 'API Diff & SLA P99', 'Breaking Diff, Thác P99 SLA & 10 Luật OWASP OpenAPI 3.1', 'Breaking Diff, P99 Waterfall & OWASP OpenAPI 3.1', 'Bắt Breaking Change JSON/OpenAPI, mô phỏng độ trễ P99 + Apdex và kiểm toán 10 luật OWASP OpenAPI 3.1.', '3-tab API workbench: JSON/OpenAPI breaking-change diff, 6-stage P50/P95/P99 waterfall & 10-rule OWASP OpenAPI 3.1 auditor.', 'Breaking Diff|P99 Waterfall|OWASP 3.1', 'api diff json openapi owasp linter sla latency p99'],
  ['prompt-guard-lint', '13', 1, 'Quét OWASP LLM01 & MCP SHA-256 Pinning', 'OWASP LLM01 & MCP SHA-256 Scanner', 'Prompt Guard LLM01', 'Prompt Guard LLM01', 'Prompt-Injection, Unicode/Base64 ẩn, PII & Khóa MCP', 'Prompt-Injection, Unicode Smuggling & MCP SHA-256', 'Quét RAG/prompt tìm tiêm gián tiếp, zero-width/Unicode Tag, Base64 đệ quy, PII và khóa SHA-256 chống MCP Rug-Pull.', 'Scans prompts/RAG for OWASP LLM01 injection, zero-width/Unicode smuggling, Base64, PII & SHA-256 MCP manifest pinning.', 'OWASP LLM01|MCP SHA-256|Zero-Width', 'prompt injection owasp llm01 mcp sha256 rugpull rag ai'],
  ['gpu-vram-finops', '14', 1, 'Tính VRAM GPU LLM & Chi Phí Serving FinOps', 'LLM GPU VRAM & Serving Cost FinOps', 'GPU VRAM FinOps', 'GPU VRAM FinOps', 'RTX 4090→B200 · Qwen-3 / Llama-3.3 / DeepSeek-R1 + vLLM', 'RTX 4090→B200 · Qwen-3 / Llama-3.3 / DeepSeek-R1', 'Tính VRAM FP16/FP8/INT4/NVFP4, PagedAttention KV-Cache, tok/s, $/1M tokens và sinh lệnh vllm serve cho 5 GPU.', 'Local VRAM & FinOps sizing across RTX 4090 / A100 / H100 / H200 / B200 for Qwen-3, Llama-3.3 & DeepSeek-R1 + vllm serve.', 'B200 / H200|KV-Cache|vllm serve', 'gpu vram finops llm h100 h200 b200 deepseek vllm'],
  ['cbam-carbon-calc', '15', 0, 'Thuế Carbon EU CBAM 2026 & Xuất Khẩu VN', 'EU CBAM 2026 Tariff & VN Export Calc', 'Thuế EU CBAM 2026', 'EU CBAM 2026 Calc', 'EU ETS Q1–Q3/2026, Mã CN, Phạt +10/20/30% & ETS VN', 'EU ETS 2026 Prices, CN Codes & VN ETS Art. 9 Credit', 'Ước tính chứng chỉ CBAM 2026–2034 cho Thép/Nhôm/Xi măng/Phân bón với giá EU ETS 2026 và khấu trừ ETS VN Điều 9.', 'EU CBAM 2026 definitive carbon tariff estimator using Q1–Q3 2026 EU ETS prices, CN codes, markup comparison & VN Art. 9 credit.', 'EU ETS 2026|CN Codes|VN Art. 9', 'cbam carbon tariff eu ets vietnam export steel'],
  ['cidr-subnet-viz', '16', 1, 'Quy Hoạch CIDR Subnet, Chia VLSM & Trùng Mạng', 'CIDR Subnet Planner, VLSM & Overlap Viz', 'CIDR Subnet & VLSM', 'CIDR Subnet & VLSM', 'IPv4/IPv6 bitmask, chia VLSM & Quét trùng dải VPC', 'IPv4/IPv6 Bitwise Planner, VLSM Split & Overlap Check', 'Tính toán bitmask IPv4 32-bit & IPv6 128-bit, chia VLSM tự động kèm thanh địa chỉ trực quan và quét chồng lấn CIDR.', 'Real 32-bit IPv4 & 128-bit IPv6 CIDR calculator, non-overlapping VLSM splitter with visual bar & overlap detector.', 'IPv4 / IPv6|VLSM Split|Overlap Audit', 'cidr subnet vlsm ipv4 ipv6 vpc network overlap netmask'],
  ['cron-quartz-sim', '17', 1, 'Cron / K8s CronJob & 20 Mốc Chạy Đa Múi Giờ', 'Cron / K8s CronJob & 20-Run Multi-TZ Sim', 'Cron & K8s CronJob', 'Cron & K8s CronJob', 'Dịch UNIX/Quartz Cron, 20 lần chạy tiếp & K8s YAML', 'UNIX/Quartz Translator, Next-20 Timestamps & K8s YAML', 'Giải thích biểu thức Cron 5/6 trường (L, #), mô phỏng 20 lần thực thi kế tiếp đa múi giờ và xuất K8s CronJob YAML.', 'Translates 5/6-field UNIX/Quartz cron expressions, projects next 20 multi-TZ runs & generates batch/v1 K8s CronJob YAML.', 'K8s CronJob|Next-20 TZ|Quartz L/#', 'cron quartz k8s cronjob schedule timezone yaml'],
  ['semver-changelog-lint', '18', 1, 'SemVer 2.0 Range & Tạo Release Changelog', 'SemVer 2.0 Resolver & Changelog Generator', 'SemVer & Changelog', 'SemVer & Changelog', 'Giải toán tử ^ ~ || & Linter Conventional Commits', 'SemVer 2.0 Ranges & Conventional Commits Changelog', 'Kiểm duyệt Conventional Commits 1.0, tự tính bước nâng Major/Minor/Patch, sinh CHANGELOG.md và giải range SemVer 2.0.', 'SemVer 2.0 range resolver (^, ~, ||, prereleases) paired with Conventional Commits 1.0 linter & release CHANGELOG generator.', 'SemVer 2.0|Conv. Commits|CHANGELOG.md', 'semver version changelog conventional commits release lint'],
  ['base64-hex-codec', '19', 1, 'Hex-Dump Nhị Phân, Base64URL, Varint & CRC32', 'Binary Hex-Dump, Base64URL, Varint & CRC32', 'Hex-Dump & Varint', 'Hex-Dump & Varint', 'Hex-Dump 16B, UTF-8/Base64URL, Protobuf Varint & CRC32C', '16B Hex-Dump, UTF-8/Base64URL, Protobuf Varint & CRC32C', 'Trình soi gói tin nhị phân: bảng Hex-Dump 16-byte, Base64URL, Protobuf LEB128/ZigZag Wire và checksum CRC32/CRC32C.', 'Canonical 16-byte Hex-Dump viewer, UTF-8/Hex/Base64URL codec, Protobuf LEB128/ZigZag wire decoder & IEEE CRC32/CRC32C.', 'Hex-Dump|Protobuf Varint|CRC32 / C', 'hex hexdump base64 base64url protobuf varint zigzag crc32 binary'],
  ['csp-cors-builder', '20', 1, 'Dựng OWASP CSP, CORS & Chấm Điểm Header (0–100)', 'OWASP CSP, CORS & Security Headers Grader', 'OWASP CSP & CORS', 'OWASP CSP & CORS', 'Tạo CSP/CORS/HSTS, chấm điểm A+..F & xuất Nginx/CF/.NET', 'Strict CSP/CORS Builder, 0–100 Risk Grader & Snippets', 'Thiết kế Strict OWASP CSP & CORS, chấm điểm bảo mật tự động 0–100 (A+..F) và xuất cấu hình Nginx, Cloudflare, ASP.NET.', 'Interactive Strict OWASP CSP, CORS & HTTP security headers builder with automated 0–100 grading and Nginx/CF/.NET export.', 'OWASP CSP|CORS Audit|0-100 Grade', 'csp cors owasp headers hsts security nginx cloudflare'],
  ['docker-compose-lint', '21', 1, 'Kiểm Toán Bảo Mật & Size Dockerfile / Compose', 'Dockerfile & Compose Security/Size Linter', 'Docker & Compose', 'Docker & Compose', 'Quét root USER, lộ secret, multi-stage & docker.sock', 'CIS Benchmark Static Linter for Dockerfile & Compose', 'Phân tích tĩnh Dockerfile & docker-compose.yml: bắt lỗi root, secret ENV, curl|sh, privileged, docker.sock và phình image.', 'Static CIS Docker Benchmark & Hadolint security/size linter for Dockerfile and docker-compose.yml with MB savings estimates.', 'CIS Docker|Compose Audit|Size MB', 'docker dockerfile compose container lint security cis hadolint'],
  ['graphql-schema-diff', '22', 1, 'So Sánh Breaking GraphQL SDL & Độ Sâu Query', 'GraphQL SDL Breaking Diff & Query Guard', 'GraphQL SDL Diff', 'GraphQL SDL Diff', 'Bắt Breaking SDL Diff & Đo độ sâu/độ phức tạp chống DoS', 'SDL Breaking-Change Diff & Query Depth/Complexity Guard', 'Đối chiếu 2 phiên bản GraphQL SDL phân loại Breaking/Dangerous/Safe và chấm điểm độ sâu, alias batching chống DoS.', 'GraphQL SDL breaking-change diff classifier plus recursive query depth, alias batching & pagination complexity DoS analyzer.', 'SDL Diff|Depth Guard|Complexity', 'graphql sdl schema diff breaking depth complexity dos'],
  ['hash-hmac-workbench', '23', 1, 'WebCrypto SHA-256/384/512, HMAC, SRI & UUIDv7', 'WebCrypto Hash, HMAC, SRI & UUIDv7 Bench', 'Hash, HMAC & UUIDv7', 'Hash, HMAC & UUIDv7', 'crypto.subtle SHA-256/384/512, HMAC, thẻ SRI & UUIDv7', 'Real crypto.subtle SHA/HMAC, W3C SRI & RFC 9562 UUIDv7', 'Chạy WebCrypto crypto.subtle thật: băm SHA-256/384/512, ký/xác thực HMAC constant-time, sinh SRI Integrity và lô UUIDv7.', 'Real WebCrypto crypto.subtle SHA-256/384/512, constant-time HMAC webhook signer/verifier, W3C SRI tags & monotonic UUIDv7.', 'crypto.subtle|HMAC / SRI|UUIDv7', 'hash sha256 sha384 sha512 hmac sri integrity uuidv7 webcrypto'],
  ['saas-unit-econ', '24', 0, 'SaaS Unit Econ: LTV/CAC, Rule-of-40 & NRR', 'SaaS LTV/CAC, Payback, Rule-of-40 & NRR', 'SaaS LTV/CAC & NRR', 'SaaS LTV/CAC & NRR', 'LTV/CAC, tháng hoàn vốn, NRR/GRR, Rule-of-40 & Magic #', 'LTV/CAC, Payback Months, Rule-of-40, NRR & Magic Number', 'Thẩm định chỉ số tăng trưởng SaaS chuẩn VC: LTV/CAC, CAC Payback, NRR/GRR, Rule of 40, Burn Multiple và biểu đồ 24 tháng.', 'VC-grade SaaS metrics engine calculating LTV/CAC, CAC Payback months, NRR/GRR, Rule of 40, Magic Number & 24-mo cohort curve.', 'LTV / CAC|Rule of 40|NRR / Magic', 'saas ltv cac payback ruleof40 nrr grr magic arr'],
  ['cloud-finops-tco', '25', 0, 'TCO 3 Năm: AWS vs GCP vs Azure vs Bare-Metal', 'AWS vs GCP vs Azure vs Bare-Metal 3-Yr TCO', 'Cloud 3-Yr TCO', 'Cloud 3-Yr TCO', 'So sánh GPU/K8s, thuế Egress & hoàn vốn Bare-Metal 36T', '3-Year GPU/K8s TCO, Egress Tax & Bare-Metal Payback', 'Đối chiếu tổng chi phí sở hữu 3 năm cho cụm K8s & GPU (L40S/H100/B200) trên AWS, GCP, Azure và Bare-Metal kèm phí Egress.', '36-month infrastructure TCO comparator across AWS, GCP, Azure & Bare-Metal GPU/K8s modeling egress tax and SRE FTE overhead.', '3-Yr TCO|Egress Tax|Bare-Metal', 'cloud finops tco aws gcp azure baremetal k8s gpu egress'],
  ['sla-uptime-budget', '26', 0, 'SRE SLA Uptime & Error Budget Burn-Rate', 'SRE SLA Uptime & Burn-Rate Alert Calc', 'SRE SLA & Budget', 'SRE SLA & Budget', '99.9%–99.999%, Composite SLA & Prometheus Alert YAML', '99.9%–99.999% Budget, Composite SLA & Prometheus Rules', 'Tính ngân sách downtime 99.9%→99.999%, tổ hợp SLA nối tiếp/HA song song và sinh rule Prometheus Multi-Window Burn-Rate.', 'SRE SLA uptime calculator (99.9%–99.999%), composite serial/parallel availability, error budget tracker & Prometheus alert YAML.', '99.999% SLA|Burn-Rate|Prometheus', 'sla slo sre uptime downtime budget burnrate prometheus'],
  ['vn-bhxh-si-2026', '27', 0, 'Chi Phí Chủ DN VN 2026 (BHXH 17.5% + KPCĐ 2%)', 'Vietnam 2026 Employer Cost & BHXH/KPCD', 'Chi Phí DN VN 2026', 'VN Employer 2026', 'BHXH 17.5%, BHYT 3%, BHTN 1%, KPCĐ 2% & Net Luật 109', 'Employer 23.5% (BHXH/BHYT/BHTN/KPCD), Net & Team CSV', 'Bóc tách tổng chi phí chủ doanh nghiệp VN 2026 (23.5% nghĩa vụ), trần vùng, thực nhận Net Luật 109/2025 và ngân sách team.', 'Vietnam 2026 employer total cost breakdown (BHXH 17.5%, BHYT 3%, BHTN 1%, KPCD 2%), regional caps, Law 109 Net & CSV export.', '23.5% CTC|BHXH 2026|Team CSV', 'bhxh bhyt bhtn kpcd employer vietnam 2026 payroll ctc'],
  ['fx-remittance-calc', '28', 0, 'So Sánh Kênh Rút USD/EUR → VNĐ (Wise/Deel/Wire)', 'Remote USD/EUR → VND Net-Payout Compare', 'Rút FX USD → VNĐ', 'FX Remittance Lab', 'Wise vs Deel vs SWIFT Wire vs Payoneer & phí FX ẩn', 'Wise vs Deel vs Wire vs Payoneer Real VND Payout', 'Xếp hạng thực nhận VNĐ khi nhận lương/hợp đồng USD & EUR qua Wise, Deel, SWIFT Wire và Payoneer kèm tổn thất năm.', 'Compares real VND payout from USD/EUR across Wise, Deel, SWIFT Bank Wire & Payoneer, exposing FX spreads & annual drag.', 'Wise / Deel|Wire / Payoneer|USD / EUR', 'fx remittance wise deel wire swift payoneer usd eur vnd'],
  ['equity-esop-model', '29', 0, 'Mô Phỏng ESOP 48 Tháng, Pha Loãng & Exit 3x–10x', 'Startup ESOP 48m Vesting & 3x–10x Exit Tax', 'ESOP 48T & Exit', 'ESOP & Exit Model', 'Cliff 12T, thác pha loãng Series A–C & thuế chuyển nhượng', '48m Vesting Curve, Series A–C Dilution & Exit Tax', 'Tính lịch vest cổ phiếu ESOP 48 tháng/cliff 12 tháng, pha loãng qua các vòng gọi vốn và ước tính tiền mặt thực nhận Exit 3x–10x.', 'Startup ESOP 48-month vesting curve, multi-round Series A/B/C dilution waterfall, exercise cost & 3x–10x post-tax exit estimator.', '48m Vesting|Dilution|3x–10x Exit', 'esop equity vesting cliff dilution startup exit options tax'],
  ['meeting-tz-overlap', '30', 0, 'Lập Lịch Trùng Múi Giờ Toàn Cầu (VN/US/EU/SGP/TYO)', 'Global Team Timezone Overlap Planner', 'Múi Giờ Toàn Cầu', 'Global TZ Overlap', '6 đầu cầu VN/US-EST/US-PST/EU-CET/SGP/TYO + DST tự động', '6 Global Hubs (VN/US/EU/SGP/TYO), DST-Aware & Invite', 'Tìm khung giờ vàng giao nhau cho đội ngũ Remote 6 múi giờ có tự động tính DST theo ngày và tạo lời mời họp 1-click.', 'DST-aware 24-hour global timezone overlap matrix across VN, US-EST, US-PST, EU-CET, SGP & TYO with 1-click invite block.', '6 Global Hubs|DST Aware|Golden Hours', 'timezone meeting overlap remote utc est pst cet sgp tyo'],
  ['openapi-mock-studio', '31', 1, 'OpenAPI 3.0/3.1 Mock Studio & Codegen', 'OpenAPI 3.0/3.1 Mock Studio & Codegen', 'OpenAPI Mock Lab', 'OpenAPI Mock Lab', 'Duyệt endpoint YAML/JSON, Mock JSON & curl/fetch/C#/httpx', 'YAML/JSON Explorer, Seeded Mock JSON & curl/fetch/C#/httpx', 'Phân tích OpenAPI 3.0/3.1 YAML/JSON, kiểm định schema, sinh phản hồi JSON mock theo seed và mã curl, fetch, C# HttpClient, Python httpx.', 'Local OpenAPI 3.0/3.1 YAML/JSON explorer, schema validator, deterministic mock JSON generator, and instant curl/fetch/C#/httpx snippets.', 'OpenAPI 3.1|Mock JSON|4 Lang SDK', 'openapi swagger mock yaml json curl httpclient httpx api'],
  ['k8s-hpa-cost-sim', '32', 1, 'Mô Phỏng K8s HPA/VPA, OOMKill & EKS/GKE', 'K8s HPA / VPA Right-Sizing & OOMKill Sim', 'K8s HPA & OOMKill', 'K8s HPA & OOMKill', 'RPS Burst, Cold-Start, CPU Throttle, OOMKill & Bin-Packing', 'RPS Burst, Cold-Start, OOMKill & EKS/GKE Bin-Packing Cost', 'Mô phỏng burst RPS, độ trễ cold-start, CPU throttling, OOMKill, khuyến nghị VPA và chi phí bin-packing AWS EKS / GKE.', 'Simulate Kubernetes RPS bursts, pod cold-start lag, CPU throttling, OOMKill cascades, VPA right-sizing & AWS EKS / GKE node cost.', 'K8s HPA/VPA|OOMKill Sim|EKS / GKE', 'k8s kubernetes hpa vpa oomkill eks gke autoscale finops'],
  ['mermaid-arch-studio', '33', 1, 'Vẽ Sơ Đồ Kiến Trúc Zero-Server (SVG)', 'Zero-Server Architecture Diagrammer (SVG)', 'Vẽ Sơ Đồ Arch SVG', 'Arch Diagram SVG', 'Flowchart, Sequence, C4 & ERD nội bộ + Xuất file .SVG', 'Local Flowchart, Sequence, C4 & ERD DSL -> Crisp .SVG', 'Parser nội bộ 0 CDN dựng sơ đồ kiến trúc Flowchart, Sequence, C4 Container và ERD tương tác Dark/Light kèm tải .svg 1 chạm.', 'Pure local zero-CDN parser turning Flowchart, Sequence, C4 & ERD DSL into crisp Dark/Light SVG architecture diagrams with .svg export.', '0-CDN DSL|C4 / Seq / ERD|Export .SVG', 'mermaid diagram architecture flowchart sequence c4 erd svg'],
  ['jwt-oauth-pkce-lab', '34', 1, 'OAuth 2.1 / OIDC PKCE & Kiểm Toán JWKS', 'OAuth 2.1 / OIDC PKCE & JWKS Security Lab', 'OAuth 2.1 & PKCE', 'OAuth 2.1 & PKCE', 'WebCrypto SHA-256 S256 PKCE, Chuỗi AuthZ & OIDC/JWKS', 'WebCrypto S256 PKCE, AuthZ Attack Guard & OIDC/JWKS', 'Sinh & kiểm chứng PKCE S256 bằng WebCrypto SHA-256 thật, mô phỏng chặn tấn công Auth Code/CSRF và soi OIDC Discovery + JWKS RFC 7638.', 'Real WebCrypto SHA-256 S256 PKCE generator/verifier, interactive OAuth 2.1 attack simulator, and OIDC Discovery / RFC 7638 JWKS auditor.', 'OAuth 2.1|PKCE S256|OIDC / JWKS', 'oauth oidc pkce s256 jwt jwks webcrypto owasp auth'],
  ['b2b-contract-roi', '35', 0, 'Tính Lợi Nhuận SOW: Hourly vs Fixed vs Retainer', 'B2B SOW, Fixed-Bid & Retainer ROI Calc', 'Lợi Nhuận SOW B2B', 'B2B SOW & ROI', 'So sánh $/giờ thực, Buffer Scope Creep & Net USD/EUR/VNĐ', 'Hourly vs Fixed-Bid vs Retainer Yield, Creep & VN 2026 Tax', 'So sánh Hourly T&M, Fixed-Bid SOW và Retainer tháng kèm buffer rủi ro scope creep và thu nhập ròng USD/EUR/VNĐ sau thuế VN 2026.', 'Compare Hourly T&M vs Fixed-Bid SOW vs Retainer: effective hourly yield, scope-creep risk buffer & USD/EUR/VND net after VN 2026 tax.', 'SOW / Retainer|Scope Buffer|VN Tax 2026', 'sow contract retainer freelance agency b2b roi fx 2026'],
  ['ai-agent-token-roi', '36', 0, 'Kinh Tế Token AI Agent, Caching & Hòa Vốn vLLM', 'AI Agent Token Economics, Cache & vLLM ROI', 'Token AI & vLLM', 'AI Token & vLLM', 'Frontier API vs vLLM GPU, Prompt Cache & Multi-Step Loop', 'Frontier API vs Self-Hosted vLLM, Prompt Cache & Break-Even', 'Mô phỏng chi phí Multi-Agent RAG, tỷ lệ trúng Prompt Caching, độ sâu vòng lặp Agent và lưu lượng hòa vốn cụm GPU vLLM hàng tháng.', 'Model multi-step AI agent & RAG token economics, prompt caching ROI, and monthly break-even volume comparing Frontier APIs vs self-hosted vLLM.', 'Prompt Cache|vLLM vs API|Multi-Agent', 'ai llm agent token rag cache vllm finops roi gpu'],
  ['arch-auditor', '37', 1, 'Kiểm Toán Kiến Trúc SQL DDL + OpenAPI 3.1', 'SQL DDL + OpenAPI 3.1 Architecture Auditor', 'Kiểm Toán SQL+API', 'SQL + API Auditor', 'Quét FK thiếu Index, Hot-Lock 409, Redis Lua & FinOps $/tháng', 'Unindexed FKs, Hot-Lock 409, Redis Lua & Cloud FinOps $/mo', 'Phân tích AST SQL DDL + OpenAPI 3.1: sinh CREATE INDEX CONCURRENTLY, phát hiện bảng nóng thiếu row_version, tư vấn Redis Lua / 409 Conflict và tính FinOps $/tháng.', 'Deterministic SQL DDL & OpenAPI 3.1 AST auditor generating CREATE INDEX CONCURRENTLY SQL, hot-table row_version / Redis Lua 409 advisories, FinOps $/mo sizing & SplitMix32 export.', 'SQL + OpenAPI|Redis Lua 409|FinOps $/mo', 'sql ddl openapi auditor architecture index concurrently concurrency redis lua idempotency finops splitmix32 409 ast'],
  ['chaos-slo-lab', '38', 1, 'Phòng Lab SRE Chaos, HDR Latency & SLO Burn-Rate', 'SRE Chaos, HDR Histogram & SLO Burn-Rate Lab', 'SRE Chaos & HDR SLO', 'Chaos & HDR SLO', 'Gil Tene HDR p50→p99.9, Burn-Rate 2x/6x/14.4x, MTTR & ?replay=', 'Gil Tene HDR p50→p99.9, 2x/6x/14.4x Burn-Rate, MTTR & ?replay=', 'Mô phỏng tiêm lỗi Chaos 4 chiều (mất gói, phân vùng mạng, nghẽn nhiệt, noisy neighbor) bằng Gil Tene HDR Histogram bit-exact (p50/p95/p99/p99.9), cảnh báo Google SRE 2x/6x/14.4x, MTTR và xuất mã ?replay= ký SHA-256.', 'Deterministic 4-vector SRE chaos injector with Gil Tene bitwise HDR latency histogram (p50/p95/p99/p99.9), Google SRE 2x/6x/14.4x burn-rate alerts, integer-ms MTTR, and WebCrypto SHA-256 signed ?replay= proof export.', 'HDR p99.9|2x/6x/14.4x|?replay= SHA256', 'chaos slo sre hdr histogram latency p99 p999 burnrate mttr error budget replay splitmix32'],
];

export const TOOLS_META: readonly ToolMeta[] = RAW_TOOLS.map(
  ([slug, index, grp, nameVi, nameEn, navVi, navEn, shortVi, shortEn, descVi, descEn, badgesPipe, keywordsSpace]) => ({
    slug,
    index,
    group: grp === 0 ? 'BUSINESS' : 'ENGINEERING',
    category: grp === 0 ? 'business' : 'engineering',
    nameVi,
    nameEn,
    navVi,
    navEn,
    shortVi,
    shortEn,
    descVi,
    descEn,
    badges: badgesPipe.split('|'),
    accent: grp === 0 ? 'amber' : 'cyan',
    keywords: keywordsSpace.split(' '),
  }),
);

export function getToolBySlug(slug: string): ToolMeta | undefined {
  return TOOLS_META.find((item) => item.slug === slug);
}

export function t(lang: Lang, vi: string, en: string): string {
  return lang === 'vi' ? vi : en;
}
