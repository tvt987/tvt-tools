export type GqlTypeKind = 'type' | 'input' | 'interface' | 'enum' | 'union' | 'scalar';

export interface GqlArgDef {
  name: string;
  type: string;
  required: boolean;
}

export interface GqlFieldDef {
  name: string;
  type: string;
  required: boolean;
  args: GqlArgDef[];
  deprecated: boolean;
}

export interface GqlTypeDef {
  name: string;
  kind: GqlTypeKind;
  fields: Record<string, GqlFieldDef>;
  enumValues: string[];
  unionMembers: string[];
}

export interface ParsedGqlSchema {
  types: Record<string, GqlTypeDef>;
  typeCount: number;
  fieldCount: number;
}

export type GqlChangeSeverity = 'BREAKING' | 'DANGEROUS' | 'NON_BREAKING';

export interface GqlDiffChange {
  severity: GqlChangeSeverity;
  code: string;
  path: string;
  messageEn: string;
  messageVi: string;
}

export interface GqlSchemaDiffReport {
  beforeStats: { types: number; fields: number };
  afterStats: { types: number; fields: number };
  breakingCount: number;
  dangerousCount: number;
  nonBreakingCount: number;
  status: 'BREAKING' | 'DANGEROUS' | 'SAFE';
  changes: GqlDiffChange[];
}

export interface GqlQueryAnalysis {
  valid: boolean;
  error?: string;
  operationType: 'query' | 'mutation' | 'subscription' | 'anonymous';
  operationName: string;
  maxDepth: number;
  totalFields: number;
  aliasCount: number;
  listMultiplierRisk: number;
  complexityScore: number;
  verdict: 'PASS' | 'WARN' | 'BLOCK';
  warnings: { code: string; messageEn: string; messageVi: string }[];
}

export const SAMPLE_GQL_OLD = `enum OrderStatus {
  PENDING
  PAID
  SHIPPED
  CANCELLED
}

input CreateOrderInput {
  customerId: ID!
  amountVnd: Int!
  couponCode: String
}

type Order {
  id: ID!
  status: OrderStatus!
  totalAmount: Int!
  legacyRef: String!
}

type Query {
  order(id: ID!): Order
  orders(limit: Int): [Order!]!
}`;

export const SAMPLE_GQL_NEW = `enum OrderStatus {
  PENDING
  PAID
  SHIPPED
  REFUNDED
}

input CreateOrderInput {
  customerId: ID!
  amountVnd: Int!
  couponCode: String
  idempotencyKey: String!
}

type Order {
  id: ID!
  status: OrderStatus
  totalAmount: Float!
  createdAt: String!
}

type Query {
  order(id: ID!, tenantId: ID!): Order
  orders(limit: Int, cursor: String): [Order!]!
}`;

export const SAMPLE_GQL_QUERY = `query DeepNestedAttack {
  a1: orders(limit: 50) {
    id
    customer {
      name
      orders(first: 20) {
        id
        items {
          sku
          product {
            category {
              parent {
                title
              }
            }
          }
        }
      }
    }
  }
  a2: orders(limit: 50) {
    id
  }
}`;

