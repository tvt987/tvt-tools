import { SplitMix32, type ParityBatchResult } from './splitmix32';
import type { StructuralAuditReport } from './structuralArchAuditor';

export interface ArchAuditorPreset {
  id: 'voucher-ledger' | 'ecommerce-api' | 'multitenant-saas';
  labelEn: string;
  labelVi: string;
  summaryEn: string;
  summaryVi: string;
  targetRps: number;
  seed: number;
  sqlDdl: string;
  openApiJson: string;
}

export const ARCH_AUDITOR_PRESETS: readonly ArchAuditorPreset[] = [
  {
    id: 'voucher-ledger',
    labelEn: 'High-Concurrency Voucher Ledger',
    labelVi: 'Sổ Cái Voucher Tải Cao (5,000 RPS)',
    summaryEn: 'Flash-sale retail voucher redemption schema & REST API lacking optimistic locks and FK indexes.',
    summaryVi: 'Schema & OpenAPI 3.1 hệ thống đổi voucher siêu thị thiếu khóa lạc quan và chỉ mục khóa ngoại.',
    targetRps: 5000,
    seed: 2026,
    sqlDdl: `-- Con Cung / Enterprise Retail Flash-Sale Voucher Ledger
CREATE TABLE public.users (
  id UUID PRIMARY KEY,
  phone VARCHAR(20) NOT NULL UNIQUE,
  tier VARCHAR(16) NOT NULL DEFAULT 'GOLD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.vouchers (
  id UUID PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  remaining_quota INT NOT NULL,
  currency_scope VARCHAR(32) NOT NULL DEFAULT 'VND,USD (promo)',
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE public.orders (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id),
  voucher_id UUID REFERENCES public.vouchers(id),
  total_vnd BIGINT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
);

CREATE TABLE public.voucher_ledger (
  id BIGSERIAL PRIMARY KEY,
  voucher_id UUID NOT NULL REFERENCES public.vouchers(id),
  order_id UUID NOT NULL REFERENCES public.orders(id),
  delta_quota INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_user_id ON public.orders (user_id);`,
    openApiJson: JSON.stringify(
      {
        openapi: '3.1.0',
        info: { title: 'Flash-Sale Voucher Ledger API', version: '2.4.0' },
        paths: {
          '/health': {
            get: { summary: 'Liveness probe', responses: { '200': { description: 'OK' } } },
          },
          '/api/v2/vouchers': {
            get: {
              summary: 'List active promotional vouchers',
              responses: { '200': { description: 'Voucher array' } },
            },
          },
          '/api/v2/vouchers/redeem': {
            post: {
              summary: 'Redeem voucher atomically against checkout order',
              responses: { '201': { description: 'Redeemed' } },
            },
          },
          '/api/v2/orders': {
            get: {
              summary: 'List customer orders',
              parameters: [
                { name: 'cursor', in: 'query', schema: { type: 'string' } },
                { name: 'limit', in: 'query', schema: { type: 'integer' } },
              ],
              responses: { '200': { description: 'Paginated orders' } },
            },
            post: {
              summary: 'Create checkout order',
              responses: { '201': { description: 'Order created' } },
            },
          },
          '/api/v2/orders/{orderId}': {
            get: {
              summary: 'Get single order by ID',
              responses: { '200': { description: 'Order detail' } },
            },
          },
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'ecommerce-api',
    labelEn: 'Microservices E-Commerce API',
    labelVi: 'API Thương Mại Điện Tử Microservices',
    summaryEn: 'Multi-currency catalog, inventory, and wallet checkout with mixed UNIQUE-backed FKs and hardened/unhardened routes.',
    summaryVi: 'Hệ thống giỏ hàng, tồn kho và ví thanh toán đa tiền tệ có kết hợp ràng buộc UNIQUE và API thiếu idempotency.',
    targetRps: 3200,
    seed: 42,
    sqlDdl: `-- Microservices E-Commerce Catalog, Inventory & Escrow Wallet
CREATE TABLE IF NOT EXISTS stores (
  id UUID PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  region_pair VARCHAR(32) NOT NULL DEFAULT 'USD,EUR (spot)'
);

CREATE TABLE IF NOT EXISTS inventory_stock (
  sku_id UUID PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES stores(id),
  available_qty INT NOT NULL,
  row_version BIGINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS customer_wallets (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL UNIQUE,
  balance_cents BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS shipments (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL UNIQUE REFERENCES inventory_stock(sku_id),
  store_id UUID NOT NULL REFERENCES stores(id),
  carrier VARCHAR(32) NOT NULL DEFAULT 'DHL,FEDEX (air)'
);

CREATE UNIQUE INDEX CONCURRENTLY idx_inventory_store ON inventory_stock (store_id, sku_id);`,
    openApiJson: JSON.stringify(
      {
        openapi: '3.1.0',
        info: { title: 'E-Commerce Core Microservices', version: '3.1.0' },
        paths: {
          '/metrics': {
            get: { summary: 'Prometheus scrape endpoint' },
          },
          '/api/v1/catalog/products': {
            get: {
              summary: 'Browse catalog SKUs',
              parameters: [{ name: 'page_size', in: 'query' }],
            },
          },
          '/api/v1/shipments': {
            get: { summary: 'List all regional shipments' },
            post: {
              summary: 'Dispatch shipment label',
              parameters: [{ name: 'Idempotency-Key', in: 'header', required: true }],
            },
          },
          '/api/v1/wallets/debit': {
            post: { summary: 'Debit customer wallet for checkout' },
          },
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'multitenant-saas',
    labelEn: 'Unindexed Multi-Tenant SaaS',
    labelVi: 'SaaS Đa Khách Hàng (12,000 RPS)',
    summaryEn: 'High-throughput B2B SaaS schema with unindexed tenant foreign keys, unprotected seat bookings, and 12k RPS Cluster sizing.',
    summaryVi: 'Hệ thống SaaS B2B tải 12,000 RPS có nhiều khóa ngoại tenant chưa đánh chỉ mục và bảng đặt chỗ dễ tranh chấp.',
    targetRps: 12000,
    seed: 9001,
    sqlDdl: `-- Multi-Tenant B2B SaaS Scheduling & Billing Ledger
CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  domain VARCHAR(120) NOT NULL UNIQUE
);

CREATE TABLE workspaces (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  plan_tier VARCHAR(24) NOT NULL DEFAULT 'ENTERPRISE',
  CONSTRAINT fk_workspaces_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

CREATE TABLE seat_bookings (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  booked_seats INT NOT NULL
);

CREATE TABLE escrow_balances (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  held_amount_cents BIGINT NOT NULL
);`,
    openApiJson: JSON.stringify(
      {
        openapi: '3.1.0',
        info: { title: 'Multi-Tenant SaaS Control Plane', version: '1.8.0' },
        paths: {
          '/api/v1/workspaces': {
            get: { summary: 'List tenant workspaces' },
            post: { summary: 'Provision new workspace' },
          },
          '/api/v1/bookings': {
            get: { summary: 'List active seat bookings' },
            post: { summary: 'Reserve concurrent seats' },
          },
          '/api/v1/escrow/releases': {
            post: { summary: 'Release held tenant escrow funds' },
          },
        },
      },
      null,
      2,
    ),
  },
];

export interface FinOpsCostBreakdown {
  appCostUsd: number;
  postgresCostUsd: number;
  redisCostUsd: number;
  observabilityCostUsd: number;
  totalMonthlyUsd: number;
}

export function computeFinOpsCostBreakdown(report: StructuralAuditReport): FinOpsCostBreakdown {
  const { targetRps, appInstances, postgresVcpu, redisTier, monthlyInfraUsd } = report.finops;
  const appCostUsd = appInstances * 58;
  const postgresCostUsd = postgresVcpu * 72 + Math.ceil(report.tables.length * 6);
  const redisCostUsd =
    redisTier === 'Redis-Cluster-8GB' ? 340 : redisTier === 'Redis-HA-2GB' ? 115 : 0;
  const observabilityCostUsd = 45 + Math.round(targetRps * 0.012);
  return {
    appCostUsd,
    postgresCostUsd,
    redisCostUsd,
    observabilityCostUsd,
    totalMonthlyUsd: monthlyInfraUsd,
  };
}

export function generateRemediationSqlBundle(report: StructuralAuditReport): string {
  const indexFindings = report.findings.filter((f) => f.category === 'SQL_INDEX');
  const lockFindings = report.findings.filter((f) => f.category === 'CONCURRENCY');

  const lines: string[] = [
    '-- ============================================================================',
    '-- TVT Pro Tools v8.0 :: Automated PostgreSQL + Concurrency Remediation Script',
    `-- Target RPS: ${report.finops.targetRps.toLocaleString('en-US')} | Risk Score: ${report.metrics.architectureRiskScore}/100`,
    '-- Zero-Downtime Safe: CREATE INDEX CONCURRENTLY runs outside transaction blocks',
    '-- ============================================================================',
    '',
  ];

  if (indexFindings.length === 0 && lockFindings.length === 0) {
    lines.push('-- PASS: All detected SQL foreign keys are indexed and hot tables include optimistic concurrency tokens.');
    return lines.join('\n');
  }

  if (indexFindings.length > 0) {
    lines.push('-- [1] Non-Blocking Foreign Key B-Tree Indexes (Eliminates Seq Scan Joins)');
    for (const f of indexFindings) {
      lines.push(f.remediationSqlOrSpec);
    }
    lines.push('');
  }

  if (lockFindings.length > 0) {
    lines.push('-- [2] Optimistic Concurrency Tokens (Prevent Lost Updates / Double-Spend)');
    for (const f of lockFindings) {
      lines.push(f.remediationSqlOrSpec);
    }
    lines.push('');
    lines.push('-- [3] Production Guardrail Pattern: Redis Lua Atomic Gate + HTTP 409 Conflict');
    lines.push('--   1) Execute atomic Redis Lua DECRBY gate before DB write (sub-2.8ms P99 at 5,000+ RPS)');
    lines.push('--   2) Execute SQL UPDATE ... SET row_version = row_version + 1 WHERE id = @id AND row_version = @expected');
    lines.push('--   3) If affected_rows == 0 -> rollback Redis gate & return HTTP 409 Conflict with fresh ETag');
  }

  return lines.join('\n');
}

export function generateRedisLuaConcurrencySnippet(hotTables: readonly string[]): string {
  const primary = hotTables[0] ?? 'vouchers';
  return `-- Atomic Redis Lua Quota/Balance Gate for hot table: ${primary}
-- KEYS[1] = "${primary}:quota:{id}" | KEYS[2] = "idemp:{key}"
-- ARGV[1] = requested_delta | ARGV[2] = ttl_seconds
if redis.call("EXISTS", KEYS[2]) == 1 then
  return {200, redis.call("GET", KEYS[2])} -- Deterministic idempotent replay
end
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
local delta = tonumber(ARGV[1])
if current < delta then
  return {409, "CONFLICT_INSUFFICIENT_QUOTA"}
end
local nextVal = redis.call("DECRBY", KEYS[1], delta)
redis.call("SET", KEYS[2], tostring(nextVal), "EX", tonumber(ARGV[2]))
return {201, tostring(nextVal)}`;
}

export function computeAuditSplitMixProof(
  report: StructuralAuditReport,
  seed: number,
  sampleCount = 64,
): {
  batch: ParityBatchResult;
  fingerprintHex: string;
  derivedSeed: number;
} {
  const derivedSeed =
    ((seed >>> 0) ^
      Math.imul(report.metrics.tableCount + 1, 0x9e3779b1) ^
      Math.imul(report.metrics.endpointCount + 1, 0x85ebca77) ^
      Math.imul(report.findings.length + 1, 0xc2b2ae3d)) >>>
    0;
  const batch = SplitMix32.generateParityBatch(derivedSeed, sampleCount);
  const fingerprintHex = `SM32-${batch.checksumXor.toString(16).toUpperCase().padStart(8, '0')}`;
  return { batch, fingerprintHex, derivedSeed };
}

export function exportAuditAsMarkdown(
  report: StructuralAuditReport,
  lang: 'vi' | 'en',
  fingerprintHex: string,
): string {
  const breakdown = computeFinOpsCostBreakdown(report);
  const title =
    lang === 'vi'
      ? '# Báo Cáo Kiểm Toán Kiến Trúc SQL DDL + OpenAPI 3.1 (TVT Pro Tools v8.0)'
      : '# SQL DDL + OpenAPI 3.1 Structural Architecture Audit Report (TVT Pro Tools v8.0)';

  const lines: string[] = [
    title,
    '',
    `- **Deterministic Fingerprint (SplitMix32):** \`${fingerprintHex}\``,
    `- **Architecture Risk Score:** \`${report.metrics.architectureRiskScore} / 100\``,
    `- **SQL AST:** ${report.metrics.tableCount} tables · ${report.metrics.fkCount} foreign keys · ${report.metrics.unindexedFkCount} unindexed FKs · ${report.metrics.hotContentionWithoutTokenCount} unprotected hot tables`,
    `- **OpenAPI 3.1 AST:** ${report.metrics.endpointCount} endpoints (${report.metrics.writeEndpointCount} writes) · ${report.metrics.unpaginatedGetCount} unpaginated GETs · ${report.metrics.nonIdempotentPostCount} non-idempotent POSTs`,
    `- **Cloud FinOps Sizing (${report.finops.targetRps.toLocaleString('en-US')} RPS):** ${report.finops.appInstances} app instances ($${breakdown.appCostUsd}/mo) + ${report.finops.postgresVcpu} vCPU Postgres ($${breakdown.postgresCostUsd}/mo) + ${report.finops.redisTier} ($${breakdown.redisCostUsd}/mo) + Observability ($${breakdown.observabilityCostUsd}/mo) = **$${report.finops.monthlyInfraUsd.toLocaleString('en-US')}/mo**`,
    `- **Estimated Remediation / Delivery Effort:** **${report.finops.estimatedPersonDays} person-days**`,
    '',
    '## Findings',
    '',
  ];

  if (report.findings.length === 0) {
    lines.push('- Zero structural risks detected across SQL DDL and OpenAPI 3.1 inputs.');
  } else {
    for (const f of report.findings) {
      lines.push(`### [${f.severity}] ${f.id} — ${f.title}`);
      lines.push(`- **Target:** \`${f.target}\``);
      lines.push(`- **Remediation:** \`${f.remediationSqlOrSpec}\``);
      lines.push(`- **Reference Architecture:** ${f.referenceRepo}`);
      lines.push(`- **Proven Benchmark:** ${f.provenBenchmark}`);
      lines.push('');
    }
  }

  lines.push('## Runnable PostgreSQL Remediation SQL', '', '```sql', generateRemediationSqlBundle(report), '```');
  return lines.join('\n');
}

export function exportAuditAsJson(
  report: StructuralAuditReport,
  fingerprintHex: string,
  seed: number,
): string {
  return JSON.stringify(
    {
      generator: 'TVT Pro Tools v8.0 — Structural Architecture Auditor (#37)',
      splitMix32Seed: seed >>> 0,
      fingerprint: fingerprintHex,
      finopsBreakdown: computeFinOpsCostBreakdown(report),
      report,
      remediationSql: generateRemediationSqlBundle(report),
    },
    null,
    2,
  );
}
