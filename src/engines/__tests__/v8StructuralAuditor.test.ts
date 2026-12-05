import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS_META, getToolBySlug } from '../../i18n/toolsMeta';
import { parseHashRoute } from '../urlPresetState';
import { buildToolPaletteEntry, filterAndRankPaletteEntries } from '../v6/commandPaletteEngine';
import { isValidToolSlug, recordRecentTool, togglePinnedFavorite } from '../v6/workspacePrefs';
import {
  SPLITMIX32_INCREMENT,
  SPLITMIX32_MIX1,
  SPLITMIX32_MIX2,
  SplitMix32,
  UINT32_INV_SCALE,
} from '../v8/splitmix32';
import {
  parseOpenApi31Json,
  parseSqlDdl,
  runStructuralArchitectureAudit,
} from '../v8/structuralArchAuditor';
import {
  ARCH_AUDITOR_PRESETS,
  computeAuditSplitMixProof,
  computeFinOpsCostBreakdown,
  exportAuditAsJson,
  exportAuditAsMarkdown,
  generateRedisLuaConcurrencySnippet,
  generateRemediationSqlBundle,
} from '../v8/archAuditorPresets';

const ROOT_DIR = resolve(process.cwd());
const SRC_DIR = join(ROOT_DIR, 'src');
const GOLDEN = JSON.parse(readFileSync(join(ROOT_DIR, 'tests', 'golden_vectors.json'), 'utf8')) as {
  splitMix32: {
    seed42Batch1000: {
      seed: number;
      count: number;
      first5Uint32: number[];
      last5Uint32: number[];
      checksumXor: number;
    };
    seed2026Batch1000: {
      seed: number;
      count: number;
      first5Uint32: number[];
      last5Uint32: number[];
      checksumXor: number;
    };
  };
  structuralArchAuditor: {
    voucherLedgerTargetRps: number;
    voucherLedgerExpectedTables: number;
    voucherLedgerExpectedUnindexedFks: number;
    voucherLedgerExpectedHotLocks: number;
    voucherLedgerExpectedEndpoints: number;
    voucherLedgerExpectedRedisTier: string;
  };
};

function collectAllProdSource(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === '__tests__' || entry === 'node_modules' || entry === 'dist') continue;
      out.push(...collectAllProdSource(full));
    } else if (full.endsWith('.ts') || full.endsWith('.tsx')) {
      if (!full.endsWith('.test.ts')) out.push(full);
    }
  }
  return out;
}

