import { describe, expect, it } from 'vitest';
import {
  CIDR_PRESETS,
  bigIntToCompressedIpv6,
  bigIntToExpandedIpv6,
  classifyIpv4Scope,
  detectCidrOverlaps,
  expandIpv6ToBigInt,
  ipToUint32,
  parseIpv4Cidr,
  parseIpv6Cidr,
  prefixToMaskUint32,
  requiredPrefixForHosts,
  splitCidrVlsm,
  uint32ToBinaryDotted,
  uint32ToIp,
} from '../v5/cidrSubnetEngine';
import {
  CRON_PRESETS,
  computeNextExecutions,
  generateK8sCronJobYaml,
  parseCronExpression,
} from '../v5/cronQuartzEngine';
import {
  SAMPLE_CONVENTIONAL_COMMITS,
  SEMVER_PRESET_VERSIONS,
  bumpSemver,
  compareSemver,
  generateReleaseChangelog,
  lintConventionalCommits,
  parseSemver,
  resolveSemverRange,
  satisfiesRange,
} from '../v5/semverChangelogEngine';
import {
  base64ToBytes,
  bytesToBase64,
  bytesToBase64Url,
  bytesToHex,
  computeCrc32,
  computeCrc32c,
  decodeProtobufWirePreview,
  decodeVarint,
  encodeVarint,
  formatHexDump,
  hexToBytes,
  inspectBinaryPayload,
  inspectVarintNumber,
  zigzagDecode,
  zigzagEncode,
} from '../v5/base64HexCodecEngine';

