export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface OpenApiParameter {
  name: string;
  in: 'path' | 'query' | 'header' | 'cookie';
  required: boolean;
  type: string;
  example?: string;
  description?: string;
}

export interface OpenApiResponseInfo {
  status: string;
  description: string;
  schema: Record<string, unknown> | null;
}

export interface OpenApiEndpoint {
  id: string;
  method: HttpMethod;
  path: string;
  operationId: string;
  summary: string;
  tags: string[];
  parameters: OpenApiParameter[];
  requestBodySchema: Record<string, unknown> | null;
  requestBodyRequired: boolean;
  responses: OpenApiResponseInfo[];
  hasAuth: boolean;
}

export interface ValidationFinding {
  id: string;
  severity: 'ERROR' | 'WARN' | 'PASS';
  titleVi: string;
  titleEn: string;
  detailVi: string;
  detailEn: string;
}

export interface ParsedOpenApiResult {
  valid: boolean;
  parseError?: string;
  format: 'json' | 'yaml';
  openApiVersion: string;
  title: string;
  apiVersion: string;
  serverUrl: string;
  endpoints: OpenApiEndpoint[];
  schemaNames: string[];
  validationScore: number;
  findings: ValidationFinding[];
  document: Record<string, unknown> | null;
}

export interface CodeSnippets {
  curl: string;
  fetchTs: string;
  csharpHttpClient: string;
  pythonHttpx: string;
}

export interface OpenApiPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  format: 'yaml' | 'json';
  spec: string;
}

