import { describe, expect, it } from 'vitest';
import {
  OPENAPI_MOCK_PRESETS,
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
  ARCH_DIAGRAM_PRESETS,
  getDiagramThemePalette,
  parseArchitectureDsl,
  serializeDiagramToSvg,
} from '../v7/mermaidArchStudioEngine';
import {
  OIDC_LAB_PRESETS,
  auditOidcDiscovery,
  buildAuthorizationUrl,
  buildTokenExchangeCurl,
  bytesToBase64Url,
  deriveCodeChallengeS256,
  generatePkceBundle,
  inspectJwks,
  isValidPkceVerifier,
  simulatePkceAuthSequence,
  verifyPkceChallenge,
} from '../v7/jwtOauthPkceLabEngine';

describe('v7.0 #31 OpenAPI 3.0/3.1 Mock Studio Engine', () => {
  it('parses all 3 built-in YAML & JSON OpenAPI presets cleanly with high validation scores', () => {
    for (const preset of OPENAPI_MOCK_PRESETS) {
      const parsed = parseOpenApiSpec(preset.spec);
      expect(parsed.valid, preset.id).toBe(true);
      expect(parsed.format).toBe(preset.format);
      expect(parsed.endpoints.length).toBeGreaterThanOrEqual(2);
      expect(parsed.validationScore).toBeGreaterThanOrEqual(90);
    }
  });

  it('parses YAML comments, nested lists, booleans, numbers and quoted strings accurately', () => {
    const obj = parseSimpleYaml(`
# Root comment
openapi: 3.1.0
enabled: true
disabled: false
retries: 3
tags:
  - name: Orders # inline comment
    public: true
  - name: Billing
    public: false
`) as Record<string, unknown>;
    expect(obj.openapi).toBe('3.1.0');
    expect(obj.enabled).toBe(true);
    expect(obj.disabled).toBe(false);
    expect(obj.retries).toBe(3);
    expect(Array.isArray(obj.tags)).toBe(true);
    expect((obj.tags as Array<{ name: string }>)[0].name).toBe('Orders');
  });

  it('flags missing OpenAPI version, broken $ref pointers, HTTP server URL and empty paths', () => {
    const bad = parseOpenApiSpec(
      JSON.stringify({
        openapi: '2.0',
        servers: [{ url: 'http://insecure.local' }],
        paths: {
          '/broken': {
            get: {
              operationId: 'dupOp',
              responses: {
                '200': {
                  description: 'Broken ref',
                  content: {
                    'application/json': {
                      schema: { $ref: '#/components/schemas/MissingType' },
                    },
                  },
                },
              },
            },
            post: {
              operationId: 'dupOp',
              responses: {},
            },
          },
        },
      }),
    );
    expect(bad.valid).toBe(true);
    expect(bad.validationScore).toBeLessThan(60);
    expect(bad.findings.some((f) => f.id === 'OAS-VERSION' && f.severity === 'ERROR')).toBe(true);
    expect(bad.findings.some((f) => f.id === 'OAS-REF' && f.severity === 'ERROR')).toBe(true);
    expect(bad.findings.some((f) => f.id === 'OAS-HTTPS' && f.severity === 'WARN')).toBe(true);
    expect(bad.findings.some((f) => f.id.startsWith('OAS-DUP-'))).toBe(true);
  });

  it('handles empty spec and malformed JSON gracefully without throwing', () => {
    expect(parseOpenApiSpec('').valid).toBe(false);
    const badJson = parseOpenApiSpec('{not valid json');
    expect(badJson.valid).toBe(false);
    expect(badJson.parseError).toBeTruthy();
  });

  it('generates identical deterministic mock JSON for the same seed and changes output for a new seed', () => {
    const parsed = parseOpenApiSpec(OPENAPI_MOCK_PRESETS[0].spec);
    const getOrders = parsed.endpoints.find((e) => e.operationId === 'listOrders')!;
    const schema = getOrders.responses[0].schema;

    const runA = generateDeterministicMock(schema, parsed.document, 2026);
    const runB = generateDeterministicMock(schema, parsed.document, 2026);
    const runC = generateDeterministicMock(schema, parsed.document, 9001);

    expect(runA).toEqual(runB);
    expect(runA).not.toEqual(runC);
    const typed = runA as { total: number; items: Array<{ id: string; customerEmail: string }> };
    expect(typed.total).toBeGreaterThanOrEqual(120);
    expect(typed.items).toHaveLength(2);
    expect(typed.items[0].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(typed.items[0].customerEmail).toContain('@');
  });

  it('guards against circular $ref chains and supports allOf/oneOf schemas', () => {
    const doc: Record<string, unknown> = {
      components: {
        schemas: {
          Node: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              child: { $ref: '#/components/schemas/Node' },
            },
          },
          Combined: {
            allOf: [
              { type: 'object', properties: { a: { type: 'integer', minimum: 5, maximum: 5 } } },
              { type: 'object', properties: { b: { type: 'boolean', example: true } } },
            ],
          },
        },
      },
    };
    const cyclic = generateDeterministicMock({ $ref: '#/components/schemas/Node' }, doc, 10) as {
      child: { $circularRef?: string };
    };
    expect(cyclic.child.$circularRef).toBe('#/components/schemas/Node');

    const combined = generateDeterministicMock({ $ref: '#/components/schemas/Combined' }, doc, 10) as {
      a: number;
      b: boolean;
    };
    expect(combined.a).toBe(5);
    expect(combined.b).toBe(true);
  });

  it('builds copy-ready curl, fetch, C# HttpClient, and Python httpx snippets with auth and JSON body', () => {
    const parsed = parseOpenApiSpec(OPENAPI_MOCK_PRESETS[0].spec);
    const createOrder = parsed.endpoints.find((e) => e.operationId === 'createOrder')!;
    const reqMock = generateDeterministicMock(createOrder.requestBodySchema, parsed.document, 42);
    const snippets = buildEndpointCodeSnippets(createOrder, parsed.serverUrl, reqMock);

    expect(snippets.curl).toContain('curl -X POST');
    expect(snippets.curl).toContain('Authorization: Bearer');
    expect(snippets.fetchTs).toContain('await fetch(');
    expect(snippets.fetchTs).toContain('JSON.stringify(');
    expect(snippets.csharpHttpClient).toContain('new HttpClient()');
    expect(snippets.csharpHttpClient).toContain('HttpMethod.Post');
    expect(snippets.pythonHttpx).toContain('httpx.AsyncClient');
    expect(snippets.pythonHttpx).toContain('client.post(');
  });

  it('substitutes path and query parameters accurately in generated code snippets', () => {
    const parsed = parseOpenApiSpec(OPENAPI_MOCK_PRESETS[1].spec);
    const invoke = parsed.endpoints.find((e) => e.operationId === 'invokeRagAgent')!;
    const snippets = buildEndpointCodeSnippets(invoke, parsed.serverUrl, { prompt: 'hi', topK: 5 });
    expect(snippets.curl).toContain('/agents/finops-advisor-v2/invoke');
    expect(snippets.curl).toContain('X-Tenant-Id: tenant_acme_01');
  });
});