describe('Engine 16: CIDR Subnet Planner, VLSM Splitter & Overlap Detector', () => {
  it('converts IPv4 dotted strings to uint32 and back losslessly', () => {
    expect(ipToUint32('10.20.30.40')).toBe(169090600);
    expect(uint32ToIp(169090600)).toBe('10.20.30.40');
    expect(ipToUint32('255.255.255.255')).toBe(0xffffffff);
    expect(ipToUint32('0.0.0.0')).toBe(0);
    expect(ipToUint32('10.0.0.256')).toBeNull();
    expect(ipToUint32('010.0.0.1')).toBeNull();
  });

  it('computes binary dotted representation and netmask bitmasks accurately', () => {
    expect(uint32ToBinaryDotted(ipToUint32('192.168.1.1')!)).toBe('11000000.10101000.00000001.00000001');
    expect(uint32ToIp(prefixToMaskUint32(24))).toBe('255.255.255.0');
    expect(uint32ToIp(prefixToMaskUint32(20))).toBe('255.255.240.0');
    expect(uint32ToIp(prefixToMaskUint32(0))).toBe('0.0.0.0');
  });

  it('parses standard /24 IPv4 CIDR with exact network, broadcast, usable range & wildcard', () => {
    const info = parseIpv4Cidr('10.20.30.45/24');
    expect(info.valid).toBe(true);
    expect(info.normalized).toBe('10.20.30.0/24');
    expect(info.networkAddress).toBe('10.20.30.0');
    expect(info.broadcastAddress).toBe('10.20.30.255');
    expect(info.firstUsable).toBe('10.20.30.1');
    expect(info.lastUsable).toBe('10.20.30.254');
    expect(info.totalAddresses).toBe(256);
    expect(info.usableHosts).toBe(254);
    expect(info.wildcardMask).toBe('0.0.0.255');
  });

  it('handles RFC 3021 /31 point-to-point and /32 single-host edge cases cleanly', () => {
    const p2p = parseIpv4Cidr('198.51.100.10/31');
    expect(p2p.usableHosts).toBe(2);
    expect(p2p.firstUsable).toBe('198.51.100.10');
    expect(p2p.lastUsable).toBe('198.51.100.11');

    const host = parseIpv4Cidr('203.0.113.7/32');
    expect(host.usableHosts).toBe(1);
    expect(host.firstUsable).toBe('203.0.113.7');
    expect(host.lastUsable).toBe('203.0.113.7');
  });

  it('classifies RFC 1918 Private, CGNAT, Loopback, Link-Local and Public scopes', () => {
    expect(classifyIpv4Scope(ipToUint32('10.0.0.1')!).scope).toContain('RFC 1918');
    expect(classifyIpv4Scope(ipToUint32('172.24.0.1')!).scope).toContain('RFC 1918');
    expect(classifyIpv4Scope(ipToUint32('100.64.10.1')!).scope).toContain('CGNAT');
    expect(classifyIpv4Scope(ipToUint32('127.0.0.1')!).scope).toContain('Loopback');
    expect(classifyIpv4Scope(ipToUint32('169.254.169.254')!).scope).toContain('Link-Local');
    expect(classifyIpv4Scope(ipToUint32('8.8.8.8')!).scope).toBe('Public Routable');
  });

  it('splits parent CIDR using VLSM largest-first without overlaps and decomposes free blocks', () => {
    const res = splitCidrVlsm('10.0.0.0/22', [
      { id: 'a', name: 'App', hostsNeeded: 250 },
      { id: 'b', name: 'DB', hostsNeeded: 100 },
      { id: 'c', name: 'Bastion', hostsNeeded: 12 },
    ]);
    expect(res.valid).toBe(true);
    expect(res.allocations).toHaveLength(3);
    expect(res.allocations[0].cidr).toBe('10.0.0.0/24');
    expect(res.allocations[1].cidr).toBe('10.0.1.0/25');
    expect(res.allocations[2].cidr).toBe('10.0.1.128/28');
    expect(res.totalAllocated + res.totalFree).toBe(1024);
    expect(res.freeBlocks.length).toBeGreaterThan(0);
    // Ensure allocated CIDRs never overlap
    const check = detectCidrOverlaps(res.allocations.map((a) => a.cidr).join('\n'));
    expect(check.overlaps).toHaveLength(0);
  });

  it('reports overflow cleanly when VLSM demand exceeds parent capacity', () => {
    const res = splitCidrVlsm('192.168.1.0/26', [
      { id: 'big', name: 'HugeCluster', hostsNeeded: 200 },
    ]);
    expect(res.valid).toBe(false);
    expect(res.overflowedNames).toContain('HugeCluster');
    expect(requiredPrefixForHosts(254)).toBe(24);
    expect(requiredPrefixForHosts(2)).toBe(31);
  });

  it('detects exact duplicates, containment, and disjoint CIDR sets accurately', () => {
    const report = detectCidrOverlaps('10.0.0.0/16\n10.0.10.0/24\n10.0.10.0/24\n192.168.1.0/24');
    expect(report.parsed).toHaveLength(4);
    expect(report.overlaps.some((o) => o.relation === 'A_CONTAINS_B')).toBe(true);
    expect(report.overlaps.some((o) => o.relation === 'EXACT_DUPLICATE')).toBe(true);
    expect(report.totalUniqueSpace).toBe(65536 + 256);
  });

  it('parses and expands/compresses 128-bit IPv6 CIDRs with BigInt precision', () => {
    const raw = expandIpv6ToBigInt('2001:db8::1');
    expect(raw).not.toBeNull();
    expect(bigIntToExpandedIpv6(raw!)).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(bigIntToCompressedIpv6(raw!)).toBe('2001:db8::1');

    const v6 = parseIpv6Cidr('2001:db8:cafe:100::/56');
    expect(v6.valid).toBe(true);
    expect(v6.hostBits).toBe(72);
    expect(v6.scope).toContain('Documentation');
    expect(v6.compressed).toBe('2001:db8:cafe:100::/56');
    expect(CIDR_PRESETS).toHaveLength(3);
  });

  it('rejects malformed IPv4 and IPv6 CIDR inputs safely', () => {
    expect(parseIpv4Cidr('not-an-ip/24').valid).toBe(false);
    expect(parseIpv4Cidr('10.0.0.1/33').valid).toBe(false);
    expect(parseIpv6Cidr('2001:::db8/64').valid).toBe(false);
    expect(parseIpv6Cidr('2001:db8::/129').valid).toBe(false);
  });
});