function stripComments(sdl: string): string {
  return sdl
    .replace(/"""[\s\S]*?"""/g, '')
    .replace(/#[^\n]*/g, '');
}

function parseArgsString(argsRaw: string): GqlArgDef[] {
  if (!argsRaw.trim()) return [];
  const args: GqlArgDef[] = [];
  for (const part of argsRaw.split(',')) {
    const clean = part.trim();
    if (!clean) continue;
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([^=]+?)(?:\s*=.*)?$/.exec(clean);
    if (!m) continue;
    const typeStr = m[2].trim();
    args.push({
      name: m[1],
      type: typeStr,
      required: typeStr.endsWith('!') && !clean.includes('='),
    });
  }
  return args;
}

export function parseGraphqlSdl(sdl: string): ParsedGqlSchema {
  const clean = stripComments(sdl);
  const types: Record<string, GqlTypeDef> = {};
  let fieldCount = 0;

  // Match block types: type / input / interface / enum
  const blockRe = /\b(type|input|interface|enum)\s+([A-Za-z_][A-Za-z0-9_]*)[^{]*\{([\s\S]*?)\}/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(clean)) !== null) {
    const kind = m[1] as GqlTypeKind;
    const name = m[2];
    const body = m[3];
    const def: GqlTypeDef = {
      name,
      kind,
      fields: {},
      enumValues: [],
      unionMembers: [],
    };

    if (kind === 'enum') {
      const vals = body
        .split(/\r?\n/)
        .map((l) => l.trim().split(/\s+/)[0])
        .filter((v) => /^[A-Z_][A-Z0-9_]*$/i.test(v));
      def.enumValues = vals;
    } else {
      const fieldRe =
        /([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([^)]*)\))?\s*:\s*([[\]A-Za-z0-9_!]+)(\s*@deprecated(?:\([^)]*\))?)?/g;
      let fm: RegExpExecArray | null;
      while ((fm = fieldRe.exec(body)) !== null) {
        const fieldName = fm[1];
        const args = parseArgsString(fm[2] ?? '');
        const fieldType = fm[3].trim();
        const rest = fm[4] ?? '';
        def.fields[fieldName] = {
          name: fieldName,
          type: fieldType,
          required: fieldType.endsWith('!'),
          args,
          deprecated: /@deprecated\b/.test(rest),
        };
        fieldCount++;
      }
    }
    types[name] = def;
  }

  // Match unions
  const unionRe = /\bunion\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^\n]+)/g;
  while ((m = unionRe.exec(clean)) !== null) {
    const members = m[2]
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    types[m[1]] = {
      name: m[1],
      kind: 'union',
      fields: {},
      enumValues: [],
      unionMembers: members,
    };
  }

  // Match scalars
  const scalarRe = /\bscalar\s+([A-Za-z_][A-Za-z0-9_]*)/g;
  while ((m = scalarRe.exec(clean)) !== null) {
    types[m[1]] = {
      name: m[1],
      kind: 'scalar',
      fields: {},
      enumValues: [],
      unionMembers: [],
    };
  }

  return { types, typeCount: Object.keys(types).length, fieldCount };
}

function stripNonNull(typeStr: string): string {
  return typeStr.replace(/!$/, '');
}