describe('v7.0 #32 Kubernetes HPA / VPA & OOMKill Simulator Engine', () => {
  it('simulates all 4 presets across a full 60-minute horizon', () => {
    expect(K8S_NODE_PROFILES.length).toBeGreaterThanOrEqual(6);
    for (const preset of K8S_SIM_PRESETS) {
      const res = simulateK8sHpaCost(preset.input);
      expect(res.ticks, preset.id).toHaveLength(60);
      expect(res.monthlyEstimatedCostUsd).toBeGreaterThan(res.controlPlaneMonthlyUsd);
      expect(res.peakNodes).toBeGreaterThanOrEqual(res.baselineNodes);
      expect(res.hpaYaml).toContain('autoscaling/v2');
      expect(res.vpaYaml).toContain('VerticalPodAutoscaler');
    }
  });

  it('detects OOMKill cascades under memory leak and recommends safe VPA memory limits', () => {
    const leaky = K8S_SIM_PRESETS.find((p) => p.id === 'oomkill-memory-leak')!;
    const res = simulateK8sHpaCost(leaky.input);
    expect(res.totalOomKills).toBeGreaterThan(0);
    expect(['D', 'F']).toContain(res.stabilityGrade);
    expect(res.vpa.recommendedMemLimitMiB).toBeGreaterThan(leaky.input.memLimitMiB);
    expect(res.vpa.eliminatesOomKills).toBe(true);
  });

  it('reduces hourly and monthly infrastructure cost when switching from On-Demand to Spot', () => {
    const base = { ...K8S_SIM_PRESETS[0].input, pricingTier: 'on-demand' as const };
    const spot = { ...K8S_SIM_PRESETS[0].input, pricingTier: 'spot' as const };
    const resBase = simulateK8sHpaCost(base);
    const resSpot = simulateK8sHpaCost(spot);
    expect(resSpot.monthlyEstimatedCostUsd).toBeLessThan(resBase.monthlyEstimatedCostUsd * 0.6);
  });

  it('models cold-start lag by queuing pending replicas before they become ready', () => {
    const fast = simulateK8sHpaCost({ ...K8S_SIM_PRESETS[0].input, podColdStartSec: 0 });
    const slow = simulateK8sHpaCost({ ...K8S_SIM_PRESETS[0].input, podColdStartSec: 180 });
    expect(slow.coldStartDegradedMinutes).toBeGreaterThan(fast.coldStartDegradedMinutes);
  });

  it('detects CPU throttling when pod CPU demand exceeds tight cpuLimitMillicores', () => {
    const tight = simulateK8sHpaCost({
      ...K8S_SIM_PRESETS[0].input,
      cpuRequestMillicores: 300,
      cpuLimitMillicores: 350,
      maxReplicas: 4,
    });
    expect(tight.throttledMinutes).toBeGreaterThan(10);
    expect(tight.vpa.recommendedCpuLimitMillicores).toBeGreaterThan(350);
  });

  it('applies kubelet/system node allocatable deductions accurately for bin-packing', () => {
    const res = simulateK8sHpaCost(K8S_SIM_PRESETS[0].input);
    expect(res.allocatableCpuPerNodeMillicores).toBe(Math.round(res.nodeProfile.vcpu * 1000 * 0.9));
    expect(res.allocatableMemPerNodeMiB).toBe(Math.round(res.nodeProfile.ramGib * 1024 * 0.88));
    expect(res.maxPodsPerNode).toBeGreaterThanOrEqual(1);
  });

  it('achieves Grade A/B stability after applying VPA right-sizing on steady burst workload', () => {
    const initial = simulateK8sHpaCost(K8S_SIM_PRESETS[0].input);
    const tuned = simulateK8sHpaCost({
      ...K8S_SIM_PRESETS[0].input,
      cpuRequestMillicores: initial.vpa.recommendedCpuRequestMillicores,
      cpuLimitMillicores: initial.vpa.recommendedCpuLimitMillicores,
      memRequestMiB: initial.vpa.recommendedMemRequestMiB,
      memLimitMiB: initial.vpa.recommendedMemLimitMiB,
      minReplicas: initial.vpa.recommendedMinReplicas,
      maxReplicas: initial.vpa.recommendedMaxReplicas,
      podColdStartSec: 15,
    });
    expect(tuned.totalOomKills).toBe(0);
    expect(['A', 'B']).toContain(tuned.stabilityGrade);
  });
});