describe('Engine 17: Cron / K8s CronJob Translator & Next-20 Simulator', () => {
  it('parses standard 5-field UNIX/K8s expressions and macros', () => {
    const res = parseCronExpression('*/15 9-17 * * 1-5');
    expect(res.valid).toBe(true);
    expect(res.dialect).toBe('unix-5');
    expect(res.minute.values).toEqual([0, 15, 30, 45]);
    expect(res.hour.values).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(res.dayOfWeek.values).toEqual([1, 2, 3, 4, 5]);
    expect(res.humanEn).toContain('Every 15 minutes');
    expect(res.humanVi).toContain('Mỗi 15 phút');

    const daily = parseCronExpression('@daily');
    expect(daily.valid).toBe(true);
    expect(daily.normalized).toBe('0 0 * * *');
  });

  it('parses 6-field Quartz cron expressions with seconds and ? wildcard', () => {
    const q = parseCronExpression('0/30 0,30 * * * ?');
    expect(q.valid).toBe(true);
    expect(q.dialect).toBe('quartz-6');
    expect(q.second?.values).toEqual([0, 30]);
    expect(q.minute.values).toEqual([0, 30]);
  });

  it('computes exact next 20 UTC execution timestamps in strictly ascending order', () => {
    const start = new Date('2026-12-04T00:00:00Z');
    const sim = computeNextExecutions('30 2 * * *', 20, start);
    expect(sim.parsed.valid).toBe(true);
    expect(sim.rows).toHaveLength(20);
    expect(sim.rows[0].isoUtc).toBe('2026-12-04T02:30:00Z');
    expect(sim.rows[1].isoUtc).toBe('2026-12-05T02:30:00Z');
    for (let i = 1; i < sim.rows.length; i++) {
      expect(sim.rows[i].epochMs).toBeGreaterThan(sim.rows[i - 1].epochMs);
    }
    expect(sim.rows[0].perZone.length).toBeGreaterThanOrEqual(6);
  });

  it('supports Quartz L (last day of month) accurately across 28/30/31-day months', () => {
    const sim = computeNextExecutions('45 23 L * *', 4, new Date('2026-12-01T00:00:00Z'));
    expect(sim.parsed.valid).toBe(true);
    expect(sim.rows.map((r) => r.isoUtc)).toEqual([
      '2026-12-31T23:45:00Z',
      '2027-01-31T23:45:00Z',
      '2027-02-28T23:45:00Z',
      '2027-03-31T23:45:00Z',
    ]);
  });

  it('supports nth weekday syntax (5#3 = 3rd Friday of month)', () => {
    const sim = computeNextExecutions('0 14 * * 5#3', 2, new Date('2026-12-01T00:00:00Z'));
    expect(sim.parsed.valid).toBe(true);
    // Dec 2026: Fridays are 4, 11, 18, 25 -> 3rd Friday is Dec 18
    expect(sim.rows[0].isoUtc).toBe('2026-12-18T14:00:00Z');
  });

  it('rejects invalid field counts and out-of-range values gracefully', () => {
    expect(parseCronExpression('* * *').valid).toBe(false);
    expect(parseCronExpression('65 * * * *').valid).toBe(false);
    expect(parseCronExpression('0 25 * * *').valid).toBe(false);
    expect(parseCronExpression('*/0 * * * *').valid).toBe(false);
  });

  it('generates valid batch/v1 Kubernetes CronJob YAML with timeZone and ConcurrencyPolicy', () => {
    const yaml = generateK8sCronJobYaml('30 2 * * *', 'DB Backup_Prod', 'postgres:17-alpine', 'Asia/Ho_Chi_Minh');
    expect(yaml).toContain('apiVersion: batch/v1');
    expect(yaml).toContain('kind: CronJob');
    expect(yaml).toContain('schedule: "30 2 * * *"');
    expect(yaml).toContain('timeZone: "Asia/Ho_Chi_Minh"');
    expect(yaml).toContain('concurrencyPolicy: Forbid');
    expect(CRON_PRESETS).toHaveLength(5);
  });
});

