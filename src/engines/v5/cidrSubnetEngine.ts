export interface Ipv4CidrInfo {
  valid: boolean;
  error?: string;
  input: string;
  normalized: string;
  ip: string;
  prefix: number;
  networkAddress: string;
  broadcastAddress: string;
  firstUsable: string;
  lastUsable: string;
  netmask: string;
  wildcardMask: string;
  totalAddresses: number;
  usableHosts: number;
  startUint: number;
  endUint: number;
  binaryIp: string;
  binaryMask: string;
  scope: string;
  rfcNote: string;
}

export interface Ipv6CidrInfo {
  valid: boolean;
  error?: string;
  input: string;
  prefix: number;
  expanded: string;
  compressed: string;
  networkStart: string;
  networkEnd: string;
  hostBits: number;
  totalAddressesLabel: string;
  scope: string;
}

export interface VlsmRequirement {
  id: string;
  name: string;
  hostsNeeded: number;
}

export interface VlsmAllocation {
  id: string;
  name: string;
  hostsNeeded: number;
  cidr: string;
  prefix: number;
  networkAddress: string;
  broadcastAddress: string;
  firstUsable: string;
  lastUsable: string;
  usableHosts: number;
  totalAddresses: number;
  utilizationPct: number;
  startUint: number;
  endUint: number;
  offsetPct: number;
  widthPct: number;
}

export interface VlsmResult {
  valid: boolean;
  error?: string;
  parent: Ipv4CidrInfo | null;
  allocations: VlsmAllocation[];
  freeBlocks: { cidr: string; totalAddresses: number; offsetPct: number; widthPct: number }[];
  totalAllocated: number;
  totalFree: number;
  utilizationPct: number;
  overflowedNames: string[];
}

export interface CidrOverlapFinding {
  a: string;
  b: string;
  relation: 'EXACT_DUPLICATE' | 'A_CONTAINS_B' | 'B_CONTAINS_A' | 'PARTIAL_OVERLAP';
  overlapStart: string;
  overlapEnd: string;
  overlapAddresses: number;
}

export interface CidrOverlapReport {
  parsed: Ipv4CidrInfo[];
  invalidLines: string[];
  overlaps: CidrOverlapFinding[];
  totalUniqueSpace: number;
  visualBlocks: {
    cidr: string;
    startUint: number;
    endUint: number;
    offsetPct: number;
    widthPct: number;
    hasOverlap: boolean;
  }[];
}

export interface CidrPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  parentCidr: string;
  requirements: VlsmRequirement[];
  overlapSample: string;
  ipv6Sample: string;
}

export const CIDR_PRESETS: readonly CidrPreset[] = [
  {
    id: 'aws-vpc-multi-az',
    labelVi: 'AWS VPC Multi-AZ (/16)',
    labelEn: 'AWS VPC Multi-AZ (/16)',
    parentCidr: '10.20.0.0/16',
    requirements: [
      { id: 'eks-nodes', name: 'EKS Worker Nodes', hostsNeeded: 4000 },
      { id: 'app-priv', name: 'Private App Tier', hostsNeeded: 1000 },
      { id: 'pub-alb', name: 'Public ALB / NAT', hostsNeeded: 250 },
      { id: 'rds-db', name: 'RDS / Redis Data', hostsNeeded: 120 },
      { id: 'tgw', name: 'Transit Gateway', hostsNeeded: 14 },
    ],
    overlapSample: '10.20.0.0/20\n10.20.16.0/22\n10.20.18.0/24\n10.20.24.0/24\n10.20.24.0/24',
    ipv6Sample: '2001:db8:cafe:100::/56',
  },
  {
    id: 'retail-700-stores',
    labelVi: 'Mạng 700 Cửa Hàng Retail (/14)',
    labelEn: '700-Store Retail WAN (/14)',
    parentCidr: '172.16.0.0/14',
    requirements: [
      { id: 'pos', name: 'POS Store Terminals', hostsNeeded: 16000 },
      { id: 'wifi', name: 'Guest & IoT WiFi', hostsNeeded: 8000 },
      { id: 'erp', name: 'Core ERP Microservices', hostsNeeded: 2000 },
      { id: 'mgmt', name: 'NOC / Bastion Mgmt', hostsNeeded: 60 },
    ],
    overlapSample: '172.16.0.0/16\n172.17.0.0/16\n172.16.128.0/17\n172.18.0.0/16',
    ipv6Sample: 'fd12:3456:789a::/48',
  },
  {
    id: 'k8s-pod-service',
    labelVi: 'K8s Cluster CNI (/20)',
    labelEn: 'K8s Cluster CNI (/20)',
    parentCidr: '100.64.0.0/20',
    requirements: [
      { id: 'pods-a', name: 'Pod CIDR AZ-A', hostsNeeded: 1000 },
      { id: 'pods-b', name: 'Pod CIDR AZ-B', hostsNeeded: 1000 },
      { id: 'svc', name: 'ClusterIP Services', hostsNeeded: 500 },
      { id: 'ingress', name: 'Ingress MetalLB', hostsNeeded: 30 },
    ],
    overlapSample: '100.64.0.0/22\n100.64.4.0/22\n100.64.8.0/23\n100.64.10.0/26',
    ipv6Sample: 'fe80::1a2b:3c4d:5e6f/64',
  },
];