describe('v7.0 #33 Zero-Server Interactive Architecture Diagrammer Engine', () => {
  it('parses all 5 built-in presets (Flowchart LR, Flowchart TD, Sequence, C4, ERD) with 0 warnings', () => {
    for (const preset of ARCH_DIAGRAM_PRESETS) {
      const layout = parseArchitectureDsl(preset.dsl);
      expect(layout.kind, preset.id).toBe(preset.kind);
      expect(layout.nodes.length).toBeGreaterThanOrEqual(4);
      expect(layout.edges.length).toBeGreaterThanOrEqual(3);
      expect(layout.warnings).toEqual([]);
    }
  });

  it('extracts subgraph bounding boxes in flowchart LR and TD modes', () => {
    const lr = parseArchitectureDsl(ARCH_DIAGRAM_PRESETS[0].dsl);
    expect(lr.direction).toBe('LR');
    expect(lr.groups).toHaveLength(1);
    expect(lr.groups[0].label).toContain('Data');

    const td = parseArchitectureDsl(ARCH_DIAGRAM_PRESETS[1].dsl);
    expect(td.direction).toBe('TD');
    expect(td.groups).toHaveLength(1);
    expect(td.nodes.some((n) => n.shape === 'diamond')).toBe(true);
  });

  it('parses sequence diagram lifelines, numbered messages, dashed replies, and Note over blocks', () => {
    const seq = parseArchitectureDsl(ARCH_DIAGRAM_PRESETS[2].dsl);
    expect(seq.kind).toBe('sequence');
    expect(seq.lifelines).toHaveLength(4);
    expect(seq.notes).toHaveLength(2);
    expect(seq.edges[0].stepNumber).toBe(1);
    expect(seq.edges.some((e) => e.style === 'dashed')).toBe(true);
  });

  it('parses C4 Container persons, containers, databases, external systems, and relationships', () => {
    const c4 = parseArchitectureDsl(ARCH_DIAGRAM_PRESETS[3].dsl);
    expect(c4.kind).toBe('c4');
    expect(c4.nodes).toHaveLength(6);
    expect(c4.nodes.find((n) => n.id === 'db')?.shape).toBe('db');
    expect(c4.edges).toHaveLength(5);
  });

  it('parses ERD entities with PK/FK attributes and cardinality relationships', () => {
    const erd = parseArchitectureDsl(ARCH_DIAGRAM_PRESETS[4].dsl);
    expect(erd.kind).toBe('erd');
    expect(erd.nodes).toHaveLength(4);
    const ledger = erd.nodes.find((n) => n.id === 'LEDGER_ENTRIES')!;
    expect(ledger.fields?.length).toBe(4);
    expect(ledger.fields?.some((f) => f.keyType === 'PK')).toBe(true);
    expect(erd.edges.some((e) => e.label?.includes('1:N'))).toBe(true);
  });

  it('serializes standalone valid SVG XML for both Dark and Light themes and escapes XML entities', () => {
    const layout = parseArchitectureDsl(`flowchart LR\n  A[Auth & <OIDC>] -->|TLS "1.3"| B[(SQL > DB)]`);
    const darkSvg = serializeDiagramToSvg(layout, 'dark');
    const lightSvg = serializeDiagramToSvg(layout, 'light');

    expect(darkSvg.startsWith('<?xml version="1.0"')).toBe(true);
    expect(darkSvg).toContain(getDiagramThemePalette('dark').bg);
    expect(lightSvg).toContain(getDiagramThemePalette('light').bg);
    expect(darkSvg).toContain('Auth &amp; &lt;OIDC&gt;');
    expect(darkSvg).toContain('SQL &gt; DB');
    expect(darkSvg.endsWith('</svg>')).toBe(true);
  });

  it('handles empty DSL gracefully without crashing', () => {
    const empty = parseArchitectureDsl('   ');
    expect(empty.nodes).toEqual([]);
    expect(empty.warnings.length).toBe(1);
  });
});

