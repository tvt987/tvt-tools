export type OpenApiAuditGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
export type OpenApiRuleSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';

export type OpenApiRuleId =
  | 'https-only-servers'
  | 'security-schemes-enforced'
  | 'idempotency-key-mutations'
  | 'rfc7807-problem-details'
  | 'pagination-collection-limits'
  | 'no-query-string-secrets'
  | 'api-versioning-prefix'
  | 'explicit-429-rate-limit'
  | 'strict-string-bounds'
  | 'health-readiness-probe';

export interface OpenApiRuleResult {
  id: OpenApiRuleId;
  code: string;
  owaspRef: string;
  category: string;
  severity: OpenApiRuleSeverity;
  weight: number;
  earned: number;
  passed: boolean;
  titleEn: string;
  titleVi: string;
  summaryEn: string;
  summaryVi: string;
  remediationEn: string;
  remediationVi: string;
  failingPaths: string[];
}

export interface OpenApiAuditSummary {
  specTitle: string;
  specVersion: string;
  openApiVersion: string;
  routeCount: number;
  operationCount: number;
  passedCount: number;
  failedCount: number;
}

export interface OpenApiAuditResult {
  valid: boolean;
  error: string | null;
  score: number;
  maxScore: number;
  grade: OpenApiAuditGrade;
  verdictEn: string;
  verdictVi: string;
  summary: OpenApiAuditSummary;
  rules: OpenApiRuleResult[];
}

export interface OpenApiAuditPreset {
  id: string;
  nameEn: string;
  nameVi: string;
  badge: string;
  expectedHint: string;
  specJson: string;
}

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'] as const;
const PROBE_PATH_RE = /^\/(?:api\/v\d+\/)?(?:health|healthz|ready|readyz|live|livez|status|metrics)(?:\/[a-z0-9_-]+)?$/i;
const VERSIONED_PATH_RE = /^\/api\/v\d+\//i;
const SERVER_VERSIONED_RE = /\/(?:api\/)?v\d+\/?$/i;
const SENSITIVE_QUERY_RE =
  /^(?:api[_-]?key|apikey|token|access[_-]?token|refresh[_-]?token|id[_-]?token|secret|client[_-]?secret|password|passwd|pwd|jwt|bearer|auth|authorization|session[_-]?id|private[_-]?key|signature|sig)$/i;
const IDEMPOTENCY_HEADER_RE = /^(?:x-)?idempotency[-_]?key$/i;
const MUTATING_PAYMENT_PATH_RE =
  /(?:payment|order|checkout|charge|refund|transfer|payout|billing|invoice|webhook|subscription|voucher|transaction)/i;
const PAGINATION_LIMIT_RE = /^(?:limit|page[_-]?size|per[_-]?page|max[_-]?results|top|count)$/i;
const BOUNDED_STRING_FORMATS = new Set([
  'uuid',
  'date',
  'date-time',
  'time',
  'ipv4',
  'ipv6',
  'duration',
]);

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function quotePathSegment(key: string): string {
  const escaped = key.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `["${escaped}"]`;
}

function resolveRef(root: JsonRecord, candidate: unknown, seen = new Set<string>()): unknown {
  if (!isRecord(candidate) || typeof candidate.$ref !== 'string') {
    return candidate;
  }
  const ref = candidate.$ref;
  if (!ref.startsWith('#/') || seen.has(ref)) {
    return candidate;
  }
  seen.add(ref);
  const parts = ref
    .slice(2)
    .split('/')
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));

  let current: unknown = root;
  for (const part of parts) {
    if (!isRecord(current) || !(part in current)) {
      return candidate;
    }
    current = current[part];
  }
  return resolveRef(root, current, seen);
}

function getGradeForScore(score: number): {
  grade: OpenApiAuditGrade;
  verdictEn: string;
  verdictVi: string;
} {
  if (score >= 95) {
    return {
      grade: 'A+',
      verdictEn: 'Production Hardened',
      verdictVi: 'Chuẩn Production Khắt Khe',
    };
  }
  if (score >= 90) {
    return {
      grade: 'A',
      verdictEn: 'Enterprise Ready',
      verdictVi: 'Sẵn Sàng Doanh Nghiệp',
    };
  }
  if (score >= 80) {
    return {
      grade: 'B',
      verdictEn: 'Solid — Minor Hardening Gaps',
      verdictVi: 'Khá Tốt — Còn Thiếu Sót Nhỏ',
    };
  }
  if (score >= 70) {
    return {
      grade: 'C',
      verdictEn: 'Fair — Remediation Recommended',
      verdictVi: 'Trung Bình — Cần Bổ Sung Bảo Mật',
    };
  }
  if (score >= 50) {
    return {
      grade: 'D',
      verdictEn: 'High Risk — Security Gaps',
      verdictVi: 'Rủi Ro Cao — Nhiều Lỗ Hổng API',
    };
  }
  return {
    grade: 'F',
    verdictEn: 'Critical Risk — Do Not Ship',
    verdictVi: 'Nguy Hiểm Nghiêm Trọng — Chặn Deploy',
  };
}

export function classifyAuditGrade(score: number): OpenApiAuditGrade {
  return getGradeForScore(score).grade;
}

interface OperationEntry {
  pathKey: string;
  method: string;
  operation: JsonRecord;
  pathItem: JsonRecord;
  isProbe: boolean;
}

function collectOperations(spec: JsonRecord): OperationEntry[] {
  const paths = isRecord(spec.paths) ? spec.paths : {};
  const list: OperationEntry[] = [];
  for (const [pathKey, pathVal] of Object.entries(paths)) {
    if (!isRecord(pathVal)) continue;
    const isProbe = PROBE_PATH_RE.test(pathKey);
    for (const method of HTTP_METHODS) {
      const op = pathVal[method];
      if (!isRecord(op)) continue;
      list.push({ pathKey, method, operation: op, pathItem: pathVal, isProbe });
    }
  }
  return list;
}

