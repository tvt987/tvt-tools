import { describe, expect, it } from 'vitest';
import {
  SECURITY_HEADER_PRESETS,
  buildCspString,
  evaluateSecurityHeaders,
} from '../v5/cspCorsBuilderEngine';
import {
  SAMPLE_COMPOSE_HARDENED,
  SAMPLE_COMPOSE_RISKY,
  SAMPLE_DOCKERFILE_HARDENED,
  SAMPLE_DOCKERFILE_RISKY,
  lintDockerCompose,
  lintDockerfile,
} from '../v5/dockerComposeLintEngine';
import {
  SAMPLE_GQL_NEW,
  SAMPLE_GQL_OLD,
  SAMPLE_GQL_QUERY,
  analyzeGraphqlQuery,
  diffGraphqlSchemas,
  parseGraphqlSdl,
} from '../v5/graphqlSchemaDiffEngine';
import {
  computeAllDigestsAndSri,
  computeHmacSignature,
  constantTimeEqual,
  decodeUuidV7Timestamp,
  generateUuidV7Batch,
  verifyHmacSignature,
} from '../v5/hashHmacWorkbenchEngine';

describe('Engine 20: Strict OWASP CSP, CORS & Security Headers Grader', () => {
  it('grades hardened OWASP Strict SPA preset as 100/100 A+ with 0 flaws', () => {
    const strict = SECURITY_HEADER_PRESETS[0];
    const report = evaluateSecurityHeaders(strict.csp, strict.cors, strict.headers);
    expect(report.score).toBe(100);
    expect(report.grade).toBe('A+');
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0].severity).toBe('PASS');
  });

  it('penalizes leaky startup config heavily for unsafe-eval, unsafe-inline, wildcard CORS+Credentials, and missing HSTS', () => {
    const leaky = SECURITY_HEADER_PRESETS[1];
    const report = evaluateSecurityHeaders(leaky.csp, leaky.cors, leaky.headers);
    expect(report.score).toBeLessThan(30);
    expect(report.grade).toBe('F');
    const ids = report.findings.map((f) => f.id);
    expect(ids).toContain('CSP-002');
    expect(ids).toContain('CSP-003');
    expect(ids).toContain('CORS-001');
    expect(ids).toContain('HDR-001');
    expect(ids).toContain('HDR-002');
  });

  it('generates clean CSP header string, Nginx, Cloudflare, ASP.NET, and meta tag snippets', () => {
    const strict = SECURITY_HEADER_PRESETS[0];
    const cspStr = buildCspString(strict.csp);
    expect(cspStr).toContain("script-src 'self'");
    expect(cspStr).toContain("object-src 'none'");
    expect(cspStr).toContain('upgrade-insecure-requests');

    const report = evaluateSecurityHeaders(strict.csp, strict.cors, strict.headers);
    expect(report.nginxSnippet).toContain('add_header Content-Security-Policy');
    expect(report.cloudflareHeaders).toContain('Strict-Transport-Security:');
    expect(report.aspnetSnippet).toContain('ctx.Response.Headers["Content-Security-Policy"]');
    // frame-ancestors is stripped from HTML <meta> CSP per spec
    expect(report.metaTagSnippet).not.toContain('frame-ancestors');
  });

  it('flags plaintext http:// production CORS origin as HIGH risk', () => {
    const strict = SECURITY_HEADER_PRESETS[0];
    const report = evaluateSecurityHeaders(
      strict.csp,
      { ...strict.cors, allowOrigin: 'http://insecure.example.com' },
      strict.headers,
    );
    expect(report.findings.some((f) => f.id === 'CORS-003' && f.severity === 'HIGH')).toBe(true);
  });
});

