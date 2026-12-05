export type ErdTableId = 'users' | 'orders' | 'order_items' | 'vouchers' | 'payments';

export type ErdJoinType = 'INNER JOIN' | 'LEFT JOIN';

export interface ErdColumn {
  name: string;
  type: string;
  isPk?: boolean;
  isFk?: boolean;
  indexed?: boolean;
}

export interface ErdTableNode {
  id: ErdTableId;
  name: string;
  rows: number;
  x: number;
  y: number;
  accent: string;
  columns: ErdColumn[];
}

export interface ErdRelationEdge {
  id: string;
  fromTable: ErdTableId;
  fromCol: string;
  toTable: ErdTableId;
  toCol: string;
  joinType: ErdJoinType;
  hasCoveringIndex: boolean;
}

export interface ErdJoinPlanResult {
  sqlQuery: string;
  estimatedRowsScanned: number;
  estimatedLatencyMs: number;
  usesSeqScan: boolean;
  indexedEdgesCount: number;
  totalEdgesCount: number;
  recommendedDdl: string[];
  grade: 'A+ INDEX-ONLY' | 'B+ PARTIAL' | 'D SEQ-SCAN RISK';
}

export type OwaspProbeId =
  | 'bola_idor'
  | 'broken_auth_jwt'
  | 'rate_limit_ddos'
  | 'sql_injection'
  | 'ssrf_metadata';

export interface OwaspProbeSpec {
  id: OwaspProbeId;
  owaspCode: string;
  titleEn: string;
  titleVi: string;
  vectorSample: string;
  severity: 'CRITICAL' | 'HIGH';
  weight: number;
  fixTitleEn: string;
  fixTitleVi: string;
}

export interface OwaspRadarResult {
  securityScore: number; // 0..100
  blockedCount: number;
  exposedCount: number;
  posture: 'ZERO-TRUST 100/100' | 'GUARDED' | 'CRITICAL EXPOSURE';
  probes: Array<
    OwaspProbeSpec & {
      mitigated: boolean;
      statusLabel: 'BLOCKED 403/429' | 'VULNERABLE 200';
      latencyOverheadMs: number;
    }
  >;
}

// ---------------------------------------------------------------------------
// v8.0 OWASP 10-Vector AppSec + LLM01 / MCP Posture Radar
// ---------------------------------------------------------------------------

export type Owasp10VectorId =
  | 'api1_bola'
  | 'llm01_prompt'
  | 'api2_jwt'
  | 'mcp_rugpull'
  | 'api4_ddos'
  | 'llm06_agency'
  | 'api8_sqli'
  | 'llm08_rag'
  | 'api7_ssrf'
  | 'api9_shadow';

export interface Owasp10VectorSpec {
  id: Owasp10VectorId;
  code: string;
  shortLabel: string;
  domain: 'API' | 'LLM';
  titleEn: string;
  titleVi: string;
  fixEn: string;
  fixVi: string;
  weight: number;
  defaultMitigated: boolean;
}

export interface Owasp10RadarResult {
  securityScore: number; // 0..100 (default 43 -> auto-harden 100)
  blockedCount: number;
  exposedCount: number;
  totalVectors: number;
  posture: 'ZERO-TRUST 100/100' | 'GUARDED' | 'CRITICAL EXPOSURE';
  vectors: Array<
    Owasp10VectorSpec & {
      mitigated: boolean;
      statusLabel: 'SHIELDED 403' | 'EXPOSED 200';
    }
  >;
}

// ---------------------------------------------------------------------------
// v8.0 LLM & K8s FinOps Pipeline DAG (Prompt Guard -> vLLM -> K8s HPA -> TCO)
// ---------------------------------------------------------------------------

export type FinOpsQuantId = 'FP16' | 'FP8' | 'INT4' | 'NVFP4';
export type FinOpsBurstId = 'steady' | 'peak' | 'flash_sale';
export type FinOpsCloudId = 'aws_h100' | 'gcp_h200' | 'baremetal_b200';

export interface FinOpsDagState {
  quantization: FinOpsQuantId;
  trafficBurst: FinOpsBurstId;
  cloudCluster: FinOpsCloudId;
  promptGuardStrict: boolean;
}

export interface FinOpsStageTelemetry {
  id: 'prompt-guard' | 'vllm-pool' | 'k8s-hpa' | 'cloud-tco';
  index: string;
  titleEn: string;
  titleVi: string;
  primaryMetric: string;
  secondaryMetric: string;
  actionHintEn: string;
  actionHintVi: string;
  status: 'healthy' | 'warn' | 'critical';
  accent: string;
}