export function diffGraphqlSchemas(oldSdl: string, newSdl: string): GqlSchemaDiffReport {
  const oldSchema = parseGraphqlSdl(oldSdl);
  const newSchema = parseGraphqlSdl(newSdl);
  const changes: GqlDiffChange[] = [];

  for (const [typeName, oldType] of Object.entries(oldSchema.types)) {
    const newType = newSchema.types[typeName];
    if (!newType) {
      changes.push({
        severity: 'BREAKING',
        code: 'TYPE_REMOVED',
        path: typeName,
        messageEn: `Type "${typeName}" was removed`,
        messageVi: `Kiểu "${typeName}" đã bị xóa`,
      });
      continue;
    }

    if (oldType.kind !== newType.kind) {
      changes.push({
        severity: 'BREAKING',
        code: 'TYPE_KIND_CHANGED',
        path: typeName,
        messageEn: `Type "${typeName}" changed kind from ${oldType.kind} to ${newType.kind}`,
        messageVi: `Kiểu "${typeName}" đổi loại từ ${oldType.kind} sang ${newType.kind}`,
      });
      continue;
    }

    if (oldType.kind === 'enum') {
      for (const val of oldType.enumValues) {
        if (!newType.enumValues.includes(val)) {
          changes.push({
            severity: 'BREAKING',
            code: 'ENUM_VALUE_REMOVED',
            path: `${typeName}.${val}`,
            messageEn: `Enum value "${val}" was removed from ${typeName}`,
            messageVi: `Giá trị enum "${val}" bị xóa khỏi ${typeName}`,
          });
        }
      }
      for (const val of newType.enumValues) {
        if (!oldType.enumValues.includes(val)) {
          changes.push({
            severity: 'DANGEROUS',
            code: 'ENUM_VALUE_ADDED',
            path: `${typeName}.${val}`,
            messageEn: `Enum value "${val}" added to ${typeName} (clients with exhaustive switch may break)`,
            messageVi: `Thêm giá trị enum "${val}" vào ${typeName} (client switch cứng có thể lỗi)`,
          });
        }
      }
      continue;
    }

    // Object, interface, input fields
    for (const [fName, oldField] of Object.entries(oldType.fields)) {
      const newField = newType.fields[fName];
      if (!newField) {
        changes.push({
          severity: 'BREAKING',
          code: 'FIELD_REMOVED',
          path: `${typeName}.${fName}`,
          messageEn: `Field "${typeName}.${fName}" was removed`,
          messageVi: `Trường "${typeName}.${fName}" đã bị xóa`,
        });
        continue;
      }

      if (oldField.type !== newField.type) {
        const sameBase = stripNonNull(oldField.type) === stripNonNull(newField.type);
        const isSafeTightenOutput =
          oldType.kind !== 'input' && sameBase && !oldField.required && newField.required;
        const isSafeLoosenInput =
          oldType.kind === 'input' && sameBase && oldField.required && !newField.required;

        if (isSafeTightenOutput || isSafeLoosenInput) {
          changes.push({
            severity: 'NON_BREAKING',
            code: 'FIELD_NULLABILITY_SAFE',
            path: `${typeName}.${fName}`,
            messageEn: `Field "${typeName}.${fName}" type safely evolved from ${oldField.type} to ${newField.type}`,
            messageVi: `Trường "${typeName}.${fName}" cập nhật kiểu an toàn ${oldField.type} -> ${newField.type}`,
          });
        } else {
          changes.push({
            severity: 'BREAKING',
            code: 'FIELD_TYPE_CHANGED',
            path: `${typeName}.${fName}`,
            messageEn: `Field "${typeName}.${fName}" changed type incompatibly from ${oldField.type} to ${newField.type}`,
            messageVi: `Trường "${typeName}.${fName}" đổi kiểu không tương thích: ${oldField.type} -> ${newField.type}`,
          });
        }
      }

      if (!oldField.deprecated && newField.deprecated) {
        changes.push({
          severity: 'NON_BREAKING',
          code: 'FIELD_DEPRECATED',
          path: `${typeName}.${fName}`,
          messageEn: `Field "${typeName}.${fName}" marked @deprecated`,
          messageVi: `Trường "${typeName}.${fName}" được đánh dấu @deprecated`,
        });
      }

      // Check field arguments
      for (const oldArg of oldField.args) {
        const newArg = newField.args.find((a) => a.name === oldArg.name);
        if (!newArg) {
          changes.push({
            severity: 'BREAKING',
            code: 'ARG_REMOVED',
            path: `${typeName}.${fName}(${oldArg.name})`,
            messageEn: `Argument "${oldArg.name}" removed from ${typeName}.${fName}`,
            messageVi: `Tham số "${oldArg.name}" bị xóa khỏi ${typeName}.${fName}`,
          });
        } else if (oldArg.type !== newArg.type) {
          changes.push({
            severity: 'BREAKING',
            code: 'ARG_TYPE_CHANGED',
            path: `${typeName}.${fName}(${oldArg.name})`,
            messageEn: `Argument "${oldArg.name}" changed type from ${oldArg.type} to ${newArg.type}`,
            messageVi: `Tham số "${oldArg.name}" đổi kiểu ${oldArg.type} -> ${newArg.type}`,
          });
        }
      }
      for (const newArg of newField.args) {
        if (!oldField.args.some((a) => a.name === newArg.name)) {
          changes.push({
            severity: newArg.required ? 'BREAKING' : 'NON_BREAKING',
            code: newArg.required ? 'REQUIRED_ARG_ADDED' : 'OPTIONAL_ARG_ADDED',
            path: `${typeName}.${fName}(${newArg.name})`,
            messageEn: newArg.required
              ? `Required argument "${newArg.name}: ${newArg.type}" added to ${typeName}.${fName}`
              : `Optional argument "${newArg.name}: ${newArg.type}" added to ${typeName}.${fName}`,
            messageVi: newArg.required
              ? `Thêm tham số bắt buộc "${newArg.name}: ${newArg.type}" vào ${typeName}.${fName}`
              : `Thêm tham số tùy chọn "${newArg.name}: ${newArg.type}" vào ${typeName}.${fName}`,
          });
        }
      }
    }

    // Added fields
    for (const [fName, newField] of Object.entries(newType.fields)) {
      if (!oldType.fields[fName]) {
        const isBreakingInput = newType.kind === 'input' && newField.required;
        changes.push({
          severity: isBreakingInput ? 'BREAKING' : 'NON_BREAKING',
          code: isBreakingInput ? 'REQUIRED_INPUT_FIELD_ADDED' : 'FIELD_ADDED',
          path: `${typeName}.${fName}`,
          messageEn: isBreakingInput
            ? `Required input field "${typeName}.${fName}: ${newField.type}" added`
            : `Field "${typeName}.${fName}: ${newField.type}" added`,
          messageVi: isBreakingInput
            ? `Thêm trường input bắt buộc "${typeName}.${fName}: ${newField.type}"`
            : `Thêm trường mới "${typeName}.${fName}: ${newField.type}"`,
        });
      }
    }
  }

  for (const typeName of Object.keys(newSchema.types)) {
    if (!oldSchema.types[typeName]) {
      changes.push({
        severity: 'NON_BREAKING',
        code: 'TYPE_ADDED',
        path: typeName,
        messageEn: `New type "${typeName}" added`,
        messageVi: `Thêm kiểu mới "${typeName}"`,
      });
    }
  }

  const breakingCount = changes.filter((c) => c.severity === 'BREAKING').length;
  const dangerousCount = changes.filter((c) => c.severity === 'DANGEROUS').length;
  const nonBreakingCount = changes.filter((c) => c.severity === 'NON_BREAKING').length;

  return {
    beforeStats: { types: oldSchema.typeCount, fields: oldSchema.fieldCount },
    afterStats: { types: newSchema.typeCount, fields: newSchema.fieldCount },
    breakingCount,
    dangerousCount,
    nonBreakingCount,
    status: breakingCount > 0 ? 'BREAKING' : dangerousCount > 0 ? 'DANGEROUS' : 'SAFE',
    changes,
  };
}

