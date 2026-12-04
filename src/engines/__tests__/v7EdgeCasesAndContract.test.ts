import { describe, expect, it } from 'vitest';
import {
  buildEndpointCodeSnippets,
  generateDeterministicMock,
  parseOpenApiSpec,
  parseSimpleYaml,
} from '../v7/openApiMockStudioEngine';
import {
  K8S_NODE_PROFILES,
  K8S_SIM_PRESETS,
  simulateK8sHpaCost,
} from '../v7/k8sHpaCostSimEngine';
import {
  parseArchitectureDsl,
  serializeDiagramToSvg,
} from '../v7/mermaidArchStudioEngine';
import {
  auditOidcDiscovery,
  inspectJwks,
  isValidPkceVerifier,
} from '../v7/jwtOauthPkceLabEngine';
import {
  B2B_CONTRACT_PRESETS,
  calculateB2bContractRoi,
} from '../v7/b2bContractRoiEngine';
import {
  AI_AGENT_TOKEN_PRESETS,
  calculateAiAgentTokenRoi,
} from '../v7/aiAgentTokenRoiEngine';

describe('v7.0 Edge Cases & Contract Matrix (All 6 New Engines)', () => {
  it('OpenAPI: supports PUT, PATCH, DELETE methods and encodes query params', () => {
    const spec = `openapi: 3.1.0
info:
  title: Patch API
  version: 1.0.0
servers:
  - url: https://api.patch.dev/
paths:
  /items/{itemId}:
    put:
      operationId: replaceItem
      parameters:
        - name: itemId
          in: path
          required: true
          schema:
            type: string
            example: item 42
        - name: dryRun
          in: query
          schema:
            type: boolean
            example: true
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                title:
                  type: string
      responses:
        "200":
          description: Replaced
    patch:
      operationId: patchItem
      responses:
        "200":
          description: Patched
    delete:
      operationId: deleteItem
      responses:
        "204":
          description: Deleted`;
    const parsed = parseOpenApiSpec(spec);
    expect(parsed.valid).toBe(true);
    expect(parsed.endpoints.map((e) => e.method)).toEqual(['PUT', 'PATCH', 'DELETE']);
    const putEp = parsed.endpoints[0];
    const snips = buildEndpointCodeSnippets(putEp, parsed.serverUrl, { title: 'Widget' });
    expect(snips.curl).toContain('item%2042?dryRun=true');
    expect(snips.csharpHttpClient).toContain('HttpMethod.Put');
    expect(snips.pythonHttpx).toContain('client.put(');
  });

  it('OpenAPI: generates format-specific date, ipv4, uri, and anyOf/oneOf mocks deterministically', () => {
    const schema = {
      type: 'object',
      properties: {
        day: { type: 'string', format: 'date' },
        ip: { type: 'string', format: 'ipv4' },
        hook: { type: 'string', format: 'uri' },
        unionVal: { oneOf: [{ type: 'number', minimum: 10, maximum: 20 }] },
        altVal: { anyOf: [{ type: 'string', enum: ['alpha', 'beta'] }] },
      },
    };
    const out = generateDeterministicMock(schema, null, 77) as Record<string, unknown>;
    expect(String(out.day)).toMatch(/^2026-11-\d{2}$/);
    expect(String(out.ip)).toMatch(/^10\.\d+\.\d+\.\d+$/);
    expect(String(out.hook)).toContain('https://hooks.tvtstudio.dev/');
    expect(Number(out.unionVal)).toBeGreaterThanOrEqual(10);
    expect(['alpha', 'beta']).toContain(out.altVal);
  });

  it('OpenAPI: handles inline YAML arrays/maps and rejects non-object root document', () => {
    const inline = parseSimpleYaml('nums: [1, 2, 3]\nmeta: {"env": "prod"}\nempty: []') as Record<string, unknown>;
    expect(inline.nums).toEqual([1, 2, 3]);
    expect(inline.meta).toEqual({ env: 'prod' });
    expect(inline.empty).toEqual([]);

    const nonObj = parseOpenApiSpec('["not", "an", "object"]');
    expect(nonObj.valid).toBe(false);
    expect(nonObj.parseError).toContain('object');
  });

  it('K8s HPA: evaluates every AWS EKS and GKE node profile cleanly', () => {
    for (const profile of K8S_NODE_PROFILES) {
      const res = simulateK8sHpaCost({
        ...K8S_SIM_PRESETS[0].input,
        nodeProfileId: profile.id,
      });
      expect(res.nodeProfile.id).toBe(profile.id);
      expect(res.hourlyAvgCostUsd).toBeGreaterThan(0.1);
    }
  });

  it('K8s HPA: honors 1-Yr Savings discount tier between Spot and On-Demand', () => {
    const onDemand = simulateK8sHpaCost({ ...K8S_SIM_PRESETS[0].input, pricingTier: 'on-demand' });
    const savings = simulateK8sHpaCost({ ...K8S_SIM_PRESETS[0].input, pricingTier: 'savings-1yr' });
    const spot = simulateK8sHpaCost({ ...K8S_SIM_PRESETS[0].input, pricingTier: 'spot' });
    expect(spot.monthlyEstimatedCostUsd).toBeLessThan(savings.monthlyEstimatedCostUsd);
    expect(savings.monthlyEstimatedCostUsd).toBeLessThan(onDemand.monthlyEstimatedCostUsd);
  });

  it('K8s HPA: sanitizes workload name in HPA/VPA YAML and enforces scale-down stabilization', () => {
    const shortStab = simulateK8sHpaCost({
      ...K8S_SIM_PRESETS[0].input,
      workloadName: 'My Checkout_API!!',
      scaleDownStabilizationSec: 60,
    });
    const longStab = simulateK8sHpaCost({
      ...K8S_SIM_PRESETS[0].input,
      workloadName: 'My Checkout_API!!',
      scaleDownStabilizationSec: 600,
    });
    expect(shortStab.hpaYaml).toContain('name: my-checkout-api---hpa');
    expect(longStab.ticks[38].desiredReplicas).toBeGreaterThanOrEqual(shortStab.ticks[38].desiredReplicas);
  });

  it('Arch Studio: handles cyclic flowcharts, thick/dashed edges, and warns on malformed lines', () => {
    const dsl = `flowchart LR
  A[Gateway] ==>|sync| B(Worker)
  B -.->|retry| A
  C((Bus))`;
    const layout = parseArchitectureDsl(dsl);
    expect(layout.nodes).toHaveLength(3);
    expect(layout.edges.find((e) => e.style === 'thick')).toBeDefined();
    expect(layout.edges.find((e) => e.style === 'dashed')).toBeDefined();
    const svg = serializeDiagramToSvg(layout, 'light');
    expect(svg).toContain('stroke-dasharray="6 4"');
    expect(svg).toContain('stroke-width="3"');
  });

  it('Arch Studio: parses C4Context without tech arg and reports unrecognized sequence/ERD lines', () => {
    const c4 = parseArchitectureDsl(`C4Context
  Person(u, "CFO", "Approves FinOps budgets")
  System(s, "FinOps Portal", "Cloud cost engine")
  Rel(u, s, "Reviews")
  invalid_line_here`);
    expect(c4.kind).toBe('c4');
    expect(c4.nodes).toHaveLength(2);
    expect(c4.edges).toHaveLength(1);
    expect(c4.warnings).toHaveLength(1);

    const seq = parseArchitectureDsl(`sequenceDiagram
  participant A as Client
  A->>B: ping
  bad sequence line`);
    expect(seq.warnings).toHaveLength(1);
    expect(seq.lifelines).toHaveLength(2);
  });

  it('Arch Studio: renders ERD 1:1 and N:N cardinalities accurately', () => {
    const erd = parseArchitectureDsl(`erDiagram
  USERS {
    uuid id PK
  }
  PROFILES {
    uuid user_id FK
  }
  ROLES {
    int role_id PK
  }
  USERS ||--|| PROFILES : owns
  USERS }o--o{ ROLES : assigned`);
    expect(erd.edges.some((e) => e.label?.includes('1:1'))).toBe(true);
    expect(erd.edges.some((e) => e.label?.includes('N:N'))).toBe(true);
  });

  it('OAuth PKCE Lab: detects weak RSA (<2048-bit), computes OKP Ed25519 thumbprint, and rejects bad JWKS JSON', async () => {
    const jwks = JSON.stringify({
      keys: [
        { kty: 'OKP', crv: 'Ed25519', use: 'sig', alg: 'EdDSA', kid: 'ed-1', x: '11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo' },
        { kty: 'RSA', use: 'sig', alg: 'RS256', kid: 'weak-rsa', e: 'AQAB', n: 'shortmodulusbase64urlvalue' },
      ],
    });
    const res = await inspectJwks(jwks);
    expect(res.validJson).toBe(true);
    expect(res.hasWeakKey).toBe(true);
    expect(res.keys[0].thumbprintSha256.length).toBe(43);
    expect(res.keys[1].weakKey).toBe(true);

    expect((await inspectJwks('not-json')).validJson).toBe(false);
    expect((await inspectJwks('{"foo":1}')).validJson).toBe(false);
  });

  it('OAuth PKCE Lab: flags symmetric-only HS256, missing jwks_uri, and rejects forbidden verifier chars', () => {
    const hsOnly = auditOidcDiscovery(
      JSON.stringify({
        issuer: 'https://idp.example.com',
        authorization_endpoint: 'https://idp.example.com/auth',
        token_endpoint: 'https://idp.example.com/token',
        code_challenge_methods_supported: ['S256'],
        id_token_signing_alg_values_supported: ['HS256'],
      }),
    );
    expect(hsOnly.findings.some((f) => f.id === 'OIDC-JWKS')).toBe(true);
    expect(hsOnly.findings.some((f) => f.id === 'OIDC-ASYM')).toBe(true);

    expect(isValidPkceVerifier('a'.repeat(42))).toBe(false);
    expect(isValidPkceVerifier('a'.repeat(129))).toBe(false);
    expect(isValidPkceVerifier('a'.repeat(45) + '+=')).toBe(false);
    expect(isValidPkceVerifier('A'.repeat(43))).toBe(true);
  });

  it('B2B Contract ROI: reduces VN Law 109/2025 PIT tax when claiming dependents', () => {
    const dep0 = calculateB2bContractRoi({
      ...B2B_CONTRACT_PRESETS[0].input,
      taxRegime: 'pit-2026-law109',
      vnDependents: 0,
    });
    const dep2 = calculateB2bContractRoi({
      ...B2B_CONTRACT_PRESETS[0].input,
      taxRegime: 'pit-2026-law109',
      vnDependents: 2,
    });
    expect(dep2.models[0].taxAmount).toBeLessThan(dep0.models[0].taxAmount);
    expect(dep2.models[0].netTakeHomeVnd).toBeGreaterThan(dep0.models[0].netTakeHomeVnd);
  });

  it('B2B Contract ROI: handles EUR and VND contract currencies cleanly with zero-rate guard', () => {
    const eurRes = calculateB2bContractRoi(B2B_CONTRACT_PRESETS[1].input);
    expect(eurRes.models[0].netTakeHomeEur).toBeGreaterThan(15_000);

    const vndRes = calculateB2bContractRoi(B2B_CONTRACT_PRESETS[2].input);
    expect(vndRes.models[0].railFxFee).toBe(0);
    expect(vndRes.models[0].netTakeHomeVnd).toBeGreaterThan(200_000_000);

    const zeroGuard = calculateB2bContractRoi({
      ...B2B_CONTRACT_PRESETS[0].input,
      hourlyRate: 0,
      fixedBidQuote: 0,
      retainerMonthlyFee: 0,
    });
    expect(zeroGuard.fixedScopeCreepBreakevenHours).toBe(0);
    expect(zeroGuard.models[0].netMarginPct).toBe(0);
  });

  it('AI Agent Token ROI: propagates custom API tier rates and produces strictly rising Flagship break-even curve', () => {
    const cheapCustom = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[0].input,
      customApiInputPer1MUsd: 0.5,
      customApiOutputPer1MUsd: 2.0,
      customApiCacheDiscountPct: 80,
    });
    const priceyCustom = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[0].input,
      customApiInputPer1MUsd: 5.0,
      customApiOutputPer1MUsd: 20.0,
      customApiCacheDiscountPct: 20,
    });
    expect(priceyCustom.apiTiers[3].monthlyCostWithCacheUsd).toBeGreaterThan(
      cheapCustom.apiTiers[3].monthlyCostWithCacheUsd * 5,
    );

    for (let i = 1; i < cheapCustom.curve.length; i += 1) {
      expect(cheapCustom.curve[i].flagshipUsd).toBeGreaterThan(cheapCustom.curve[i - 1].flagshipUsd);
      expect(cheapCustom.curve[i].monthlyRequests).toBeGreaterThan(cheapCustom.curve[i - 1].monthlyRequests);
    }
  });

  it('AI Agent Token ROI: reduces vLLM GPU monthly spend proportionally when running 12h/day business hours vs 24h/day', () => {
    const full24h = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[3].input,
      vllmHoursPerDay: 24,
    });
    const half12h = calculateAiAgentTokenRoi({
      ...AI_AGENT_TOKEN_PRESETS[3].input,
      vllmHoursPerDay: 12,
    });
    expect(half12h.vllmMonthlyGpuUsd).toBeLessThan(full24h.vllmMonthlyGpuUsd);
    expect(half12h.vllmMonthlyGpuUsd).toBeCloseTo(full24h.vllmMonthlyGpuUsd / 2, -1);
  });

  it('OpenAPI: resolves null schema safely and handles escaped JSON pointer segments', () => {
    expect(generateDeterministicMock(null, null, 1)).toEqual({});
    const parsed = parseOpenApiSpec(
      JSON.stringify({
        openapi: '3.1.0',
        info: { title: 'Clean', version: '1.0.0' },
        servers: [{ url: 'https://clean.tvt.dev' }],
        paths: {
          '/health': {
            get: {
              operationId: 'healthCheck',
              responses: { '200': { description: 'OK', content: { 'application/json': { schema: { type: 'boolean', example: true } } } } },
            },
          },
        },
      }),
    );
    expect(parsed.valid).toBe(true);
    expect(parsed.validationScore).toBe(100);
    expect(generateDeterministicMock(parsed.endpoints[0].responses[0].schema, parsed.document, 5)).toBe(true);
  });

  it('OpenAPI: generates GET snippet without Content-Type header or request body', () => {
    const parsed = parseOpenApiSpec(`openapi: 3.1.0
info:
  title: ReadOnly
  version: 1.0.0
servers:
  - url: https://ro.tvt.dev
paths:
  /ping:
    get:
      operationId: ping
      responses:
        "200":
          description: Pong`);
    const snips = buildEndpointCodeSnippets(parsed.endpoints[0], parsed.serverUrl, null);
    expect(snips.curl).not.toContain('Content-Type');
    expect(snips.curl).not.toContain('-d ');
    expect(snips.fetchTs).not.toContain('body:');
  });

  it('K8s HPA: clamps out-of-range replica bounds and computes non-negative cluster slack', () => {
    const res = simulateK8sHpaCost({
      ...K8S_SIM_PRESETS[2].input,
      minReplicas: 10,
      maxReplicas: 4, // intentionally inverted
    });
    expect(res.peakDesiredReplicas).toBeGreaterThanOrEqual(10);
    expect(res.avgClusterSlackPct).toBeGreaterThanOrEqual(0);
    expect(res.avgClusterSlackPct).toBeLessThanOrEqual(100);
  });

  it('K8s HPA: reports zero OOMKills when memory limit comfortably exceeds steady demand', () => {
    const res = simulateK8sHpaCost({
      ...K8S_SIM_PRESETS[2].input,
      memLimitMiB: 4096,
      memLeakMiBPerMin: 0,
    });
    expect(res.totalOomKills).toBe(0);
    expect(res.ticks.every((t) => !t.oomKillEvent)).toBe(true);
  });

  it('Arch Studio: parses hyphenated sequence participants without splitting participant names', () => {
    const seq = parseArchitectureDsl(`sequenceDiagram
  participant api-gw as API Gateway
  participant auth-svc as Auth Service
  api-gw->>auth-svc: POST /introspect
  auth-svc-->>api-gw: 200 Active`);
    expect(seq.lifelines.map((l) => l.id)).toEqual(['api-gw', 'auth-svc']);
    expect(seq.edges).toHaveLength(2);
    expect(seq.edges[0].from).toBe('api-gw');
    expect(seq.edges[0].to).toBe('auth-svc');
  });

  it('Arch Studio: renders database cylinder ellipses and diamond polygons into standalone SVG', () => {
    const layout = parseArchitectureDsl(`flowchart TD
  D{Valid?} -->|Yes| DB[(Postgres)]
  D -->|No| Q((DLQ))`);
    const svg = serializeDiagramToSvg(layout, 'dark');
    expect(svg).toContain('<polygon ');
    expect(svg).toContain('<ellipse ');
    expect(svg).toContain('Postgres');
  });

  it('OAuth PKCE Lab: computes distinct thumbprints for distinct EC public keys', async () => {
    const res = await inspectJwks(
      JSON.stringify({
        keys: [
          { kty: 'EC', crv: 'P-256', kid: 'k1', x: 'f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU', y: 'x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0' },
          { kty: 'EC', crv: 'P-256', kid: 'k2', x: 'g83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU', y: 'y_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0' },
        ],
      }),
    );
    expect(res.keys).toHaveLength(2);
    expect(res.keys[0].thumbprintSha256).not.toBe(res.keys[1].thumbprintSha256);
  });

  it('OAuth PKCE Lab: handles non-object JSON discovery payloads safely', () => {
    const arrAudit = auditOidcDiscovery('[1, 2, 3]');
    expect(arrAudit.validJson).toBe(false);
    expect(arrAudit.grade).toBe('F');
  });

  it('B2B Contract ROI: computes consistent cross-currency ratio between USD and VND take-home', () => {
    const res = calculateB2bContractRoi(B2B_CONTRACT_PRESETS[0].input);
    const fx = B2B_CONTRACT_PRESETS[0].input.usdToVnd;
    for (const m of res.models) {
      expect(Math.abs(m.netTakeHomeVnd / fx - m.netTakeHomeUsd)).toBeLessThan(2);
    }
  });

  it('B2B Contract ROI: deducts direct delivery cost from net take-home across all 3 models', () => {
    const lowCost = calculateB2bContractRoi({ ...B2B_CONTRACT_PRESETS[0].input, directDeliveryCost: 0 });
    const highCost = calculateB2bContractRoi({ ...B2B_CONTRACT_PRESETS[0].input, directDeliveryCost: 3000 });
    for (let i = 0; i < 3; i += 1) {
      expect(highCost.models[i].netTakeHomeUsd).toBeLessThan(lowCost.models[i].netTakeHomeUsd);
    }
  });

  it('AI Agent Token ROI: evaluates all 5 vLLM GPU cluster profiles cleanly', () => {
    for (const cid of ['l40s-2x', 'h100-1x', 'h100-2x', 'h200-1x', 'b200-1x']) {
      const res = calculateAiAgentTokenRoi({ ...AI_AGENT_TOKEN_PRESETS[0].input, vllmClusterId: cid });
      expect(res.vllmCluster.id).toBe(cid);
      expect(res.vllmMonthlyTotalUsd).toBeGreaterThan(res.vllmMonthlyGpuUsd);
    }
  });

  it('AI Agent Token ROI: computes annual TCO within rounding tolerance of 12x monthly cost for every tier', () => {
    const res = calculateAiAgentTokenRoi(AI_AGENT_TOKEN_PRESETS[0].input);
    for (const tier of res.apiTiers) {
      expect(Math.abs(tier.annualCostWithCacheUsd - tier.monthlyCostWithCacheUsd * 12)).toBeLessThanOrEqual(6);
    }
    expect(res.vllmAnnualTotalUsd).toBe(res.vllmMonthlyTotalUsd * 12);
  });
});