export interface FinOpsDagResult {
  state: FinOpsDagState;
  modelLabel: string;
  quantization: FinOpsQuantId;
  cloudLabel: string;
  rps: number;
  cacheHitPct: number;
  guardLatencyMs: number;
  blockedInjectionsPerMin: number;
  weightsVramGb: number;
  kvCacheVramGb: number;
  totalVramPerReplicaGb: number;
  gpuCapacityPerReplicaGb: number;
  gpusPerReplica: number;
  oomHeadroomPct: number;
  oomRisk: 'SAFE' | 'TIGHT' | 'CRITICAL';
  tokensPerSecPerReplica: number;
  hpaReplicas: number;
  totalGpus: number;
  aggregateTokensPerSec: number;
  costPer1MTokensUsd: number;
  monthlyTcoUsd: number;
  savingsVsFp16Pct: number;
  stages: FinOpsStageTelemetry[];
}

export const INITIAL_ERD_TABLES: readonly ErdTableNode[] = [
  {
    id: 'users',
    name: 'users',
    rows: 120_000,
    x: 42,
    y: 42,
    accent: '#0891b2',
    columns: [
      { name: 'id', type: 'UUID', isPk: true, indexed: true },
      { name: 'tenant_id', type: 'UUID', indexed: true },
      { name: 'tier', type: 'VARCHAR(16)' },
    ],
  },
  {
    id: 'orders',
    name: 'orders',
    rows: 1_850_000,
    x: 278,
    y: 34,
    accent: '#d97706',
    columns: [
      { name: 'id', type: 'UUID', isPk: true, indexed: true },
      { name: 'user_id', type: 'UUID', isFk: true, indexed: true },
      { name: 'voucher_id', type: 'UUID', isFk: true, indexed: false },
      { name: 'total_vnd', type: 'BIGINT' },
    ],
  },
  {
    id: 'order_items',
    name: 'order_items',
    rows: 5_400_000,
    x: 525,
    y: 38,
    accent: '#059669',
    columns: [
      { name: 'id', type: 'BIGINT', isPk: true, indexed: true },
      { name: 'order_id', type: 'UUID', isFk: true, indexed: true },
      { name: 'sku_code', type: 'VARCHAR(32)' },
    ],
  },
  {
    id: 'vouchers',
    name: 'vouchers',
    rows: 95_000,
    x: 162,
    y: 222,
    accent: '#7c3aed',
    columns: [
      { name: 'id', type: 'UUID', isPk: true, indexed: true },
      { name: 'code', type: 'VARCHAR(24)', indexed: true },
      { name: 'row_version', type: 'BYTEA' },
    ],
  },
  {
    id: 'payments',
    name: 'payments',
    rows: 1_820_000,
    x: 428,
    y: 220,
    accent: '#2563eb',
    columns: [
      { name: 'id', type: 'UUID', isPk: true, indexed: true },
      { name: 'order_id', type: 'UUID', isFk: true, indexed: false },
      { name: 'status', type: 'VARCHAR(16)' },
    ],
  },
] as const;

export const INITIAL_ERD_EDGES: readonly ErdRelationEdge[] = [
  {
    id: 'e-users-orders',
    fromTable: 'orders',
    fromCol: 'user_id',
    toTable: 'users',
    toCol: 'id',
    joinType: 'INNER JOIN',
    hasCoveringIndex: true,
  },
  {
    id: 'e-orders-items',
    fromTable: 'order_items',
    fromCol: 'order_id',
    toTable: 'orders',
    toCol: 'id',
    joinType: 'INNER JOIN',
    hasCoveringIndex: true,
  },
  {
    id: 'e-orders-vouchers',
    fromTable: 'orders',
    fromCol: 'voucher_id',
    toTable: 'vouchers',
    toCol: 'id',
    joinType: 'LEFT JOIN',
    hasCoveringIndex: false,
  },
  {
    id: 'e-payments-orders',
    fromTable: 'payments',
    fromCol: 'order_id',
    toTable: 'orders',
    toCol: 'id',
    joinType: 'LEFT JOIN',
    hasCoveringIndex: false,
  },
] as const;

