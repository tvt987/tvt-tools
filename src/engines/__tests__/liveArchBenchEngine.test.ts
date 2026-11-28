import { describe, expect, it } from 'vitest';
import {
  addOrToggleCustomEdge,
  autoIndexAllEdges,
  createDefaultMitigationMap,
  evaluateErdJoinPlan,
  evaluateOwaspRadar,
  INITIAL_ERD_EDGES,
  INITIAL_ERD_TABLES,
  moveErdTable,
  OWASP_PROBE_SPECS,
  toggleEdgeCoveringIndex,
} from '../liveArchBenchEngine';

describe('liveArchBenchEngine — Interactive SQL ERD & Join Optimizer', () => {
  it('contains 5 canonical high-scale enterprise tables and 4 relational edges', () => {
    expect(INITIAL_ERD_TABLES).toHaveLength(5);
    expect(INITIAL_ERD_EDGES).toHaveLength(4);
    expect(INITIAL_ERD_TABLES.map((t) => t.id)).toEqual([
      'users',
      'orders',
      'order_items',
      'vouchers',
      'payments',
    ]);
  });

  it('detects SEQ-SCAN risk when unindexed foreign keys exist', () => {
    const plan = evaluateErdJoinPlan(INITIAL_ERD_TABLES, INITIAL_ERD_EDGES);
    expect(plan.usesSeqScan).toBe(true);
    expect(plan.indexedEdgesCount).toBe(2);
    expect(plan.totalEdgesCount).toBe(4);
    expect(plan.recommendedDdl.length).toBe(2);
    expect(plan.grade).toBe('B+ PARTIAL');
    expect(plan.estimatedLatencyMs).toBeGreaterThan(20);
  });

  it('autoIndexAllEdges eliminates all Seq Scans and drops latency under 8ms with A+ grade', () => {
    const optimizedEdges = autoIndexAllEdges(INITIAL_ERD_EDGES);
    const plan = evaluateErdJoinPlan(INITIAL_ERD_TABLES, optimizedEdges);
    expect(plan.usesSeqScan).toBe(false);
    expect(plan.indexedEdgesCount).toBe(4);
    expect(plan.recommendedDdl).toHaveLength(0);
    expect(plan.grade).toBe('A+ INDEX-ONLY');
    expect(plan.estimatedLatencyMs).toBeLessThan(8);
  });

  it('toggling a single edge covering index flips recommended DDL count deterministically', () => {
    const toggled = toggleEdgeCoveringIndex(INITIAL_ERD_EDGES, 'e-orders-vouchers');
    const plan = evaluateErdJoinPlan(INITIAL_ERD_TABLES, toggled);
    expect(plan.indexedEdgesCount).toBe(3);
    expect(plan.recommendedDdl).toHaveLength(1);
    expect(plan.recommendedDdl[0]).toContain('idx_payments_order_id');
  });

  it('clamps dragged ERD table coordinates inside canvas bounds', () => {
    const moved = moveErdTable(INITIAL_ERD_TABLES, 'orders', -500, 9999);
    const orders = moved.find((t) => t.id === 'orders')!;
    expect(orders.x).toBe(16);
    expect(orders.y).toBe(285);

    const moved2 = moveErdTable(INITIAL_ERD_TABLES, 'users', 210.6, 114.2);
    const users = moved2.find((t) => t.id === 'users')!;
    expect(users.x).toBe(211);
    expect(users.y).toBe(114);
  });

  it('adds a custom FK join edge without duplicating existing or self-edges', () => {
    const selfAttempt = addOrToggleCustomEdge(INITIAL_ERD_EDGES, 'users', 'users');
    expect(selfAttempt).toHaveLength(4);

    const dupAttempt = addOrToggleCustomEdge(INITIAL_ERD_EDGES, 'users', 'orders');
    expect(dupAttempt).toHaveLength(4);

    const added = addOrToggleCustomEdge(INITIAL_ERD_EDGES, 'vouchers', 'users');
    expect(added).toHaveLength(5);
    const plan = evaluateErdJoinPlan(INITIAL_ERD_TABLES, added);
    expect(plan.sqlQuery).toContain('LEFT JOIN users ON vouchers.user_id = users.id');
  });

  it('degrades grade to D SEQ-SCAN RISK when all covering indexes are dropped', () => {
    const unindexed = INITIAL_ERD_EDGES.map((e) => ({ ...e, hasCoveringIndex: false }));
    const plan = evaluateErdJoinPlan(INITIAL_ERD_TABLES, unindexed);
    expect(plan.grade).toBe('D SEQ-SCAN RISK');
    expect(plan.recommendedDdl).toHaveLength(4);
    expect(plan.estimatedRowsScanned).toBeGreaterThan(2_000_000);
  });
});

describe('liveArchBenchEngine — OWASP API Security Attack Probe Radar', () => {
  it('sums all 5 OWASP probe weights to exactly 100 points', () => {
    const totalWeight = OWASP_PROBE_SPECS.reduce((acc, p) => acc + p.weight, 0);
    expect(OWASP_PROBE_SPECS).toHaveLength(5);
    expect(totalWeight).toBe(100);
  });

  it('scores default partially-hardened API in CRITICAL EXPOSURE with 3 vulnerable probes', () => {
    const radar = evaluateOwaspRadar(createDefaultMitigationMap(false));
    expect(radar.securityScore).toBe(43);
    expect(radar.blockedCount).toBe(2);
    expect(radar.exposedCount).toBe(3);
    expect(radar.posture).toBe('CRITICAL EXPOSURE');
  });

  it('reaches ZERO-TRUST 100/100 when 1-Click Auto-Harden mitigates all 5 OWASP probes', () => {
    const radar = evaluateOwaspRadar(createDefaultMitigationMap(true));
    expect(radar.securityScore).toBe(100);
    expect(radar.blockedCount).toBe(5);
    expect(radar.exposedCount).toBe(0);
    expect(radar.posture).toBe('ZERO-TRUST 100/100');
    expect(radar.probes.every((p) => p.statusLabel === 'BLOCKED 403/429')).toBe(true);
  });

  it('transitions to GUARDED posture when 4 of 5 probes are mitigated', () => {
    const map = createDefaultMitigationMap(true);
    map.ssrf_metadata = false;
    const radar = evaluateOwaspRadar(map);
    expect(radar.securityScore).toBe(86);
    expect(radar.posture).toBe('GUARDED');
  });

  it('reports 0/100 CRITICAL EXPOSURE if every defense is disabled', () => {
    const radar = evaluateOwaspRadar({
      bola_idor: false,
      broken_auth_jwt: false,
      rate_limit_ddos: false,
      sql_injection: false,
      ssrf_metadata: false,
    });
    expect(radar.securityScore).toBe(0);
    expect(radar.blockedCount).toBe(0);
    expect(radar.exposedCount).toBe(5);
    expect(radar.posture).toBe('CRITICAL EXPOSURE');
  });
});