function collectMergedParameters(
  spec: JsonRecord,
  entry: OperationEntry,
): { param: JsonRecord; jsonPath: string }[] {
  const out: { param: JsonRecord; jsonPath: string }[] = [];

  if (Array.isArray(entry.pathItem.parameters)) {
    entry.pathItem.parameters.forEach((raw, idx) => {
      const resolved = resolveRef(spec, raw);
      if (isRecord(resolved)) {
        out.push({
          param: resolved,
          jsonPath: `$.paths${quotePathSegment(entry.pathKey)}.parameters[${idx}]`,
        });
      }
    });
  }

  if (Array.isArray(entry.operation.parameters)) {
    entry.operation.parameters.forEach((raw, idx) => {
      const resolved = resolveRef(spec, raw);
      if (isRecord(resolved)) {
        out.push({
          param: resolved,
          jsonPath: `$.paths${quotePathSegment(entry.pathKey)}.${entry.method}.parameters[${idx}]`,
        });
      }
    });
  }

  return out;
}

function schemaContainsStringType(schema: JsonRecord): boolean {
  if (schema.type === 'string') return true;
  if (Array.isArray(schema.type) && schema.type.includes('string')) return true;
  return false;
}

function isStringBounded(schema: JsonRecord): boolean {
  if (typeof schema.maxLength === 'number' && Number.isFinite(schema.maxLength) && schema.maxLength > 0) {
    return true;
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return true;
  }
  if (schema.const !== undefined) {
    return true;
  }
  if (typeof schema.format === 'string' && BOUNDED_STRING_FORMATS.has(schema.format.toLowerCase())) {
    return true;
  }
  return false;
}

function scanUnboundedStrings(
  spec: JsonRecord,
  node: unknown,
  currentPath: string,
  outPaths: Set<string>,
  visitedRefs: Set<string>,
): void {
  if (!isRecord(node)) return;

  if (typeof node.$ref === 'string' && node.$ref.startsWith('#/')) {
    const ref = node.$ref;
    if (visitedRefs.has(ref)) return;
    const resolved = resolveRef(spec, node);
    if (!isRecord(resolved) || resolved === node) return;
    const nextVisited = new Set(visitedRefs);
    nextVisited.add(ref);
    const refJsonPath =
      '$' +
      ref
        .slice(2)
        .split('/')
        .map((seg) => (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(seg) ? `.${seg}` : quotePathSegment(seg)))
        .join('');
    scanUnboundedStrings(spec, resolved, refJsonPath, outPaths, nextVisited);
    return;
  }

  if (schemaContainsStringType(node) && !isStringBounded(node)) {
    outPaths.add(currentPath);
  }

  if (isRecord(node.properties)) {
    for (const [propKey, propSchema] of Object.entries(node.properties)) {
      const childPath = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(propKey)
        ? `${currentPath}.properties.${propKey}`
        : `${currentPath}.properties${quotePathSegment(propKey)}`;
      scanUnboundedStrings(spec, propSchema, childPath, outPaths, visitedRefs);
    }
  }

  if (node.items !== undefined) {
    scanUnboundedStrings(spec, node.items, `${currentPath}.items`, outPaths, visitedRefs);
  }

  for (const composite of ['allOf', 'oneOf', 'anyOf'] as const) {
    if (Array.isArray(node[composite])) {
      node[composite].forEach((sub, idx) => {
        scanUnboundedStrings(spec, sub, `${currentPath}.${composite}[${idx}]`, outPaths, visitedRefs);
      });
    }
  }

  if (isRecord(node.additionalProperties)) {
    scanUnboundedStrings(
      spec,
      node.additionalProperties,
      `${currentPath}.additionalProperties`,
      outPaths,
      visitedRefs,
    );
  }
}

function hasProblemDetailsProperties(spec: JsonRecord, schemaNode: unknown): boolean {
  const resolved = resolveRef(spec, schemaNode);
  if (!isRecord(resolved)) return false;
  if (isRecord(resolved.properties)) {
    const keys = Object.keys(resolved.properties).map((k) => k.toLowerCase());
    if (keys.includes('title') && keys.includes('status')) {
      return true;
    }
  }
  if (Array.isArray(resolved.allOf)) {
    return resolved.allOf.some((item) => hasProblemDetailsProperties(spec, item));
  }
  return false;
}