export const OWASP_PROBE_SPECS: readonly OwaspProbeSpec[] = [
  {
    id: 'bola_idor',
    owaspCode: 'API1:2023',
    titleEn: 'BOLA / IDOR Tenant Escape',
    titleVi: 'Vượt Quyền Đối Tượng BOLA / IDOR',
    vectorSample: 'GET /api/v2/invoices/INV-99812 (Cross-Tenant)',
    severity: 'CRITICAL',
    weight: 25,
    fixTitleEn: 'Enforce Tenant-Scoped Policy + UUIDv7',
    fixTitleVi: 'Áp dụng Policy khóa Tenant + UUIDv7',
  },
  {
    id: 'broken_auth_jwt',
    owaspCode: 'API2:2023',
    titleEn: 'JWT alg:none & Key Confusion',
    titleVi: 'Giả Mạo JWT alg:none & Đổi Khóa',
    vectorSample: 'Authorization: Bearer eyJhbGciOiJub25lIn0...',
    severity: 'CRITICAL',
    weight: 25,
    fixTitleEn: 'Pin RS256/ES256 JWKS + Strict aud/iss',
    fixTitleVi: 'Khóa thuật toán RS256/ES256 JWKS + aud/iss',
  },
  {
    id: 'rate_limit_ddos',
    owaspCode: 'API4:2023',
    titleEn: 'Unrestricted Resource Flood',
    titleVi: 'Tấn Công Quá Tải Không Giới Hạn',
    vectorSample: 'POST /api/v2/vouchers/redeem × 8,500 req/s',
    severity: 'HIGH',
    weight: 18,
    fixTitleEn: 'Redis Sliding-Window Rate Limiter (429)',
    fixTitleVi: 'Giới hạn tốc độ Redis Sliding-Window (429)',
  },
  {
    id: 'sql_injection',
    owaspCode: 'API8:2023',
    titleEn: 'Parameterized SQLi / Union Probe',
    titleVi: 'Tiêm Mã SQLi Union Injection',
    vectorSample: "?sku=' UNION SELECT hash FROM pg_shadow--",
    severity: 'CRITICAL',
    weight: 18,
    fixTitleEn: 'Dapper Strict Parameterized Queries',
    fixTitleVi: 'Truy vấn tham số hóa tuyệt đối Dapper',
  },
  {
    id: 'ssrf_metadata',
    owaspCode: 'API7:2023',
    titleEn: 'SSRF Cloud IMDSv1 Exfiltration',
    titleVi: 'SSRF Đọc Metadata Đám Mây',
    vectorSample: 'POST /webhooks {"url":"http://169.254.169.254"}',
    severity: 'HIGH',
    weight: 14,
    fixTitleEn: 'Private-IP CIDR Egress Blocklist + IMDSv2',
    fixTitleVi: 'Chặn CIDR nội bộ + Bắt buộc IMDSv2',
  },
] as const;