describe('v7.0 #34 OAuth 2.1 / OIDC PKCE & JWKS Security Lab Engine', () => {
  it('matches RFC 7636 Appendix B official SHA-256 S256 test vector exactly', async () => {
    const rfcVerifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const expectedChallenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
    expect(isValidPkceVerifier(rfcVerifier)).toBe(true);
    const derived = await deriveCodeChallengeS256(rfcVerifier);
    expect(derived).toBe(expectedChallenge);

    const verifyOk = await verifyPkceChallenge(rfcVerifier, expectedChallenge);
    expect(verifyOk.valid).toBe(true);
    expect(verifyOk.verifierCompliant).toBe(true);
  });

  it('generates high-entropy WebCrypto PKCE S256 bundles and rejects tampered verifiers', async () => {
    const bundle = await generatePkceBundle(48);
    expect(bundle.method).toBe('S256');
    expect(bundle.entropyBits).toBe(384);
    expect(isValidPkceVerifier(bundle.codeVerifier)).toBe(true);
    expect(bundle.codeChallenge).not.toContain('=');

    const ok = await verifyPkceChallenge(bundle.codeVerifier, bundle.codeChallenge);
    expect(ok.valid).toBe(true);

    const lastChar = bundle.codeVerifier.slice(-1);
    const tamperedChar = lastChar === 'X' ? 'Y' : 'X';
    const bad = await verifyPkceChallenge(`${bundle.codeVerifier.slice(0, -1)}${tamperedChar}`, bundle.codeChallenge);
    expect(bad.valid).toBe(false);

    const short = await verifyPkceChallenge('too-short', bundle.codeChallenge);
    expect(short.valid).toBe(false);
    expect(short.verifierCompliant).toBe(false);
  });

  it('builds standards-compliant OAuth 2.1 /authorize URL and POST /token curl command', () => {
    const cfg = {
      authorizationEndpoint: 'https://auth.example.com/authorize',
      tokenEndpoint: 'https://auth.example.com/token',
      clientId: 'spa-01',
      redirectUri: 'https://app.example.com/cb',
      scope: 'openid profile',
      state: 'st123',
      nonce: 'nc456',
      codeChallenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      codeVerifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
    };
    const url = buildAuthorizationUrl(cfg);
    expect(url).toContain('response_type=code');
    expect(url).toContain('code_challenge_method=S256');
    expect(url).toContain('state=st123');
    expect(url).not.toContain(cfg.codeVerifier);

    const curl = buildTokenExchangeCurl(cfg);
    expect(curl).toContain('grant_type=authorization_code');
    expect(curl).toContain(`code_verifier=${cfg.codeVerifier}`);
  });

  it('traces clean Authorization Code + PKCE success and blocks all 4 simulated attacks', () => {
    const clean = simulatePkceAuthSequence({
      attackWrongVerifier: false,
      attackStateMismatch: false,
      attackNonceReplay: false,
      attackOpenRedirect: false,
    });
    expect(clean.overallOutcome).toBe('AUTHORIZED');
    expect(clean.steps).toHaveLength(5);

    const wrongVerifier = simulatePkceAuthSequence({
      attackWrongVerifier: true,
      attackStateMismatch: false,
      attackNonceReplay: false,
      attackOpenRedirect: false,
    });
    expect(wrongVerifier.overallOutcome).toBe('BLOCKED_BY_SECURITY_GUARD');
    expect(wrongVerifier.steps.at(-1)?.rfcErrorCode).toBe('invalid_grant');

    const csrf = simulatePkceAuthSequence({
      attackWrongVerifier: false,
      attackStateMismatch: true,
      attackNonceReplay: false,
      attackOpenRedirect: false,
    });
    expect(csrf.overallOutcome).toBe('BLOCKED_BY_SECURITY_GUARD');

    const openRedirect = simulatePkceAuthSequence({
      attackWrongVerifier: false,
      attackStateMismatch: false,
      attackNonceReplay: false,
      attackOpenRedirect: true,
    });
    expect(openRedirect.steps.at(-1)?.rfcErrorCode).toBe('invalid_request');

    const nonceReplay = simulatePkceAuthSequence({
      attackWrongVerifier: false,
      attackStateMismatch: false,
      attackNonceReplay: true,
      attackOpenRedirect: false,
    });
    expect(nonceReplay.overallOutcome).toBe('BLOCKED_BY_SECURITY_GUARD');
  });

  it('audits hardened vs insecure OIDC Discovery documents accurately', () => {
    const hardened = auditOidcDiscovery(OIDC_LAB_PRESETS[0].discoveryJson);
    expect(hardened.validJson).toBe(true);
    expect(hardened.supportsS256).toBe(true);
    expect(hardened.allowsImplicit).toBe(false);
    expect(hardened.score).toBe(100);
    expect(hardened.grade).toBe('A+');

    const legacy = auditOidcDiscovery(OIDC_LAB_PRESETS[1].discoveryJson);
    expect(legacy.validJson).toBe(true);
    expect(legacy.supportsS256).toBe(false);
    expect(legacy.allowsImplicit).toBe(true);
    expect(legacy.score).toBeLessThan(30);
    expect(legacy.grade).toBe('F');
    expect(legacy.findings.some((f) => f.id === 'OIDC-ALG-NONE')).toBe(true);

    expect(auditOidcDiscovery('not-json').validJson).toBe(false);
  });

  it('inspects JWKS keys, computes deterministic RFC 7638 SHA-256 thumbprints, and detects leaked private keys', async () => {
    const clean = await inspectJwks(OIDC_LAB_PRESETS[0].jwksJson);
    expect(clean.validJson).toBe(true);
    expect(clean.keys).toHaveLength(2);
    expect(clean.hasPrivateKeyLeak).toBe(false);
    expect(clean.keys[0].thumbprintSha256.length).toBe(43);

    const leaky = await inspectJwks(OIDC_LAB_PRESETS[1].jwksJson);
    expect(leaky.validJson).toBe(true);
    expect(leaky.hasPrivateKeyLeak).toBe(true);
    expect(leaky.keys[0].leaksPrivateKey).toBe(true);

    expect(bytesToBase64Url(new Uint8Array([251, 255, 191]))).not.toMatch(/[+/=]/);
  });
});
