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

export function moveErdTable(
  tables: readonly ErdTableNode[],
  tableId: ErdTableId,
  x: number,
  y: number
): ErdTableNode[] {
  const clampedX = Math.max(16, Math.min(620, Math.round(x)));
  const clampedY = Math.max(16, Math.min(285, Math.round(y)));
  return tables.map((t) => (t.id === tableId ? { ...t, x: clampedX, y: clampedY } : t));
}

export function toggleEdgeCoveringIndex(
  edges: readonly ErdRelationEdge[],
  edgeId: string
): ErdRelationEdge[] {
  return edges.map((e) =>
    e.id === edgeId ? { ...e, hasCoveringIndex: !e.hasCoveringIndex } : e
  );
}

export function autoIndexAllEdges(edges: readonly ErdRelationEdge[]): ErdRelationEdge[] {
  return edges.map((e) => ({ ...e, hasCoveringIndex: true }));
}

export function addOrToggleCustomEdge(
  edges: readonly ErdRelationEdge[],
  fromTable: ErdTableId,
  toTable: ErdTableId
): ErdRelationEdge[] {
  if (fromTable === toTable) return [...edges];
  const exists = edges.some(
    (e) =>
      (e.fromTable === fromTable && e.toTable === toTable) ||
      (e.fromTable === toTable && e.toTable === fromTable)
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
  edges: readonly ErdRelationEdge[]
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
      estimatedLatencyMs += 0.95;
    } else {
      estimatedRowsScanned += Math.round(rowScale * 0.42);
      estimatedLatencyMs += Math.round((rowScale / 55_000) * 10) / 10;
      recommendedDdl.push(
        `CREATE INDEX CONCURRENTLY idx_${edge.fromTable}_${edge.fromCol} ON ${edge.fromTable}(${edge.fromCol});`
      );
    }
  }

  const usesSeqScan = indexedEdgesCount < edges.length;
  const joinClauses = edges
    .map(
      (e) =>
        `${e.joinType} ${e.toTable} ON ${e.fromTable}.${e.fromCol} = ${e.toTable}.${e.toCol}`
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
  mitigatedMap: Record<OwaspProbeId, boolean>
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
    bola_idor: allHardened ? true : true,
    broken_auth_jwt: allHardened ? true : false,
    rate_limit_ddos: allHardened ? true : true,
    sql_injection: allHardened ? true : false,
    ssrf_metadata: allHardened ? true : false,
  };
}