export const OWASP_10_VECTOR_SPECS: readonly Owasp10VectorSpec[] = [
  {
    id: 'api1_bola',
    code: 'API1',
    shortLabel: 'API1 BOLA',
    domain: 'API',
    titleEn: 'BOLA / Tenant Escape',
    titleVi: 'Vượt quyền BOLA Tenant',
    fixEn: 'Tenant-Scoped AuthZ + UUIDv7',
    fixVi: 'Khóa phạm vi Tenant + UUIDv7',
    weight: 12,
    defaultMitigated: true,
  },
  {
    id: 'llm01_prompt',
    code: 'LLM01',
    shortLabel: 'LLM01 INJECT',
    domain: 'LLM',
    titleEn: 'Indirect RAG Prompt Injection',
    titleVi: 'Tiêm Prompt RAG Gián Tiếp',
    fixEn: 'Delimited System Fence + Unicode Strip',
    fixVi: 'Hàng rào System + Lọc Unicode ẩn',
    weight: 12,
    defaultMitigated: false,
  },
  {
    id: 'api2_jwt',
    code: 'API2',
    shortLabel: 'API2 JWT',
    domain: 'API',
    titleEn: 'JWT alg:none & Key Confusion',
    titleVi: 'Giả mạo JWT alg:none',
    fixEn: 'Pin RS256/ES256 JWKS + PKCE S256',
    fixVi: 'Khóa RS256/ES256 JWKS + PKCE S256',
    weight: 12,
    defaultMitigated: false,
  },
  {
    id: 'mcp_rugpull',
    code: 'MCP01',
    shortLabel: 'MCP SHA256',
    domain: 'LLM',
    titleEn: 'MCP Tool Manifest Rug-Pull',
    titleVi: 'Đánh tráo Manifest MCP',
    fixEn: 'Immutable SHA-256 Tool Digest Pin',
    fixVi: 'Khóa cứng băm SHA-256 Manifest',
    weight: 10,
    defaultMitigated: true,
  },
  {
    id: 'api4_ddos',
    code: 'API4',
    shortLabel: 'API4 FLOOD',
    domain: 'API',
    titleEn: 'Voucher Burst Resource Flood',
    titleVi: 'Quá tải cạn kiệt tài nguyên',
    fixEn: 'Redis Sliding-Window 429 Limiter',
    fixVi: 'Giới hạn Redis Sliding-Window 429',
    weight: 11,
    defaultMitigated: true,
  },
  {
    id: 'llm06_agency',
    code: 'LLM06',
    shortLabel: 'LLM06 AGENT',
    domain: 'LLM',
    titleEn: 'Excessive AI Agent Tool Agency',
    titleVi: 'Lạm quyền gọi công cụ AI Agent',
    fixEn: 'Least-Privilege Allowlist + Human Gate',
    fixVi: 'Danh sách trắng + Cổng duyệt người dùng',
    weight: 9,
    defaultMitigated: false,
  },
  {
    id: 'api8_sqli',
    code: 'API8',
    shortLabel: 'API8 SQLI',
    domain: 'API',
    titleEn: 'SQLi Union & Dynamic Concat',
    titleVi: 'Tiêm mã SQL Injection',
    fixEn: 'Dapper Strict Parameterized Queries',
    fixVi: 'Truy vấn tham số hóa Dapper',
    weight: 10,
    defaultMitigated: false,
  },
  {
    id: 'llm08_rag',
    code: 'LLM08',
    shortLabel: 'LLM08 RAG',
    domain: 'LLM',
    titleEn: 'Vector Store Embedding Poison',
    titleVi: 'Đầu độc Vector Store RAG',
    fixEn: 'Signed Corpus Ingestion + Tenant ACL',
    fixVi: 'Ký nguồn dữ liệu + ACL theo Tenant',
    weight: 8,
    defaultMitigated: false,
  },
  {
    id: 'api7_ssrf',
    code: 'API7',
    shortLabel: 'API7 SSRF',
    domain: 'API',
    titleEn: 'Cloud IMDSv1 SSRF Exfiltration',
    titleVi: 'Rò rỉ Cloud IMDSv1 SSRF',
    fixEn: 'Private CIDR Egress Block + IMDSv2',
    fixVi: 'Chặn CIDR nội bộ + Bắt buộc IMDSv2',
    weight: 10,
    defaultMitigated: true,
  },
  {
    id: 'api9_shadow',
    code: 'API9',
    shortLabel: 'API9 SHADOW',
    domain: 'API',
    titleEn: 'Shadow Unversioned Endpoint',
    titleVi: 'API Bóng không kiểm soát',
    fixEn: 'OpenAPI 3.1 Gateway Schema Gate',
    fixVi: 'Cổng kiểm định OpenAPI 3.1 Gateway',
    weight: 6,
    defaultMitigated: false,
  },
] as const;

export function moveErdTable(
  tables: readonly ErdTableNode[],
  tableId: ErdTableId,
  x: number,
  y: number,
): ErdTableNode[] {
  const clampedX = Math.max(16, Math.min(620, Math.round(x)));
  const clampedY = Math.max(16, Math.min(285, Math.round(y)));
  return tables.map((t) => (t.id === tableId ? { ...t, x: clampedX, y: clampedY } : t));
}

export function toggleEdgeCoveringIndex(
  edges: readonly ErdRelationEdge[],
  edgeId: string,
): ErdRelationEdge[] {
  return edges.map((e) =>
    e.id === edgeId ? { ...e, hasCoveringIndex: !e.hasCoveringIndex } : e,
  );
}

export function autoIndexAllEdges(edges: readonly ErdRelationEdge[]): ErdRelationEdge[] {
  return edges.map((e) => ({ ...e, hasCoveringIndex: true }));
}

export function addOrToggleCustomEdge(
  edges: readonly ErdRelationEdge[],
  fromTable: ErdTableId,
  toTable: ErdTableId,
): ErdRelationEdge[] {
  if (fromTable === toTable) return [...edges];
  const exists = edges.some(
    (e) =>
      (e.fromTable === fromTable && e.toTable === toTable) ||
      (e.fromTable === toTable && e.toTable === fromTable),
  );
  if (exists) return [...edges];
  return [
    ...edges,
    {
      id: `e-custom-${fromTable}-${toTable}`,
      fromTable,
      fromCol: `${toTable.replace(/s$/, '')}_id`,
      toTable,
      toCol: 'id',
      joinType: 'LEFT JOIN',
      hasCoveringIndex: false,
    },
  ];
}

