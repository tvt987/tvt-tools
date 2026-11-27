import { describe, expect, it } from 'vitest';
import {
  API_DIFF_PRESETS,
  LATENCY_PRESETS,
  LATENCY_STAGES,
  calculateLatencyBudget,
  diffJsonPayloads,
  estimateApdexFromPercentiles,
  estimateGzipBytes,
  exportDiffPrMarkdown,
} from '../apiDiffEngine';

describe('Engine #12 — Part A: Deep Structural JSON / OpenAPI Diff Engine', () => {
  it('returns IDENTICAL with 0 changes for semantically equal payloads with different formatting', () => {
    const res = diffJsonPayloads('{"a": 1, "b": [true, "ok"]}', '{"a":1,"b":[true,"ok"]}');
    expect(res.valid).toBe(true);
    expect(res.contractStatus).toBe('IDENTICAL');
    expect(res.counts.total).toBe(0);
    expect(res.counts.breaking).toBe(0);
    expect(res.sizeMetrics.byteDelta).toBe(0);
  });

  it('detects ADDED, REMOVED, TYPE_CHANGED, and VALUE_CHANGED with exact JSONPaths', () => {
    const base = JSON.stringify({
      id: 101,
      amount: 5000,
      legacyField: 'drop-me',
      nested: { tag: 'v1' },
    });
    const cand = JSON.stringify({
      id: 101,
      amount: '5000',
      addedField: true,
      nested: { tag: 'v2' },
    });

    const res = diffJsonPayloads(base, cand);
    expect(res.valid).toBe(true);
    expect(res.counts.added).toBe(1);
    expect(res.counts.removed).toBe(1);
    expect(res.counts.typeChanged).toBe(1);
    expect(res.counts.valueChanged).toBe(1);
    expect(res.changes.find((c) => c.path === '$.amount')?.kind).toBe('TYPE_CHANGED');
    expect(res.changes.find((c) => c.path === '$.legacyField')?.kind).toBe('REMOVED');
    expect(res.changes.find((c) => c.path === '$.addedField')?.kind).toBe('ADDED');
    expect(res.changes.find((c) => c.path === '$.nested.tag')?.kind).toBe('VALUE_CHANGED');
  });

  it('automatically flags removed fields, type changes, HTTP status changes, and new required fields as BREAKING', () => {
    const stripe = API_DIFF_PRESETS.find((p) => p.id === 'stripe-webhook-breaking')!;
    const res = diffJsonPayloads(stripe.baseline, stripe.candidate);
    expect(res.valid).toBe(true);
    expect(res.contractStatus).toBe('BREAKING');
    expect(res.counts.breaking).toBeGreaterThanOrEqual(4);

    const amountChange = res.changes.find((c) => c.path === '$.data.object.amount');
    expect(amountChange?.kind).toBe('TYPE_CHANGED');
    expect(amountChange?.severity).toBe('BREAKING');

    const cardRemoved = res.changes.find((c) => c.path === '$.data.object.card_last4');
    expect(cardRemoved?.kind).toBe('REMOVED');
    expect(cardRemoved?.severity).toBe('BREAKING');

    const statusChange = res.changes.find((c) => c.path === '$.status_code');
    expect(statusChange?.severity).toBe('BREAKING');

    const reqAdded = res.changes.find((c) => c.path === '$.schema.required[3]');
    expect(reqAdded?.kind).toBe('ADDED');
    expect(reqAdded?.severity).toBe('BREAKING');
  });

  it('evaluates REST Order DTO Additive preset as SAFE_ADDITIVE with 0 breaking changes', () => {
    const rest = API_DIFF_PRESETS.find((p) => p.id === 'rest-order-additive')!;
    const res = diffJsonPayloads(rest.baseline, rest.candidate);
    expect(res.valid).toBe(true);
    expect(res.contractStatus).toBe('SAFE_ADDITIVE');
    expect(res.counts.breaking).toBe(0);
    expect(res.counts.added).toBeGreaterThanOrEqual(5);
    expect(res.sizeMetrics.byteDelta).toBeGreaterThan(0);
  });

  it('recursively diffs deeply nested GraphQL/FHIR arrays and flags OpenAPI schema type changes', () => {
    const fhir = API_DIFF_PRESETS.find((p) => p.id === 'graphql-fhir-nested')!;
    const res = diffJsonPayloads(fhir.baseline, fhir.candidate);
    expect(res.valid).toBe(true);
    expect(res.contractStatus).toBe('BREAKING');
    // Second identifier removed -> BREAKING
    expect(res.changes.some((c) => c.path === '$.data.patient.identifier[1]' && c.kind === 'REMOVED')).toBe(true);
    // Schema properties.bpm.type changed integer -> number -> BREAKING
    const schemaType = res.changes.find((c) => c.path === '$.extensions.schema.properties.bpm.type');
    expect(schemaType?.severity).toBe('BREAKING');
  });

  it('formats non-identifier OpenAPI paths using bracket notation cleanly', () => {
    const base = JSON.stringify({ paths: { '/v1/orders': { get: { statusCode: 200 } } } });
    const cand = JSON.stringify({ paths: { '/v1/orders': { get: { statusCode: 201 } } } });
    const res = diffJsonPayloads(base, cand);
    expect(res.changes[0].path).toBe('$.paths["/v1/orders"].get.statusCode');
    expect(res.changes[0].severity).toBe('BREAKING');
  });

  it('treats relaxing a required array constraint (REMOVED from required[]) as NON_BREAKING', () => {
    const base = JSON.stringify({ required: ['id', 'email'] });
    const cand = JSON.stringify({ required: ['id'] });
    const res = diffJsonPayloads(base, cand);
    expect(res.changes).toHaveLength(1);
    expect(res.changes[0].kind).toBe('REMOVED');
    expect(res.changes[0].severity).toBe('NON_BREAKING');
    expect(res.contractStatus).toBe('SAFE_ADDITIVE');
  });

  it('handles malformed Baseline or Candidate JSON without throwing', () => {
    const badBase = diffJsonPayloads('{broken', '{}');
    expect(badBase.valid).toBe(false);
    expect(badBase.error).toContain('Baseline JSON');

    const badCand = diffJsonPayloads('{}', '[1, 2');
    expect(badCand.valid).toBe(false);
    expect(badCand.error).toContain('Candidate JSON');
  });

  it('computes realistic deterministic gzip size estimates reflecting payload redundancy', () => {
    const repeated = JSON.stringify(
      Array.from({ length: 20 }, (_, i) => ({
        orderId: `ORD-2026-000${i}`,
        currency: 'VND',
        status: 'CONFIRMED',
      })),
    );
    const rawLen = new TextEncoder().encode(repeated).length;
    const est = estimateGzipBytes(repeated);
    expect(est).toBeGreaterThan(20);
    expect(est).toBeLessThan(rawLen * 0.55);
    expect(estimateGzipBytes(repeated)).toBe(est); // strictly deterministic
  });

  it('exports a clean GitHub PR Review Markdown table with escaped pipes and contract status', () => {
    const stripe = API_DIFF_PRESETS[0];
    const res = diffJsonPayloads(stripe.baseline, stripe.candidate);
    const md = exportDiffPrMarkdown(res, 'Stripe Webhook Upgrade');
    expect(md).toContain('### Stripe Webhook Upgrade');
    expect(md).toContain('BREAKING CHANGES DETECTED');
    expect(md).toContain('| Severity | Kind | JSONPath | Baseline | Candidate | Note |');
    expect(md).toContain('$.data.object.amount');
  });
});