describe('Engine 21: Dockerfile & Docker Compose Security/Size Linter', () => {
  it('flags all major security and bloat issues in risky Dockerfile sample', () => {
    const report = lintDockerfile(SAMPLE_DOCKERFILE_RISKY);
    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain('DK-001'); // :latest
    expect(ids).toContain('DK-002'); // root USER
    expect(ids).toContain('DK-003'); // hardcoded secret ENV
    expect(ids).toContain('DK-004'); // ADD instead of COPY
    expect(ids).toContain('DK-005'); // apt-get without cleanup
    expect(ids).toContain('DK-006'); // curl | sh
    expect(ids).toContain('DK-007'); // missing HEALTHCHECK
    expect(ids).toContain('DK-009'); // single-stage SDK
    expect(ids).toContain('DK-011'); // chmod 777
    expect(ids).toContain('DK-012'); // EXPOSE 22
    expect(report.overallScore).toBeLessThan(40);
    expect(report.estimatedSavedMb).toBeGreaterThan(400);
  });

  it('awards 100/100 A+ to multi-stage distroless non-root Dockerfile', () => {
    const report = lintDockerfile(SAMPLE_DOCKERFILE_HARDENED);
    expect(report.issues).toHaveLength(0);
    expect(report.overallScore).toBe(100);
    expect(report.grade).toBe('A+');
    expect(report.stageCount).toBe(2);
  });

  it('catches privileged: true, docker.sock mount, host network, exposed DB port, and plaintext secrets in Compose', () => {
    const report = lintDockerCompose(SAMPLE_COMPOSE_RISKY);
    const ids = report.issues.map((i) => i.id);
    expect(ids).toContain('DC-001');
    expect(ids).toContain('DC-002');
    expect(ids).toContain('DC-003');
    expect(ids).toContain('DC-004');
    expect(ids).toContain('DC-005');
    expect(ids).toContain('DC-006');
    expect(ids).toContain('DC-007');
    expect(ids).toContain('DC-008');
    expect(report.grade).toBe('F');
  });

  it('awards 100/100 A+ to hardened Docker Compose with read_only, cap_drop, limits, and localhost port binding', () => {
    const report = lintDockerCompose(SAMPLE_COMPOSE_HARDENED);
    expect(report.issues).toHaveLength(0);
    expect(report.overallScore).toBe(100);
    expect(report.grade).toBe('A+');
  });
});

describe('Engine 22: GraphQL SDL Breaking-Change Diff & Query Depth/Complexity Analyzer', () => {
  it('parses GraphQL SDL types, inputs, enums, fields, and arguments cleanly', () => {
    const schema = parseGraphqlSdl(SAMPLE_GQL_OLD);
    expect(schema.typeCount).toBe(4);
    expect(schema.types.OrderStatus.kind).toBe('enum');
    expect(schema.types.OrderStatus.enumValues).toContain('CANCELLED');
    expect(schema.types.Query.fields.order.args[0]).toEqual({ name: 'id', type: 'ID!', required: true });
  });

  it('classifies removed enum values, removed fields, incompatible type changes, and required args/inputs as BREAKING', () => {
    const diff = diffGraphqlSchemas(SAMPLE_GQL_OLD, SAMPLE_GQL_NEW);
    expect(diff.status).toBe('BREAKING');
    const codes = diff.changes.map((c) => c.code);
    expect(codes).toContain('ENUM_VALUE_REMOVED');
    expect(codes).toContain('ENUM_VALUE_ADDED'); // DANGEROUS
    expect(codes).toContain('FIELD_REMOVED');
    expect(codes).toContain('FIELD_TYPE_CHANGED');
    expect(codes).toContain('REQUIRED_ARG_ADDED');
    expect(codes).toContain('REQUIRED_INPUT_FIELD_ADDED');
    expect(codes).toContain('OPTIONAL_ARG_ADDED');
    expect(diff.breakingCount).toBeGreaterThanOrEqual(6);
    expect(diff.dangerousCount).toBe(1);
  });

  it('treats additive fields, new types, and tightened output non-nullability as SAFE', () => {
    const v1 = `type User { id: ID! bio: String }`;
    const v2 = `type User { id: ID! bio: String! avatarUrl: String } type Badge { code: ID! }`;
    const diff = diffGraphqlSchemas(v1, v2);
    expect(diff.status).toBe('SAFE');
    expect(diff.breakingCount).toBe(0);
    expect(diff.nonBreakingCount).toBe(3);
  });

  it('blocks deeply nested DoS GraphQL queries and computes complexity + list multiplier accurately', () => {
    const report = analyzeGraphqlQuery(SAMPLE_GQL_QUERY, 5, 150);
    expect(report.valid).toBe(true);
    expect(report.maxDepth).toBe(8);
    expect(report.aliasCount).toBe(2);
    expect(report.verdict).toBe('BLOCK');
    expect(report.warnings.some((w) => w.code === 'DEPTH_EXCEEDED')).toBe(true);
    expect(report.warnings.some((w) => w.code === 'COMPLEXITY_EXCEEDED')).toBe(true);
  });

  it('passes simple shallow queries and rejects unbalanced braces', () => {
    const ok = analyzeGraphqlQuery('query GetOrder { order(id: "1") { id status } }', 5, 150);
    expect(ok.valid).toBe(true);
    expect(ok.maxDepth).toBe(2);
    expect(ok.verdict).toBe('PASS');

    const broken = analyzeGraphqlQuery('query Bad { order { id }', 5, 150);
    expect(broken.valid).toBe(false);
    expect(broken.verdict).toBe('BLOCK');
  });

  it('flags GraphQL introspection queries (__schema) as warning', () => {
    const intro = analyzeGraphqlQuery('query Intro { __schema { types { name } } }', 6, 300);
    expect(intro.warnings.some((w) => w.code === 'INTROSPECTION_QUERY')).toBe(true);
  });
});