export function auditOpenApiSpec(rawJson: string): OpenApiAuditResult {
  const emptySummary: OpenApiAuditSummary = {
    specTitle: '—',
    specVersion: '—',
    openApiVersion: '—',
    routeCount: 0,
    operationCount: 0,
    passedCount: 0,
    failedCount: 0,
  };

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      error: `OpenAPI JSON syntax error: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
      score: 0,
      maxScore: 100,
      grade: 'F',
      verdictEn: 'Invalid JSON Input',
      verdictVi: 'JSON Không Hợp Lệ',
      summary: emptySummary,
      rules: [],
    };
  }

  if (!isRecord(parsed)) {
    return {
      valid: false,
      error: 'Root OpenAPI specification must be a JSON object.',
      score: 0,
      maxScore: 100,
      grade: 'F',
      verdictEn: 'Invalid OpenAPI Root',
      verdictVi: 'Cấu Trúc OpenAPI Không Hợp Lệ',
      summary: emptySummary,
      rules: [],
    };
  }

  const spec = parsed;
  const info = isRecord(spec.info) ? spec.info : {};
  const specTitle = typeof info.title === 'string' && info.title.trim() ? info.title.trim() : 'Untitled API';
  const specVersion = typeof info.version === 'string' && info.version.trim() ? info.version.trim() : '0.0.0';
  const openApiVersion =
    typeof spec.openapi === 'string'
      ? spec.openapi
      : typeof spec.swagger === 'string'
        ? `swagger ${spec.swagger}`
        : 'unspecified';

  const pathsObj = isRecord(spec.paths) ? spec.paths : {};
  const routeKeys = Object.keys(pathsObj);
  const operations = collectOperations(spec);
  const businessOps = operations.filter((op) => !op.isProbe);
  const businessPaths = routeKeys.filter((p) => !PROBE_PATH_RE.test(p));

  const rules: OpenApiRuleResult[] = [];

  // Rule 1: HTTPS-only servers (weight 10)
  {
    const fails: string[] = [];
    const servers = Array.isArray(spec.servers) ? spec.servers : [];
    if (servers.length === 0) {
      fails.push('$.servers');
    } else {
      servers.forEach((srv, idx) => {
        if (!isRecord(srv) || typeof srv.url !== 'string' || !/^https:\/\//i.test(srv.url.trim())) {
          fails.push(`$.servers[${idx}].url`);
        }
      });
    }
    const passed = fails.length === 0;
    rules.push({
      id: 'https-only-servers',
      code: 'SEC-01',
      owaspRef: 'OWASP API8:2023',
      category: 'Transport Security',
      severity: 'CRITICAL',
      weight: 10,
      earned: passed ? 10 : 0,
      passed,
      titleEn: 'HTTPS-Only Server Endpoints',
      titleVi: 'Chỉ Cho Phép Máy Chủ HTTPS',
      summaryEn: passed
        ? `All ${servers.length} declared server URLs enforce TLS (https://).`
        : 'Cleartext HTTP server URL or missing servers[] declaration detected.',
      summaryVi: passed
        ? `Toàn bộ ${servers.length} máy chủ khai báo đều bắt buộc mã hóa TLS (https://).`
        : 'Phát hiện máy chủ dùng HTTP không mã hóa hoặc chưa khai báo danh sách servers[].',
      remediationEn: 'Replace every http:// server URL with https:// and enforce HSTS + TLS 1.3 at the edge.',
      remediationVi: 'Thay toàn bộ URL http:// bằng https:// và bật HSTS + TLS 1.3 tại API Gateway.',
      failingPaths: fails,
    });
  }

  // Rule 2: Global / Route securitySchemes enforced (weight 12)
  {
    const fails: string[] = [];
    const components = isRecord(spec.components) ? spec.components : {};
    const schemes = isRecord(components.securitySchemes) ? components.securitySchemes : {};
    const validSchemeNames = Object.entries(schemes)
      .filter(([, v]) => isRecord(v) && typeof v.type === 'string')
      .map(([k]) => k);

    if (validSchemeNames.length === 0) {
      fails.push('$.components.securitySchemes');
    }

    const rootSecurity = Array.isArray(spec.security) ? spec.security : [];
    const hasGlobalAuth = rootSecurity.some(
      (req) => isRecord(req) && Object.keys(req).length > 0,
    );

    if (businessOps.length === 0 && !hasGlobalAuth) {
      fails.push('$.security');
    } else {
      for (const op of businessOps) {
        const opSec = op.operation.security;
        if (Array.isArray(opSec)) {
          const opHasAuth = opSec.some((req) => isRecord(req) && Object.keys(req).length > 0);
          if (!opHasAuth) {
            fails.push(`$.paths${quotePathSegment(op.pathKey)}.${op.method}.security`);
          }
        } else if (!hasGlobalAuth) {
          fails.push(`$.paths${quotePathSegment(op.pathKey)}.${op.method}.security`);
        }
      }
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'security-schemes-enforced',
      code: 'SEC-02',
      owaspRef: 'OWASP API2:2023',
      category: 'Authentication',
      severity: 'CRITICAL',
      weight: 12,
      earned: passed ? 12 : 0,
      passed,
      titleEn: 'Global / Route securitySchemes Enforced',
      titleVi: 'Bắt Buộc Khai Báo & Áp Dụng securitySchemes',
      summaryEn: passed
        ? `Defined ${validSchemeNames.length} security scheme(s) (${validSchemeNames.join(', ')}) covering all ${businessOps.length} business operations.`
        : 'Missing components.securitySchemes or unprotected business operations without security requirements.',
      summaryVi: passed
        ? `Đã khai báo ${validSchemeNames.length} cơ chế xác thực (${validSchemeNames.join(', ')}) phủ kín ${businessOps.length} endpoint nghiệp vụ.`
        : 'Thiếu components.securitySchemes hoặc còn endpoint nghiệp vụ mở công khai không yêu cầu xác thực.',
      remediationEn: 'Define OAuth2/JWT Bearer or HMAC schemes in components.securitySchemes and apply global or per-route security.',
      remediationVi: 'Khai báo Bearer JWT / OAuth2 trong components.securitySchemes và áp dụng security toàn cục hoặc từng route.',
      failingPaths: fails,
    });
  }

  // Rule 3: Idempotency-Key on POST payments/orders/webhooks (weight 10)
  {
    const fails: string[] = [];
    const postOps = businessOps.filter((op) => op.method === 'post');
    const criticalPosts = postOps.filter((op) => MUTATING_PAYMENT_PATH_RE.test(op.pathKey));
    const targetPosts = criticalPosts.length > 0 ? criticalPosts : postOps;

    for (const op of targetPosts) {
      const merged = collectMergedParameters(spec, op);
      const hasIdempotency = merged.some(
        ({ param }) =>
          param.in === 'header' &&
          typeof param.name === 'string' &&
          IDEMPOTENCY_HEADER_RE.test(param.name.trim()),
      );
      if (!hasIdempotency) {
        fails.push(`$.paths${quotePathSegment(op.pathKey)}.post.parameters`);
      }
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'idempotency-key-mutations',
      code: 'REL-03',
      owaspRef: 'OWASP API6:2023',
      category: 'Idempotency & Replay',
      severity: 'HIGH',
      weight: 10,
      earned: passed ? 10 : 0,
      passed,
      titleEn: 'Idempotency-Key on POST Payments / Orders',
      titleVi: 'Bắt Buộc Header Idempotency-Key Cho POST Thanh Toán / Đơn Hàng',
      summaryEn: passed
        ? targetPosts.length > 0
          ? `All ${targetPosts.length} mutating POST flow(s) require an Idempotency-Key header.`
          : 'No mutating POST endpoints require idempotency headers.'
        : 'State-mutating POST payment/order/webhook endpoints lack an Idempotency-Key header against duplicate retries.',
      summaryVi: passed
        ? targetPosts.length > 0
          ? `Toàn bộ ${targetPosts.length} endpoint POST tạo giao dịch đều yêu cầu header Idempotency-Key.`
          : 'Không có endpoint POST tạo giao dịch nào cần kiểm tra.'
        : 'Endpoint POST tạo đơn hàng/thanh toán thiếu header Idempotency-Key, dễ gây trừ tiền hoặc tạo đơn lặp khi retry.',
      remediationEn: 'Add a required Idempotency-Key (UUID v4/v7) header parameter backed by Redis SETNX / DB unique key.',
      remediationVi: 'Thêm header bắt buộc Idempotency-Key (UUID) kết hợp khóa chống trùng Redis SETNX / Unique Index.',
      failingPaths: fails,
    });
  }

  // Rule 4: RFC 7807 ProblemDetails error schema (weight 10)
  {
    const fails: string[] = [];
    const components = isRecord(spec.components) ? spec.components : {};
    const schemas = isRecord(components.schemas) ? components.schemas : {};

    const hasProblemSchemaInComponents = Object.entries(schemas).some(
      ([name, val]) => /problem/i.test(name) && hasProblemDetailsProperties(spec, val),
    );
    if (!hasProblemSchemaInComponents) {
      fails.push('$.components.schemas.ProblemDetails');
    }

    let errorRespCount = 0;
    for (const op of businessOps) {
      const responses = isRecord(op.operation.responses) ? op.operation.responses : {};
      for (const [statusCode, rawResp] of Object.entries(responses)) {
        if (!/^(?:4\d\d|5\d\d|default)$/i.test(statusCode)) continue;
        errorRespCount++;
        const resp = resolveRef(spec, rawResp);
        const content = isRecord(resp) && isRecord(resp.content) ? resp.content : {};
        const problemMedia = content['application/problem+json'];
        const hasMediaType = isRecord(problemMedia);
        const hasProblemSchema =
          hasMediaType &&
          (problemMedia.schema === undefined || hasProblemDetailsProperties(spec, problemMedia.schema));

        if (!hasMediaType || !hasProblemSchema) {
          fails.push(`$.paths${quotePathSegment(op.pathKey)}.${op.method}.responses${quotePathSegment(statusCode)}`);
        }
      }
    }

    if (errorRespCount === 0 && businessOps.length > 0) {
      fails.push('$.paths[*].*.responses["400"]');
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'rfc7807-problem-details',
      code: 'API-04',
      owaspRef: 'RFC 7807 / API8:2023',
      category: 'Error Contract',
      severity: 'MEDIUM',
      weight: 10,
      earned: passed ? 10 : 0,
      passed,
      titleEn: 'RFC 7807 ProblemDetails Error Schema',
      titleVi: 'Chuẩn Lỗi RFC 7807 ProblemDetails (application/problem+json)',
      summaryEn: passed
        ? `ProblemDetails schema defined and ${errorRespCount} error response(s) conform to application/problem+json.`
        : 'Error responses lack RFC 7807 ProblemDetails schema or application/problem+json content type.',
      summaryVi: passed
        ? `Đã chuẩn hóa schema ProblemDetails và ${errorRespCount} mã lỗi trả về đúng application/problem+json.`
        : 'Phản hồi lỗi 4xx/5xx chưa dùng chuẩn RFC 7807 (application/problem+json + ProblemDetails).',
      remediationEn: 'Standardize 4xx/5xx responses with application/problem+json containing type, title, status, detail, and traceId.',
      remediationVi: 'Chuẩn hóa mọi lỗi 4xx/5xx về application/problem+json gồm type, title, status, detail và traceId.',
      failingPaths: fails,
    });
  }

  // Rule 5: Pagination limits on GET collections (weight 10)
  {
    const fails: string[] = [];
    const getCollections = businessOps.filter((op) => {
      if (op.method !== 'get') return false;
      const trimmed = op.pathKey.replace(/\/+$/, '');
      const lastSeg = trimmed.split('/').pop() ?? '';
      return !(lastSeg.startsWith('{') && lastSeg.endsWith('}'));
    });

    for (const op of getCollections) {
      const merged = collectMergedParameters(spec, op);
      const hasBoundedLimit = merged.some(({ param }) => {
        if (param.in !== 'query' || typeof param.name !== 'string') return false;
        if (!PAGINATION_LIMIT_RE.test(param.name.trim())) return false;
        const schema = resolveRef(spec, param.schema);
        if (!isRecord(schema)) return false;
        const maxVal = schema.maximum;
        return typeof maxVal === 'number' && Number.isFinite(maxVal) && maxVal > 0 && maxVal <= 1000;
      });
      if (!hasBoundedLimit) {
        fails.push(`$.paths${quotePathSegment(op.pathKey)}.get.parameters`);
      }
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'pagination-collection-limits',
      code: 'RES-05',
      owaspRef: 'OWASP API4:2023',
      category: 'Resource Limits',
      severity: 'HIGH',
      weight: 10,
      earned: passed ? 10 : 0,
      passed,
      titleEn: 'Bounded Pagination Limits on GET Collections',
      titleVi: 'Giới Hạn Phân Trang (max limit) Cho GET Danh Sách',
      summaryEn: passed
        ? getCollections.length > 0
          ? `All ${getCollections.length} GET collection route(s) enforce bounded pagination limits.`
          : 'No unbounded GET collection endpoints detected.'
        : 'GET collection endpoints lack bounded limit/pageSize query parameters (risk of full-table OOM dumps).',
      summaryVi: passed
        ? getCollections.length > 0
          ? `Tất cả ${getCollections.length} endpoint GET danh sách đều giới hạn trần limit/pageSize an toàn.`
          : 'Không phát hiện endpoint GET danh sách bị bỏ ngỏ giới hạn.'
        : 'Endpoint GET danh sách thiếu tham số limit/pageSize kèm maximum, dễ gây nghẽn RAM và DoS cơ sở dữ liệu.',
      remediationEn: 'Add query parameter limit/pageSize (integer, minimum: 1, maximum: 100) + cursor pagination on every collection.',
      remediationVi: 'Thêm tham số query limit/pageSize (integer, minimum: 1, maximum: 100) kèm cursor pagination.',
      failingPaths: fails,
    });
  }

  // Rule 6: No sensitive tokens in query parameters (weight 12)
  {
    const fails: string[] = [];
    for (const op of operations) {
      const merged = collectMergedParameters(spec, op);
      for (const { param, jsonPath } of merged) {
        if (param.in === 'query' && typeof param.name === 'string') {
          if (SENSITIVE_QUERY_RE.test(param.name.trim())) {
            fails.push(`${jsonPath} (query:${param.name.trim()})`);
          }
        }
      }
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'no-query-string-secrets',
      code: 'SEC-06',
      owaspRef: 'OWASP API2 / API3:2023',
      category: 'Credential Hygiene',
      severity: 'CRITICAL',
      weight: 12,
      earned: passed ? 12 : 0,
      passed,
      titleEn: 'No Sensitive Tokens or Keys in Query Params',
      titleVi: 'Cấm Truyền Token / API Key Qua Query String',
      summaryEn: passed
        ? 'Zero API keys, tokens, or secrets exposed in URL query parameters.'
        : 'Sensitive credentials passed via URL query strings leak into proxy logs, browser history, and Referer headers.',
      summaryVi: passed
        ? 'Không phát hiện token, api_key hay mật khẩu rò rỉ trên tham số URL query.'
        : 'Phát hiện api_key/token nằm trong URL query — rủi ro lộ bí mật qua access log, proxy và lịch sử trình duyệt.',
      remediationEn: 'Move all tokens and API keys to Authorization: Bearer or dedicated request headers over HTTPS.',
      remediationVi: 'Chuyển toàn bộ token/API key sang header Authorization: Bearer hoặc header chuyên biệt qua HTTPS.',
      failingPaths: fails,
    });
  }

  // Rule 7: Explicit URI versioning prefix /api/v1/ (weight 8)
  {
    const fails: string[] = [];
    const servers = Array.isArray(spec.servers) ? spec.servers : [];
    const serversAlreadyVersioned =
      servers.length > 0 &&
      servers.every((s) => isRecord(s) && typeof s.url === 'string' && SERVER_VERSIONED_RE.test(s.url.trim()));

    if (businessPaths.length === 0) {
      fails.push('$.paths');
    } else {
      for (const p of businessPaths) {
        const ok = VERSIONED_PATH_RE.test(p) || (serversAlreadyVersioned && p.startsWith('/'));
        if (!ok) {
          fails.push(`$.paths${quotePathSegment(p)}`);
        }
      }
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'api-versioning-prefix',
      code: 'API-07',
      owaspRef: 'OWASP API9:2023',
      category: 'API Lifecycle',
      severity: 'MEDIUM',
      weight: 8,
      earned: passed ? 8 : 0,
      passed,
      titleEn: 'Explicit URI Versioning Prefix (/api/v1/)',
      titleVi: 'Đánh Phiên Bản Đường Dẫn Rõ Ràng (/api/v1/)',
      summaryEn: passed
        ? `All ${businessPaths.length} business route(s) follow explicit URI versioning.`
        : 'Unversioned business routes make breaking-change rollouts and shadow-API deprecation unsafe.',
      summaryVi: passed
        ? `Toàn bộ ${businessPaths.length} route nghiệp vụ đều có tiền tố phiên bản rõ ràng.`
        : 'Route nghiệp vụ thiếu tiền tố /api/v1/, khó kiểm soát vòng đời và nâng cấp không gián đoạn.',
      remediationEn: 'Prefix all business routes with /api/v1/ (e.g., /api/v1/orders) and publish deprecation headers on sunset.',
      remediationVi: 'Đặt tiền tố /api/v1/ cho toàn bộ route nghiệp vụ (VD: /api/v1/orders) để kiểm soát versioning.',
      failingPaths: fails,
    });
  }

  // Rule 8: Explicit 429 rate-limit response (weight 10)
  {
    const fails: string[] = [];
    if (businessOps.length === 0) {
      fails.push('$.paths[*].*.responses["429"]');
    } else {
      for (const op of businessOps) {
        const responses = isRecord(op.operation.responses) ? op.operation.responses : {};
        if (!('429' in responses)) {
          fails.push(`$.paths${quotePathSegment(op.pathKey)}.${op.method}.responses["429"]`);
        }
      }
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'explicit-429-rate-limit',
      code: 'RES-08',
      owaspRef: 'OWASP API4:2023',
      category: 'Rate Limiting',
      severity: 'HIGH',
      weight: 10,
      earned: passed ? 10 : 0,
      passed,
      titleEn: 'Explicit 429 Too Many Requests Rate-Limit Response',
      titleVi: 'Khai Báo Mã 429 Rate-Limit Trên Endpoint',
      summaryEn: passed
        ? `All ${businessOps.length} business operation(s) declare explicit 429 throttling contracts.`
        : 'Missing HTTP 429 rate-limit responses leave clients without Retry-After backoff guidance.',
      summaryVi: passed
        ? `Toàn bộ ${businessOps.length} thao tác nghiệp vụ đều khai báo hợp đồng giới hạn tốc độ 429.`
        : 'Thiếu khai báo phản hồi 429 Too Many Requests và header Retry-After cho cơ chế chống quá tải.',
      remediationEn: 'Add a shared 429 TooManyRequests response with Retry-After / X-RateLimit-Remaining headers.',
      remediationVi: 'Bổ sung response 429 TooManyRequests dùng chung kèm header Retry-After / X-RateLimit-Remaining.',
      failingPaths: fails,
    });
  }

  // Rule 9: Strict maxLength / bounds on request strings (weight 10)
  {
    const unboundedPaths = new Set<string>();
    const visited = new Set<string>();

    for (const op of businessOps) {
      const merged = collectMergedParameters(spec, op);
      for (const { param, jsonPath } of merged) {
        if (param.in === 'path') continue;
        if (param.schema !== undefined) {
          scanUnboundedStrings(spec, param.schema, `${jsonPath}.schema`, unboundedPaths, visited);
        }
      }

      if (op.operation.requestBody !== undefined) {
        const rb = resolveRef(spec, op.operation.requestBody);
        if (isRecord(rb) && isRecord(rb.content)) {
          for (const [media, mediaObj] of Object.entries(rb.content)) {
            if (!isRecord(mediaObj) || mediaObj.schema === undefined) continue;
            const startPath = `$.paths${quotePathSegment(op.pathKey)}.${op.method}.requestBody.content${quotePathSegment(media)}.schema`;
            scanUnboundedStrings(spec, mediaObj.schema, startPath, unboundedPaths, visited);
          }
        }
      }
    }

    const fails = Array.from(unboundedPaths);
    const passed = fails.length === 0;
    rules.push({
      id: 'strict-string-bounds',
      code: 'VAL-09',
      owaspRef: 'OWASP API4 / API8:2023',
      category: 'Input Bounds',
      severity: 'HIGH',
      weight: 10,
      earned: passed ? 10 : 0,
      passed,
      titleEn: 'Strict maxLength / Enum Bounds on String Inputs',
      titleVi: 'Ràng Buộc maxLength / Enum Cho Mọi Trường String Đầu Vào',
      summaryEn: passed
        ? 'Every request string field defines explicit maxLength, enum, const, or fixed format.'
        : `Detected ${fails.length} unbounded string input(s) vulnerable to payload amplification and buffer bloat.`,
      summaryVi: passed
        ? 'Mọi trường string đầu vào đều có giới hạn maxLength, enum hoặc định dạng cố định.'
        : `Phát hiện ${fails.length} trường string đầu vào không giới hạn độ dài, dễ bị tấn công phình payload.`,
      remediationEn: 'Add explicit maxLength (e.g., maxLength: 256), enum values, or fixed format (uuid/date-time) to every string field.',
      remediationVi: 'Bổ sung maxLength (VD: maxLength: 256), enum hoặc format chuẩn (uuid/date-time) cho từng trường string.',
      failingPaths: fails,
    });
  }

  // Rule 10: Health / Readiness probe present (weight 8)
  {
    const fails: string[] = [];
    const probeOps = operations.filter((op) => {
      if (!op.isProbe || op.method !== 'get') return false;
      const responses = isRecord(op.operation.responses) ? op.operation.responses : {};
      return '200' in responses;
    });

    if (probeOps.length === 0) {
      fails.push('$.paths["/healthz"]');
    }

    const passed = fails.length === 0;
    rules.push({
      id: 'health-readiness-probe',
      code: 'OPS-10',
      owaspRef: 'SRE / Cloud-Native Ops',
      category: 'Observability',
      severity: 'MEDIUM',
      weight: 8,
      earned: passed ? 8 : 0,
      passed,
      titleEn: 'Health & Readiness Probe Endpoint Present',
      titleVi: 'Có Endpoint Kiểm Tra Sức Khỏe (/healthz / /readyz)',
      summaryEn: passed
        ? `Detected ${probeOps.length} health/readiness GET probe(s): ${probeOps.map((p) => p.pathKey).join(', ')}.`
        : 'Missing /healthz or /readyz GET probe returning 200 for Kubernetes/Load Balancer orchestration.',
      summaryVi: passed
        ? `Đã khai báo ${probeOps.length} probe kiểm tra trạng thái: ${probeOps.map((p) => p.pathKey).join(', ')}.`
        : 'Thiếu endpoint GET /healthz hoặc /readyz trả về 200 phục vụ Load Balancer và Kubernetes probe.',
      remediationEn: 'Expose lightweight GET /healthz (liveness) and GET /readyz (DB/Redis readiness) endpoints returning HTTP 200.',
      remediationVi: 'Bổ sung GET /healthz (liveness) và GET /readyz (kiểm tra kết nối DB/Redis) trả về mã 200.',
      failingPaths: fails,
    });
  }

  const maxScore = rules.reduce((acc, r) => acc + r.weight, 0);
  const score = rules.reduce((acc, r) => acc + r.earned, 0);
  const passedCount = rules.filter((r) => r.passed).length;
  const failedCount = rules.length - passedCount;
  const { grade, verdictEn, verdictVi } = getGradeForScore(score);

  return {
    valid: true,
    error: null,
    score,
    maxScore,
    grade,
    verdictEn,
    verdictVi,
    summary: {
      specTitle,
      specVersion,
      openApiVersion,
      routeCount: routeKeys.length,
      operationCount: operations.length,
      passedCount,
      failedCount,
    },
    rules,
  };
}