describe('Engine #12 — Part B: Distributed API Latency Budget Waterfall & Apdex Engine', () => {
  it('computes sequential P50/P95/P99 waterfall offsets and 100% stage shares across all 6 stages', () => {
    const res = calculateLatencyBudget(LATENCY_PRESETS[0].input);
    expect(res.stages).toHaveLength(LATENCY_STAGES.length);
    expect(res.stages).toHaveLength(6);

    // Waterfall offsets must be strictly contiguous
    let runningP95 = 0;
    for (const st of res.stages) {
      expect(st.startP95Ms).toBeCloseTo(runningP95, 1);
      runningP95 += st.p95Ms;
      expect(st.endP95Ms).toBeCloseTo(runningP95, 1);
    }
    expect(res.totalP95Ms).toBeCloseTo(runningP95, 1);
    expect(res.totalP99Ms).toBeGreaterThan(res.totalP95Ms);
    expect(res.totalP95Ms).toBeGreaterThan(res.totalP50Ms);

    const shareSum = res.stages.reduce((acc, s) => acc + s.p95SharePct, 0);
    expect(shareSum).toBeCloseTo(100, 0);
  });

  it('classifies low-latency 5K RPS Edge preset as HEALTHY under 100ms SLA with high Apdex', () => {
    const edge = LATENCY_PRESETS.find((p) => p.id === 'concung-edge')!;
    const res = calculateLatencyBudget(edge.input);
    expect(res.slaStatus).toBe('HEALTHY');
    expect(res.headroomP99Ms).toBeGreaterThanOrEqual(0);
    expect(res.apdexScore).toBeGreaterThan(0.9);
    expect(['EXCELLENT', 'GOOD']).toContain(res.apdexRating);
  });

  it('classifies ORM N+1 Monolith preset as BREACHED under 250ms SLA and pinpoints Redis/SQL bottleneck', () => {
    const mono = LATENCY_PRESETS.find((p) => p.id === 'monolith-n1')!;
    const res = calculateLatencyBudget(mono.input);
    expect(res.slaStatus).toBe('BREACHED');
    expect(res.headroomP95Ms).toBeLessThan(0);
    expect(res.bottleneck.id).toBe('redisSql');
    expect(res.bottleneck.p99SharePct).toBeGreaterThan(45);
    expect(res.recommendations[0].stageId).toBe('redisSql');
    expect(res.recommendations[0].priority).toBe('P0');
    expect(res.recommendations[0].titleEn).toContain('Dapper');
    expect(res.recommendations[0].estimatedP99SavingsMs).toBeGreaterThan(100);
  });

  it('classifies tight P95 <= SLA < P99 configurations as AT_RISK', () => {
    const res = calculateLatencyBudget({
      slaTargetMs: 100,
      stages: {
        dnsTls: 10,
        gatewayWaf: 6,
        jwtAuth: 5,
        appCompute: 12,
        redisSql: 12,
        jsonSerialize: 3,
      },
    });
    // P95 ~= 93.4ms (<= 100), P99 ~= 143.9ms (> 100)
    expect(res.totalP95Ms).toBeLessThanOrEqual(100);
    expect(res.totalP99Ms).toBeGreaterThan(100);
    expect(res.slaStatus).toBe('AT_RISK');
  });

  it('computes monotonic statistical log-normal Apdex scores across fast vs slow latency profiles', () => {
    const fast = estimateApdexFromPercentiles(25, 45, 100);
    const medium = estimateApdexFromPercentiles(110, 220, 100);
    const slow = estimateApdexFromPercentiles(350, 720, 100);

    expect(fast.score).toBeGreaterThan(0.95);
    expect(fast.rating).toBe('EXCELLENT');
    expect(medium.score).toBeLessThan(fast.score);
    expect(medium.score).toBeGreaterThan(slow.score);
    expect(slow.score).toBeLessThan(0.5);
    expect(slow.rating).toBe('UNACCEPTABLE');
    expect(fast.satisfiedPct + fast.toleratingPct + fast.frustratedPct).toBeCloseTo(100, 0);
  });

  it('emits tailored HTTP/3 0-RTT fix when DNS+TLS dominates the latency budget', () => {
    const res = calculateLatencyBudget({
      slaTargetMs: 100,
      stages: {
        dnsTls: 65,
        gatewayWaf: 3,
        jwtAuth: 2,
        appCompute: 4,
        redisSql: 5,
        jsonSerialize: 1,
      },
    });
    expect(res.bottleneck.id).toBe('dnsTls');
    expect(res.recommendations[0].stageId).toBe('dnsTls');
    expect(res.recommendations[0].titleEn).toContain('HTTP/3');
  });
});