export function analyzeGraphqlQuery(
  queryText: string,
  maxAllowedDepth = 5,
  maxAllowedComplexity = 150,
): GqlQueryAnalysis {
  const clean = stripComments(queryText).trim();
  if (!clean) {
    return {
      valid: false,
      error: 'Empty GraphQL operation',
      operationType: 'anonymous',
      operationName: '',
      maxDepth: 0,
      totalFields: 0,
      aliasCount: 0,
      listMultiplierRisk: 1,
      complexityScore: 0,
      verdict: 'PASS',
      warnings: [],
    };
  }

  const opMatch = /^(query|mutation|subscription)\s+([A-Za-z_][A-Za-z0-9_]*)?/.exec(clean);
  const operationType = (opMatch?.[1] as GqlQueryAnalysis['operationType']) ?? 'anonymous';
  const operationName = opMatch?.[2] ?? 'AnonymousOp';

  let depth = 0;
  let maxDepth = 0;
  let balanced = true;
  let inString = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"' && clean[i - 1] !== '\\') inString = !inString;
    if (inString) continue;
    if (ch === '{') {
      depth++;
      if (depth > maxDepth) maxDepth = depth;
    } else if (ch === '}') {
      depth--;
      if (depth < 0) {
        balanced = false;
        break;
      }
    }
  }
  if (!balanced || depth !== 0 || maxDepth === 0) {
    return {
      valid: false,
      error: 'Unbalanced braces {} or missing selection set in GraphQL query',
      operationType,
      operationName,
      maxDepth: 0,
      totalFields: 0,
      aliasCount: 0,
      listMultiplierRisk: 1,
      complexityScore: 0,
      verdict: 'BLOCK',
      warnings: [],
    };
  }

  // Extract alias count (aliasName: fieldName outside parentheses)
  const withoutArgs = clean.replace(/\([^)]*\)/g, '');
  const aliasMatches = withoutArgs.match(/\b[A-Za-z_][A-Za-z0-9_]*\s*:\s*[A-Za-z_][A-Za-z0-9_]*/g) ?? [];
  const aliasCount = aliasMatches.length;

  // Count selected fields inside braces
  const firstBrace = withoutArgs.indexOf('{');
  const body = firstBrace >= 0 ? withoutArgs.slice(firstBrace) : withoutArgs;
  const fieldTokens = body
    .replace(/[{}]/g, ' ')
    .replace(/\b[A-Za-z_][A-Za-z0-9_]*\s*:/g, ' ')
    .replace(/\.\.\.\s*(on\s+[A-Za-z_][A-Za-z0-9_]*)?/g, ' ')
    .split(/\s+/)
    .filter((tok) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(tok));
  const totalFields = fieldTokens.length;

  // Detect pagination list multipliers (first/limit/take: N)
  const multMatches = [...clean.matchAll(/\b(?:first|last|limit|take|pageSize)\s*:\s*(\d+)/gi)];
  let listMultiplierRisk = 1;
  for (const mm of multMatches) {
    const n = Math.min(200, Math.max(1, Number(mm[1])));
    listMultiplierRisk = Math.min(10_000, listMultiplierRisk * Math.max(1, Math.round(n / 10)));
  }

  const complexityScore = Math.round(
    totalFields * (1 + maxDepth * 0.45) + aliasCount * 12 + (listMultiplierRisk > 1 ? listMultiplierRisk * 8 : 0),
  );

  const warnings: GqlQueryAnalysis['warnings'] = [];
  if (maxDepth > maxAllowedDepth) {
    warnings.push({
      code: 'DEPTH_EXCEEDED',
      messageEn: `Query depth ${maxDepth} exceeds budget (${maxAllowedDepth}) — nested cycle DoS risk`,
      messageVi: `Độ sâu truy vấn ${maxDepth} vượt ngưỡng (${maxAllowedDepth}) — nguy cơ DoS đệ quy`,
    });
  }
  if (complexityScore > maxAllowedComplexity) {
    warnings.push({
      code: 'COMPLEXITY_EXCEEDED',
      messageEn: `Estimated complexity ${complexityScore} exceeds budget (${maxAllowedComplexity})`,
      messageVi: `Điểm độ phức tạp ${complexityScore} vượt hạn mức (${maxAllowedComplexity})`,
    });
  }
  if (aliasCount >= 5) {
    warnings.push({
      code: 'ALIAS_BATCHING',
      messageEn: `${aliasCount} aliases detected — potential alias-batching rate-limit bypass`,
      messageVi: `Phát hiện ${aliasCount} alias — nguy cơ lợi dụng alias batching vượt rate-limit`,
    });
  }
  if (/\b__schema\b|\b__type\b/.test(clean)) {
    warnings.push({
      code: 'INTROSPECTION_QUERY',
      messageEn: 'Schema introspection field (__schema / __type) detected',
      messageVi: 'Phát hiện truy vấn introspection (__schema / __type)',
    });
  }

  const verdict: GqlQueryAnalysis['verdict'] =
    maxDepth > maxAllowedDepth || complexityScore > maxAllowedComplexity
      ? 'BLOCK'
      : warnings.length > 0
        ? 'WARN'
        : 'PASS';

  return {
    valid: true,
    operationType,
    operationName,
    maxDepth,
    totalFields,
    aliasCount,
    listMultiplierRisk,
    complexityScore,
    verdict,
    warnings,
  };
}
