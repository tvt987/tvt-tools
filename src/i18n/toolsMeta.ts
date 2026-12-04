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
  | 'cbam-carbon-calc';

export type ToolCategory = 'business' | 'engineering';

export interface ToolMeta {
  slug: ToolSlug;
  index: string;
  category: ToolCategory;
  nameVi: string;
  nameEn: string;
  shortVi: string;
  shortEn: string;
  descVi: string;
  descEn: string;
  badges: readonly string[];
  accent: 'amber' | 'cyan';
  keywords: readonly string[];
}

export const TOOLS_META: readonly ToolMeta[] = [
  {
    slug: 'vietqr-pro',
    index: '01',
    category: 'business',
    nameVi: 'VietQR EMVCo Pro & Standee',
    nameEn: 'VietQR EMVCo Pro & Standee',
    shortVi: 'Tạo mã VietQR chuẩn EMVCo, Standee A4 & Batch CSV',
    shortEn: 'EMVCo TLV CRC16 VietQR, A4 Standee & Batch CSV',
    descVi: 'Sinh chuỗi NAPAS VietQR chuẩn CRC16-CCITT, giải mã bảng TLV từng tag, in Standee A4 và tạo QR hàng loạt từ CSV.',
    descEn: 'Pure EMVCo TLV + CRC16-CCITT-FALSE payload builder, tag decoder table, live VietQR preview, A4 Standee print, and Batch CSV generator.',
    badges: ['EMVCo TLV', 'CRC16', 'Batch CSV'],
    accent: 'amber',
    keywords: ['vietqr', 'emvco', 'crc16', 'napas', 'bank', 'standee', 'techcombank', 'payment', 'qr'],
  },
  {
    slug: 'gross-net-vn',
    index: '02',
    category: 'business',
    nameVi: 'Lương Gross ↔ Net & Thuế TNCN 2026',
    nameEn: 'Vietnam Gross ↔ Net & Tax 2026',
    shortVi: 'Luật 109/2025/QH15 (5 bậc) vs 2025 & So sánh Contractor',
    shortEn: 'Law 109/2025 (5 brackets) vs 2025 & Contractor Compare',
    descVi: 'Tính chính xác Gross↔Net theo Luật Thuế TNCN 2026 (15.5tr/6.2tr), so sánh tiết kiệm với luật 2025, phiếu lương A4 và CSV.',
    descEn: 'Dual-law Vietnam PIT engine (2026 Law 109/2025 vs 2025 Legacy), exact binary-search Net-to-Gross, Employer Cost, Contractor compare & A4 payslip.',
    badges: ['Law 109/2025', 'Net→Gross', 'A4 Payslip'],
    accent: 'amber',
    keywords: ['gross', 'net', 'salary', 'luong', 'thue', 'tncn', 'pit', 'bhxh', '2026', 'contractor', 'payslip'],
  },
  {
    slug: 'invoice-a4',
    index: '03',
    category: 'business',
    nameVi: 'Hóa Đơn & Báo Giá PDF A4',
    nameEn: 'Commercial Invoice & Quote A4',
    shortVi: 'Biên tập dòng hàng, VAT 0/8/10%, nhúng VietQR & in A4',
    shortEn: 'Line-items, VAT 0/8/10%, Embedded VietQR & A4 PDF Print',
    descVi: 'Soạn báo giá & hóa đơn thương mại chuyên nghiệp (VNĐ/USD), tự động nhúng mã VietQR đúng số tiền, lưu mẫu local và in A4.',
    descEn: 'Interactive commercial invoice & quote builder with VAT 0/8/10%, discounts, VND/USD FX, live embedded VietQR, local templates, and A4 PDF / Markdown export.',
    badges: ['A4 Print', 'VietQR Auto', 'VNĐ / USD'],
    accent: 'amber',
    keywords: ['invoice', 'quote', 'hoa don', 'bao gia', 'vat', 'pdf', 'a4', 'commercial', 'vietqr'],
  },
  {
    slug: 'image-studio',
    index: '04',
    category: 'business',
    nameVi: 'Tối Ưu Ảnh Web & Bộ Social Kit',
    nameEn: 'Web Image Optimizer & Social Kit',
    shortVi: 'Nén WebP/JPEG/PNG ngay trên Canvas + Cắt khung Social',
    shortEn: '100% Client Canvas WebP/JPEG/PNG + Smart Social Presets',
    descVi: 'Chuyển đổi định dạng & nén dung lượng ảnh ngay trong trình duyệt không upload server, kèm preset FB Cover, OG, YouTube & ảnh mẫu thử ngay.',
    descEn: 'Zero-upload browser Canvas optimizer with smart cover-crop social presets (FB Cover, Square, OG, YouTube), quality tuner, live KB savings, and built-in test art.',
    badges: ['Canvas API', 'WebP / JPG', 'Social Crop'],
    accent: 'amber',
    keywords: ['image', 'webp', 'png', 'jpeg', 'compress', 'optimize', 'resize', 'crop', 'social', 'canvas'],
  },
  {
    slug: 'finance-lab',
    index: '05',
    category: 'business',
    nameVi: 'Lịch Trả Nợ Vay & Break-Even Startup',
    nameEn: 'Mortgage & Startup Unit-Economics',
    shortVi: 'Dư nợ giảm dần vs Lãi phẳng, Biểu đồ SVG & LTV/CAC',
    shortEn: 'Declining vs Flat Amortization, SVG Chart & Runway/LTV',
    descVi: 'Mô phỏng vay mua nhà lãi suất ưu đãi/thả nổi, xuất lịch trả nợ CSV và tính điểm hòa vốn Startup (Break-Even, LTV:CAC, Runway 24 tháng).',
    descEn: 'Declining-balance vs flat-rate mortgage amortization with teaser rate transitions, interactive SVG curves, CSV schedule export, and SaaS Break-Even / Runway simulator.',
    badges: ['PMT Engine', 'SVG Chart', 'LTV / CAC'],
    accent: 'amber',
    keywords: ['mortgage', 'loan', 'vay', 'lai suat', 'amortization', 'startup', 'breakeven', 'ltv', 'cac', 'runway'],
  },
  {
    slug: 'freelance-b2b-calc',
    index: '06',
    category: 'business',
    nameVi: 'Tính Rate Freelance B2B & Phí FX/Deel',
    nameEn: 'Remote B2B Rate, FX & Margin Lab',
    shortVi: 'So sánh phí Deel/Wise/Payoneer/SWIFT, thuế VN & Báo giá Sprint',
    shortEn: 'Deel/Wise/Payoneer/SWIFT FX Fee Drag, VN Tax & Sprint Quote Builder',
    descVi: 'Tính thực nhận USD/EUR → VNĐ sau phí rút Deel/Wise/Payoneer/SWIFT, đối chiếu 3 chế độ thuế VN (HKD 7%, LLC 20%, Luật 109/2025) và tạo Rate Card B2B.',
    descEn: 'Remote contractor margin engine comparing Deel, Wise, Payoneer & SWIFT fee drag, Vietnam tax profiles, SVG breakdown bar, and 30/40/30 milestone quote builder.',
    badges: ['Deel / Wise', 'VN Tax / FX', 'Rate Card'],
    accent: 'amber',
    keywords: ['freelance', 'b2b', 'contractor', 'rate', 'deel', 'wise', 'payoneer', 'swift', 'fx', 'margin', 'retainer', 'sprint', 'quote', 'usd', 'eur'],
  },
  {
    slug: 'schema-forge',
    index: '07',
    category: 'engineering',
    nameVi: 'JSON → TS / C# .NET 10 / Pydantic / Zod',
    nameEn: 'Schema Forge & JSONPath Studio',
    shortVi: 'Sinh DTO đa ngôn ngữ tự động + Formatter & JSONPath',
    shortEn: 'Multi-Target Codegen (TS, C# 10, Pydantic v2, Zod) + JSONPath',
    descVi: 'Dán bất kỳ JSON lồng nhau để sinh TypeScript interface, C# .NET 10 sealed record, Pydantic v2 BaseModel, Zod schema và truy vấn JSONPath.',
    descEn: 'Instant recursive JSON type inference generating TypeScript interfaces, C# .NET 10 sealed records, Python Pydantic v2 models, Zod schemas, plus JSONPath evaluator.',
    badges: ['TS / C# 10', 'Pydantic v2', 'JSONPath'],
    accent: 'cyan',
    keywords: ['json', 'typescript', 'csharp', 'dotnet', 'pydantic', 'zod', 'schema', 'codegen', 'jsonpath', 'dto'],
  },
  {
    slug: 'crypto-lab',
    index: '08',
    category: 'engineering',
    nameVi: 'JWT HS256 & Web Crypto Security Lab',
    nameEn: 'JWT Signer & Web Crypto Lab',
    shortVi: 'Ký/Xác thực JWT HS256, SHA-256/512, UUID v7 & Entropy',
    shortEn: 'WebCrypto HS256 JWT Sign/Verify, SHA/HMAC, UUID v7 & Entropy',
    descVi: 'Giải mã, ký và kiểm chứng chữ ký JWT HS256 bằng Web Crypto Subtle thật, băm SHA-256/512, sinh UUID v4/v7 và đo thời gian bẻ khóa mật khẩu.',
    descEn: 'Real SubtleCrypto HS256 JWT signer & verifier, SHA-256/SHA-512/HMAC digests, RFC 9562 sortable UUID v7 generator, Base64URL, and password entropy analyzer.',
    badges: ['SubtleCrypto', 'JWT HS256', 'UUID v7'],
    accent: 'cyan',
    keywords: ['jwt', 'hs256', 'hmac', 'sha256', 'sha512', 'uuid', 'uuidv7', 'base64', 'entropy', 'password', 'crypto'],
  },
  {
    slug: 'regex-lab',
    index: '09',
    category: 'engineering',
    nameVi: 'Trình Gỡ Lỗi Regex & Cảnh Báo ReDoS',
    nameEn: 'Visual Regex & ReDoS Analyzer',
    shortVi: 'Highlight khớp nhóm, Replace trực tiếp & Quét lỗi ReDoS',
    shortEn: 'Live Capture Highlights, Replace Preview & ReDoS Guard',
    descVi: 'Kiểm thử biểu thức chính quy với bảng tách capture groups, xem trước chuỗi thay thế, phát hiện lỗ hổng ReDoS và 12 mẫu VN/Dev chuẩn.',
    descEn: 'Interactive regex workbench with inline highlight rendering, capture group table, live replacement preview, static ReDoS catastrophic-backtracking detector, and 12 presets.',
    badges: ['ReDoS Guard', '12 Presets', 'Capture Table'],
    accent: 'cyan',
    keywords: ['regex', 'regexp', 'redos', 'backtracking', 'cccd', 'phone', 'semver', 'ipv4', 'match'],
  },
  {
    slug: 'sql-studio',
    index: '10',
    category: 'engineering',
    nameVi: 'SQL Formatter, Linter & Sơ Đồ SVG ERD',
    nameEn: 'SQL Formatter, Linter & SVG ERD',
    shortVi: 'Định dạng SQL, Bắt lỗi truy vấn & Vẽ ERD tự động từ DDL',
    shortEn: 'SQL Beautifier, Static Perf Linter & Auto-Layout SVG ERD',
    descVi: 'Chuẩn hóa mã SQL, kiểm tra anti-pattern (SELECT *, LIKE wildcard, FLOAT tiền tệ) và tự động dựng sơ đồ quan hệ bảng SVG xuất file ngay.',
    descEn: 'Deterministic SQL formatter, static performance & safety linter, and automatic CREATE TABLE DDL parser rendering downloadable vector SVG Entity-Relationship Diagrams.',
    badges: ['DDL → ERD', 'Perf Linter', 'Export SVG'],
    accent: 'cyan',
    keywords: ['sql', 'erd', 'ddl', 'postgres', 'sqlserver', 'formatter', 'linter', 'schema', 'diagram', 'svg'],
  },
  {
    slug: 'design-tokens',
    index: '11',
    category: 'engineering',
    nameVi: 'Bảng Màu OKLCH, WCAG AAA & Tailwind v4',
    nameEn: 'OKLCH Scale, WCAG AAA & Tailwind v4',
    shortVi: '11 sắc độ OKLCH, Ma trận tương phản & Auto-Fix WCAG',
    shortEn: '11-Shade OKLCH Scale, Contrast Matrix, Auto-Fix & @theme',
    descVi: 'Sinh dải màu 50–950 đồng nhất theo không gian OKLCH, kiểm tra ma trận tương phản WCAG 2.1 AA/AAA có nút tự sửa 1-click và xuất Tailwind v4.',
    descEn: 'Perceptually uniform 11-shade OKLCH palette generator, interactive WCAG 2.1 AA/AAA matrix with 1-click hue-preserving auto-fix, glass/shadow tuner, and Tailwind v4 @theme export.',
    badges: ['OKLCH 50-950', 'WCAG AAA', 'Tailwind v4'],
    accent: 'cyan',
    keywords: ['oklch', 'color', 'palette', 'wcag', 'contrast', 'aaa', 'tailwind', 'glassmorphism', 'shadow', 'tokens'],
  },
  {
    slug: 'api-diff-lab',
    index: '12',
    category: 'engineering',
    nameVi: 'So Sánh JSON/OpenAPI, SLA & Kiểm Toán 3.1',
    nameEn: 'API Diff, SLA Waterfall & OpenAPI 3.1 Linter',
    shortVi: 'Breaking Diff, Thác P99 SLA & 10 Luật Bảo Mật OWASP OpenAPI 3.1',
    shortEn: 'Breaking Diff, P99 SLA Waterfall & 10-Rule OWASP OpenAPI 3.1 Auditor',
    descVi: 'Phòng thí nghiệm API 3 tab: bắt Breaking Change đệ quy JSON/OpenAPI, mô phỏng ngân sách độ trễ P99 + Apdex và kiểm toán 10 luật OWASP API Security / REST Maturity chấm điểm A+..F.',
    descEn: '3-tab API workbench: recursive JSON/OpenAPI breaking-change diff, 6-stage P50/P95/P99 SLA waterfall with Apdex, and 10-rule OWASP API Security & OpenAPI 3.1 REST maturity linter.',
    badges: ['Breaking Diff', 'P99 Waterfall', 'OWASP 3.1'],
    accent: 'cyan',
    keywords: ['api', 'diff', 'json', 'openapi', 'openapi31', 'owasp', 'linter', 'security', 'audit', 'rfc7807', 'idempotency', 'breaking', 'contract', 'sla', 'latency', 'p95', 'p99', 'waterfall', 'apdex', 'stripe', 'fhir'],
  },
  {
    slug: 'prompt-guard-lint',
    index: '13',
    category: 'engineering',
    nameVi: 'Quét OWASP LLM01 & MCP SHA-256 Pinning',
    nameEn: 'OWASP LLM01 & MCP SHA-256 Scanner',
    shortVi: 'Quét Prompt-Injection, Unicode/Base64 ẩn, PII & Khóa MCP Rug-Pull',
    shortEn: 'Indirect Prompt-Injection, Unicode/Base64 Smuggling, PII & MCP SHA-256 Pinning',
    descVi: 'Quét tài liệu RAG/prompt tìm lệnh tiêm gián tiếp, ký tự zero-width/Unicode Tag, Base64 đệ quy, lộ API Key/PII và băm SHA-256 chuẩn RFC-8785 phát hiện MCP Tool Rug-Pull.',
    descEn: 'Scans prompts & RAG docs for OWASP LLM01 indirect injection, zero-width & Unicode tag smuggling, recursive Base64 obfuscation, PII/API keys, plus deterministic SHA-256 MCP manifest pinning against supply-chain rug-pulls.',
    badges: ['OWASP LLM01', 'MCP SHA-256', 'Zero-Width'],
    accent: 'cyan',
    keywords: ['prompt', 'injection', 'owasp', 'llm01', 'mcp', 'sha256', 'pinning', 'rugpull', 'unicode', 'zerowidth', 'base64', 'pii', 'security', 'scanner', 'rag', 'ai'],
  },
  {
    slug: 'gpu-vram-finops',
    index: '14',
    category: 'engineering',
    nameVi: 'Tính VRAM GPU LLM & Chi Phí Serving FinOps',
    nameEn: 'LLM GPU VRAM & Serving Cost FinOps',
    shortVi: 'RTX 4090→B200 · Qwen-3 / Llama-3.3 / DeepSeek-R1 + vllm serve',
    shortEn: 'RTX 4090→B200 · Qwen-3 / Llama-3.3 / DeepSeek-R1 + PagedAttention & vLLM CLI',
    descVi: 'Tính nhanh VRAM trọng số FP16/FP8/INT4/NVFP4, PagedAttention KV-Cache (GQA & DeepSeek MLA), thông lượng tok/s, giá $/1M tokens và sinh lệnh vllm serve cho 5 dòng GPU.',
    descEn: 'Instant local VRAM & FinOps sizing for RTX 4090 / A100 / H100 / H200 / B200 across Qwen-3 32B, Llama-3.3 70B & DeepSeek-R1 671B MoE (FP16/FP8/INT4/NVFP4, PagedAttention KV-cache & vllm serve CLI).',
    badges: ['B200 / H200', 'KV-Cache', 'vllm serve'],
    accent: 'cyan',
    keywords: ['gpu', 'vram', 'finops', 'llm', 'rtx4090', 'a100', 'h100', 'h200', 'b200', 'qwen3', 'llama3', 'deepseek', 'moe', 'fp8', 'int4', 'nvfp4', 'vllm', 'pagedattention', 'kvcache'],
  },
  {
    slug: 'cbam-carbon-calc',
    index: '15',
    category: 'business',
    nameVi: 'Thuế Carbon EU CBAM 2026 & Xuất Khẩu VN',
    nameEn: 'EU CBAM 2026 Tariff & VN Export Calc',
    shortVi: 'Giá EU ETS Q1–Q3/2026, Mã CN, Phạt +10/20/30% & Tín chỉ ETS VN',
    shortEn: 'Q1–Q3 2026 EU ETS Prices, CN Codes, +10/20/30% Markup & VN ETS Art. 9 Credit',
    descVi: 'Ước tính nghĩa vụ chứng chỉ CBAM 2026–2034 cho Thép/Nhôm/Xi măng/Phân bón với giá EU ETS €75.36/€75.28/€82.32, so sánh phạt mặc định vs kiểm định thực tế và khấu trừ Điều 9 ETS Việt Nam.',
    descEn: 'EU CBAM 2026 definitive carbon tariff estimator using real Q1–Q3 2026 EU ETS prices (€75.36/€75.28/€82.32), Steel/Aluminium/Cement/Fertilizer CN codes, +10%/+20%/+30% default penalty comparison & Vietnam ETS Article 9 credit.',
    badges: ['EU ETS 2026', 'CN Codes', 'VN Art. 9'],
    accent: 'amber',
    keywords: ['cbam', 'carbon', 'tariff', 'eu', 'ets', 'vietnam', 'export', 'steel', 'aluminium', 'cement', 'fertilizer', 'cn', 'esg', 'climate', 'article9', 'customs', '2026'],
  },
] as const;

export function getToolBySlug(slug: string): ToolMeta | undefined {
  return TOOLS_META.find((item) => item.slug === slug);
}

export function t(lang: Lang, vi: string, en: string): string {
  return lang === 'vi' ? vi : en;
}
