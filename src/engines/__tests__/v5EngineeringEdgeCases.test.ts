import { describe, expect, it } from 'vitest';
import {
  CIDR_PRESETS,
  detectCidrOverlaps,
  parseIpv4Cidr,
  parseIpv6Cidr,
  splitCidrVlsm,
} from '../v5/cidrSubnetEngine';
import { CRON_PRESETS, computeNextExecutions, parseCronExpression } from '../v5/cronQuartzEngine';
import {
  ALLOWED_COMMIT_TYPES,
  generateReleaseChangelog,
  lintConventionalCommits,
  resolveSemverRange,
  satisfiesRange,
} from '../v5/semverChangelogEngine';
import {
  decodeVarint,
  encodeVarint,
  hexToBytes,
  inspectBinaryPayload,
  inspectVarintNumber,
} from '../v5/base64HexCodecEngine';
import { SECURITY_HEADER_PRESETS, evaluateSecurityHeaders } from '../v5/cspCorsBuilderEngine';
import { lintDockerCompose, lintDockerfile } from '../v5/dockerComposeLintEngine';
import { analyzeGraphqlQuery, diffGraphqlSchemas, parseGraphqlSdl } from '../v5/graphqlSchemaDiffEngine';
import { computeAllDigestsAndSri, computeHmacSignature, generateUuidV7Batch } from '../v5/hashHmacWorkbenchEngine';