describe('v8.0 SplitMix32 Cross-Runtime Bit-Exact PRNG Parity', () => {
  it('exports canonical SplitMix32 unsigned 32-bit mixing constants and dyadic 2^-32 scale', () => {
    expect(SPLITMIX32_INCREMENT).toBe(0x9e3779b9);
    expect(SPLITMIX32_MIX1).toBe(0x85ebca6b);
    expect(SPLITMIX32_MIX2).toBe(0xc2b2ae35);
    expect(UINT32_INV_SCALE).toBe(2 ** -32);
  });

  it('matches golden vector bit-exact uint32 draws and XOR checksum for seed=42 (count=1000)', () => {
    const g = GOLDEN.splitMix32.seed42Batch1000;
    const batch = SplitMix32.generateParityBatch(g.seed, g.count);
    expect(batch.seed).toBe(42);
    expect(batch.count).toBe(1000);
    expect(batch.first5Uint32).toEqual(g.first5Uint32);
    expect(batch.last5Uint32).toEqual(g.last5Uint32);
    expect(batch.checksumXor).toBe(g.checksumXor);
    expect(batch.bytePayload.byteLength).toBe(4000);
  });

  it('matches golden vector bit-exact uint32 draws and XOR checksum for seed=2026 (count=1000)', () => {
    const g = GOLDEN.splitMix32.seed2026Batch1000;
    const batch = SplitMix32.generateParityBatch(g.seed, g.count);
    expect(batch.first5Uint32).toEqual(g.first5Uint32);
    expect(batch.last5Uint32).toEqual(g.last5Uint32);
    expect(batch.checksumXor).toBe(g.checksumXor);
  });

  it('serializes little-endian uint32 bytes matching first5Uint32 exactly', () => {
    const batch = SplitMix32.generateParityBatch(2026, 16);
    const view = new DataView(batch.bytePayload.buffer);
    for (let i = 0; i < 5; i += 1) {
      expect(view.getUint32(i * 4, true)).toBe(batch.first5Uint32[i]);
    }
  });

  it('handles edge-case seeds (0, negative signed int, 0xFFFFFFFF) cleanly as unsigned uint32', () => {
    const zeroRng = new SplitMix32(0);
    const negRng = new SplitMix32(-1);
    const maxRng = new SplitMix32(0xffffffff);
    expect(zeroRng.getState()).toBe(0);
    expect(negRng.getState()).toBe(0xffffffff);
    expect(negRng.nextUint32()).toBe(maxRng.nextUint32());
  });

  it('produces float64 values strictly inside [0, 1) and range floats inside [min, max)', () => {
    const rng = new SplitMix32(1337);
    for (let i = 0; i < 200; i += 1) {
      const f = rng.nextFloat64();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const rf = rng.nextRangeFloat(-12.5, 48.5);
      expect(rf).toBeGreaterThanOrEqual(-12.5);
      expect(rf).toBeLessThan(48.5);
    }
  });

  it('respects inclusive bounds and degenerate ranges in nextRangeInt()', () => {
    const rng = new SplitMix32(777);
    expect(rng.nextRangeInt(5, 5)).toBe(5);
    expect(rng.nextRangeInt(9, 4)).toBe(9);
    const seen = new Set<number>();
    for (let i = 0; i < 150; i += 1) {
      const v = rng.nextRangeInt(1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(6);
  });
});

describe('v8.0 Tool #37 — SQL DDL + OpenAPI 3.1 Structural Architecture Auditor AST Edge Cases', () => {
  it('parses quote-aware defaults with commas, parens, and escaped single quotes without corrupting columns', () => {
    const ddl = `
      -- Leading SQL comment with fake CREATE TABLE ghost (id INT);
      /* Multi-line block comment
         CREATE TABLE ignored_table (x INT); */
      CREATE TABLE IF NOT EXISTS "public"."fx_orders" (
        "id" UUID PRIMARY KEY,
        "pair_label" VARCHAR(64) NOT NULL DEFAULT 'USD,EUR (spot ''live'')',
        "customer_id" UUID NOT NULL REFERENCES "public"."customers"("id"),
        "row_version" BIGINT NOT NULL DEFAULT 1
      );
    `;
    const { tables } = parseSqlDdl(ddl);
    expect(tables).toHaveLength(1);
    expect(tables[0].name).toBe('fx_orders');
    expect(tables[0].columns).toEqual(['id', 'pair_label', 'customer_id', 'row_version']);
    expect(tables[0].primaryKeys).toEqual(['id']);
    expect(tables[0].foreignKeys).toHaveLength(1);
    expect(tables[0].foreignKeys[0]).toEqual({
      table: 'fx_orders',
      column: 'customer_id',
      refTable: 'customers',
      refColumn: 'id',
    });
    expect(tables[0].isHotContentionTable).toBe(true);
    expect(tables[0].hasConcurrencyToken).toBe(true);
  });

  it('eliminates false-positive unindexed FK warnings when FK is backed by inline or table-level UNIQUE constraint', () => {
    const ddl = `
      CREATE TABLE users (id UUID PRIMARY KEY);
      CREATE TABLE profiles (
        id UUID PRIMARY KEY,
        user_id UUID NOT NULL UNIQUE REFERENCES users(id)
      );
      CREATE TABLE memberships (
        id UUID PRIMARY KEY,
        user_id UUID NOT NULL,
        org_id UUID NOT NULL,
        CONSTRAINT uq_member_user UNIQUE (user_id, org_id),
        CONSTRAINT fk_member_user FOREIGN KEY (user_id) REFERENCES users(id),
        CONSTRAINT fk_member_org FOREIGN KEY (org_id) REFERENCES users(id)
      );
    `;
    const report = runStructuralArchitectureAudit({ sqlDdl: ddl, targetRps: 1000 });
    // profiles.user_id (inline UNIQUE) and memberships.user_id (leading col of table UNIQUE) are indexed!
    // Only memberships.org_id (second col of composite UNIQUE) should be flagged unindexed.
    expect(report.metrics.fkCount).toBe(3);
    expect(report.metrics.unindexedFkCount).toBe(1);
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0].target).toBe('memberships.org_id');
    expect(report.findings[0].remediationSqlOrSpec).toBe(
      'CREATE INDEX CONCURRENTLY idx_memberships_org_id ON memberships (org_id);',
    );
  });

  it('recognizes CREATE [UNIQUE] INDEX CONCURRENTLY IF NOT EXISTS with USING btree and sort modifiers', () => {
    const ddl = `
      CREATE TABLE tenants (id UUID PRIMARY KEY);
      CREATE TABLE invoices (
        id UUID PRIMARY KEY,
        tenant_id UUID NOT NULL REFERENCES tenants(id),
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_inv_tenant
        ON public.invoices USING btree (tenant_id DESC, created_at ASC);
    `;
    const { indexes } = parseSqlDdl(ddl);
    expect(indexes).toHaveLength(1);
    expect(indexes[0]).toEqual({
      name: 'idx_inv_tenant',
      table: 'invoices',
      columns: ['tenant_id', 'created_at'],
      unique: true,
    });
    const report = runStructuralArchitectureAudit({ sqlDdl: ddl });
    expect(report.metrics.unindexedFkCount).toBe(0);
  });

  it('recognizes leading column of composite PRIMARY KEY as covering an FK on that column', () => {
    const ddl = `
      CREATE TABLE orders (
        id UUID PRIMARY KEY,
        row_version BIGINT NOT NULL DEFAULT 1
      );
      CREATE TABLE order_tags (
        order_id UUID NOT NULL REFERENCES orders(id),
        tag VARCHAR(32) NOT NULL,
        PRIMARY KEY (order_id, tag)
      );
    `;
    const report = runStructuralArchitectureAudit({ sqlDdl: ddl });
    expect(report.metrics.unindexedFkCount).toBe(0);
    expect(report.metrics.hotContentionWithoutTokenCount).toBe(1); // order_tags matches /order/i and has no row_version
  });

  it('handles bracket-quoted SQL Server and backtick-quoted MySQL identifiers cleanly', () => {
    const ddl = `
      CREATE TABLE [dbo].[WalletLedger] (
        [Id] BIGINT PRIMARY KEY,
        [AccountId] BIGINT NOT NULL REFERENCES [dbo].[Accounts]([Id]),
        [Concurrency_Stamp] VARCHAR(64) NOT NULL
      );
      CREATE TABLE \`audit_events\` (
        \`id\` BIGINT PRIMARY KEY,
        \`wallet_id\` BIGINT NOT NULL REFERENCES \`WalletLedger\`(\`Id\`)
      );
    `;
    const { tables } = parseSqlDdl(ddl);
    expect(tables.map((t) => t.name)).toEqual(['walletledger', 'audit_events']);
    expect(tables[0].isHotContentionTable).toBe(true);
    expect(tables[0].hasConcurrencyToken).toBe(true);
    expect(tables[1].foreignKeys[0].refTable).toBe('walletledger');
  });

  it('flags hot contention tables without concurrency tokens as CRITICAL and suppresses when etag/xmin/version exists', () => {
    const ddl = `
      CREATE TABLE seat_inventory (id UUID PRIMARY KEY, qty INT);
      CREATE TABLE escrow_ledger (id UUID PRIMARY KEY, etag VARCHAR(64));
      CREATE TABLE booking_slots (id UUID PRIMARY KEY, lock_version INT);
    `;
    const report = runStructuralArchitectureAudit({ sqlDdl: ddl });
    expect(report.metrics.hotContentionWithoutTokenCount).toBe(1);
    const crit = report.findings.find((f) => f.severity === 'CRITICAL');
    expect(crit).toBeDefined();
    expect(crit?.target).toBe('seat_inventory');
    expect(crit?.remediationSqlOrSpec).toContain('ADD COLUMN row_version BIGINT NOT NULL DEFAULT 1');
  });

  it('handles unclosed CREATE TABLE parentheses without infinite loops or crashes', () => {
    const { tables } = parseSqlDdl('CREATE TABLE broken_table (id INT, name TEXT');
    expect(tables).toHaveLength(0);
  });

  it('exempts system probes (/health, /ready, /live, /metrics, /status) and item GETs (/{id}) from pagination warnings', () => {
    const openApi = JSON.stringify({
      openapi: '3.1.0',
      paths: {
        '/health': { get: {} },
        '/api/ready': { get: {} },
        '/live': { get: {} },
        '/metrics': { get: {} },
        '/status': { get: {} },
        '/api/v1/orders/{orderId}': { get: {} },
        '/api/v1/orders': { get: {} },
      },
    });
    const endpoints = parseOpenApi31Json(openApi);
    expect(endpoints).toHaveLength(7);
    const report = runStructuralArchitectureAudit({ openApiJson: openApi });
    expect(report.metrics.unpaginatedGetCount).toBe(1);
    expect(report.findings[0].target).toBe('GET /api/v1/orders');
  });

  it('inherits path-level parameters for OpenAPI pagination and X-Idempotency-Key detection', () => {
    const openApi = JSON.stringify({
      openapi: '3.1.0',
      paths: {
        '/api/v1/payments': {
          parameters: [
            { name: 'cursor', in: 'query' },
            { name: 'X-Idempotency-Key', in: 'header' },
          ],
          get: {},
          post: {},
        },
      },
    });
    const report = runStructuralArchitectureAudit({ openApiJson: openApi });
    expect(report.metrics.endpointCount).toBe(2);
    expect(report.metrics.unpaginatedGetCount).toBe(0);
    expect(report.metrics.nonIdempotentPostCount).toBe(0);
    expect(report.findings).toHaveLength(0);
  });

  it('recovers gracefully from empty, malformed, or non-object OpenAPI JSON payloads', () => {
    expect(parseOpenApi31Json('')).toEqual([]);
    expect(parseOpenApi31Json('{broken json')).toEqual([]);
    expect(parseOpenApi31Json('null')).toEqual([]);
    expect(parseOpenApi31Json('{"paths": null}')).toEqual([]);
  });

  it('scales Cloud FinOps sizing deterministically across RPS tiers and clamps extreme RPS values', () => {
    const low = runStructuralArchitectureAudit({
      sqlDdl: 'CREATE TABLE items (id UUID PRIMARY KEY);',
      targetRps: 1, // clamped to 10
    });
    const mid = runStructuralArchitectureAudit({
      sqlDdl: 'CREATE TABLE items (id UUID PRIMARY KEY);',
      targetRps: 4500,
    });
    const high = runStructuralArchitectureAudit({
      sqlDdl: 'CREATE TABLE items (id UUID PRIMARY KEY);',
      targetRps: 500000, // clamped to 250000
    });

    expect(low.finops.targetRps).toBe(10);
    expect(low.finops.redisTier).toBe('None');
    expect(mid.finops.redisTier).toBe('Redis-HA-2GB');
    expect(high.finops.targetRps).toBe(250000);
    expect(high.finops.redisTier).toBe('Redis-Cluster-8GB');
    expect(high.finops.postgresVcpu).toBeLessThanOrEqual(64);
    expect(high.finops.monthlyInfraUsd).toBeGreaterThan(mid.finops.monthlyInfraUsd);
    expect(mid.finops.monthlyInfraUsd).toBeGreaterThan(low.finops.monthlyInfraUsd);
  });

  it('caps architectureRiskScore strictly at 100 under high finding density', () => {
    const heavyDdl = `
      CREATE TABLE vouchers (id INT PRIMARY KEY, u1 INT REFERENCES x(id), u2 INT REFERENCES x(id));
      CREATE TABLE orders (id INT PRIMARY KEY, u1 INT REFERENCES x(id), u2 INT REFERENCES x(id));
      CREATE TABLE wallets (id INT PRIMARY KEY, u1 INT REFERENCES x(id));
      CREATE TABLE ledger (id INT PRIMARY KEY, u1 INT REFERENCES x(id));
    `;
    const report = runStructuralArchitectureAudit({ sqlDdl: heavyDdl });
    expect(report.metrics.architectureRiskScore).toBe(100);
  });

  it('returns zero findings and clean PASS SQL script for a fully hardened schema and API', () => {
    const cleanDdl = `
      CREATE TABLE accounts (id UUID PRIMARY KEY);
      CREATE TABLE wallet_balances (
        id UUID PRIMARY KEY,
        account_id UUID NOT NULL REFERENCES accounts(id),
        row_version BIGINT NOT NULL DEFAULT 1
      );
      CREATE INDEX CONCURRENTLY idx_wallet_account ON wallet_balances (account_id);
    `;
    const cleanApi = JSON.stringify({
      openapi: '3.1.0',
      paths: {
        '/api/v1/wallets': {
          get: { parameters: [{ name: 'limit', in: 'query' }] },
          post: { parameters: [{ name: 'Idempotency-Key', in: 'header' }] },
        },
      },
    });
    const report = runStructuralArchitectureAudit({ sqlDdl: cleanDdl, openApiJson: cleanApi, targetRps: 800 });
    expect(report.findings).toHaveLength(0);
    expect(report.metrics.architectureRiskScore).toBe(0);
    expect(generateRemediationSqlBundle(report)).toContain('PASS: All detected SQL foreign keys are indexed');
  });

  it('produces valid minimum FinOps baseline when called with empty inputs', () => {
    const empty = runStructuralArchitectureAudit({});
    expect(empty.metrics.tableCount).toBe(0);
    expect(empty.metrics.endpointCount).toBe(0);
    expect(empty.metrics.architectureRiskScore).toBe(0);
    expect(empty.finops.targetRps).toBe(2500);
    expect(empty.finops.appInstances).toBeGreaterThanOrEqual(2);
    expect(empty.finops.postgresVcpu).toBeGreaterThanOrEqual(2);
    expect(empty.finops.monthlyInfraUsd).toBeGreaterThan(0);
    expect(empty.finops.estimatedPersonDays).toBe(2.0);
  });

  it('guards against NaN and Infinity targetRps without poisoning FinOps totals', () => {
    const nanReport = runStructuralArchitectureAudit({ targetRps: Number.NaN });
    const infReport = runStructuralArchitectureAudit({ targetRps: Number.POSITIVE_INFINITY });
    expect(nanReport.finops.targetRps).toBe(2500);
    expect(Number.isFinite(nanReport.finops.monthlyInfraUsd)).toBe(true);
    expect(infReport.finops.targetRps).toBe(2500);
    expect(Number.isFinite(infReport.finops.monthlyInfraUsd)).toBe(true);
  });
});