function escapeMd(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function exportOpenApiAuditMarkdown(result: OpenApiAuditResult): string {
  if (!result.valid) {
    return `### OpenAPI 3.1 Security & REST Maturity Audit\n\nInvalid input: ${result.error ?? 'Syntax error'}`;
  }

  const lines = [
    `# OpenAPI 3.1 Security & REST Maturity Audit Report`,
    '',
    `- **API Spec:** ${result.summary.specTitle} (\`v${result.summary.specVersion}\`, OpenAPI \`${result.summary.openApiVersion}\`)`,
    `- **API Readiness Score:** **${result.score} / ${result.maxScore}** — Grade **${result.grade}** (${result.verdictEn})`,
    `- **Coverage:** ${result.summary.passedCount}/10 rules passed · ${result.summary.failedCount} failed · ${result.summary.routeCount} routes (${result.summary.operationCount} operations)`,
    '',
    '| Code | Rule | OWASP / Ref | Weight | Status | Failing JSON Paths |',
    '| --- | --- | --- | --- | --- | --- |',
  ];

  for (const r of result.rules) {
    const status = r.passed ? `PASS (+${r.earned})` : `FAIL (0/${r.weight})`;
    const paths = r.failingPaths.length > 0 ? r.failingPaths.map((p) => `\`${escapeMd(p)}\``).join('<br/>') : '—';
    lines.push(
      `| \`${r.code}\` | ${escapeMd(r.titleEn)} | ${escapeMd(r.owaspRef)} | ${r.weight} | **${status}** | ${paths} |`,
    );
  }

  const failedRules = result.rules.filter((r) => !r.passed);
  if (failedRules.length > 0) {
    lines.push('', '## Priority Remediation Checklist', '');
    for (const r of failedRules) {
      lines.push(`- **[${r.severity} · ${r.code}] ${r.titleEn}:** ${r.remediationEn}`);
    }
  } else {
    lines.push('', '_All 10 OWASP API Security & REST Maturity gates passed with zero violations._');
  }

  lines.push('', '_Generated locally by TVT Pro Tools v2.5 — Zero server uploads._');
  return lines.join('\n');
}

export const OPENAPI_AUDIT_PRESETS: readonly OpenApiAuditPreset[] = [
  {
    id: 'hardened-dotnet10',
    nameEn: 'Production Hardened .NET 10 API',
    nameVi: 'Production Hardened .NET 10 API',
    badge: 'A+ · 100',
    expectedHint: 'Passes all 10 OWASP & REST rules',
    specJson: JSON.stringify(
      {
        openapi: '3.1.0',
        info: {
          title: 'TVT Commerce Core Payments API (.NET 10)',
          version: '1.4.0',
        },
        servers: [
          {
            url: 'https://api.tvt-commerce.io',
            description: 'Production Anycast Edge (TLS 1.3)',
          },
        ],
        security: [{ BearerJwt: [] }],
        paths: {
          '/healthz': {
            get: {
              summary: 'Liveness probe',
              security: [],
              responses: {
                '200': { description: 'Healthy' },
              },
            },
          },
          '/readyz': {
            get: {
              summary: 'Readiness probe (SQL Server + Redis)',
              security: [],
              responses: {
                '200': { description: 'Ready for traffic' },
              },
            },
          },
          '/api/v1/orders': {
            get: {
              summary: 'List orders with cursor pagination',
              parameters: [
                { $ref: '#/components/parameters/PageLimit' },
                {
                  name: 'cursor',
                  in: 'query',
                  schema: { type: 'string', maxLength: 128 },
                },
              ],
              responses: {
                '200': { description: 'Paginated order collection' },
                '400': { $ref: '#/components/responses/ProblemBadRequest' },
                '429': { $ref: '#/components/responses/ProblemRateLimited' },
              },
            },
            post: {
              summary: 'Create order with Redis idempotency lock',
              parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }],
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/CreateOrderRequest' },
                  },
                },
              },
              responses: {
                '201': { description: 'Order created' },
                '400': { $ref: '#/components/responses/ProblemBadRequest' },
                '429': { $ref: '#/components/responses/ProblemRateLimited' },
              },
            },
          },
          '/api/v1/payments': {
            post: {
              summary: 'Authorize payment capture',
              parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }],
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/CreatePaymentRequest' },
                  },
                },
              },
              responses: {
                '201': { description: 'Payment authorized' },
                '400': { $ref: '#/components/responses/ProblemBadRequest' },
                '429': { $ref: '#/components/responses/ProblemRateLimited' },
              },
            },
          },
        },
        components: {
          securitySchemes: {
            BearerJwt: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT',
            },
          },
          parameters: {
            IdempotencyKey: {
              name: 'Idempotency-Key',
              in: 'header',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
            PageLimit: {
              name: 'limit',
              in: 'query',
              schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
            },
          },
          responses: {
            ProblemBadRequest: {
              description: 'Validation error (RFC 7807)',
              content: {
                'application/problem+json': {
                  schema: { $ref: '#/components/schemas/ProblemDetails' },
                },
              },
            },
            ProblemRateLimited: {
              description: 'Rate limit exceeded (RFC 7807)',
              headers: {
                'Retry-After': {
                  schema: { type: 'integer', minimum: 1 },
                },
              },
              content: {
                'application/problem+json': {
                  schema: { $ref: '#/components/schemas/ProblemDetails' },
                },
              },
            },
          },
          schemas: {
            ProblemDetails: {
              type: 'object',
              required: ['type', 'title', 'status'],
              properties: {
                type: { type: 'string', maxLength: 256 },
                title: { type: 'string', maxLength: 160 },
                status: { type: 'integer' },
                detail: { type: 'string', maxLength: 512 },
                instance: { type: 'string', maxLength: 256 },
              },
            },
            CreateOrderRequest: {
              type: 'object',
              required: ['customerId', 'currency', 'sku'],
              properties: {
                customerId: { type: 'string', format: 'uuid' },
                currency: { type: 'string', enum: ['VND', 'USD', 'EUR'] },
                sku: { type: 'string', maxLength: 64 },
                note: { type: ['string', 'null'], maxLength: 240 },
              },
            },
            CreatePaymentRequest: {
              type: 'object',
              required: ['orderId', 'amountMinor', 'provider'],
              properties: {
                orderId: { type: 'string', format: 'uuid' },
                amountMinor: { type: 'integer', minimum: 1 },
                provider: { type: 'string', enum: ['VIETQR', 'STRIPE', 'WISE'] },
              },
            },
          },
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'leaky-startup-owasp',
    nameEn: 'Leaky Legacy Startup (OWASP API1–4)',
    nameVi: 'Legacy Startup (OWASP API1–API4)',
    badge: 'F · OWASP',
    expectedHint: 'Triggers OWASP API security & REST flaws',
    specJson: JSON.stringify(
      {
        openapi: '3.1.0',
        info: {
          title: 'Legacy Monolith Startup API',
          version: '0.4.2-beta',
        },
        servers: [
          {
            url: 'http://api.legacy-startup.internal:8080',
            description: 'Unencrypted EC2 HTTP ingress',
          },
        ],
        paths: {
          '/users': {
            get: {
              summary: 'Dump all user accounts without pagination cap',
              parameters: [
                {
                  name: 'api_key',
                  in: 'query',
                  required: true,
                  schema: { type: 'string' },
                },
              ],
              responses: {
                '200': { description: 'All users' },
                '500': {
                  description: 'Raw stacktrace string',
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        properties: { error: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
          '/users/{id}': {
            get: {
              summary: 'Fetch user profile using query token',
              parameters: [
                { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                { name: 'access_token', in: 'query', required: true, schema: { type: 'string' } },
              ],
              responses: {
                '200': { description: 'User payload' },
                '404': {
                  description: 'Plain text error',
                  content: {
                    'text/plain': { schema: { type: 'string' } },
                  },
                },
              },
            },
          },
          '/orders': {
            get: {
              summary: 'Unbounded orders list',
              responses: {
                '200': { description: 'Orders' },
              },
            },
            post: {
              summary: 'Create order without idempotency or bounds',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        email: { type: 'string' },
                        shippingAddress: { type: 'string' },
                        promoCode: { type: 'string' },
                      },
                    },
                  },
                },
              },
              responses: {
                '200': { description: 'Created' },
                '400': {
                  description: 'Unstructured bad request',
                  content: {
                    'application/json': {
                      schema: { type: 'object', properties: { msg: { type: 'string' } } },
                    },
                  },
                },
              },
            },
          },
          '/payments': {
            post: {
              summary: 'Charge card directly (replayable)',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        cardToken: { type: 'string' },
                        amount: { type: 'number' },
                      },
                    },
                  },
                },
              },
              responses: {
                '200': { description: 'Charged' },
              },
            },
          },
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'stripe-multi-tenant-webhook',
    nameEn: 'Multi-Tenant Stripe Webhook Spec',
    nameVi: 'Multi-Tenant Stripe Webhook Spec',
    badge: 'B · 80',
    expectedHint: 'Strong security, missing 429 & collection limit',
    specJson: JSON.stringify(
      {
        openapi: '3.1.0',
        info: {
          title: 'Multi-Tenant Stripe Webhook Gateway',
          version: '2.1.0',
        },
        servers: [
          {
            url: 'https://hooks.tvt-billing.io',
            description: 'Multi-tenant webhook ingestion edge',
          },
        ],
        security: [{ StripeSignature: [] }],
        paths: {
          '/healthz': {
            get: {
              summary: 'Gateway health probe',
              security: [],
              responses: {
                '200': { description: 'OK' },
              },
            },
          },
          '/api/v1/tenants/{tenantId}/webhooks/stripe': {
            post: {
              summary: 'Ingest signed Stripe webhook event',
              parameters: [
                {
                  name: 'tenantId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string', format: 'uuid' },
                },
                {
                  name: 'Idempotency-Key',
                  in: 'header',
                  required: true,
                  schema: { type: 'string', maxLength: 128 },
                },
              ],
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/StripeWebhookEvent' },
                  },
                },
              },
              responses: {
                '202': { description: 'Accepted for async queue' },
                '400': { $ref: '#/components/responses/ProblemError' },
                '401': { $ref: '#/components/responses/ProblemError' },
              },
            },
          },
          '/api/v1/tenants/{tenantId}/events': {
            get: {
              summary: 'Audit recent webhook delivery logs (missing limit max!)',
              security: [{ BearerTenantAuth: [] }],
              parameters: [
                {
                  name: 'tenantId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string', format: 'uuid' },
                },
              ],
              responses: {
                '200': { description: 'Tenant webhook deliveries' },
                '401': { $ref: '#/components/responses/ProblemError' },
              },
            },
          },
        },
        components: {
          securitySchemes: {
            StripeSignature: {
              type: 'apiKey',
              in: 'header',
              name: 'Stripe-Signature',
            },
            BearerTenantAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT',
            },
          },
          responses: {
            ProblemError: {
              description: 'RFC 7807 error payload',
              content: {
                'application/problem+json': {
                  schema: { $ref: '#/components/schemas/ProblemDetails' },
                },
              },
            },
          },
          schemas: {
            ProblemDetails: {
              type: 'object',
              required: ['type', 'title', 'status'],
              properties: {
                type: { type: 'string', maxLength: 256 },
                title: { type: 'string', maxLength: 160 },
                status: { type: 'integer' },
                detail: { type: 'string', maxLength: 512 },
              },
            },
            StripeWebhookEvent: {
              type: 'object',
              required: ['id', 'type', 'createdAt'],
              properties: {
                id: { type: 'string', maxLength: 96 },
                type: {
                  type: 'string',
                  enum: [
                    'payment_intent.succeeded',
                    'payment_intent.payment_failed',
                    'invoice.paid',
                    'customer.subscription.deleted',
                  ],
                },
                apiVersion: { type: 'string', maxLength: 32 },
                createdAt: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
      },
      null,
      2,
    ),
  },
] as const;
