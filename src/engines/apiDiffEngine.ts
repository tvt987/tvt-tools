export type JsonTypeTag = 'null' | 'boolean' | 'number' | 'string' | 'array' | 'object';
export type DiffKind = 'ADDED' | 'REMOVED' | 'TYPE_CHANGED' | 'VALUE_CHANGED';
export type ChangeSeverity = 'BREAKING' | 'NON_BREAKING' | 'INFO';
export type ContractStatus = 'BREAKING' | 'SAFE_ADDITIVE' | 'IDENTICAL';

export interface JsonDiffEntry {
  path: string;
  kind: DiffKind;
  severity: ChangeSeverity;
  baselineType: JsonTypeTag | null;
  candidateType: JsonTypeTag | null;
  baselineValue: string;
  candidateValue: string;
  reason: string;
}

export interface PayloadSizeMetrics {
  baselineRawBytes: number;
  candidateRawBytes: number;
  baselineMinBytes: number;
  candidateMinBytes: number;
  byteDelta: number;
  byteDeltaPct: number;
  baselineGzipEstBytes: number;
  candidateGzipEstBytes: number;
  gzipDelta: number;
  gzipDeltaPct: number;
}

export interface ApiDiffCounts {
  total: number;
  added: number;
  removed: number;
  typeChanged: number;
  valueChanged: number;
  breaking: number;
  nonBreaking: number;
  info: number;
}

export interface ApiDiffResult {
  valid: boolean;
  error: string | null;
  changes: JsonDiffEntry[];
  counts: ApiDiffCounts;
  contractStatus: ContractStatus;
  sizeMetrics: PayloadSizeMetrics;
}

export interface ApiDiffPreset {
  id: string;
  nameEn: string;
  nameVi: string;
  badge: string;
  baseline: string;
  candidate: string;
}