export function evaluateErdJoinPlan(
  tables: readonly ErdTableNode[],
  edges: readonly ErdRelationEdge[],
): ErdJoinPlanResult {
  const tableMap = new Map(tables.map((t) => [t.id, t]));
  let estimatedRowsScanned = 1_200;
  let estimatedLatencyMs = 2.4;
  let indexedEdgesCount = 0;
  const recommendedDdl: string[] = [];

  for (const edge of edges) {
    const fromTbl = tableMap.get(edge.fromTable);
    const rowScale = fromTbl ? fromTbl.rows : 100_000;
    if (edge.hasCoveringIndex) {
      indexedEdgesCount += 1;
      estimatedRowsScanned += Math.round(Math.log2(Math.max(2, rowScale)) * 38);
      estimatedLatencyMs += 0.85;
    } else {
      estimatedRowsScanned += Math.round(rowScale * 0.42);
      estimatedLatencyMs += Math.round((rowScale / 55_000) * 10) / 10;
      recommendedDdl.push(
        `CREATE INDEX CONCURRENTLY idx_${edge.fromTable}_${edge.fromCol} ON ${edge.fromTable}(${edge.fromCol});`,
      );
    }
  }

  const usesSeqScan = indexedEdgesCount < edges.length;
  const joinClauses = edges
    .map(
      (e) =>
        `${e.joinType} ${e.toTable} ON ${e.fromTable}.${e.fromCol} = ${e.toTable}.${e.toCol}`,
    )
    .join('\n  ');

  const sqlQuery = `SELECT o.id, u.tier, o.total_vnd, p.status\nFROM orders o\n  ${joinClauses}\nWHERE o.total_vnd > 500000\nLIMIT 50;`;

  const grade: ErdJoinPlanResult['grade'] =
    !usesSeqScan
      ? 'A+ INDEX-ONLY'
      : indexedEdgesCount >= Math.ceil(edges.length / 2)
        ? 'B+ PARTIAL'
        : 'D SEQ-SCAN RISK';

  return {
    sqlQuery,
    estimatedRowsScanned,
    estimatedLatencyMs: Math.round(estimatedLatencyMs * 10) / 10,
    usesSeqScan,
    indexedEdgesCount,
    totalEdgesCount: edges.length,
    recommendedDdl,
    grade,
  };
}

export function evaluateOwaspRadar(
  mitigatedMap: Record<OwaspProbeId, boolean>,
): OwaspRadarResult {
  let score = 0;
  let blockedCount = 0;

  const probes = OWASP_PROBE_SPECS.map((spec) => {
    const mitigated = Boolean(mitigatedMap[spec.id]);
    if (mitigated) {
      score += spec.weight;
      blockedCount += 1;
    }
    return {
      ...spec,
      mitigated,
      statusLabel: mitigated ? ('BLOCKED 403/429' as const) : ('VULNERABLE 200' as const),
      latencyOverheadMs: mitigated ? 0.4 : 0,
    };
  });

  const exposedCount = probes.length - blockedCount;
  const posture: OwaspRadarResult['posture'] =
    score >= 100 ? 'ZERO-TRUST 100/100' : score >= 65 ? 'GUARDED' : 'CRITICAL EXPOSURE';

  return {
    securityScore: score,
    blockedCount,
    exposedCount,
    posture,
    probes,
  };
}

export function createDefaultMitigationMap(allHardened = false): Record<OwaspProbeId, boolean> {
  return {
    bola_idor: true,
    broken_auth_jwt: allHardened,
    rate_limit_ddos: true,
    sql_injection: allHardened,
    ssrf_metadata: allHardened,
  };
}

export function createDefaultOwasp10Map(allHardened = false): Record<Owasp10VectorId, boolean> {
  const map = {} as Record<Owasp10VectorId, boolean>;
  for (const spec of OWASP_10_VECTOR_SPECS) {
    map[spec.id] = allHardened ? true : spec.defaultMitigated;
  }
  return map;
}

export function toggleOwasp10Vector(
  map: Readonly<Record<Owasp10VectorId, boolean>>,
  id: Owasp10VectorId,
): Record<Owasp10VectorId, boolean> {
  return { ...map, [id]: !map[id] };
}

export function evaluateOwasp10Radar(
  mitigatedMap: Readonly<Record<Owasp10VectorId, boolean>>,
): Owasp10RadarResult {
  let score = 0;
  let blockedCount = 0;

  const vectors = OWASP_10_VECTOR_SPECS.map((spec) => {
    const mitigated = Boolean(mitigatedMap[spec.id]);
    if (mitigated) {
      score += spec.weight;
      blockedCount += 1;
    }
    return {
      ...spec,
      mitigated,
      statusLabel: mitigated ? ('SHIELDED 403' as const) : ('EXPOSED 200' as const),
    };
  });

  const exposedCount = vectors.length - blockedCount;
  const posture: Owasp10RadarResult['posture'] =
    score >= 100 ? 'ZERO-TRUST 100/100' : score >= 65 ? 'GUARDED' : 'CRITICAL EXPOSURE';

  return {
    securityScore: score,
    blockedCount,
    exposedCount,
    totalVectors: vectors.length,
    posture,
    vectors,
  };
}