const HTTP_METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export const OPENAPI_MOCK_PRESETS: readonly OpenApiPreset[] = [
  {
    id: 'ecommerce-orders-31',
    labelVi: 'E-Commerce Orders API (OpenAPI 3.1 YAML)',
    labelEn: 'E-Commerce Orders API (OpenAPI 3.1 YAML)',
    format: 'yaml',
    spec: `openapi: 3.1.0
info:
  title: Commerce Orders API
  version: 2.4.0
servers:
  - url: https://api.commerce.tvt.dev/v2
security:
  - bearerAuth: []
paths:
  /orders:
    get:
      operationId: listOrders
      summary: List paginated customer orders
      tags:
        - Orders
      parameters:
        - name: status
          in: query
          required: false
          schema:
            type: string
            enum:
              - pending
              - paid
              - shipped
        - name: limit
          in: query
          required: false
          schema:
            type: integer
            example: 20
      responses:
        "200":
          description: Paginated orders list
          content:
            application/json:
              schema:
                type: object
                properties:
                  total:
                    type: integer
                    minimum: 120
                    maximum: 500
                  items:
                    type: array
                    items:
                      $ref: "#/components/schemas/Order"
    post:
      operationId: createOrder
      summary: Create a new checkout order
      tags:
        - Orders
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/CreateOrderRequest"
      responses:
        "201":
          description: Order created
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Order"
        "422":
          description: Validation error
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/ProblemDetails"
  /orders/{orderId}:
    get:
      operationId: getOrderById
      summary: Fetch single order by UUID
      tags:
        - Orders
      parameters:
        - name: orderId
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        "200":
          description: Order details
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/Order"
        "404":
          description: Order not found
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/ProblemDetails"
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
  schemas:
    CreateOrderRequest:
      type: object
      required:
        - customerEmail
        - currency
        - amountCents
      properties:
        customerEmail:
          type: string
          format: email
        currency:
          type: string
          enum:
            - USD
            - VND
            - EUR
        amountCents:
          type: integer
          minimum: 1000
          maximum: 950000
        couponCode:
          type: string
          example: SPRING2026
    Order:
      type: object
      properties:
        id:
          type: string
          format: uuid
        customerEmail:
          type: string
          format: email
        status:
          type: string
          enum:
            - paid
            - shipped
            - pending
        amountCents:
          type: integer
          minimum: 5000
          maximum: 450000
        createdAt:
          type: string
          format: date-time
        webhookUrl:
          type: string
          format: uri
    ProblemDetails:
      type: object
      properties:
        type:
          type: string
          format: uri
        title:
          type: string
          example: Validation Failed
        status:
          type: integer
          example: 422
        traceId:
          type: string
          format: uuid`,
  },
  {
    id: 'ai-rag-agent-31',
    labelVi: 'AI RAG Agent Inference API (OpenAPI 3.1 JSON)',
    labelEn: 'AI RAG Agent Inference API (OpenAPI 3.1 JSON)',
    format: 'json',
    spec: JSON.stringify(
      {
        openapi: '3.1.0',
        info: { title: 'Enterprise RAG Inference Gateway', version: '1.8.0' },
        servers: [{ url: 'https://ai.gateway.tvt.dev/v1' }],
        security: [{ apiKeyAuth: [] }],
        paths: {
          '/agents/{agentId}/invoke': {
            post: {
              operationId: 'invokeRagAgent',
              summary: 'Execute grounded multi-step RAG agent query',
              tags: ['Agents'],
              parameters: [
                {
                  name: 'agentId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string', example: 'finops-advisor-v2' },
                },
                {
                  name: 'X-Tenant-Id',
                  in: 'header',
                  required: true,
                  schema: { type: 'string', example: 'tenant_acme_01' },
                },
              ],
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/AgentInvokeRequest' },
                  },
                },
              },
              responses: {
                '200': {
                  description: 'Grounded response with citations and token usage',
                  content: {
                    'application/json': {
                      schema: { $ref: '#/components/schemas/AgentInvokeResponse' },
                    },
                  },
                },
                '429': {
                  description: 'Rate limit exceeded',
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        properties: {
                          error: { type: 'string', example: 'rate_limit_exceeded' },
                          retryAfterSec: { type: 'integer', example: 15 },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          '/knowledge/collections': {
            get: {
              operationId: 'listVectorCollections',
              summary: 'List indexed vector knowledge collections',
              tags: ['Knowledge'],
              responses: {
                '200': {
                  description: 'Active collections',
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        properties: {
                          collections: {
                            type: 'array',
                            items: {
                              type: 'object',
                              properties: {
                                id: { type: 'string', format: 'uuid' },
                                name: { type: 'string', example: 'vn-tax-law-2026' },
                                vectorCount: { type: 'integer', minimum: 5000, maximum: 250000 },
                                dimensions: { type: 'integer', example: 1536 },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        components: {
          securitySchemes: {
            apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
          },
          schemas: {
            AgentInvokeRequest: {
              type: 'object',
              required: ['prompt', 'topK'],
              properties: {
                prompt: { type: 'string', example: 'Summarize Q3 EU CBAM steel tariff exposure' },
                topK: { type: 'integer', minimum: 3, maximum: 12 },
                enablePromptCache: { type: 'boolean', example: true },
              },
            },
            AgentInvokeResponse: {
              type: 'object',
              properties: {
                runId: { type: 'string', format: 'uuid' },
                answer: { type: 'string', example: 'Q3 2026 EU ETS benchmark sits at EUR 82.32/tCO2e.' },
                cacheHit: { type: 'boolean', example: true },
                promptTokens: { type: 'integer', minimum: 800, maximum: 4200 },
                completionTokens: { type: 'integer', minimum: 180, maximum: 900 },
                latencyMs: { type: 'number', minimum: 120, maximum: 950 },
                citations: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      docId: { type: 'string', format: 'uuid' },
                      score: { type: 'number', minimum: 0.78, maximum: 0.99 },
                    },
                  },
                },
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
    id: 'fintech-payouts-30',
    labelVi: 'FinTech Payouts & Webhooks (OpenAPI 3.0 YAML)',
    labelEn: 'FinTech Payouts & Webhooks (OpenAPI 3.0 YAML)',
    format: 'yaml',
    spec: `openapi: 3.0.3
info:
  title: Cross-Border Payouts API
  version: 1.3.2
servers:
  - url: https://payouts.fintech.tvt.dev/api
paths:
  /payouts:
    post:
      operationId: createPayout
      summary: Initiate USD or VND settlement payout
      tags:
        - Payouts
      parameters:
        - name: Idempotency-Key
          in: header
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: "#/components/schemas/PayoutInput"
      responses:
        "201":
          description: Payout accepted
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/PayoutReceipt"
  /payouts/{payoutId}:
    delete:
      operationId: cancelPendingPayout
      summary: Cancel an unsettled payout batch
      tags:
        - Payouts
      parameters:
        - name: payoutId
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        "200":
          description: Cancelled receipt
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/PayoutReceipt"
components:
  schemas:
    PayoutInput:
      type: object
      properties:
        beneficiaryName:
          type: string
          example: Truong Van Tinh
        rail:
          type: string
          enum:
            - WISE
            - DEEL
            - SWIFT
        amountUsd:
          type: number
          minimum: 500
          maximum: 25000
    PayoutReceipt:
      type: object
      properties:
        payoutId:
          type: string
          format: uuid
        rail:
          type: string
          enum:
            - WISE
            - DEEL
            - SWIFT
        status:
          type: string
          enum:
            - settled
            - processing
        fxRateVnd:
          type: number
          example: 25450
        settledAt:
          type: string
          format: date-time`,
  },
];

// --- Pure Local YAML Parser (handles OpenAPI 3.0/3.1 YAML cleanly, zero CDN/deps) ---

interface YamlLine {
  indent: number;
  text: string;
}

function stripYamlComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && line[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) {
      if (i === 0 || /\s/.test(line[i - 1])) {
        return line.slice(0, i).trimEnd();
      }
    }
  }
  return line.trimEnd();
}

function parseYamlScalar(raw: string): unknown {
  const s = raw.trim();
  if (s === '' || s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === '[]') return [];
  if (s === '{}') return {};

  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    const inner = s.slice(1, -1);
    return s.startsWith('"') ? inner.replace(/\\"/g, '"').replace(/\\n/g, '\n') : inner.replace(/''/g, "'");
  }

  if (s.startsWith('[') && s.endsWith(']')) {
    const inside = s.slice(1, -1).trim();
    if (!inside) return [];
    return inside.split(',').map((part) => parseYamlScalar(part));
  }

  if (s.startsWith('{') && s.endsWith('}')) {
    try {
      return JSON.parse(s);
    } catch {
      const obj: Record<string, unknown> = {};
      const inside = s.slice(1, -1).trim();
      if (inside) {
        for (const pair of inside.split(',')) {
          const idx = pair.indexOf(':');
          if (idx > 0) {
            const k = pair.slice(0, idx).trim().replace(/^["']|["']$/g, '');
            const v = pair.slice(idx + 1).trim();
            obj[k] = parseYamlScalar(v);
          }
        }
      }
      return obj;
    }
  }

  if (/^-?\d+(\.\d+)?$/.test(s)) {
    return Number(s);
  }
  return s;
}

function splitKeyValue(text: string): { key: string; value: string } | null {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && text[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === ':' && !inSingle && !inDouble) {
      if (i === text.length - 1 || /\s/.test(text[i + 1])) {
        const rawKey = text.slice(0, i).trim();
        const key =
          (rawKey.startsWith('"') && rawKey.endsWith('"')) ||
          (rawKey.startsWith("'") && rawKey.endsWith("'"))
            ? rawKey.slice(1, -1)
            : rawKey;
        return { key, value: text.slice(i + 1).trim() };
      }
    }
  }
  return null;
}

export function parseSimpleYaml(source: string): unknown {
  const lines: YamlLine[] = [];
  for (const rawLine of source.replace(/\r\n/g, '\n').split('\n')) {
    const cleaned = stripYamlComment(rawLine);
    if (!cleaned.trim() || cleaned.trim() === '---' || cleaned.trim() === '...') continue;
    const match = cleaned.match(/^(\s*)(.*)$/);
    if (!match) continue;
    lines.push({ indent: match[1].length, text: match[2] });
  }

  if (lines.length === 0) return {};

  const parseBlock = (startIdx: number, minIndent: number): { value: unknown; nextIdx: number } => {
    if (startIdx >= lines.length) return { value: null, nextIdx: startIdx };
    const first = lines[startIdx];
    const isSequence = first.text.startsWith('- ') || first.text === '-';

    if (isSequence) {
      const arr: unknown[] = [];
      let idx = startIdx;
      while (idx < lines.length && lines[idx].indent === first.indent && (lines[idx].text.startsWith('- ') || lines[idx].text === '-')) {
        const itemIndent = lines[idx].indent;
        const rest = lines[idx].text === '-' ? '' : lines[idx].text.slice(2).trim();
        idx += 1;

        if (!rest) {
          if (idx < lines.length && lines[idx].indent > itemIndent) {
            const nested = parseBlock(idx, lines[idx].indent);
            arr.push(nested.value);
            idx = nested.nextIdx;
          } else {
            arr.push(null);
          }
          continue;
        }

        const kv = splitKeyValue(rest);
        if (kv) {
          const obj: Record<string, unknown> = {};
          const virtualIndent = itemIndent + 2;
          if (kv.value) {
            obj[kv.key] = parseYamlScalar(kv.value);
          } else if (idx < lines.length && lines[idx].indent > virtualIndent) {
            const nested = parseBlock(idx, lines[idx].indent);
            obj[kv.key] = nested.value;
            idx = nested.nextIdx;
          } else {
            obj[kv.key] = null;
          }

          while (idx < lines.length && lines[idx].indent >= virtualIndent) {
            if (lines[idx].indent > virtualIndent) break;
            if (lines[idx].text.startsWith('- ')) break;
            const subKv = splitKeyValue(lines[idx].text);
            if (!subKv) {
              idx += 1;
              continue;
            }
            idx += 1;
            if (subKv.value) {
              obj[subKv.key] = parseYamlScalar(subKv.value);
            } else if (idx < lines.length && lines[idx].indent > virtualIndent) {
              const nested = parseBlock(idx, lines[idx].indent);
              obj[subKv.key] = nested.value;
              idx = nested.nextIdx;
            } else {
              obj[subKv.key] = null;
            }
          }
          arr.push(obj);
        } else {
          arr.push(parseYamlScalar(rest));
        }
      }
      return { value: arr, nextIdx: idx };
    }

    const map: Record<string, unknown> = {};
    let idx = startIdx;
    while (idx < lines.length && lines[idx].indent >= minIndent) {
      if (lines[idx].indent !== first.indent) break;
      const kv = splitKeyValue(lines[idx].text);
      if (!kv) {
        idx += 1;
        continue;
      }
      const lineIndent = lines[idx].indent;
      idx += 1;
      if (kv.value) {
        map[kv.key] = parseYamlScalar(kv.value);
      } else if (idx < lines.length && lines[idx].indent > lineIndent) {
        const nested = parseBlock(idx, lines[idx].indent);
        map[kv.key] = nested.value;
        idx = nested.nextIdx;
      } else {
        map[kv.key] = {};
      }
    }
    return { value: map, nextIdx: idx };
  };

  return parseBlock(0, lines[0].indent).value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveJsonPointer(doc: Record<string, unknown>, ref: string): Record<string, unknown> | null {
  if (!ref.startsWith('#/')) return null;
  const parts = ref
    .slice(2)
    .split('/')
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur: unknown = doc;
  for (const part of parts) {
    if (!isRecord(cur) || !(part in cur)) return null;
    cur = cur[part];
  }
  return isRecord(cur) ? cur : null;
}

export function parseOpenApiSpec(rawSpec: string): ParsedOpenApiResult {
  const trimmed = rawSpec.trim();
  if (!trimmed) {
    return {
      valid: false,
      parseError: 'Empty OpenAPI specification.',
      format: 'yaml',
      openApiVersion: '',
      title: 'Untitled API',
      apiVersion: '0.0.0',
      serverUrl: 'https://api.example.com',
      endpoints: [],
      schemaNames: [],
      validationScore: 0,
      findings: [],
      document: null,
    };
  }

  let doc: unknown;
  let format: 'json' | 'yaml' = 'yaml';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    format = 'json';
    try {
      doc = JSON.parse(trimmed);
    } catch (err) {
      return {
        valid: false,
        parseError: err instanceof Error ? err.message : 'Invalid JSON syntax',
        format: 'json',
        openApiVersion: '',
        title: 'Invalid JSON',
        apiVersion: '0.0.0',
        serverUrl: 'https://api.example.com',
        endpoints: [],
        schemaNames: [],
        validationScore: 0,
        findings: [],
        document: null,
      };
    }
  } else {
    try {
      doc = parseSimpleYaml(trimmed);
    } catch (err) {
      return {
        valid: false,
        parseError: err instanceof Error ? err.message : 'Invalid YAML syntax',
        format: 'yaml',
        openApiVersion: '',
        title: 'Invalid YAML',
        apiVersion: '0.0.0',
        serverUrl: 'https://api.example.com',
        endpoints: [],
        schemaNames: [],
        validationScore: 0,
        findings: [],
        document: null,
      };
    }
  }

  if (!isRecord(doc)) {
    return {
      valid: false,
      parseError: 'OpenAPI root document must be an object.',
      format,
      openApiVersion: '',
      title: 'Invalid Spec',
      apiVersion: '0.0.0',
      serverUrl: 'https://api.example.com',
      endpoints: [],
      schemaNames: [],
      validationScore: 0,
      findings: [],
      document: null,
    };
  }

  const openApiVersion = typeof doc.openapi === 'string' ? doc.openapi : '';
  const info = isRecord(doc.info) ? doc.info : {};
  const title = typeof info.title === 'string' && info.title.trim() ? info.title.trim() : 'Untitled API';
  const apiVersion = typeof info.version === 'string' && info.version.trim() ? info.version.trim() : '1.0.0';

  let serverUrl = 'https://api.example.com';
  if (Array.isArray(doc.servers) && doc.servers.length > 0 && isRecord(doc.servers[0])) {
    if (typeof doc.servers[0].url === 'string' && doc.servers[0].url.trim()) {
      serverUrl = doc.servers[0].url.trim().replace(/\/+$/, '');
    }
  }

  const components = isRecord(doc.components) ? doc.components : {};
  const schemasObj = isRecord(components.schemas) ? components.schemas : {};
  const schemaNames = Object.keys(schemasObj);
  const rootHasSecurity = Array.isArray(doc.security) && doc.security.length > 0;

  const endpoints: OpenApiEndpoint[] = [];
  const findings: ValidationFinding[] = [];
  let score = 100;

  if (!/^3\.(0|1)\.\d+/.test(openApiVersion)) {
    score -= 25;
    findings.push({
      id: 'OAS-VERSION',
      severity: 'ERROR',
      titleVi: 'Thiếu hoặc sai phiên bản OpenAPI 3.0 / 3.1',
      titleEn: 'Missing or unsupported OpenAPI 3.0 / 3.1 version',
      detailVi: `Giá trị hiện tại: "${openApiVersion || 'none'}". Cần khai báo openapi: 3.1.0 hoặc 3.0.3.`,
      detailEn: `Found "${openApiVersion || 'none'}". Declare openapi: 3.1.0 or 3.0.3.`,
    });
  } else {
    findings.push({
      id: 'OAS-VERSION',
      severity: 'PASS',
      titleVi: `Chuẩn OpenAPI ${openApiVersion} hợp lệ`,
      titleEn: `Valid OpenAPI ${openApiVersion} specification`,
      detailVi: 'Hỗ trợ đầy đủ $ref, JSON Schema và mock generation.',
      detailEn: 'Compatible with $ref resolution, JSON Schema, and deterministic mocking.',
    });
  }

  if (!isRecord(doc.info) || !info.title || !info.version) {
    score -= 10;
    findings.push({
      id: 'OAS-INFO',
      severity: 'WARN',
      titleVi: 'Thiếu metadata info.title hoặc info.version',
      titleEn: 'Incomplete info.title or info.version metadata',
      detailVi: 'Nên khai báo rõ tên dịch vụ và phiên bản SemVer trong khối info.',
      detailEn: 'Declare explicit service title and SemVer version in info block.',
    });
  }

  const paths = isRecord(doc.paths) ? doc.paths : null;
  if (!paths || Object.keys(paths).length === 0) {
    score -= 35;
    findings.push({
      id: 'OAS-PATHS',
      severity: 'ERROR',
      titleVi: 'Không tìm thấy endpoint nào trong paths',
      titleEn: 'No endpoints declared under paths',
      detailVi: 'Spec cần ít nhất 1 đường dẫn hợp lệ (VD: /orders, /users).',
      detailEn: 'Specification must define at least one route under paths.',
    });
  }

  const seenOpIds = new Set<string>();
  const brokenRefs = new Set<string>();
  const inspectRefs = (node: unknown, depth = 0) => {
    if (depth > 12 || !node) return;
    if (Array.isArray(node)) {
      node.forEach((item) => inspectRefs(item, depth + 1));
      return;
    }
    if (isRecord(node)) {
      if (typeof node.$ref === 'string' && !resolveJsonPointer(doc, node.$ref)) {
        brokenRefs.add(node.$ref);
      }
      Object.values(node).forEach((v) => inspectRefs(v, depth + 1));
    }
  };
  inspectRefs(doc);

  if (brokenRefs.size > 0) {
    score -= 20;
    findings.push({
      id: 'OAS-REF',
      severity: 'ERROR',
      titleVi: `Phát hiện ${brokenRefs.size} liên kết $ref không tồn tại`,
      titleEn: `Detected ${brokenRefs.size} unresolved $ref pointer(s)`,
      detailVi: Array.from(brokenRefs).join(', '),
      detailEn: `Missing targets: ${Array.from(brokenRefs).join(', ')}`,
    });
  }

  if (paths) {
    for (const [pathKey, pathItem] of Object.entries(paths)) {
      if (!isRecord(pathItem)) continue;
      for (const method of HTTP_METHODS) {
        const op = pathItem[method.toLowerCase()];
        if (!isRecord(op)) continue;

        const opId =
          typeof op.operationId === 'string' && op.operationId.trim()
            ? op.operationId.trim()
            : `${method.toLowerCase()}_${pathKey.replace(/[^a-zA-Z0-9]+/g, '_')}`;

        if (seenOpIds.has(opId)) {
          score -= 10;
          findings.push({
            id: `OAS-DUP-${opId}`,
            severity: 'WARN',
            titleVi: `Trùng operationId: ${opId}`,
            titleEn: `Duplicate operationId: ${opId}`,
            detailVi: 'Mỗi operation cần một operationId duy nhất để sinh SDK sạch.',
            detailEn: 'Each endpoint should declare a unique operationId for clean client SDK generation.',
          });
        }
        seenOpIds.add(opId);

        const rawParams = Array.isArray(op.parameters) ? op.parameters : [];
        const parameters: OpenApiParameter[] = [];
        for (const p of rawParams) {
          if (!isRecord(p) || typeof p.name !== 'string') continue;
          const loc = p.in === 'path' || p.in === 'query' || p.in === 'header' || p.in === 'cookie' ? p.in : 'query';
          const pSchema = isRecord(p.schema) ? p.schema : {};
          const pType = typeof pSchema.type === 'string' ? pSchema.type : 'string';
          const ex =
            pSchema.example !== undefined
              ? String(pSchema.example)
              : Array.isArray(pSchema.enum) && pSchema.enum.length > 0
                ? String(pSchema.enum[0])
                : pSchema.format === 'uuid'
                  ? '7b8f4c12-9a10-4e2f-8d61-2f10c34a9102'
                  : undefined;
          parameters.push({
            name: p.name,
            in: loc,
            required: Boolean(p.required || loc === 'path'),
            type: pType,
            example: ex,
            description: typeof p.description === 'string' ? p.description : undefined,
          });
        }

        let requestBodySchema: Record<string, unknown> | null = null;
        let requestBodyRequired = false;
        if (isRecord(op.requestBody)) {
          requestBodyRequired = Boolean(op.requestBody.required);
          const content = isRecord(op.requestBody.content) ? op.requestBody.content : {};
          const appJson = isRecord(content['application/json']) ? content['application/json'] : null;
          if (appJson && isRecord(appJson.schema)) {
            requestBodySchema = appJson.schema;
          }
        }

        const responses: OpenApiResponseInfo[] = [];
        const rawResponses = isRecord(op.responses) ? op.responses : {};
        for (const [status, respObj] of Object.entries(rawResponses)) {
          if (!isRecord(respObj)) continue;
          const content = isRecord(respObj.content) ? respObj.content : {};
          const appJson = isRecord(content['application/json']) ? content['application/json'] : null;
          responses.push({
            status,
            description: typeof respObj.description === 'string' ? respObj.description : 'Response',
            schema: appJson && isRecord(appJson.schema) ? appJson.schema : null,
          });
        }

        if (responses.length === 0) {
          score -= 8;
          findings.push({
            id: `OAS-RESP-${opId}`,
            severity: 'WARN',
            titleVi: `Endpoint ${method} ${pathKey} thiếu responses`,
            titleEn: `Endpoint ${method} ${pathKey} defines no responses`,
            detailVi: 'Cần khai báo tối thiểu phản hồi 200/201 và mã lỗi 4xx.',
            detailEn: 'Declare at least one 2xx response and error schema.',
          });
        }

        const opHasSecurity = Array.isArray(op.security) ? op.security.length > 0 : rootHasSecurity;
        const tags = Array.isArray(op.tags) ? op.tags.map((x) => String(x)) : ['Default'];

        endpoints.push({
          id: `${method}:${pathKey}`,
          method,
          path: pathKey,
          operationId: opId,
          summary: typeof op.summary === 'string' ? op.summary : opId,
          tags,
          parameters,
          requestBodySchema,
          requestBodyRequired,
          responses,
          hasAuth: opHasSecurity,
        });
      }
    }
  }

  if (!serverUrl.startsWith('https://')) {
    score -= 10;
    findings.push({
      id: 'OAS-HTTPS',
      severity: 'WARN',
      titleVi: 'Server URL chưa sử dụng HTTPS',
      titleEn: 'Server URL does not enforce HTTPS',
      detailVi: `Server hiện tại (${serverUrl}) nên chuyển sang https:// cho production.`,
      detailEn: `Production server (${serverUrl}) should enforce HTTPS transport.`,
    });
  }

  if (findings.every((f) => f.severity === 'PASS')) {
    findings.push({
      id: 'OAS-CLEAN',
      severity: 'PASS',
      titleVi: `Hợp lệ hoàn hảo — ${endpoints.length} endpoints & ${schemaNames.length} schemas`,
      titleEn: `Schema audit clean — ${endpoints.length} endpoints & ${schemaNames.length} schemas`,
      detailVi: 'Mọi $ref, phiên bản OpenAPI và cấu trúc response đều sẵn sàng sinh mock & SDK.',
      detailEn: 'All $ref pointers, OpenAPI structure, and response schemas validated cleanly.',
    });
  }

  return {
    valid: true,
    format,
    openApiVersion,
    title,
    apiVersion,
    serverUrl,
    endpoints,
    schemaNames,
    validationScore: Math.max(0, Math.min(100, score)),
    findings,
    document: doc,
  };
}

// --- Deterministic Seeded PRNG (Mulberry32) ---
function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicUuid(rng: () => number): string {
  const hex = '0123456789abcdef';
  const bytes = Array.from({ length: 16 }, () => Math.floor(rng() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const s = bytes.map((b) => hex[b >> 4] + hex[b & 0x0f]).join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}

export function generateDeterministicMock(
  schema: Record<string, unknown> | null,
  document: Record<string, unknown> | null,
  seed = 2026,
): unknown {
  if (!schema) return {};
  const rng = createSeededRng(seed);

  const build = (node: Record<string, unknown>, fieldName: string, depth: number, visitedRefs: Set<string>): unknown => {
    if (depth > 8) return null;

    if (typeof node.$ref === 'string' && document) {
      if (visitedRefs.has(node.$ref)) return { $circularRef: node.$ref };
      const target = resolveJsonPointer(document, node.$ref);
      if (!target) return { $unresolvedRef: node.$ref };
      const nextVisited = new Set(visitedRefs);
      nextVisited.add(node.$ref);
      return build(target, fieldName, depth + 1, nextVisited);
    }

    if (Array.isArray(node.allOf)) {
      const merged: Record<string, unknown> = {};
      for (const part of node.allOf) {
        if (isRecord(part)) {
          const val = build(part, fieldName, depth + 1, visitedRefs);
          if (isRecord(val)) Object.assign(merged, val);
        }
      }
      return merged;
    }

    if (Array.isArray(node.oneOf) && node.oneOf.length > 0 && isRecord(node.oneOf[0])) {
      return build(node.oneOf[0], fieldName, depth + 1, visitedRefs);
    }
    if (Array.isArray(node.anyOf) && node.anyOf.length > 0 && isRecord(node.anyOf[0])) {
      return build(node.anyOf[0], fieldName, depth + 1, visitedRefs);
    }

    if (node.example !== undefined) return node.example;
    if (Array.isArray(node.enum) && node.enum.length > 0) {
      const pick = Math.floor(rng() * node.enum.length);
      return node.enum[pick];
    }

    const rawType = Array.isArray(node.type) ? String(node.type.find((x) => x !== 'null') ?? 'string') : String(node.type ?? (node.properties ? 'object' : 'string'));

    if (rawType === 'object') {
      const props = isRecord(node.properties) ? node.properties : {};
      const out: Record<string, unknown> = {};
      for (const [k, propSchema] of Object.entries(props)) {
        if (isRecord(propSchema)) {
          out[k] = build(propSchema, k, depth + 1, visitedRefs);
        }
      }
      return out;
    }

    if (rawType === 'array') {
      const itemSchema = isRecord(node.items) ? node.items : { type: 'string' };
      const count = 2;
      return Array.from({ length: count }, () => build(itemSchema, fieldName, depth + 1, visitedRefs));
    }

    if (rawType === 'integer') {
      const min = typeof node.minimum === 'number' ? node.minimum : 1;
      const max = typeof node.maximum === 'number' ? node.maximum : min + 1000;
      return Math.floor(min + rng() * Math.max(1, max - min));
    }

    if (rawType === 'number') {
      const min = typeof node.minimum === 'number' ? node.minimum : 1;
      const max = typeof node.maximum === 'number' ? node.maximum : min + 100;
      return Number((min + rng() * Math.max(1, max - min)).toFixed(2));
    }

    if (rawType === 'boolean') {
      return rng() >= 0.4;
    }

    const fmt = typeof node.format === 'string' ? node.format : '';
    const lowerName = fieldName.toLowerCase();
    if (fmt === 'uuid' || lowerName.endsWith('id')) return deterministicUuid(rng);
    if (fmt === 'email' || lowerName.includes('email')) {
      const idx = Math.floor(rng() * 900) + 100;
      return `architect.${idx}@tvtstudio.dev`;
    }
    if (fmt === 'date-time') {
      const day = String(Math.floor(rng() * 27) + 1).padStart(2, '0');
      const hour = String(Math.floor(rng() * 23)).padStart(2, '0');
      return `2026-11-${day}T${hour}:15:00Z`;
    }
    if (fmt === 'date') {
      const day = String(Math.floor(rng() * 27) + 1).padStart(2, '0');
      return `2026-11-${day}`;
    }
    if (fmt === 'uri' || fmt === 'url' || lowerName.includes('url')) {
      return `https://hooks.tvtstudio.dev/events/${Math.floor(rng() * 9000) + 1000}`;
    }
    if (fmt === 'ipv4') {
      return `10.${Math.floor(rng() * 240) + 10}.${Math.floor(rng() * 240) + 10}.${Math.floor(rng() * 240) + 10}`;
    }
    return `sample_${fieldName || 'value'}_${Math.floor(rng() * 90) + 10}`;
  };

  return build(schema, 'root', 0, new Set());
}

export function buildEndpointCodeSnippets(
  endpoint: OpenApiEndpoint,
  serverUrl: string,
  mockRequestBody: unknown | null,
): CodeSnippets {
  let resolvedPath = endpoint.path;
  for (const param of endpoint.parameters.filter((p) => p.in === 'path')) {
    const val = param.example || '7b8f4c12-9a10-4e2f-8d61-2f10c34a9102';
    resolvedPath = resolvedPath.replace(`{${param.name}}`, encodeURIComponent(val));
  }

  const queryParams = endpoint.parameters.filter((p) => p.in === 'query');
  const queryString =
    queryParams.length > 0
      ? `?${queryParams.map((p) => `${encodeURIComponent(p.name)}=${encodeURIComponent(p.example || 'demo')}`).join('&')}`
      : '';

  const fullUrl = `${serverUrl}${resolvedPath}${queryString}`;
  const customHeaders: Record<string, string> = {};
  if (endpoint.hasAuth) {
    customHeaders.Authorization = 'Bearer <YOUR_ACCESS_TOKEN>';
  }
  for (const h of endpoint.parameters.filter((p) => p.in === 'header')) {
    customHeaders[h.name] = h.example || 'demo-header-value';
  }
  const hasBody = Boolean(endpoint.requestBodySchema && mockRequestBody !== null && endpoint.method !== 'GET' && endpoint.method !== 'DELETE');
  if (hasBody) {
    customHeaders['Content-Type'] = 'application/json';
  }
  const bodyJson = hasBody ? JSON.stringify(mockRequestBody, null, 2) : '';
  const bodyCompact = hasBody ? JSON.stringify(mockRequestBody) : '';

  // 1. curl
  const curlLines = [`curl -X ${endpoint.method} "${fullUrl}"`];
  for (const [k, v] of Object.entries(customHeaders)) {
    curlLines.push(`  -H "${k}: ${v}"`);
  }
  if (hasBody) {
    curlLines.push(`  -d '${bodyCompact}'`);
  }
  const curl = curlLines.join(' \\\n');

  // 2. fetch (TypeScript)
  const fetchHeadersStr = Object.entries(customHeaders)
    .map(([k, v]) => `    "${k}": "${v}",`)
    .join('\n');
  const fetchTs = [
    `const response = await fetch("${fullUrl}", {`,
    `  method: "${endpoint.method}",`,
    Object.keys(customHeaders).length > 0 ? `  headers: {\n${fetchHeadersStr}\n  },` : null,
    hasBody ? `  body: JSON.stringify(${bodyJson.split('\n').join('\n  ')}),` : null,
    `});`,
    `if (!response.ok) throw new Error(\`HTTP \${response.status}\`);`,
    `const data = await response.json();`,
    `console.log(data);`,
  ]
    .filter((x): x is string => x !== null)
    .join('\n');

  // 3. C# HttpClient (.NET 10)
  const csMethod = endpoint.method[0] + endpoint.method.slice(1).toLowerCase();
  const csHeaders = Object.entries(customHeaders)
    .filter(([k]) => k.toLowerCase() !== 'content-type')
    .map(([k, v]) => `request.Headers.TryAddWithoutValidation("${k}", "${v}");`)
    .join('\n');
  const csharpHttpClient = [
    `using System.Net.Http;`,
    `using System.Text;`,
    ``,
    `using var client = new HttpClient();`,
    `using var request = new HttpRequestMessage(HttpMethod.${csMethod}, "${fullUrl}");`,
    csHeaders || null,
    hasBody
      ? `request.Content = new StringContent("""\n${bodyJson}\n""", Encoding.UTF8, "application/json");`
      : null,
    `using var response = await client.SendAsync(request);`,
    `response.EnsureSuccessStatusCode();`,
    `var payload = await response.Content.ReadAsStringAsync();`,
    `Console.WriteLine(payload);`,
  ]
    .filter((x): x is string => x !== null)
    .join('\n');

  // 4. Python httpx (async)
  const pyHeaders = Object.entries(customHeaders)
    .map(([k, v]) => `    "${k}": "${v}",`)
    .join('\n');
  const pythonHttpx = [
    `import asyncio`,
    `import httpx`,
    ``,
    `async def call_${endpoint.operationId.replace(/[^a-zA-Z0-9_]/g, '_')}():`,
    `    headers = {`,
    pyHeaders || '        "Accept": "application/json",',
    `    }`,
    hasBody ? `    payload = ${bodyJson.replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None').split('\n').join('\n    ')}` : null,
    `    async with httpx.AsyncClient(timeout=15.0) as client:`,
    hasBody
      ? `        resp = await client.${endpoint.method.toLowerCase()}("${fullUrl}", headers=headers, json=payload)`
      : `        resp = await client.${endpoint.method.toLowerCase()}("${fullUrl}", headers=headers)`,
    `        resp.raise_for_status()`,
    `        return resp.json()`,
    ``,
    `asyncio.run(call_${endpoint.operationId.replace(/[^a-zA-Z0-9_]/g, '_')}())`,
  ]
    .filter((x): x is string => x !== null)
    .join('\n');

  return { curl, fetchTs, csharpHttpClient, pythonHttpx };
}