describe('v8.0 Tool #37 Presets, Remediation SQL, Redis Lua, Exports & Hub Contracts', () => {
  it('evaluates all 3 interactive sample presets cleanly with non-empty findings and valid FinOps breakdown', () => {
    expect(ARCH_AUDITOR_PRESETS).toHaveLength(3);
    for (const preset of ARCH_AUDITOR_PRESETS) {
      const report = runStructuralArchitectureAudit({
        sqlDdl: preset.sqlDdl,
        openApiJson: preset.openApiJson,
        targetRps: preset.targetRps,
      });
      expect(report.tables.length, preset.id).toBeGreaterThanOrEqual(4);
      expect(report.endpoints.length, preset.id).toBeGreaterThanOrEqual(4);
      expect(report.findings.length, preset.id).toBeGreaterThanOrEqual(2);

      const bd = computeFinOpsCostBreakdown(report);
      expect(bd.appCostUsd + bd.postgresCostUsd + bd.redisCostUsd + bd.observabilityCostUsd).toBe(
        report.finops.monthlyInfraUsd,
      );
    }
  });

  it('matches golden vector structural audit metrics for High-Concurrency Voucher Ledger preset', () => {
    const g = GOLDEN.structuralArchAuditor;
    const preset = ARCH_AUDITOR_PRESETS[0];
    const report = runStructuralArchitectureAudit({
      sqlDdl: preset.sqlDdl,
      openApiJson: preset.openApiJson,
      targetRps: g.voucherLedgerTargetRps,
    });
    expect(report.metrics.tableCount).toBe(g.voucherLedgerExpectedTables);
    expect(report.metrics.unindexedFkCount).toBe(g.voucherLedgerExpectedUnindexedFks);
    expect(report.metrics.hotContentionWithoutTokenCount).toBe(g.voucherLedgerExpectedHotLocks);
    expect(report.metrics.endpointCount).toBe(g.voucherLedgerExpectedEndpoints);
    expect(report.finops.redisTier).toBe(g.voucherLedgerExpectedRedisTier);
  });

  it('generates runnable PostgreSQL remediation SQL and Redis Lua 409 Conflict gate', () => {
    const preset = ARCH_AUDITOR_PRESETS[0];
    const report = runStructuralArchitectureAudit({
      sqlDdl: preset.sqlDdl,
      openApiJson: preset.openApiJson,
      targetRps: preset.targetRps,
    });
    const sql = generateRemediationSqlBundle(report);
    expect(sql).toContain('CREATE INDEX CONCURRENTLY idx_orders_voucher_id');
    expect(sql).toContain('ALTER TABLE vouchers ADD COLUMN row_version BIGINT NOT NULL DEFAULT 1;');
    expect(sql).toContain('HTTP 409 Conflict');

    const lua = generateRedisLuaConcurrencySnippet(['vouchers', 'orders']);
    expect(lua).toContain('vouchers:quota:{id}');
    expect(lua).toContain('409, "CONFLICT_INSUFFICIENT_QUOTA"');
    expect(lua).toContain('DECRBY');
  });

  it('produces deterministic SplitMix32 proof fingerprint, Markdown export, and valid JSON export', () => {
    const preset = ARCH_AUDITOR_PRESETS[1];
    const report = runStructuralArchitectureAudit({
      sqlDdl: preset.sqlDdl,
      openApiJson: preset.openApiJson,
      targetRps: preset.targetRps,
    });
    const proofA = computeAuditSplitMixProof(report, preset.seed);
    const proofB = computeAuditSplitMixProof(report, preset.seed);
    expect(proofA.fingerprintHex).toBe(proofB.fingerprintHex);
    expect(proofA.fingerprintHex).toMatch(/^SM32-[0-9A-F]{8}$/);

    const mdEn = exportAuditAsMarkdown(report, 'en', proofA.fingerprintHex);
    const mdVi = exportAuditAsMarkdown(report, 'vi', proofA.fingerprintHex);
    expect(mdEn).toContain(proofA.fingerprintHex);
    expect(mdEn).toContain('CREATE INDEX CONCURRENTLY');
    expect(mdVi).toContain('Báo Cáo Kiểm Toán Kiến Trúc');

    const parsedJson = JSON.parse(exportAuditAsJson(report, proofA.fingerprintHex, preset.seed)) as {
      fingerprint: string;
      report: { metrics: { tableCount: number } };
    };
    expect(parsedJson.fingerprint).toBe(proofA.fingerprintHex);
    expect(parsedJson.report.metrics.tableCount).toBe(report.metrics.tableCount);
  });

  it('registers Pro Tool #37 (arch-auditor) across routing, pinning, recents, and Ctrl+K fuzzy search', () => {
    const meta = getToolBySlug('arch-auditor');
    expect(meta).toBeDefined();
    expect(meta?.index).toBe('37');
    expect(meta?.category).toBe('engineering');
    expect(isValidToolSlug('arch-auditor')).toBe(true);

    expect(parseHashRoute('#/arch-auditor?preset=voucher-ledger').slug).toBe('arch-auditor');
    expect(parseHashRoute('#/tool/arch-auditor').isLegacyAlias).toBe(true);

    expect(togglePinnedFavorite([], 'arch-auditor')).toEqual(['arch-auditor']);
    expect(recordRecentTool([], 'arch-auditor')).toEqual(['arch-auditor']);

    const entriesEn = TOOLS_META.map((item) => buildToolPaletteEntry(item, 'en'));
    const found = filterAndRankPaletteEntries(entriesEn, 'auditor', 'engineering');
    expect(found[0]?.entry.slug).toBe('arch-auditor');
  });

  it('ensures concise non-overflowing sidebar navVi/navEn labels exist for all 37 tools', () => {
    for (const tool of TOOLS_META) {
      expect(tool.navVi.trim().length, `${tool.slug} navVi`).toBeGreaterThanOrEqual(6);
      expect(tool.navVi.trim().length, `${tool.slug} navVi max`).toBeLessThanOrEqual(22);
      expect(tool.navEn.trim().length, `${tool.slug} navEn`).toBeGreaterThanOrEqual(6);
      expect(tool.navEn.trim().length, `${tool.slug} navEn max`).toBeLessThanOrEqual(22);
    }
  });

  it('enforces Wave 11 Field-Hardening v2 Rules 3, 9, 10 & 11 across WebGL2 stage and production UI', () => {
    const glSrc = readFileSync(join(SRC_DIR, 'components', 'DraftingAmbientUnderlay.ts'), 'utf8');
    const heroSrc = readFileSync(join(SRC_DIR, 'components', 'LiveArchWorkbenchHero.tsx'), 'utf8');

    // Rule 10: preserveDrawingBuffer MUST be false
    expect(glSrc).toContain('preserveDrawingBuffer: false');
    expect(glSrc).not.toContain('preserveDrawingBuffer: true');

    // Rule 9: swiftshaderMaxDpr = 1.0 + paced SwiftShader yield (135ms) + zero continuous setState in rAF
    expect(glSrc).toContain('isSwiftShader ? 1.0 : 1.5');
    expect(heroSrc).toContain('135');
    expect(heroSrc).toContain('fpsTextRef.current.textContent');

    // Rule 11: ZERO backdrop-blur anywhere in production source files
    const blurViolations: string[] = [];
    for (const file of collectAllProdSource(SRC_DIR)) {
      const content = readFileSync(file, 'utf8');
      if (/\bbackdrop-blur\b/.test(content)) {
        blurViolations.push(file);
      }
    }
    expect(blurViolations).toEqual([]);
  });
});