// ---------------------------------------------------------------------------
// v8.0 FinOps Pipeline DAG Evaluator (70B LLM Serving + K8s HPA + Cloud TCO)
// ---------------------------------------------------------------------------

export const FINOPS_QUANT_ORDER: readonly FinOpsQuantId[] = ['FP16', 'FP8', 'INT4', 'NVFP4'];
export const FINOPS_BURST_ORDER: readonly FinOpsBurstId[] = ['steady', 'peak', 'flash_sale'];
export const FINOPS_CLOUD_ORDER: readonly FinOpsCloudId[] = [
  'aws_h100',
  'gcp_h200',
  'baremetal_b200',
];

export const INITIAL_FINOPS_DAG_STATE: FinOpsDagState = {
  quantization: 'FP8',
  trafficBurst: 'peak',
  cloudCluster: 'aws_h100',
  promptGuardStrict: true,
};

interface QuantProfile {
  bytesPerParam: number;
  kvFactor: number;
  baseTokPerSec: number;
}

const QUANT_PROFILES: Readonly<Record<FinOpsQuantId, QuantProfile>> = {
  FP16: { bytesPerParam: 2.0, kvFactor: 1.0, baseTokPerSec: 64 },
  FP8: { bytesPerParam: 1.0, kvFactor: 0.58, baseTokPerSec: 122 },
  INT4: { bytesPerParam: 0.55, kvFactor: 0.42, baseTokPerSec: 176 },
  NVFP4: { bytesPerParam: 0.5, kvFactor: 0.36, baseTokPerSec: 240 },
};

interface BurstProfile {
  rps: number;
  tokensPerReq: number;
  labelEn: string;
  labelVi: string;
}

const BURST_PROFILES: Readonly<Record<FinOpsBurstId, BurstProfile>> = {
  steady: { rps: 45, tokensPerReq: 340, labelEn: 'Steady 45 RPS', labelVi: 'Ổn định 45 RPS' },
  peak: { rps: 140, tokensPerReq: 360, labelEn: 'Peak 140 RPS', labelVi: 'Cao điểm 140 RPS' },
  flash_sale: {
    rps: 320,
    tokensPerReq: 400,
    labelEn: 'Burst 320 RPS',
    labelVi: 'Đột biến 320 RPS',
  },
};

interface CloudClusterProfile {
  label: string;
  vramPerGpuGb: number;
  usdPerGpuHour: number;
  throughputMul: number;
  fixedK8sMonthlyUsd: number;
}

const CLOUD_CLUSTERS: Readonly<Record<FinOpsCloudId, CloudClusterProfile>> = {
  aws_h100: {
    label: 'AWS EKS H100 80GB',
    vramPerGpuGb: 80,
    usdPerGpuHour: 3.95,
    throughputMul: 1.0,
    fixedK8sMonthlyUsd: 420,
  },
  gcp_h200: {
    label: 'GCP GKE H200 141GB',
    vramPerGpuGb: 141,
    usdPerGpuHour: 4.65,
    throughputMul: 1.28,
    fixedK8sMonthlyUsd: 380,
  },
  baremetal_b200: {
    label: 'Bare-Metal B200 192GB',
    vramPerGpuGb: 192,
    usdPerGpuHour: 3.4,
    throughputMul: 1.72,
    fixedK8sMonthlyUsd: 260,
  },
};

export function cycleFinOpsQuant(current: FinOpsQuantId): FinOpsQuantId {
  const idx = FINOPS_QUANT_ORDER.indexOf(current);
  return FINOPS_QUANT_ORDER[(idx + 1) % FINOPS_QUANT_ORDER.length];
}

export function cycleFinOpsBurst(current: FinOpsBurstId): FinOpsBurstId {
  const idx = FINOPS_BURST_ORDER.indexOf(current);
  return FINOPS_BURST_ORDER[(idx + 1) % FINOPS_BURST_ORDER.length];
}

export function cycleFinOpsCloud(current: FinOpsCloudId): FinOpsCloudId {
  const idx = FINOPS_CLOUD_ORDER.indexOf(current);
  return FINOPS_CLOUD_ORDER[(idx + 1) % FINOPS_CLOUD_ORDER.length];
}