describe('Engine 18: SemVer 2.0 Range Resolver & Conventional Commits Changelog', () => {
  it('parses SemVer 2.0 versions including prereleases and build metadata', () => {
    const v = parseSemver('v2.4.1-beta.12+build.904');
    expect(v).not.toBeNull();
    expect(v?.major).toBe(2);
    expect(v?.minor).toBe(4);
    expect(v?.patch).toBe(1);
    expect(v?.prerelease).toEqual(['beta', 12]);
    expect(v?.build).toEqual(['build', '904']);
    expect(parseSemver('01.2.3')).toBeNull();
  });

  it('enforces exact SemVer 2.0 precedence rules for prereleases and build metadata', () => {
    const ordered = [
      '1.0.0-alpha',
      '1.0.0-alpha.1',
      '1.0.0-alpha.beta',
      '1.0.0-beta',
      '1.0.0-beta.2',
      '1.0.0-beta.11',
      '1.0.0-rc.1',
      '1.0.0',
    ].map((s) => parseSemver(s)!);

    for (let i = 1; i < ordered.length; i++) {
      expect(compareSemver(ordered[i - 1], ordered[i])).toBe(-1);
      expect(compareSemver(ordered[i], ordered[i - 1])).toBe(1);
    }
    expect(compareSemver(parseSemver('1.0.0+exp.1')!, parseSemver('1.0.0+exp.2')!)).toBe(0);
  });

  it('evaluates caret (^), tilde (~), wildcard (1.x), hyphen, and OR (||) SemVer ranges', () => {
    expect(satisfiesRange('1.5.2', '^1.2.0')).toBe(true);
    expect(satisfiesRange('2.0.0', '^1.2.0')).toBe(false);
    expect(satisfiesRange('0.2.5', '^0.2.3')).toBe(true);
    expect(satisfiesRange('0.3.0', '^0.2.3')).toBe(false);
    expect(satisfiesRange('1.2.9', '~1.2.3')).toBe(true);
    expect(satisfiesRange('1.3.0', '~1.2.3')).toBe(false);
    expect(satisfiesRange('2.1.5', '^1.2.0 || >=2.0.0 <2.5.0')).toBe(true);
    expect(satisfiesRange('1.4.0', '1.2.0 - 1.5.0')).toBe(true);
    expect(satisfiesRange('1.0.0-alpha.2', '^1.0.0-alpha.1')).toBe(true);
    expect(satisfiesRange('1.0.0-alpha.2', '^1.0.0')).toBe(false);
  });

  it('resolves candidate version lists to exact lowest and highest matching versions', () => {
    const res = resolveSemverRange('^1.2.0', SEMVER_PRESET_VERSIONS);
    expect(res.validRange).toBe(true);
    expect(res.lowestMatch).toBe('1.2.0');
    expect(res.highestMatch).toBe('1.9.1');
    expect(res.matchedCount).toBe(4);
  });

  it('lints Conventional Commits 1.0, catches invalid lines, and computes major/minor/patch bumps', () => {
    const commits = lintConventionalCommits(SAMPLE_CONVENTIONAL_COMMITS);
    expect(commits.some((c) => !c.valid && c.raw.includes('updated stuff'))).toBe(true);
    expect(commits.some((c) => c.valid && c.breaking && c.scope === 'auth')).toBe(true);

    const majorReport = generateReleaseChangelog('4.2.1', SAMPLE_CONVENTIONAL_COMMITS, '2026-12-04');
    expect(majorReport.recommendedBump).toBe('major');
    expect(majorReport.nextVersion).toBe('5.0.0');
    expect(majorReport.markdown).toContain('## [5.0.0] - 2026-12-04');
    expect(majorReport.markdown).toContain('### BREAKING CHANGES');

    const minorReport = generateReleaseChangelog('4.2.1', 'feat(ui): add dark mode toggle');
    expect(minorReport.recommendedBump).toBe('minor');
    expect(minorReport.nextVersion).toBe('4.3.0');

    const patchReport = generateReleaseChangelog('4.2.1', 'fix(sql): escape identifier quotes');
    expect(patchReport.recommendedBump).toBe('patch');
    expect(patchReport.nextVersion).toBe('4.2.2');
    expect(bumpSemver('1.2.3', 'none')).toBe('1.2.3');
  });
});