export function ipToUint32(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    value = (value * 256) + octet;
  }
  return value >>> 0;
}

export function uint32ToIp(num: number): string {
  const u = num >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function uint32ToBinaryDotted(num: number): string {
  const u = num >>> 0;
  return [
    ((u >>> 24) & 255).toString(2).padStart(8, '0'),
    ((u >>> 16) & 255).toString(2).padStart(8, '0'),
    ((u >>> 8) & 255).toString(2).padStart(8, '0'),
    (u & 255).toString(2).padStart(8, '0'),
  ].join('.');
}

export function prefixToMaskUint32(prefix: number): number {
  if (prefix <= 0) return 0;
  if (prefix >= 32) return 0xffffffff >>> 0;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

export function classifyIpv4Scope(uintIp: number): { scope: string; rfcNote: string } {
  const a = (uintIp >>> 24) & 255;
  const b = (uintIp >>> 16) & 255;
  if (a === 10) return { scope: 'Private (RFC 1918)', rfcNote: '10.0.0.0/8 Enterprise Private' };
  if (a === 172 && b >= 16 && b <= 31) return { scope: 'Private (RFC 1918)', rfcNote: '172.16.0.0/12 Private VPC' };
  if (a === 192 && b === 168) return { scope: 'Private (RFC 1918)', rfcNote: '192.168.0.0/16 LAN Private' };
  if (a === 100 && b >= 64 && b <= 127) return { scope: 'CGNAT (RFC 6598)', rfcNote: '100.64.0.0/10 Shared Address Space' };
  if (a === 127) return { scope: 'Loopback (RFC 1122)', rfcNote: '127.0.0.0/8 Host Loopback' };
  if (a === 169 && b === 254) return { scope: 'Link-Local (RFC 3927)', rfcNote: '169.254.0.0/16 APIPA / Cloud IMDS' };
  if (a >= 224 && a <= 239) return { scope: 'Multicast (RFC 5771)', rfcNote: '224.0.0.0/4 Multicast' };
  if (a >= 240) return { scope: 'Reserved (RFC 1112)', rfcNote: '240.0.0.0/4 Future Use' };
  if (a === 0) return { scope: 'This Network (RFC 1122)', rfcNote: '0.0.0.0/8 Default / Unspecified' };
  return { scope: 'Public Routable', rfcNote: 'Global Internet Unicast' };
}

export function parseIpv4Cidr(input: string): Ipv4CidrInfo {
  const trimmed = input.trim();
  const match = /^([^/\s]+)\/(\d{1,2})$/.exec(trimmed);
  if (!match) {
    return invalidIpv4(trimmed, 'Expected IPv4 CIDR format such as 10.0.0.0/24');
  }
  const ipUint = ipToUint32(match[1]);
  const prefix = Number(match[2]);
  if (ipUint === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return invalidIpv4(trimmed, 'Invalid IPv4 address or prefix (0..32)');
  }

  const maskUint = prefixToMaskUint32(prefix);
  const wildcardUint = (~maskUint) >>> 0;
  const networkUint = (ipUint & maskUint) >>> 0;
  const broadcastUint = (networkUint | wildcardUint) >>> 0;
  const totalAddresses = Math.pow(2, 32 - prefix);

  let usableHosts: number;
  let firstUsableUint: number;
  let lastUsableUint: number;

  if (prefix === 32) {
    usableHosts = 1;
    firstUsableUint = networkUint;
    lastUsableUint = networkUint;
  } else if (prefix === 31) {
    // RFC 3021 Point-to-Point link: both addresses usable
    usableHosts = 2;
    firstUsableUint = networkUint;
    lastUsableUint = broadcastUint;
  } else {
    usableHosts = Math.max(0, totalAddresses - 2);
    firstUsableUint = (networkUint + 1) >>> 0;
    lastUsableUint = (broadcastUint - 1) >>> 0;
  }

  const { scope, rfcNote } = classifyIpv4Scope(networkUint);

  return {
    valid: true,
    input: trimmed,
    normalized: `${uint32ToIp(networkUint)}/${prefix}`,
    ip: uint32ToIp(ipUint),
    prefix,
    networkAddress: uint32ToIp(networkUint),
    broadcastAddress: uint32ToIp(broadcastUint),
    firstUsable: uint32ToIp(firstUsableUint),
    lastUsable: uint32ToIp(lastUsableUint),
    netmask: uint32ToIp(maskUint),
    wildcardMask: uint32ToIp(wildcardUint),
    totalAddresses,
    usableHosts,
    startUint: networkUint,
    endUint: broadcastUint,
    binaryIp: uint32ToBinaryDotted(ipUint),
    binaryMask: uint32ToBinaryDotted(maskUint),
    scope,
    rfcNote,
  };
}

function invalidIpv4(input: string, error: string): Ipv4CidrInfo {
  return {
    valid: false,
    error,
    input,
    normalized: '',
    ip: '',
    prefix: 0,
    networkAddress: '',
    broadcastAddress: '',
    firstUsable: '',
    lastUsable: '',
    netmask: '',
    wildcardMask: '',
    totalAddresses: 0,
    usableHosts: 0,
    startUint: 0,
    endUint: 0,
    binaryIp: '',
    binaryMask: '',
    scope: 'Invalid',
    rfcNote: '',
  };
}

export function requiredPrefixForHosts(hostsNeeded: number): number {
  const n = Math.max(1, Math.floor(hostsNeeded));
  if (n === 1) return 32;
  if (n === 2) return 31;
  const hostBits = Math.ceil(Math.log2(n + 2));
  return Math.max(0, 32 - hostBits);
}

export function splitCidrVlsm(parentCidr: string, requirements: readonly VlsmRequirement[]): VlsmResult {
  const parent = parseIpv4Cidr(parentCidr);
  if (!parent.valid) {
    return {
      valid: false,
      error: parent.error,
      parent: null,
      allocations: [],
      freeBlocks: [],
      totalAllocated: 0,
      totalFree: 0,
      utilizationPct: 0,
      overflowedNames: [],
    };
  }

  const sorted = [...requirements]
    .filter((r) => r.hostsNeeded > 0)
    .sort((a, b) => b.hostsNeeded - a.hostsNeeded);

  const allocations: VlsmAllocation[] = [];
  const overflowedNames: string[] = [];
  let cursor = parent.startUint;
  const parentEndExclusive = parent.startUint + parent.totalAddresses;

  for (const req of sorted) {
    const neededPrefix = requiredPrefixForHosts(req.hostsNeeded);
    if (neededPrefix < parent.prefix) {
      overflowedNames.push(req.name);
      continue;
    }
    const prefix = neededPrefix;
    const blockSize = Math.pow(2, 32 - prefix);

    // Align cursor to blockSize boundary
    const alignedStart = Math.ceil(cursor / blockSize) * blockSize;
    if (alignedStart + blockSize > parentEndExclusive) {
      overflowedNames.push(req.name);
      continue;
    }

    const info = parseIpv4Cidr(`${uint32ToIp(alignedStart)}/${prefix}`);
    const utilPct = info.usableHosts > 0 ? Math.min(100, (req.hostsNeeded / info.usableHosts) * 100) : 0;

    allocations.push({
      id: req.id,
      name: req.name,
      hostsNeeded: req.hostsNeeded,
      cidr: info.normalized,
      prefix,
      networkAddress: info.networkAddress,
      broadcastAddress: info.broadcastAddress,
      firstUsable: info.firstUsable,
      lastUsable: info.lastUsable,
      usableHosts: info.usableHosts,
      totalAddresses: info.totalAddresses,
      utilizationPct: Number(utilPct.toFixed(1)),
      startUint: info.startUint,
      endUint: info.endUint,
      offsetPct: ((info.startUint - parent.startUint) / parent.totalAddresses) * 100,
      widthPct: (info.totalAddresses / parent.totalAddresses) * 100,
    });

    cursor = alignedStart + blockSize;
  }

  // Decompose remaining unallocated tail into largest valid CIDR blocks
  const freeBlocks: VlsmResult['freeBlocks'] = [];
  let freeCursor = cursor;
  while (freeCursor < parentEndExclusive) {
    const remaining = parentEndExclusive - freeCursor;
    let maxBit = 0;
    while (
      maxBit < 32 &&
      Math.pow(2, maxBit + 1) <= remaining &&
      freeCursor % Math.pow(2, maxBit + 1) === 0
    ) {
      maxBit += 1;
    }
    const size = Math.pow(2, maxBit);
    const pfx = 32 - maxBit;
    freeBlocks.push({
      cidr: `${uint32ToIp(freeCursor)}/${pfx}`,
      totalAddresses: size,
      offsetPct: ((freeCursor - parent.startUint) / parent.totalAddresses) * 100,
      widthPct: (size / parent.totalAddresses) * 100,
    });
    freeCursor += size;
  }

  const totalAllocated = allocations.reduce((sum, a) => sum + a.totalAddresses, 0);
  const totalFree = Math.max(0, parent.totalAddresses - totalAllocated);
  const utilizationPct = parent.totalAddresses > 0 ? Number(((totalAllocated / parent.totalAddresses) * 100).toFixed(2)) : 0;

  return {
    valid: overflowedNames.length === 0,
    error: overflowedNames.length > 0 ? `Insufficient space for: ${overflowedNames.join(', ')}` : undefined,
    parent,
    allocations,
    freeBlocks,
    totalAllocated,
    totalFree,
    utilizationPct,
    overflowedNames,
  };
}

export function detectCidrOverlaps(linesText: string): CidrOverlapReport {
  const rawLines = linesText
    .split(/\r?\n|,|;/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith('#'));

  const parsed: Ipv4CidrInfo[] = [];
  const invalidLines: string[] = [];

  for (const line of rawLines) {
    const info = parseIpv4Cidr(line);
    if (info.valid) parsed.push(info);
    else invalidLines.push(line);
  }

  const overlaps: CidrOverlapFinding[] = [];
  const overlappedIndices = new Set<number>();

  for (let i = 0; i < parsed.length; i++) {
    for (let j = i + 1; j < parsed.length; j++) {
      const a = parsed[i];
      const b = parsed[j];
      const oStart = Math.max(a.startUint, b.startUint);
      const oEnd = Math.min(a.endUint, b.endUint);
      if (oStart <= oEnd) {
        overlappedIndices.add(i);
        overlappedIndices.add(j);
        let relation: CidrOverlapFinding['relation'];
        if (a.startUint === b.startUint && a.endUint === b.endUint) {
          relation = 'EXACT_DUPLICATE';
        } else if (a.startUint <= b.startUint && a.endUint >= b.endUint) {
          relation = 'A_CONTAINS_B';
        } else if (b.startUint <= a.startUint && b.endUint >= a.endUint) {
          relation = 'B_CONTAINS_A';
        } else {
          relation = 'PARTIAL_OVERLAP';
        }
        overlaps.push({
          a: a.normalized,
          b: b.normalized,
          relation,
          overlapStart: uint32ToIp(oStart),
          overlapEnd: uint32ToIp(oEnd),
          overlapAddresses: oEnd - oStart + 1,
        });
      }
    }
  }

  // Merge intervals to calculate total unique address space
  const intervals = parsed
    .map((p) => [p.startUint, p.endUint] as [number, number])
    .sort((x, y) => x[0] - y[0]);

  let totalUniqueSpace = 0;
  let curStart = -1;
  let curEnd = -1;
  for (const [s, e] of intervals) {
    if (curStart === -1) {
      curStart = s;
      curEnd = e;
    } else if (s <= curEnd + 1) {
      curEnd = Math.max(curEnd, e);
    } else {
      totalUniqueSpace += curEnd - curStart + 1;
      curStart = s;
      curEnd = e;
    }
  }
  if (curStart !== -1) totalUniqueSpace += curEnd - curStart + 1;

  const minStart = parsed.length > 0 ? Math.min(...parsed.map((p) => p.startUint)) : 0;
  const maxEnd = parsed.length > 0 ? Math.max(...parsed.map((p) => p.endUint)) : 0;
  const span = Math.max(1, maxEnd - minStart + 1);

  const visualBlocks = parsed.map((p, idx) => ({
    cidr: p.normalized,
    startUint: p.startUint,
    endUint: p.endUint,
    offsetPct: ((p.startUint - minStart) / span) * 100,
    widthPct: Math.max(1.2, (p.totalAddresses / span) * 100),
    hasOverlap: overlappedIndices.has(idx),
  }));

  return { parsed, invalidLines, overlaps, totalUniqueSpace, visualBlocks };
}

export function expandIpv6ToBigInt(addr: string): bigint | null {
  const clean = addr.trim().toLowerCase();
  if (!clean) return null;
  const doubleColonCount = clean.split('::').length - 1;
  if (doubleColonCount > 1) return null;

  let groups: string[];
  if (doubleColonCount === 1) {
    const [leftRaw, rightRaw] = clean.split('::');
    const left = leftRaw ? leftRaw.split(':') : [];
    const right = rightRaw ? rightRaw.split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array(missing).fill('0'), ...right];
  } else {
    groups = clean.split(':');
    if (groups.length !== 8) return null;
  }

  let acc = 0n;
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    acc = (acc << 16n) | BigInt(parseInt(g, 16));
  }
  return acc;
}