export function toggleFinOpsPromptGuard(state: FinOpsDagState): FinOpsDagState {
  return { ...state, promptGuardStrict: !state.promptGuardStrict };
}

function evaluateRawFinOpsCost(state: FinOpsDagState) {
  const quant = QUANT_PROFILES[state.quantization];
  const burst = BURST_PROFILES[state.trafficBurst];
  const cloud = CLOUD_CLUSTERS[state.cloudCluster];

  const modelParamsB = 70;
  const weightsVramGb = Math.round(modelParamsB * quant.bytesPerParam * 10) / 10;
  const kvCacheVramGb = Math.round((13.5 + burst.rps * 0.06) * quant.kvFactor * 10) / 10;
  const cudaOverheadGb = 3.2;
  const totalVramPerReplicaGb = Math.round((weightsVramGb + kvCacheVramGb + cudaOverheadGb) * 10) / 10;

  // Tensor-parallel GPU sizing per vLLM replica (minimum GPUs to host weights; FP16 on 2x80GB triggers tight/OOM!)
  const sizingFactor = state.quantization === 'FP16' ? 1.0 : 1.25;
  const minGpusForWeights = Math.max(1, Math.ceil((weightsVramGb * sizingFactor) / cloud.vramPerGpuGb));
  const gpusPerReplica =
    minGpusForWeights <= 1 ? 1 : minGpusForWeights <= 2 ? 2 : minGpusForWeights <= 4 ? 4 : 8;
  const gpuCapacityPerReplicaGb = gpusPerReplica * cloud.vramPerGpuGb;
  const oomHeadroomPct =
    Math.round(((gpuCapacityPerReplicaGb - totalVramPerReplicaGb) / gpuCapacityPerReplicaGb) * 1000) /
    10;

  const cacheHitPct = state.promptGuardStrict ? 62 : 12;
  const guardLatencyMs = state.promptGuardStrict ? 4.2 : 0.8;
  const blockedInjectionsPerMin = state.promptGuardStrict ? Math.round(burst.rps * 0.45) : 0;

  // Effective compute factor after prompt prefix caching
  const effectiveComputeFactor = 1 - (cacheHitPct / 100) * 0.62;
  const rawDemandTokPerSec = burst.rps * burst.tokensPerReq;
  const effectiveDemandTokPerSec = rawDemandTokPerSec * effectiveComputeFactor;

  // Continuous batching throughput per vLLM replica (batching multiplier ~14x single-stream)
  const tokensPerSecPerReplica = Math.round(
    quant.baseTokPerSec * cloud.throughputMul * (1 + (gpusPerReplica - 1) * 0.62) * 34,
  );
  const hpaReplicas = Math.max(
    1,
    Math.min(48, Math.ceil(effectiveDemandTokPerSec / Math.max(1, tokensPerSecPerReplica * 0.78))),
  );
  const totalGpus = hpaReplicas * gpusPerReplica;
  const aggregateTokensPerSec = Math.round(hpaReplicas * tokensPerSecPerReplica);

  const monthlyHours = 730;
  const monthlyTcoUsd = Math.round(
    totalGpus * cloud.usdPerGpuHour * monthlyHours + cloud.fixedK8sMonthlyUsd,
  );
  const monthlyServedTokensMillions = Math.max(
    1,
    (rawDemandTokPerSec * 3600 * monthlyHours) / 1_000_000,
  );
  const costPer1MTokensUsd =
    Math.round((monthlyTcoUsd / monthlyServedTokensMillions) * 1000) / 1000;

  return {
    quant,
    burst,
    cloud,
    weightsVramGb,
    kvCacheVramGb,
    totalVramPerReplicaGb,
    gpuCapacityPerReplicaGb,
    gpusPerReplica,
    oomHeadroomPct,
    cacheHitPct,
    guardLatencyMs,
    blockedInjectionsPerMin,
    tokensPerSecPerReplica,
    hpaReplicas,
    totalGpus,
    aggregateTokensPerSec,
    costPer1MTokensUsd,
    monthlyTcoUsd,
  };
}