export const API_DIFF_PRESETS: readonly ApiDiffPreset[] = [
  {
    id: 'stripe-webhook-breaking',
    nameEn: 'Stripe Webhook v1 → v2 (Breaking)',
    nameVi: 'Stripe Webhook v1 → v2 (Breaking)',
    badge: 'BREAKING',
    baseline: JSON.stringify(
      {
        id: 'evt_3Q9xLmTVT001',
        api_version: '2024-06-20',
        type: 'payment_intent.succeeded',
        status_code: 200,
        data: {
          object: {
            id: 'pi_987654321',
            amount: 4900,
            currency: 'usd',
            card_last4: '4242',
            capture_method: 'automatic',
            metadata: {
              tenant_id: 'concung-retail',
              store_count: 712,
            },
          },
        },
        schema: {
          required: ['id', 'amount', 'currency'],
        },
      },
      null,
      2,
    ),
    candidate: JSON.stringify(
      {
        id: 'evt_3Q9xLmTVT001',
        api_version: '2026-01-15',
        type: 'payment_intent.succeeded',
        status_code: 201,
        idempotency_key: 'idem_0193a8f2c1',
        data: {
          object: {
            id: 'pi_987654321',
            amount: '49.00',
            currency: 'usd',
            capture_method: 'automatic',
            settlement: {
              fx_rate: 25450,
              rail: 'wise_business',
            },
            metadata: {
              tenant_id: 'concung-retail',
              store_count: 725,
            },
          },
        },
        schema: {
          required: ['id', 'amount', 'currency', 'idempotency_key'],
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'rest-order-additive',
    nameEn: 'REST Order DTO (Additive Safe)',
    nameVi: 'REST Order DTO (An toàn Additive)',
    badge: 'SAFE',
    baseline: JSON.stringify(
      {
        orderId: 'ORD-2026-88412',
        status: 'CONFIRMED',
        currency: 'VND',
        totalAmount: 1850000,
        customer: {
          id: 'cust_4401',
          email: 'tinhkun102@gmail.com',
        },
        items: [
          { sku: 'NET10-ARCH', qty: 1, unitPrice: 1200000 },
          { sku: 'REDIS-LOCK', qty: 1, unitPrice: 650000 },
        ],
      },
      null,
      2,
    ),
    candidate: JSON.stringify(
      {
        orderId: 'ORD-2026-88412',
        status: 'CONFIRMED',
        currency: 'VND',
        totalAmount: 1850000,
        loyaltyTier: 'PLATINUM',
        deliveryWindow: '2026-11-28T09:00:00Z',
        customer: {
          id: 'cust_4401',
          email: 'tinhkun102@gmail.com',
          locale: 'vi-VN',
        },
        items: [
          { sku: 'NET10-ARCH', qty: 1, unitPrice: 1200000, taxCode: 'VAT0' },
          { sku: 'REDIS-LOCK', qty: 1, unitPrice: 650000, taxCode: 'VAT0' },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'graphql-fhir-nested',
    nameEn: 'GraphQL / FHIR Nested Diff',
    nameVi: 'GraphQL / FHIR Phân Tầng Sâu',
    badge: 'NESTED',
    baseline: JSON.stringify(
      {
        data: {
          patient: {
            resourceType: 'Patient',
            id: 'pat-9042',
            active: true,
            identifier: [
              { system: 'urn:vn:cccd', value: '079098001234' },
              { system: 'urn:hospital:mrn', value: 'MRN-88210' },
            ],
            observations: [
              {
                code: { system: 'http://loinc.org', code: '8867-4' },
                valueQuantity: { value: 72, unit: 'bpm' },
              },
            ],
          },
        },
        extensions: {
          schema: {
            properties: {
              bpm: { type: 'integer', nullable: false },
            },
          },
        },
      },
      null,
      2,
    ),
    candidate: JSON.stringify(
      {
        data: {
          patient: {
            resourceType: 'Patient',
            id: 'pat-9042',
            active: true,
            identifier: [
              { system: 'urn:vn:cccd', value: '079098001234', verified: true },
            ],
            observations: [
              {
                code: { system: 'http://loinc.org', code: '8867-4', display: 'Heart rate' },
                valueQuantity: { value: 76, unit: 'beats/min' },
              },
            ],
          },
        },
        extensions: {
          schema: {
            properties: {
              bpm: { type: 'number', nullable: false },
            },
          },
          traceId: 'trc_91b2e441',
        },
      },
      null,
      2,
    ),
  },
] as const;

const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function getJsonType(value: unknown): JsonTypeTag {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'boolean' || t === 'number' || t === 'string') return t;
  return 'object';
}

function formatChildPath(parent: string, key: string): string {
  if (IDENTIFIER_RE.test(key)) {
    return `${parent}.${key}`;
  }
  const escaped = key.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `${parent}["${escaped}"]`;
}

function formatPreview(value: unknown): string {
  if (value === undefined) return '—';
  if (value === null) return 'null';
  if (typeof value === 'string') {
    const clipped = value.length > 44 ? `${value.slice(0, 41)}...` : value;
    return JSON.stringify(clipped);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[Array(${value.length})]`;
  }
  const keys = Object.keys(value as Record<string, unknown>);
  return `{Object(${keys.length} keys)}`;
}

function isRequiredArrayItemPath(path: string): boolean {
  return /(?:^|\.)required\[\d+\]$/.test(path);
}

function classifyBreaking(
  path: string,
  kind: DiffKind,
  baseType: JsonTypeTag | null,
  candType: JsonTypeTag | null,
  baseVal: unknown,
  candVal: unknown,
): { severity: ChangeSeverity; reason: string } {
  if (kind === 'REMOVED') {
    if (isRequiredArrayItemPath(path)) {
      return {
        severity: 'NON_BREAKING',
        reason: 'Required constraint relaxed (field no longer mandatory)',
      };
    }
    return {
      severity: 'BREAKING',
      reason: 'Field or array element removed from API contract',
    };
  }

  if (kind === 'TYPE_CHANGED') {
    return {
      severity: 'BREAKING',
      reason: `JSON type changed from ${baseType} to ${candType}`,
    };
  }

  if (kind === 'ADDED') {
    if (isRequiredArrayItemPath(path)) {
      return {
        severity: 'BREAKING',
        reason: 'New required field added — breaks existing API callers',
      };
    }
    return {
      severity: 'NON_BREAKING',
      reason: 'Additive property — backwards-compatible for tolerant readers',
    };
  }

  // VALUE_CHANGED
  if (/(?:^|\.)type$/.test(path) && typeof baseVal === 'string' && typeof candVal === 'string') {
    return {
      severity: 'BREAKING',
      reason: `OpenAPI / schema type altered (${baseVal} → ${candVal})`,
    };
  }
  if (/(?:^|\.)format$/.test(path) && typeof baseVal === 'string' && typeof candVal === 'string') {
    return {
      severity: 'BREAKING',
      reason: `OpenAPI format contract changed (${baseVal} → ${candVal})`,
    };
  }
  if (/(?:^|\.)(status_code|statusCode|httpStatus|http_status)$/.test(path)) {
    return {
      severity: 'BREAKING',
      reason: `HTTP status code contract modified (${String(baseVal)} → ${String(candVal)})`,
    };
  }
  if (/(?:^|\.)nullable$/.test(path) && baseVal === true && candVal === false) {
    return {
      severity: 'BREAKING',
      reason: 'Schema narrowed from nullable:true to nullable:false',
    };
  }

  return {
    severity: 'INFO',
    reason: 'Primitive value updated with identical type',
  };
}

function diffRecursive(
  baseline: unknown,
  candidate: unknown,
  path: string,
  out: JsonDiffEntry[],
): void {
  const baseType = getJsonType(baseline);
  const candType = getJsonType(candidate);

  if (baseType !== candType) {
    const { severity, reason } = classifyBreaking(
      path,
      'TYPE_CHANGED',
      baseType,
      candType,
      baseline,
      candidate,
    );
    out.push({
      path,
      kind: 'TYPE_CHANGED',
      severity,
      baselineType: baseType,
      candidateType: candType,
      baselineValue: formatPreview(baseline),
      candidateValue: formatPreview(candidate),
      reason,
    });
    return;
  }

  if (baseType === 'object') {
    const baseObj = baseline as Record<string, unknown>;
    const candObj = candidate as Record<string, unknown>;
    const seen = new Set<string>();

    for (const key of Object.keys(baseObj)) {
      seen.add(key);
      const childPath = formatChildPath(path, key);
      if (!(key in candObj)) {
        const bType = getJsonType(baseObj[key]);
        const { severity, reason } = classifyBreaking(
          childPath,
          'REMOVED',
          bType,
          null,
          baseObj[key],
          undefined,
        );
        out.push({
          path: childPath,
          kind: 'REMOVED',
          severity,
          baselineType: bType,
          candidateType: null,
          baselineValue: formatPreview(baseObj[key]),
          candidateValue: '—',
          reason,
        });
      } else {
        diffRecursive(baseObj[key], candObj[key], childPath, out);
      }
    }

    for (const key of Object.keys(candObj)) {
      if (seen.has(key)) continue;
      const childPath = formatChildPath(path, key);
      const cType = getJsonType(candObj[key]);
      const { severity, reason } = classifyBreaking(
        childPath,
        'ADDED',
        null,
        cType,
        undefined,
        candObj[key],
      );
      out.push({
        path: childPath,
        kind: 'ADDED',
        severity,
        baselineType: null,
        candidateType: cType,
        baselineValue: '—',
        candidateValue: formatPreview(candObj[key]),
        reason,
      });
    }
    return;
  }

  if (baseType === 'array') {
    const baseArr = baseline as unknown[];
    const candArr = candidate as unknown[];
    const maxLen = Math.max(baseArr.length, candArr.length);

    for (let i = 0; i < maxLen; i++) {
      const elemPath = `${path}[${i}]`;
      if (i >= baseArr.length) {
        const cType = getJsonType(candArr[i]);
        const { severity, reason } = classifyBreaking(
          elemPath,
          'ADDED',
          null,
          cType,
          undefined,
          candArr[i],
        );
        out.push({
          path: elemPath,
          kind: 'ADDED',
          severity,
          baselineType: null,
          candidateType: cType,
          baselineValue: '—',
          candidateValue: formatPreview(candArr[i]),
          reason,
        });
      } else if (i >= candArr.length) {
        const bType = getJsonType(baseArr[i]);
        const { severity, reason } = classifyBreaking(
          elemPath,
          'REMOVED',
          bType,
          null,
          baseArr[i],
          undefined,
        );
        out.push({
          path: elemPath,
          kind: 'REMOVED',
          severity,
          baselineType: bType,
          candidateType: null,
          baselineValue: formatPreview(baseArr[i]),
          candidateValue: '—',
          reason,
        });
      } else {
        diffRecursive(baseArr[i], candArr[i], elemPath, out);
      }
    }
    return;
  }

  // Primitive comparison
  if (!Object.is(baseline, candidate)) {
    const { severity, reason } = classifyBreaking(
      path,
      'VALUE_CHANGED',
      baseType,
      candType,
      baseline,
      candidate,
    );
    out.push({
      path,
      kind: 'VALUE_CHANGED',
      severity,
      baselineType: baseType,
      candidateType: candType,
      baselineValue: formatPreview(baseline),
      candidateValue: formatPreview(candidate),
      reason,
    });
  }
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Deterministic RFC 1952 gzip byte-size estimator combining Shannon entropy
 * and LZ77 4-byte sliding-window match compression (zero async runtime deps).
 */
export function estimateGzipBytes(text: string): number {
  const bytes = new TextEncoder().encode(text);
  const n = bytes.length;
  if (n === 0) return 0;

  // Byte-frequency Shannon entropy
  const freq = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    freq[bytes[i]]++;
  }
  let entropyBits = 0;
  for (let b = 0; b < 256; b++) {
    if (freq[b] === 0) continue;
    const p = freq[b] / n;
    entropyBits -= p * Math.log2(p);
  }
  const huffmanFactor = Math.max(0.32, Math.min(1.0, (entropyBits + 0.4) / 8));

  // Sliding-window 4-byte LZ77 match simulation
  const seen4 = new Map<number, number>();
  let matchedBytes = 0;
  let matchTokens = 0;
  let i = 0;
  while (i < n) {
    if (i + 4 <= n) {
      const sig =
        ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
      const prev = seen4.get(sig);
      seen4.set(sig, i);
      if (prev !== undefined && i - prev <= 32768) {
        let len = 4;
        while (len < 64 && i + len < n && bytes[prev + len] === bytes[i + len]) {
          len++;
        }
        matchedBytes += len;
        matchTokens += 1;
        i += len;
        continue;
      }
    }
    i++;
  }

  const literalBytes = n - matchedBytes;
  const deflatePayload = literalBytes * huffmanFactor + matchTokens * 2.35;
  const gzipFramed = Math.round(18 + deflatePayload);
  return Math.max(20, Math.min(n + 18, gzipFramed));
}

export function diffJsonPayloads(baselineRaw: string, candidateRaw: string): ApiDiffResult {
  const emptyMetrics: PayloadSizeMetrics = {
    baselineRawBytes: utf8ByteLength(baselineRaw),
    candidateRawBytes: utf8ByteLength(candidateRaw),
    baselineMinBytes: 0,
    candidateMinBytes: 0,
    byteDelta: 0,
    byteDeltaPct: 0,
    baselineGzipEstBytes: 0,
    candidateGzipEstBytes: 0,
    gzipDelta: 0,
    gzipDeltaPct: 0,
  };
  const emptyCounts: ApiDiffCounts = {
    total: 0,
    added: 0,
    removed: 0,
    typeChanged: 0,
    valueChanged: 0,
    breaking: 0,
    nonBreaking: 0,
    info: 0,
  };

  let baseParsed: unknown;
  try {
    baseParsed = JSON.parse(baselineRaw);
  } catch (err) {
    return {
      valid: false,
      error: `Baseline JSON: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
      changes: [],
      counts: emptyCounts,
      contractStatus: 'IDENTICAL',
      sizeMetrics: emptyMetrics,
    };
  }

  let candParsed: unknown;
  try {
    candParsed = JSON.parse(candidateRaw);
  } catch (err) {
    return {
      valid: false,
      error: `Candidate JSON: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
      changes: [],
      counts: emptyCounts,
      contractStatus: 'IDENTICAL',
      sizeMetrics: emptyMetrics,
    };
  }

  const changes: JsonDiffEntry[] = [];
  diffRecursive(baseParsed, candParsed, '$', changes);

  const counts: ApiDiffCounts = {
    total: changes.length,
    added: changes.filter((c) => c.kind === 'ADDED').length,
    removed: changes.filter((c) => c.kind === 'REMOVED').length,
    typeChanged: changes.filter((c) => c.kind === 'TYPE_CHANGED').length,
    valueChanged: changes.filter((c) => c.kind === 'VALUE_CHANGED').length,
    breaking: changes.filter((c) => c.severity === 'BREAKING').length,
    nonBreaking: changes.filter((c) => c.severity === 'NON_BREAKING').length,
    info: changes.filter((c) => c.severity === 'INFO').length,
  };

  const contractStatus: ContractStatus =
    counts.breaking > 0
      ? 'BREAKING'
      : counts.total === 0
        ? 'IDENTICAL'
        : 'SAFE_ADDITIVE';

  const baseMin = JSON.stringify(baseParsed);
  const candMin = JSON.stringify(candParsed);
  const baselineMinBytes = utf8ByteLength(baseMin);
  const candidateMinBytes = utf8ByteLength(candMin);
  const byteDelta = candidateMinBytes - baselineMinBytes;
  const byteDeltaPct = baselineMinBytes > 0 ? round2((byteDelta / baselineMinBytes) * 100) : 0;

  const baselineGzipEstBytes = estimateGzipBytes(baseMin);
  const candidateGzipEstBytes = estimateGzipBytes(candMin);
  const gzipDelta = candidateGzipEstBytes - baselineGzipEstBytes;
  const gzipDeltaPct =
    baselineGzipEstBytes > 0 ? round2((gzipDelta / baselineGzipEstBytes) * 100) : 0;

  return {
    valid: true,
    error: null,
    changes,
    counts,
    contractStatus,
    sizeMetrics: {
      baselineRawBytes: utf8ByteLength(baselineRaw),
      candidateRawBytes: utf8ByteLength(candidateRaw),
      baselineMinBytes,
      candidateMinBytes,
      byteDelta,
      byteDeltaPct,
      baselineGzipEstBytes,
      candidateGzipEstBytes,
      gzipDelta,
      gzipDeltaPct,
    },
  };
}

function escapeMdCell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function exportDiffPrMarkdown(result: ApiDiffResult, title = 'API Contract Diff Report'): string {
  if (!result.valid) {
    return `### ${title}\n\nInvalid JSON input: ${result.error ?? 'Syntax error'}`;
  }

  const statusText =
    result.contractStatus === 'BREAKING'
      ? `BREAKING CHANGES DETECTED (${result.counts.breaking} breaking)`
      : result.contractStatus === 'SAFE_ADDITIVE'
        ? `BACKWARDS-COMPATIBLE (${result.counts.total} non-breaking updates)`
        : 'IDENTICAL CONTRACT (0 differences)';

  const sm = result.sizeMetrics;
  const signB = sm.byteDelta >= 0 ? '+' : '';
  const signG = sm.gzipDelta >= 0 ? '+' : '';

  const lines = [
    `### ${title}`,
    `- **Contract Verdict:** \`${statusText}\``,
    `- **Summary:** ${result.counts.total} changes (${result.counts.added} added, ${result.counts.removed} removed, ${result.counts.typeChanged} type changed, ${result.counts.valueChanged} value changed)`,
    `- **Payload Wire Size:** ${sm.baselineMinBytes} B → ${sm.candidateMinBytes} B (${signB}${sm.byteDelta} B / ${signB}${sm.byteDeltaPct}%) · Est. Gzip: ${sm.baselineGzipEstBytes} B → ${sm.candidateGzipEstBytes} B (${signG}${sm.gzipDelta} B)`,
    '',
  ];

  if (result.changes.length === 0) {
    lines.push('_No structural or value differences between Baseline and Candidate JSON._');
    return lines.join('\n');
  }

  lines.push('| Severity | Kind | JSONPath | Baseline | Candidate | Note |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const c of result.changes) {
    lines.push(
      `| \`${c.severity}\` | \`${c.kind}\` | \`${escapeMdCell(c.path)}\` | \`${escapeMdCell(c.baselineValue)}\` | \`${escapeMdCell(c.candidateValue)}\` | ${escapeMdCell(c.reason)} |`,
    );
  }

  return lines.join('\n');
}

// ============================================================================
// PART B: Distributed API Latency Budget Waterfall (P50 / P95 / P99 + Apdex)
// ============================================================================

export type LatencyStageId =
  | 'dnsTls'
  | 'gatewayWaf'
  | 'jwtAuth'
  | 'appCompute'
  | 'redisSql'
  | 'jsonSerialize';

export type SlaTargetMs = 50 | 100 | 250 | 500;
export type PercentileKey = 'p50' | 'p95' | 'p99';
export type SlaStatus = 'HEALTHY' | 'AT_RISK' | 'BREACHED';
export type ApdexRating = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'UNACCEPTABLE';

export interface LatencyStageSpec {
  id: LatencyStageId;
  labelEn: string;
  labelVi: string;
  color: string;
  maxSliderMs: number;
  p95Factor: number;
  p99Factor: number;
  fixTitleEn: string;
  fixTitleVi: string;
  fixDetailEn: string;
  fixDetailVi: string;
  savingsRatio: number; // realistic reduction ratio when fix applied
}

export const LATENCY_STAGES: readonly LatencyStageSpec[] = [
  {
    id: 'dnsTls',
    labelEn: 'DNS + TLS Handshake',
    labelVi: 'DNS + Bắt tay TLS',
    color: '#38bdf8',
    maxSliderMs: 120,
    p95Factor: 1.75,
    p99Factor: 2.6,
    fixTitleEn: 'Enable HTTP/3 (QUIC 0-RTT) & TLS 1.3 Session Resumption',
    fixTitleVi: 'Bật HTTP/3 (QUIC 0-RTT) & TLS 1.3 Session Resumption',
    fixDetailEn: 'Terminate TLS at nearest Anycast edge PoP, enable HTTP/2+3 keep-alive pooling, and staple OCSP responses.',
    fixDetailVi: 'Kết thúc TLS tại Edge PoP gần nhất, bật keep-alive pooling HTTP/2+3 và OCSP stapling.',
    savingsRatio: 0.45,
  },
  {
    id: 'gatewayWaf',
    labelEn: 'API Gateway / WAF',
    labelVi: 'API Gateway / WAF',
    color: '#818cf8',
    maxSliderMs: 100,
    p95Factor: 1.65,
    p99Factor: 2.4,
    fixTitleEn: 'Co-locate Gateway AZ & Edge-Cache WAF Rules',
    fixTitleVi: 'Đặt cùng AZ Gateway & Cache luật WAF tại Edge',
    fixDetailEn: 'Eliminate cross-AZ ingress hops, bypass regex-heavy WAF inspection on static/authenticated routes, and use gRPC upstream.',
    fixDetailVi: 'Loại bỏ hop xuyên AZ, tối ưu regex WAF trên route đã xác thực và dùng gRPC nội bộ.',
    savingsRatio: 0.4,
  },
  {
    id: 'jwtAuth',
    labelEn: 'JWT / RBAC Auth',
    labelVi: 'Xác thực JWT / RBAC',
    color: '#a78bfa',
    maxSliderMs: 100,
    p95Factor: 1.6,
    p99Factor: 2.3,
    fixTitleEn: 'Local JWKS Verification & L1 Permission Bitmask Cache',
    fixTitleVi: 'Xác thực JWKS cục bộ & Cache Bitmask quyền L1',
    fixDetailEn: 'Replace remote OAuth introspection calls with local EdDSA/RS256 signature verification and in-memory RBAC claims caching.',
    fixDetailVi: 'Thay lời gọi OAuth introspection từ xa bằng kiểm chứng chữ ký cục bộ và cache quyền RBAC trong RAM.',
    savingsRatio: 0.65,
  },
  {
    id: 'appCompute',
    labelEn: 'App Compute (.NET / FastAPI)',
    labelVi: 'Xử lý App (.NET / FastAPI)',
    color: '#f59e0b',
    maxSliderMs: 250,
    p95Factor: 2.0,
    p99Factor: 3.2,
    fixTitleEn: 'Zero-Allocation Hot Paths & Async Channel Offloading',
    fixTitleVi: 'Tối ưu Zero-Allocation & Đẩy tác vụ nặng sang Queue',
    fixDetailEn: 'Remove sync-over-async threadpool starvation, adopt Span<T>/ValueTask in .NET 10 (or async worker pools in FastAPI), and cut Gen2 GC pauses.',
    fixDetailVi: 'Xóa bỏ sync-over-async gây nghẽn threadpool, dùng Span<T>/ValueTask (.NET 10) và giảm dừng Gen2 GC.',
    savingsRatio: 0.45,
  },
  {
    id: 'redisSql',
    labelEn: 'Redis / SQL Query',
    labelVi: 'Truy vấn Redis / SQL',
    color: '#f43f5e',
    maxSliderMs: 300,
    p95Factor: 2.35,
    p99Factor: 3.9,
    fixTitleEn: 'Dapper Compiled SQL, Covering Indexes & Redis Pipelining',
    fixTitleVi: 'Dapper SQL thuần, Covering Index & Redis Pipelining',
    fixDetailEn: 'Eliminate ORM N+1 tracking overhead with raw Dapper + composite covering indexes, and collapse serial cache calls into one Redis Lua/pipeline round-trip.',
    fixDetailVi: 'Thay ORM Change Tracker bằng Dapper + covering index, gộp nhiều lệnh gọi cache vào 1 vòng Redis pipeline/Lua.',
    savingsRatio: 0.6,
  },
  {
    id: 'jsonSerialize',
    labelEn: 'JSON Serialization',
    labelVi: 'Tuần tự hóa JSON',
    color: '#10b981',
    maxSliderMs: 100,
    p95Factor: 1.5,
    p99Factor: 2.1,
    fixTitleEn: 'Source-Generated System.Text.Json / orjson + Brotli',
    fixTitleVi: 'Dùng System.Text.Json SourceGen / orjson + Brotli',
    fixDetailEn: 'Switch reflection serialization to compile-time Source Generators (.NET 10) or orjson/msgspec (Python) and trim unused DTO fields.',
    fixDetailVi: 'Chuyển từ reflection sang compile-time Source Generator (.NET 10) hoặc orjson (Python) và cắt bớt field thừa.',
    savingsRatio: 0.55,
  },
] as const;

export type LatencyStageValues = Record<LatencyStageId, number>;

export interface LatencyBudgetInput {
  stages: LatencyStageValues;
  slaTargetMs: SlaTargetMs;
}

export interface LatencyStageBreakdown {
  id: LatencyStageId;
  labelEn: string;
  labelVi: string;
  color: string;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  startP50Ms: number;
  endP50Ms: number;
  startP95Ms: number;
  endP95Ms: number;
  startP99Ms: number;
  endP99Ms: number;
  p50SharePct: number;
  p95SharePct: number;
  p99SharePct: number;
}

export interface LatencyRecommendation {
  stageId: LatencyStageId;
  priority: 'P0' | 'P1' | 'P2';
  shareP99Pct: number;
  currentP99Ms: number;
  estimatedP99SavingsMs: number;
  titleEn: string;
  titleVi: string;
  detailEn: string;
  detailVi: string;
}

export interface LatencyBudgetResult {
  slaTargetMs: SlaTargetMs;
  stages: LatencyStageBreakdown[];
  totalP50Ms: number;
  totalP95Ms: number;
  totalP99Ms: number;
  headroomP50Ms: number;
  headroomP95Ms: number;
  headroomP99Ms: number;
  utilizationP95Pct: number;
  utilizationP99Pct: number;
  slaStatus: SlaStatus;
  bottleneck: LatencyStageBreakdown;
  apdexScore: number;
  apdexRating: ApdexRating;
  satisfiedPct: number;
  toleratingPct: number;
  frustratedPct: number;
  recommendations: LatencyRecommendation[];
}

export interface LatencyPreset {
  id: string;
  labelEn: string;
  labelVi: string;
  input: LatencyBudgetInput;
}

export const LATENCY_PRESETS: readonly LatencyPreset[] = [
  {
    id: 'concung-edge',
    labelEn: '5K RPS Edge (.NET + Dapper + Redis)',
    labelVi: '5K RPS Edge (.NET + Dapper + Redis)',
    input: {
      slaTargetMs: 100,
      stages: {
        dnsTls: 5,
        gatewayWaf: 3,
        jwtAuth: 2,
        appCompute: 5,
        redisSql: 6,
        jsonSerialize: 1.5,
      },
    },
  },
  {
    id: 'monolith-n1',
    labelEn: 'ORM N+1 Breach (250ms SLA)',
    labelVi: 'Nghẽn ORM N+1 (SLA 250ms)',
    input: {
      slaTargetMs: 250,
      stages: {
        dnsTls: 18,
        gatewayWaf: 12,
        jwtAuth: 15,
        appCompute: 42,
        redisSql: 88,
        jsonSerialize: 14,
      },
    },
  },
  {
    id: 'hft-webhook',
    labelEn: 'Sub-50ms Payment Webhook',
    labelVi: 'Webhook Thanh toán <50ms',
    input: {
      slaTargetMs: 50,
      stages: {
        dnsTls: 5,
        gatewayWaf: 3,
        jwtAuth: 2,
        appCompute: 6,
        redisSql: 7,
        jsonSerialize: 2,
      },
    },
  },
] as const;

/**
 * Standard normal CDF via Abramowitz & Stegun 7.1.26 erf approximation (max error 1.5e-7).
 */
function normalCdf(z: number): number {
  const x = z / Math.SQRT2;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t);
  const erf = sign * (1 - poly * Math.exp(-ax * ax));
  return 0.5 * (1 + erf);
}

export function estimateApdexFromPercentiles(
  p50Ms: number,
  p95Ms: number,
  slaTargetMs: number,
): {
  score: number;
  rating: ApdexRating;
  satisfiedPct: number;
  toleratingPct: number;
  frustratedPct: number;
} {
  if (p50Ms <= 0 || slaTargetMs <= 0) {
    return {
      score: 1,
      rating: 'EXCELLENT',
      satisfiedPct: 100,
      toleratingPct: 0,
      frustratedPct: 0,
    };
  }

  const safeP50 = Math.max(0.5, p50Ms);
  const safeP95 = Math.max(safeP50 * 1.05, p95Ms);
  const mu = Math.log(safeP50);
  const sigma = Math.max(0.05, (Math.log(safeP95) - mu) / 1.6448536);

  const zSat = (Math.log(slaTargetMs) - mu) / sigma;
  const zTol = (Math.log(slaTargetMs * 4) - mu) / sigma;

  const satisfied = Math.max(0, Math.min(1, normalCdf(zSat)));
  const withinTol = Math.max(satisfied, Math.min(1, normalCdf(zTol)));
  const tolerating = Math.max(0, withinTol - satisfied);
  const frustrated = Math.max(0, 1 - withinTol);

  const score = Math.round(Math.max(0, Math.min(1, satisfied + 0.5 * tolerating)) * 1000) / 1000;
  const rating: ApdexRating =
    score >= 0.94
      ? 'EXCELLENT'
      : score >= 0.85
        ? 'GOOD'
        : score >= 0.7
          ? 'FAIR'
          : score >= 0.5
            ? 'POOR'
            : 'UNACCEPTABLE';

  return {
    score,
    rating,
    satisfiedPct: round1(satisfied * 100),
    toleratingPct: round1(tolerating * 100),
    frustratedPct: round1(frustrated * 100),
  };
}

export function calculateLatencyBudget(input: LatencyBudgetInput): LatencyBudgetResult {
  const slaTargetMs = input.slaTargetMs;
  let curP50 = 0;
  let curP95 = 0;
  let curP99 = 0;

  const intermediate = LATENCY_STAGES.map((spec) => {
    const rawVal = input.stages[spec.id];
    const p50Ms = round1(Math.max(0, Math.min(2000, Number.isFinite(rawVal) ? rawVal : 0)));
    const p95Ms = round1(p50Ms * spec.p95Factor);
    const p99Ms = round1(p50Ms * spec.p99Factor);

    const startP50Ms = round1(curP50);
    const startP95Ms = round1(curP95);
    const startP99Ms = round1(curP99);

    curP50 += p50Ms;
    curP95 += p95Ms;
    curP99 += p99Ms;

    return {
      spec,
      p50Ms,
      p95Ms,
      p99Ms,
      startP50Ms,
      endP50Ms: round1(curP50),
      startP95Ms,
      endP95Ms: round1(curP95),
      startP99Ms,
      endP99Ms: round1(curP99),
    };
  });

  const totalP50Ms = round1(curP50);
  const totalP95Ms = round1(curP95);
  const totalP99Ms = round1(curP99);

  const stages: LatencyStageBreakdown[] = intermediate.map((item) => ({
    id: item.spec.id,
    labelEn: item.spec.labelEn,
    labelVi: item.spec.labelVi,
    color: item.spec.color,
    p50Ms: item.p50Ms,
    p95Ms: item.p95Ms,
    p99Ms: item.p99Ms,
    startP50Ms: item.startP50Ms,
    endP50Ms: item.endP50Ms,
    startP95Ms: item.startP95Ms,
    endP95Ms: item.endP95Ms,
    startP99Ms: item.startP99Ms,
    endP99Ms: item.endP99Ms,
    p50SharePct: totalP50Ms > 0 ? round1((item.p50Ms / totalP50Ms) * 100) : 0,
    p95SharePct: totalP95Ms > 0 ? round1((item.p95Ms / totalP95Ms) * 100) : 0,
    p99SharePct: totalP99Ms > 0 ? round1((item.p99Ms / totalP99Ms) * 100) : 0,
  }));

  const bottleneck = stages.reduce(
    (best, cur) => (cur.p99Ms > best.p99Ms ? cur : best),
    stages[0],
  );

  const headroomP50Ms = round1(slaTargetMs - totalP50Ms);
  const headroomP95Ms = round1(slaTargetMs - totalP95Ms);
  const headroomP99Ms = round1(slaTargetMs - totalP99Ms);

  const utilizationP95Pct = slaTargetMs > 0 ? round1((totalP95Ms / slaTargetMs) * 100) : 0;
  const utilizationP99Pct = slaTargetMs > 0 ? round1((totalP99Ms / slaTargetMs) * 100) : 0;

  const slaStatus: SlaStatus =
    totalP99Ms <= slaTargetMs
      ? 'HEALTHY'
      : totalP95Ms <= slaTargetMs
        ? 'AT_RISK'
        : 'BREACHED';

  const apdex = estimateApdexFromPercentiles(totalP50Ms, totalP95Ms, slaTargetMs);

  // Sort stages by P99 impact and generate prioritized engineering recommendations
  const ranked = [...stages].sort((a, b) => b.p99Ms - a.p99Ms);
  const recommendations: LatencyRecommendation[] = [];

  for (let i = 0; i < ranked.length; i++) {
    const st = ranked[i];
    if (st.p99Ms <= 0) continue;
    const isTop = i === 0;
    const isSignificant = st.p99SharePct >= 15 || st.p99Ms >= slaTargetMs * 0.25;
    if (!isTop && !isSignificant) continue;

    const spec = LATENCY_STAGES.find((s) => s.id === st.id)!;
    const priority: 'P0' | 'P1' | 'P2' =
      isTop && slaStatus !== 'HEALTHY'
        ? 'P0'
        : st.p99SharePct >= 25 || st.p99Ms >= slaTargetMs * 0.4
          ? 'P1'
          : 'P2';

    recommendations.push({
      stageId: st.id,
      priority,
      shareP99Pct: st.p99SharePct,
      currentP99Ms: st.p99Ms,
      estimatedP99SavingsMs: round1(st.p99Ms * spec.savingsRatio),
      titleEn: spec.fixTitleEn,
      titleVi: spec.fixTitleVi,
      detailEn: spec.fixDetailEn,
      detailVi: spec.fixDetailVi,
    });

    if (recommendations.length >= 4) break;
  }

  return {
    slaTargetMs,
    stages,
    totalP50Ms,
    totalP95Ms,
    totalP99Ms,
    headroomP50Ms,
    headroomP95Ms,
    headroomP99Ms,
    utilizationP95Pct,
    utilizationP99Pct,
    slaStatus,
    bottleneck,
    apdexScore: apdex.score,
    apdexRating: apdex.rating,
    satisfiedPct: apdex.satisfiedPct,
    toleratingPct: apdex.toleratingPct,
    frustratedPct: apdex.frustratedPct,
    recommendations,
  };
}
