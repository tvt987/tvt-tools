import { describe, expect, it } from 'vitest';
import {
  OPENAPI_AUDIT_PRESETS,
  auditOpenApiSpec,
  classifyAuditGrade,
  exportOpenApiAuditMarkdown,
} from '../openApiAuditEngine';

function cloneHardenedSpec(): Record<string, unknown> {
  const preset = OPENAPI_AUDIT_PRESETS.find((p) => p.id === 'hardened-dotnet10')!;
  return JSON.parse(preset.specJson) as Record<string, unknown>;
}

describe('Engine #12 — Part C: OpenAPI 3.1 Security & REST Maturity Linter', () => {
  it('scores Production Hardened .NET 10 API preset at 100/100 (Grade A+) with 10/10 rules passing', () => {
    const hardened = OPENAPI_AUDIT_PRESETS.find((p) => p.id === 'hardened-dotnet10')!;
    const res = auditOpenApiSpec(hardened.specJson);

    expect(res.valid).toBe(true);
    expect(res.score).toBe(100);
    expect(res.maxScore).toBe(100);
    expect(res.grade).toBe('A+');
    expect(res.rules).toHaveLength(10);
    expect(res.summary.passedCount).toBe(10);
    expect(res.summary.failedCount).toBe(0);
    expect(res.rules.every((r) => r.passed && r.failingPaths.length === 0)).toBe(true);
  });

  it('catches OWASP API1-API4 & REST flaws on Leaky Legacy Startup preset with Grade F and exact JSONPaths', () => {
    const leaky = OPENAPI_AUDIT_PRESETS.find((p) => p.id === 'leaky-startup-owasp')!;
    const res = auditOpenApiSpec(leaky.specJson);

    expect(res.valid).toBe(true);
    expect(res.score).toBeLessThan(50);
    expect(['D', 'F']).toContain(res.grade);
    expect(res.grade).toBe('F');
    expect(res.summary.failedCount).toBe(10);

    const httpsRule = res.rules.find((r) => r.id === 'https-only-servers')!;
    expect(httpsRule.passed).toBe(false);
    expect(httpsRule.failingPaths).toContain('$.servers[0].url');

    const querySecretRule = res.rules.find((r) => r.id === 'no-query-string-secrets')!;
    expect(querySecretRule.passed).toBe(false);
    expect(querySecretRule.failingPaths.some((p) => p.includes('query:api_key'))).toBe(true);
    expect(querySecretRule.failingPaths.some((p) => p.includes('query:access_token'))).toBe(true);

    const idemRule = res.rules.find((r) => r.id === 'idempotency-key-mutations')!;
    expect(idemRule.passed).toBe(false);
    expect(idemRule.failingPaths).toContain('$.paths["/orders"].post.parameters');
    expect(idemRule.failingPaths).toContain('$.paths["/payments"].post.parameters');
  });

  it('evaluates Multi-Tenant Stripe Webhook Spec at 80/100 (Grade B), flagging missing pagination cap & 429', () => {
    const stripe = OPENAPI_AUDIT_PRESETS.find((p) => p.id === 'stripe-multi-tenant-webhook')!;
    const res = auditOpenApiSpec(stripe.specJson);

    expect(res.valid).toBe(true);
    expect(res.score).toBe(80);
    expect(res.grade).toBe('B');
    expect(res.summary.passedCount).toBe(8);
    expect(res.summary.failedCount).toBe(2);

    const failedIds = res.rules.filter((r) => !r.passed).map((r) => r.id).sort();
    expect(failedIds).toEqual(['explicit-429-rate-limit', 'pagination-collection-limits']);
  });

  it('maps all 6 grading bands (A+, A, B, C, D, F) accurately at boundary scores', () => {
    expect(classifyAuditGrade(100)).toBe('A+');
    expect(classifyAuditGrade(95)).toBe('A+');
    expect(classifyAuditGrade(94)).toBe('A');
    expect(classifyAuditGrade(90)).toBe('A');
    expect(classifyAuditGrade(89)).toBe('B');
    expect(classifyAuditGrade(80)).toBe('B');
    expect(classifyAuditGrade(79)).toBe('C');
    expect(classifyAuditGrade(70)).toBe('C');
    expect(classifyAuditGrade(69)).toBe('D');
    expect(classifyAuditGrade(50)).toBe('D');
    expect(classifyAuditGrade(49)).toBe('F');
    expect(classifyAuditGrade(0)).toBe('F');
  });

  it('Rule 1 (SEC-01): fails when any server URL uses cleartext http:// or servers[] is empty', () => {
    const spec = cloneHardenedSpec();
    spec.servers = [{ url: 'https://api.tvt.io' }, { url: 'http://staging.tvt.io' }];
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'https-only-servers')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toEqual(['$.servers[1].url']);
    expect(res.score).toBe(90);
    expect(res.grade).toBe('A');
  });

  it('Rule 2 (SEC-02): catches business routes opting out via security: [] while permitting probes', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, Record<string, Record<string, unknown>>>;
    paths['/api/v1/orders'].get.security = [];
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'security-schemes-enforced')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toEqual(['$.paths["/api/v1/orders"].get.security']);
  });

  it('Rule 3 (REL-03): detects missing Idempotency-Key header on POST /api/v1/payments', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, Record<string, Record<string, unknown>>>;
    paths['/api/v1/payments'].post.parameters = [];
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'idempotency-key-mutations')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toEqual(['$.paths["/api/v1/payments"].post.parameters']);
  });

  it('Rule 4 (API-04): rejects non-RFC7807 error responses missing application/problem+json', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, Record<string, Record<string, unknown>>>;
    const responses = paths['/api/v1/orders'].get.responses as Record<string, unknown>;
    responses['400'] = {
      description: 'Plain error',
      content: { 'application/json': { schema: { type: 'object', properties: { msg: { type: 'string' } } } } },
    };
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'rfc7807-problem-details')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toContain('$.paths["/api/v1/orders"].get.responses["400"]');
  });

  it('Rule 5 (RES-05): enforces bounded limit on GET collections while ignoring single-resource GET /{id}', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, Record<string, unknown>>;
    paths['/api/v1/orders/{orderId}'] = {
      get: {
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Single order' },
          '429': { $ref: '#/components/responses/ProblemRateLimited' },
        },
      },
    };
    const passRes = auditOpenApiSpec(JSON.stringify(spec));
    expect(passRes.rules.find((r) => r.id === 'pagination-collection-limits')!.passed).toBe(true);

    // Removing maximum on PageLimit breaks collection bound rule
    const comp = spec.components as Record<string, Record<string, Record<string, unknown>>>;
    comp.parameters.PageLimit.schema = { type: 'integer', minimum: 1 };
    const failRes = auditOpenApiSpec(JSON.stringify(spec));
    expect(failRes.rules.find((r) => r.id === 'pagination-collection-limits')!.passed).toBe(false);
  });

  it('Rule 6 (SEC-06): catches sensitive token/secret names injected into query parameters', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, Record<string, Record<string, unknown>>>;
    const params = paths['/api/v1/orders'].get.parameters as unknown[];
    params.push({ name: 'jwt', in: 'query', schema: { type: 'string', maxLength: 512 } });
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'no-query-string-secrets')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths[0]).toContain('query:jwt');
  });

  it('Rule 7 (API-07): flags unversioned business paths while accepting versioned /api/v1/ routes', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, unknown>;
    paths['/legacy-invoices'] = {
      get: {
        parameters: [{ $ref: '#/components/parameters/PageLimit' }],
        responses: {
          '200': { description: 'OK' },
          '429': { $ref: '#/components/responses/ProblemRateLimited' },
        },
      },
    };
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'api-versioning-prefix')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toEqual(['$.paths["/legacy-invoices"]']);
  });

  it('Rule 8 (RES-08): fails when an operation omits explicit HTTP 429 rate-limit response', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, Record<string, Record<string, unknown>>>;
    const responses = paths['/api/v1/payments'].post.responses as Record<string, unknown>;
    delete responses['429'];
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'explicit-429-rate-limit')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toEqual(['$.paths["/api/v1/payments"].post.responses["429"]']);
  });

  it('Rule 9 (VAL-09): detects unbounded OpenAPI 3.1 nullable string fields & handles circular $refs safely', () => {
    const spec = cloneHardenedSpec();
    const comp = spec.components as Record<string, Record<string, Record<string, unknown>>>;
    const orderProps = comp.schemas.CreateOrderRequest.properties as Record<string, unknown>;
    orderProps.unboundedBio = { type: ['string', 'null'] };
    // Introduce circular self-reference to guarantee termination
    orderProps.parentOrder = { $ref: '#/components/schemas/CreateOrderRequest' };

    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'strict-string-bounds')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toContain('$.components.schemas.CreateOrderRequest.properties.unboundedBio');
  });

  it('Rule 10 (OPS-10): flags missing health/readiness probes when /healthz & /readyz are removed', () => {
    const spec = cloneHardenedSpec();
    const paths = spec.paths as Record<string, unknown>;
    delete paths['/healthz'];
    delete paths['/readyz'];
    const res = auditOpenApiSpec(JSON.stringify(spec));
    const rule = res.rules.find((r) => r.id === 'health-readiness-probe')!;
    expect(rule.passed).toBe(false);
    expect(rule.failingPaths).toEqual(['$.paths["/healthz"]']);
  });

  it('handles malformed JSON and non-object roots cleanly without throwing', () => {
    const badJson = auditOpenApiSpec('{ "openapi": "3.1.0", ');
    expect(badJson.valid).toBe(false);
    expect(badJson.error).toContain('syntax error');

    const arrRoot = auditOpenApiSpec('[1, 2, 3]');
    expect(arrRoot.valid).toBe(false);
    expect(arrRoot.error).toContain('JSON object');
  });

  it('exports a structured Markdown Audit Report with score, grade, failing paths & remediation checklist', () => {
    const leaky = OPENAPI_AUDIT_PRESETS.find((p) => p.id === 'leaky-startup-owasp')!;
    const res = auditOpenApiSpec(leaky.specJson);
    const md = exportOpenApiAuditMarkdown(res);

    expect(md).toContain('# OpenAPI 3.1 Security & REST Maturity Audit Report');
    expect(md).toContain('Grade **F**');
    expect(md).toContain('## Priority Remediation Checklist');
    expect(md).toContain('`SEC-01`');
    expect(md).toContain('$.servers[0].url');
    expect(md).toContain('TVT Pro Tools v2.5');
  });
});