export function evaluateFinOpsDag(state: FinOpsDagState): FinOpsDagResult {
  const cur = evaluateRawFinOpsCost(state);
  const fp16Baseline = evaluateRawFinOpsCost({ ...state, quantization: 'FP16' });
  const savingsVsFp16Pct =
    fp16Baseline.monthlyTcoUsd > 0
      ? Math.max(
          0,
          Math.round(
            ((fp16Baseline.monthlyTcoUsd - cur.monthlyTcoUsd) / fp16Baseline.monthlyTcoUsd) * 100,
          ),
        )
      : 0;

  const oomRisk: FinOpsDagResult['oomRisk'] =
    cur.oomHeadroomPct < 12 ? 'CRITICAL' : cur.oomHeadroomPct < 25 ? 'TIGHT' : 'SAFE';

  const stages: FinOpsStageTelemetry[] = [
    {
      id: 'prompt-guard',
      index: '01',
      titleEn: 'Prompt Guard',
      titleVi: 'Prompt Guard',
      primaryMetric: state.promptGuardStrict
        ? `CACHE ${cur.cacheHitPct}%`
        : `BYPASS ${cur.cacheHitPct}%`,
      secondaryMetric: state.promptGuardStrict
        ? `${cur.blockedInjectionsPerMin}/m blocked · +${cur.guardLatencyMs}ms`
        : 'LLM01 Unprotected · Low Cache',
      actionHintEn: 'Click: Toggle Guard',
      actionHintVi: 'Bấm: Bật/Tắt Guard',
      status: state.promptGuardStrict ? 'healthy' : 'warn',
      accent: '#06b6d4',
    },
    {
      id: 'vllm-pool',
      index: '02',
      titleEn: 'vLLM GPU Pool',
      titleVi: 'Cụm GPU vLLM',
      primaryMetric: `${state.quantization} · ${cur.totalVramPerReplicaGb} GB`,
      secondaryMetric: `Cap ${cur.gpuCapacityPerReplicaGb} GB (${cur.gpusPerReplica}x GPU)`,
      actionHintEn: 'Click: Cycle Quant',
      actionHintVi: 'Bấm: Đổi Quant',
      status: oomRisk === 'CRITICAL' ? 'critical' : oomRisk === 'TIGHT' ? 'warn' : 'healthy',
      accent: '#f59e0b',
    },
    {
      id: 'k8s-hpa',
      index: '03',
      titleEn: 'K8s HPA Scale',
      titleVi: 'Tự Co Giãn K8s HPA',
      primaryMetric: `${cur.hpaReplicas} Pods · ${cur.burst.rps} RPS`,
      secondaryMetric: `OOM Headroom ${cur.oomHeadroomPct >= 0 ? '+' : ''}${cur.oomHeadroomPct}%`,
      actionHintEn: 'Click: Burst RPS',
      actionHintVi: 'Bấm: Đổi tải RPS',
      status: oomRisk === 'CRITICAL' ? 'critical' : cur.hpaReplicas >= 12 ? 'warn' : 'healthy',
      accent: '#8b5cf6',
    },
    {
      id: 'cloud-tco',
      index: '04',
      titleEn: 'Cloud TCO',
      titleVi: 'Chi Phí Cloud TCO',
      primaryMetric: `$${cur.costPer1MTokensUsd.toFixed(3)} / 1M tok`,
      secondaryMetric: `$${cur.monthlyTcoUsd.toLocaleString('en-US')}/mo · -${savingsVsFp16Pct}%`,
      actionHintEn: 'Click: Cycle Cloud',
      actionHintVi: 'Bấm: Đổi Cụm Cloud',
      status: cur.costPer1MTokensUsd <= 0.12 ? 'healthy' : cur.costPer1MTokensUsd <= 0.25 ? 'warn' : 'critical',
      accent: '#10b981',
    },
  ];

  return {
    state,
    modelLabel: 'Llama-3.3-70B / Qwen-3-72B',
    quantization: state.quantization,
    cloudLabel: cur.cloud.label,
    rps: cur.burst.rps,
    cacheHitPct: cur.cacheHitPct,
    guardLatencyMs: cur.guardLatencyMs,
    blockedInjectionsPerMin: cur.blockedInjectionsPerMin,
    weightsVramGb: cur.weightsVramGb,
    kvCacheVramGb: cur.kvCacheVramGb,
    totalVramPerReplicaGb: cur.totalVramPerReplicaGb,
    gpuCapacityPerReplicaGb: cur.gpuCapacityPerReplicaGb,
    gpusPerReplica: cur.gpusPerReplica,
    oomHeadroomPct: cur.oomHeadroomPct,
    oomRisk,
    tokensPerSecPerReplica: cur.tokensPerSecPerReplica,
    hpaReplicas: cur.hpaReplicas,
    totalGpus: cur.totalGpus,
    aggregateTokensPerSec: cur.aggregateTokensPerSec,
    costPer1MTokensUsd: cur.costPer1MTokensUsd,
    monthlyTcoUsd: cur.monthlyTcoUsd,
    savingsVsFp16Pct,
    stages,
  };
}