describe('Engine 19: Binary Hex-Dump, UTF-8/Base64URL, Protobuf Varint & CRC32', () => {
  it('computes exact IEEE 802.3 CRC32 (0xCBF43926) and Castagnoli CRC32C (0xE3069283) for "123456789"', () => {
    const bytes = new TextEncoder().encode('123456789');
    expect(computeCrc32(bytes).toString(16).toUpperCase()).toBe('CBF43926');
    expect(computeCrc32c(bytes).toString(16).toUpperCase()).toBe('E3069283');
  });

  it('round-trips UTF-8 Vietnamese payloads across Hex, Base64, and Base64URL', () => {
    const sample = 'Trương Văn Tình — 2026';
    const bytes = new TextEncoder().encode(sample);
    const hex = bytesToHex(bytes, ' ');
    const b64 = bytesToBase64(bytes);
    const b64u = bytesToBase64Url(bytes);

    expect(b64u).not.toMatch(/[+/=]/);
    expect(new TextDecoder().decode(hexToBytes(hex)!)).toBe(sample);
    expect(new TextDecoder().decode(base64ToBytes(b64)!)).toBe(sample);
    expect(new TextDecoder().decode(base64ToBytes(b64u)!)).toBe(sample);
  });

  it('encodes and decodes Protobuf LEB128 Varints and ZigZag signed integers accurately', () => {
    const enc150 = encodeVarint(150n);
    expect(bytesToHex(enc150, ' ')).toBe('96 01');
    const dec150 = decodeVarint(enc150);
    expect(dec150?.value).toBe(150n);
    expect(dec150?.bytesRead).toBe(2);

    expect(zigzagEncode(0n)).toBe(0n);
    expect(zigzagEncode(-1n)).toBe(1n);
    expect(zigzagEncode(1n)).toBe(2n);
    expect(zigzagEncode(-2n)).toBe(3n);
    expect(zigzagDecode(zigzagEncode(-42n))).toBe(-42n);

    const inspected = inspectVarintNumber('-42');
    expect(inspected.valid).toBe(true);
    expect(inspected.signedZigZag).toBe('83');
  });

  it('decodes raw Protobuf wire messages and formats canonical 16-byte Hex-Dumps', () => {
    const wireBytes = hexToBytes('08 96 01 12 07 74 65 73 74 69 6e 67')!;
    const fields = decodeProtobufWirePreview(wireBytes);
    expect(fields).toHaveLength(2);
    expect(fields[0].fieldNumber).toBe(1);
    expect(fields[0].rawValue).toContain('150');
    expect(fields[1].fieldNumber).toBe(2);
    expect(fields[1].rawValue).toContain('"testing"');

    const dump = formatHexDump(wireBytes);
    expect(dump).toHaveLength(1);
    expect(dump[0].offsetHex).toBe('00000000');
    expect(dump[0].ascii).toContain('testing');
  });

  it('inspects full binary payloads and rejects invalid hex or base64 inputs', () => {
    const ok = inspectBinaryPayload('123456789', 'utf8');
    expect(ok.valid).toBe(true);
    expect(ok.crc32Hex).toBe('CBF43926');
    expect(ok.crc32cHex).toBe('E3069283');

    expect(inspectBinaryPayload('ZZZ', 'hex').valid).toBe(false);
    expect(inspectBinaryPayload('***bad***', 'base64').valid).toBe(false);
  });
});