export function bigIntToExpandedIpv6(val: bigint): string {
  const parts: string[] = [];
  for (let i = 7; i >= 0; i--) {
    const shift = BigInt(i * 16);
    const hextet = Number((val >> shift) & 0xffffn);
    parts.push(hextet.toString(16).padStart(4, '0'));
  }
  return parts.join(':');
}

export function bigIntToCompressedIpv6(val: bigint): string {
  const groups: string[] = [];
  for (let i = 7; i >= 0; i--) {
    const shift = BigInt(i * 16);
    const hextet = Number((val >> shift) & 0xffffn);
    groups.push(hextet.toString(16));
  }

  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;
  for (let i = 0; i < 8; i++) {
    if (groups[i] === '0') {
      if (curStart === -1) curStart = i;
      curLen++;
      if (curLen > bestLen) {
        bestStart = curStart;
        bestLen = curLen;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }

  if (bestLen < 2) return groups.join(':');
  const left = groups.slice(0, bestStart).join(':');
  const right = groups.slice(bestStart + bestLen).join(':');
  return `${left}::${right}`;
}

export function parseIpv6Cidr(input: string): Ipv6CidrInfo {
  const trimmed = input.trim();
  const match = /^([^/\s]+)\/(\d{1,3})$/.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      error: 'Expected IPv6 CIDR format such as 2001:db8::/48',
      input: trimmed,
      prefix: 0,
      expanded: '',
      compressed: '',
      networkStart: '',
      networkEnd: '',
      hostBits: 0,
      totalAddressesLabel: '0',
      scope: 'Invalid',
    };
  }
  const prefix = Number(match[2]);
  const ipBig = expandIpv6ToBigInt(match[1]);
  if (ipBig === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 128) {
    return {
      valid: false,
      error: 'Invalid IPv6 address or prefix (0..128)',
      input: trimmed,
      prefix: 0,
      expanded: '',
      compressed: '',
      networkStart: '',
      networkEnd: '',
      hostBits: 0,
      totalAddressesLabel: '0',
      scope: 'Invalid',
    };
  }

  const hostBits = 128 - prefix;
  const fullMask = (1n << 128n) - 1n;
  const hostMask = hostBits === 128 ? fullMask : (1n << BigInt(hostBits)) - 1n;
  const netMask = fullMask ^ hostMask;
  const netStart = ipBig & netMask;
  const netEnd = netStart | hostMask;

  const firstHextet = Number((netStart >> 112n) & 0xffffn);
  let scope = 'Reserved / Special';
  if (netStart === 1n && prefix === 128) scope = 'Loopback (::1/128)';
  else if (firstHextet === 0x2001 && Number((netStart >> 96n) & 0xffffn) === 0x0db8) scope = 'Documentation (RFC 3849)';
  else if ((firstHextet & 0xfe00) === 0xfc00) scope = 'Unique Local ULA (RFC 4193)';
  else if ((firstHextet & 0xffc0) === 0xfe80) scope = 'Link-Local (RFC 4291)';
  else if ((firstHextet & 0xe000) === 0x2000) scope = 'Global Unicast (2000::/3)';
  else if ((firstHextet & 0xff00) === 0xff00) scope = 'Multicast (ff00::/8)';

  const totalLabel =
    hostBits <= 50
      ? (1n << BigInt(hostBits)).toLocaleString('en-US')
      : `2^${hostBits} (~${(Math.pow(2, hostBits)).toExponential(2)})`;

  return {
    valid: true,
    input: trimmed,
    prefix,
    expanded: bigIntToExpandedIpv6(ipBig),
    compressed: `${bigIntToCompressedIpv6(netStart)}/${prefix}`,
    networkStart: bigIntToCompressedIpv6(netStart),
    networkEnd: bigIntToCompressedIpv6(netEnd),
    hostBits,
    totalAddressesLabel: totalLabel,
    scope,
  };
}