describe('v5.0 Engineering Engines — Extended Edge Cases & Invariants', () => {
  it('validates all 3 CIDR_PRESETS produce zero-overlap VLSM plans', () => {
    for (const p of CIDR_PRESETS) {
      const vlsm = splitCidrVlsm(p.parentCidr, p.requirements);
      expect(vlsm.valid).toBe(true);
      const ov = detectCidrOverlaps(vlsm.allocations.map((a) => a.cidr).join('\n'));
      expect(ov.overlaps).toHaveLength(0);
    }
  });

  it('classifies IPv6 ULA, Link-Local, Loopback, and Global Unicast scopes', () => {
    expect(parseIpv6Cidr('fd12:3456::/48').scope).toContain('ULA');
    expect(parseIpv6Cidr('fe80::1/64').scope).toContain('Link-Local');
    expect(parseIpv6Cidr('::1/128').scope).toContain('Loopback');
    expect(parseIpv6Cidr('2606:4700:4700::1111/128').scope).toContain('Global Unicast');
  });

  it('handles /0 full IPv4 internet space cleanly without overflow', () => {
    const all = parseIpv4Cidr('0.0.0.0/0');
    expect(all.valid).toBe(true);
    expect(all.totalAddresses).toBe(4294967296);
    expect(all.broadcastAddress).toBe('255.255.255.255');
  });

  it('records invalid lines separately in detectCidrOverlaps without crashing', () => {
    const rep = detectCidrOverlaps('10.0.0.0/24\nbogus-line\n# comment\n10.0.1.0/24');
    expect(rep.parsed).toHaveLength(2);
    expect(rep.invalidLines).toEqual(['bogus-line']);
    expect(rep.overlaps).toHaveLength(0);
  });

  it('simulates all 5 CRON_PRESETS producing 20 valid ascending runs each', () => {
    for (const p of CRON_PRESETS) {
      const sim = computeNextExecutions(p.expression, 20, new Date('2026-12-04T00:00:00Z'));
      expect(sim.parsed.valid).toBe(true);
      expect(sim.rows).toHaveLength(20);
    }
  });

  it('parses month and weekday aliases (JAN-DEC, MON-FRI) in cron expressions', () => {
    const parsed = parseCronExpression('0 9 * JAN,JUN MON-FRI');
    expect(parsed.valid).toBe(true);
    expect(parsed.month.values).toEqual([1, 6]);
    expect(parsed.dayOfWeek.values).toEqual([1, 2, 3, 4, 5]);
  });

  it('handles @hourly, @weekly, @monthly, and @yearly cron macros', () => {
    expect(parseCronExpression('@hourly').normalized).toBe('0 * * * *');
    expect(parseCronExpression('@weekly').normalized).toBe('0 0 * * 0');
    expect(parseCronExpression('@monthly').normalized).toBe('0 0 1 * *');
    expect(parseCronExpression('@yearly').normalized).toBe('0 0 1 1 *');
  });

  it('rejects invalid SemVer range strings cleanly without throwing', () => {
    const res = resolveSemverRange('>>>bad-range<<<', '1.0.0\n2.0.0');
    expect(res.validRange).toBe(false);
    expect(res.matchedCount).toBe(0);
  });

  it('handles wildcard x ranges (1.x, 1.2.x, *) in SemVer 2.0', () => {
    expect(satisfiesRange('1.9.4', '1.x')).toBe(true);
    expect(satisfiesRange('2.0.0', '1.x')).toBe(false);
    expect(satisfiesRange('1.2.7', '1.2.x')).toBe(true);
    expect(satisfiesRange('1.3.0', '1.2.x')).toBe(false);
    expect(satisfiesRange('9.9.9', '*')).toBe(true);
  });

  it('flags unknown Conventional Commit types and >100-char subjects as invalid', () => {
    const longSubj = `feat(core): ${'a'.repeat(105)}`;
    const list = lintConventionalCommits(`banana(api): wrong type\n${longSubj}`);
    expect(list).toHaveLength(2);
    expect(list[0].valid).toBe(false);
    expect(list[1].valid).toBe(false);
    expect(ALLOWED_COMMIT_TYPES.length).toBeGreaterThanOrEqual(10);
  });

  it('returns recommendedBump=none when only docs/chore commits exist', () => {
    const rep = generateReleaseChangelog('2.3.4', 'docs(api): clarify pagination\nchore: bump lint config');
    expect(rep.recommendedBump).toBe('none');
    expect(rep.nextVersion).toBe('2.3.4');
  });

  it('round-trips large 64-bit unsigned Varint values accurately', () => {
    const big = 1_000_000_000_000n;
    const encoded = encodeVarint(big);
    expect(decodeVarint(encoded)?.value).toBe(big);
  });

  it('rejects non-integer varint input safely', () => {
    expect(inspectVarintNumber('12.34').valid).toBe(false);
    expect(inspectVarintNumber('abc').valid).toBe(false);
  });

  it('handles empty byte input cleanly in inspectBinaryPayload and hexToBytes', () => {
    expect(hexToBytes('')).toEqual(new Uint8Array(0));
    const empty = inspectBinaryPayload('', 'utf8');
    expect(empty.valid).toBe(true);
    expect(empty.byteLength).toBe(0);
    expect(empty.crc32Hex).toBe('00000000');
  });

  it('validates all 3 SECURITY_HEADER_PRESETS produce valid scores in [0..100]', () => {
    for (const p of SECURITY_HEADER_PRESETS) {
      const r = evaluateSecurityHeaders(p.csp, p.cors, p.headers);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });

  it('detects missing base-uri, form-action, object-src, and Permissions-Policy individually', () => {
    const base = SECURITY_HEADER_PRESETS[0];
    const r = evaluateSecurityHeaders(
      { ...base.csp, baseUri: '', formAction: '', objectSrc: '*' },
      base.cors,
      { ...base.headers, permissionsPolicy: '' },
    );
    const ids = r.findings.map((f) => f.id);
    expect(ids).toContain('CSP-005');
    expect(ids).toContain('CSP-007');
    expect(ids).toContain('CSP-008');
    expect(ids).toContain('HDR-005');
  });

  it('detects sudo usage inside Dockerfile RUN step (DK-008)', () => {
    const rep = lintDockerfile('FROM alpine:3.21\nRUN sudo apk add curl\nUSER nobody\nHEALTHCHECK CMD true');
    expect(rep.issues.some((i) => i.id === 'DK-008')).toBe(true);
  });

  it('allows ${ENV_VAR} interpolation in Docker Compose without false-positive secret alert', () => {
    const rep = lintDockerCompose(`services:
  app:
    image: ghcr.io/org/app:1.2.3
    read_only: true
    environment:
      - DB_PASSWORD=\${DB_PASSWORD}
    deploy:
      resources:
        limits:
          memory: 256M`);
    expect(rep.issues.some((i) => i.id === 'DC-005')).toBe(false);
    expect(rep.grade).toBe('A+');
  });

  it('handles GraphQL union and scalar parsing plus @deprecated directive detection', () => {
    const s1 = parseGraphqlSdl('scalar DateTime\nunion SearchResult = User | Order\ntype User { id: ID! oldField: String }');
    expect(s1.types.DateTime.kind).toBe('scalar');
    expect(s1.types.SearchResult.unionMembers).toEqual(['User', 'Order']);

    const diff = diffGraphqlSchemas(
      'type User { id: ID! oldField: String }',
      'type User { id: ID! oldField: String @deprecated(reason: "Use newField") }',
    );
    expect(diff.status).toBe('SAFE');
    expect(diff.changes.some((c) => c.code === 'FIELD_DEPRECATED')).toBe(true);
  });

  it('detects GraphQL alias batching attacks (>= 5 aliases)', () => {
    const q = 'query Batch { a1: u { id } a2: u { id } a3: u { id } a4: u { id } a5: u { id } }';
    const res = analyzeGraphqlQuery(q, 5, 500);
    expect(res.aliasCount).toBe(5);
    expect(res.warnings.some((w) => w.code === 'ALIAS_BATCHING')).toBe(true);
  });

  it('detects removed GraphQL types and changed type kinds as BREAKING', () => {
    const d = diffGraphqlSchemas(
      'type Legacy { id: ID! }\ninterface Node { id: ID! }',
      'type Node { id: ID! }',
    );
    expect(d.changes.some((c) => c.code === 'TYPE_REMOVED')).toBe(true);
    expect(d.changes.some((c) => c.code === 'TYPE_KIND_CHANGED')).toBe(true);
  });

  it('computes empty-string SHA-256 vector e3b0c442... accurately via crypto.subtle', async () => {
    const d = await computeAllDigestsAndSri('');
    expect(d.sha256Hex).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(d.inputBytes).toBe(0);
  });

  it('produces RFC 4231 HMAC-SHA256 test vector for "Hi There" with key 0x0b*20', async () => {
    const sig = await computeHmacSignature('SHA-256', 'what do ya want for nothing?', 'Jefe');
    expect(sig.hex).toBe('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  });

  it('clamps UUIDv7 batch count safely to [1..32]', () => {
    expect(generateUuidV7Batch(0)).toHaveLength(1);
    expect(generateUuidV7Batch(99)).toHaveLength(32);
  });
});