describe('Engine 23: WebCrypto Hash, HMAC, SRI Integrity & UUIDv7 Workbench', () => {
  it('computes exact FIPS SHA-256, SHA-384, SHA-512 digests and W3C SRI tags via crypto.subtle', async () => {
    const res = await computeAllDigestsAndSri('abc', 'https://cdn.test/app.js');
    expect(res.inputBytes).toBe(3);
    expect(res.sha256Hex).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(res.sha384Hex).toHaveLength(96);
    expect(res.sha512Hex).toHaveLength(128);
    expect(res.sriSha256.startsWith('sha256-')).toBe(true);
    expect(res.sriSha384.startsWith('sha384-')).toBe(true);
    expect(res.sriSha512.startsWith('sha512-')).toBe(true);
    expect(res.scriptTagHtml).toContain('crossorigin="anonymous"');
  });

  it('signs and constant-time verifies HMAC-SHA256/384/512 webhook payloads', async () => {
    const sig256 = await computeHmacSignature('SHA-256', 'hello-webhook', 'my-secret');
    expect(sig256.hex).toHaveLength(64);
    expect(await verifyHmacSignature('SHA-256', 'hello-webhook', 'my-secret', sig256.hex)).toBe(true);
    expect(await verifyHmacSignature('SHA-256', 'hello-webhook', 'my-secret', `sha256=${sig256.hex}`)).toBe(true);
    expect(await verifyHmacSignature('SHA-256', 'hello-webhook', 'my-secret', sig256.base64)).toBe(true);
    expect(await verifyHmacSignature('SHA-256', 'tampered', 'my-secret', sig256.hex)).toBe(false);
    expect(await verifyHmacSignature('SHA-256', 'hello-webhook', 'wrong-secret', sig256.hex)).toBe(false);

    const sig512 = await computeHmacSignature('SHA-512', 'hello', 'key');
    expect(sig512.hex).toHaveLength(128);
  });

  it('performs constant-time comparison accurately across equal and unequal strings', () => {
    expect(constantTimeEqual('abcdef', 'ABCDEF')).toBe(true);
    expect(constantTimeEqual('abcdef', 'abcdeg')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
    expect(constantTimeEqual('', '')).toBe(false);
  });

  it('generates strictly monotonic RFC 9562 UUIDv7 batches and decodes exact embedded timestamps', () => {
    const baseMs = 1_764_830_000_000;
    const batch = generateUuidV7Batch(8, baseMs);
    expect(batch).toHaveLength(8);
    for (let i = 0; i < batch.length; i++) {
      expect(batch[i].uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      const decoded = decodeUuidV7Timestamp(batch[i].uuid);
      expect(decoded?.timestampMs).toBe(baseMs + i);
      if (i > 0) {
        expect(batch[i].uuid > batch[i - 1].uuid).toBe(true);
      }
    }
    expect(decodeUuidV7Timestamp('not-a-uuid')).toBeNull();
  });
});
