export type SchemaTarget = 'typescript' | 'csharp' | 'pydantic' | 'zod';

type InferredType =
  | { kind: 'string'; isDateTime?: boolean }
  | { kind: 'integer' }
  | { kind: 'float' }
  | { kind: 'boolean' }
  | { kind: 'null' }
  | { kind: 'unknown' }
  | { kind: 'array'; element: InferredType }
  | { kind: 'object'; name: string; fields: ObjectField[] }
  | { kind: 'union'; variants: InferredType[] };

interface ObjectField {
  rawKey: string;
  type: InferredType;
  optional: boolean;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/;

export function toPascalCase(str: string): string {
  const cleaned = str
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      // Split camelCase segments inside word
      return word
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .split(' ')
        .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
        .join('');
    })
    .join('');
  if (!cleaned) return 'Item';
  return /^\d/.test(cleaned) ? `N${cleaned}` : cleaned;
}

export function toSnakeCase(str: string): string {
  const s = str
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  if (!s) return 'field';
  return /^\d/.test(s) ? `n_${s}` : s;
}

function singularize(name: string): string {
  if (name.endsWith('ies') && name.length > 3) return name.slice(0, -3) + 'y';
  if (name.endsWith('ses') && name.length > 3) return name.slice(0, -2);
  if (name.endsWith('s') && !name.endsWith('ss') && name.length > 2) return name.slice(0, -1);
  return name;
}

function mergeTypes(a: InferredType, b: InferredType, hintName: string): InferredType {
  if (a.kind === 'unknown') return b;
  if (b.kind === 'unknown') return a;

  if (a.kind === 'integer' && b.kind === 'float') return { kind: 'float' };
  if (a.kind === 'float' && b.kind === 'integer') return { kind: 'float' };
  if (a.kind === 'string' && b.kind === 'string') {
    return { kind: 'string', isDateTime: Boolean(a.isDateTime && b.isDateTime) };
  }
  if (a.kind === b.kind && (a.kind === 'integer' || a.kind === 'float' || a.kind === 'boolean' || a.kind === 'null')) {
    return a;
  }

  if (a.kind === 'array' && b.kind === 'array') {
    return { kind: 'array', element: mergeTypes(a.element, b.element, singularize(hintName)) };
  }

  if (a.kind === 'object' && b.kind === 'object') {
    const mapA = new Map(a.fields.map((f) => [f.rawKey, f]));
    const mapB = new Map(b.fields.map((f) => [f.rawKey, f]));
    const allKeys = new Set([...mapA.keys(), ...mapB.keys()]);
    const mergedFields: ObjectField[] = [];
    for (const key of allKeys) {
      const fa = mapA.get(key);
      const fb = mapB.get(key);
      if (fa && fb) {
        mergedFields.push({
          rawKey: key,
          type: mergeTypes(fa.type, fb.type, toPascalCase(key)),
          optional: fa.optional || fb.optional,
        });
      } else if (fa) {
        mergedFields.push({ ...fa, optional: true });
      } else if (fb) {
        mergedFields.push({ ...fb, optional: true });
      }
    }
    return { kind: 'object', name: a.name || hintName, fields: mergedFields };
  }

  const flatA = a.kind === 'union' ? a.variants : [a];
  const flatB = b.kind === 'union' ? b.variants : [b];
  const combined: InferredType[] = [...flatA];
  for (const vb of flatB) {
    const existingIdx = combined.findIndex((va) => va.kind === vb.kind);
    if (existingIdx >= 0) {
      combined[existingIdx] = mergeTypes(combined[existingIdx], vb, hintName);
    } else {
      combined.push(vb);
    }
  }
  return combined.length === 1 ? combined[0] : { kind: 'union', variants: combined };
}

function inferValue(value: unknown, hintName: string): InferredType {
  if (value === null) return { kind: 'null' };
  if (typeof value === 'boolean') return { kind: 'boolean' };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { kind: 'integer' } : { kind: 'float' };
  }
  if (typeof value === 'string') {
    return { kind: 'string', isDateTime: ISO_DATE_RE.test(value) };
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return { kind: 'array', element: { kind: 'unknown' } };
    const elemHint = singularize(hintName);
    let merged = inferValue(value[0], elemHint);
    for (let i = 1; i < value.length; i++) {
      merged = mergeTypes(merged, inferValue(value[i], elemHint), elemHint);
    }
    return { kind: 'array', element: merged };
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const fields: ObjectField[] = Object.entries(record).map(([k, v]) => ({
      rawKey: k,
      type: inferValue(v, toPascalCase(k)),
      optional: false,
    }));
    return { kind: 'object', name: toPascalCase(hintName), fields };
  }
  return { kind: 'unknown' };
}

function collectObjects(root: InferredType): { name: string; fields: ObjectField[] }[] {
  const seen = new Map<string, { name: string; fields: ObjectField[] }>();
  const order: { name: string; fields: ObjectField[] }[] = [];

  function uniqueName(base: string): string {
    if (!seen.has(base)) return base;
    let i = 2;
    while (seen.has(`${base}${i}`)) i++;
    return `${base}${i}`;
  }

  function walk(node: InferredType): void {
    if (node.kind === 'array') {
      walk(node.element);
    } else if (node.kind === 'union') {
      node.variants.forEach(walk);
    } else if (node.kind === 'object') {
      for (const f of node.fields) {
        walk(f.type);
      }
      const assigned = uniqueName(node.name || 'Root');
      node.name = assigned;
      const entry = { name: assigned, fields: node.fields };
      seen.set(assigned, entry);
      order.push(entry);
    }
  }

  walk(root);
  return order;
}

function isValidJsIdentifier(key: string): boolean {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key);
}

function tsTypeOf(node: InferredType): string {
  switch (node.kind) {
    case 'string': return 'string';
    case 'integer':
    case 'float': return 'number';
    case 'boolean': return 'boolean';
    case 'null': return 'null';
    case 'unknown': return 'unknown';
    case 'object': return node.name;
    case 'array': {
      const inner = tsTypeOf(node.element);
      return inner.includes('|') ? `(${inner})[]` : `${inner}[]`;
    }
    case 'union':
      return node.variants.map(tsTypeOf).join(' | ');
  }
}

export function generateTypeScript(data: unknown, rootName = 'RootPayload'): string {
  const cleanRoot = toPascalCase(rootName);
  const inferred = inferValue(data, cleanRoot);
  const objects = collectObjects(inferred);

  if (objects.length === 0) {
    return `export type ${cleanRoot} = ${tsTypeOf(inferred)};\n`;
  }

  const blocks = objects.map((obj) => {
    const lines = obj.fields.map((f) => {
      const key = isValidJsIdentifier(f.rawKey) ? f.rawKey : JSON.stringify(f.rawKey);
      return `  ${key}${f.optional ? '?' : ''}: ${tsTypeOf(f.type)};`;
    });
    return `export interface ${obj.name} {\n${lines.join('\n')}\n}`;
  });

  if (inferred.kind !== 'object') {
    blocks.push(`export type ${cleanRoot} = ${tsTypeOf(inferred)};`);
  }

  return blocks.join('\n\n') + '\n';
}

function csharpTypeOf(node: InferredType): string {
  switch (node.kind) {
    case 'string': return node.isDateTime ? 'DateTimeOffset' : 'string';
    case 'integer': return 'long';
    case 'float': return 'double';
    case 'boolean': return 'bool';
    case 'null': return 'object?';
    case 'unknown': return 'JsonElement';
    case 'object': return node.name;
    case 'array': return `IReadOnlyList<${csharpTypeOf(node.element)}>`;
    case 'union': {
      const nonNull = node.variants.filter((v) => v.kind !== 'null');
      const hasNull = nonNull.length !== node.variants.length;
      if (nonNull.length === 1) {
        const base = csharpTypeOf(nonNull[0]);
        return hasNull && !base.endsWith('?') ? `${base}?` : base;
      }
      return hasNull ? 'JsonElement?' : 'JsonElement';
    }
  }
}

export function generateCSharpDotNet10(data: unknown, rootName = 'RootPayload'): string {
  const cleanRoot = toPascalCase(rootName);
  const inferred = inferValue(data, cleanRoot);
  const objects = collectObjects(inferred);

  const header = [
    'using System;',
    'using System.Collections.Generic;',
    'using System.Text.Json;',
    'using System.Text.Json.Serialization;',
    '',
    'namespace Tvt.Contracts;',
    '',
  ].join('\n');

  if (objects.length === 0) {
    return `${header}// Top-level alias: ${csharpTypeOf(inferred)}\n`;
  }

  const blocks = objects.reverse().map((obj) => {
    const params = obj.fields.map((f, idx) => {
      const propName = toPascalCase(f.rawKey);
      let csType = csharpTypeOf(f.type);
      if (f.optional && !csType.endsWith('?')) csType += '?';
      const defaultSuffix = f.optional ? ' = null' : '';
      const comma = idx < obj.fields.length - 1 ? ',' : '';
      return `    [property: JsonPropertyName(${JSON.stringify(f.rawKey)})] ${csType} ${propName}${defaultSuffix}${comma}`;
    });
    return `public sealed record ${obj.name}(\n${params.join('\n')}\n);`;
  });

  return header + blocks.join('\n\n') + '\n';
}

function pydanticTypeOf(node: InferredType): string {
  switch (node.kind) {
    case 'string': return node.isDateTime ? 'datetime' : 'str';
    case 'integer': return 'int';
    case 'float': return 'float';
    case 'boolean': return 'bool';
    case 'null': return 'None';
    case 'unknown': return 'Any';
    case 'object': return node.name;
    case 'array': return `list[${pydanticTypeOf(node.element)}]`;
    case 'union': return node.variants.map(pydanticTypeOf).join(' | ');
  }
}

export function generatePydanticV2(data: unknown, rootName = 'RootPayload'): string {
  const cleanRoot = toPascalCase(rootName);
  const inferred = inferValue(data, cleanRoot);
  const objects = collectObjects(inferred);

  const codeBody = objects.map((obj) => {
    const lines = [
      `class ${obj.name}(BaseModel):`,
      '    model_config = ConfigDict(populate_by_name=True)',
      '',
    ];
    if (obj.fields.length === 0) {
      lines.push('    pass');
    } else {
      for (const f of obj.fields) {
        const pyKey = toSnakeCase(f.rawKey);
        let pyType = pydanticTypeOf(f.type);
        if (f.optional && !pyType.includes('None')) {
          pyType = `${pyType} | None`;
        }
        const needsAlias = pyKey !== f.rawKey;
        if (needsAlias && f.optional) {
          lines.push(`    ${pyKey}: ${pyType} = Field(default=None, alias=${JSON.stringify(f.rawKey)})`);
        } else if (needsAlias) {
          lines.push(`    ${pyKey}: ${pyType} = Field(alias=${JSON.stringify(f.rawKey)})`);
        } else if (f.optional) {
          lines.push(`    ${pyKey}: ${pyType} = None`);
        } else {
          lines.push(`    ${pyKey}: ${pyType}`);
        }
      }
    }
    return lines.join('\n');
  });

  const bodyStr = codeBody.join('\n\n');
  const needsDatetime = bodyStr.includes(': datetime') || bodyStr.includes('[datetime]');
  const needsAny = bodyStr.includes(': Any') || bodyStr.includes('[Any]');

  const imports = ['from __future__ import annotations'];
  if (needsDatetime) imports.push('from datetime import datetime');
  if (needsAny) imports.push('from typing import Any');
  imports.push('from pydantic import BaseModel, ConfigDict, Field');

  if (objects.length === 0) {
    return `${imports.join('\n')}\n\n${cleanRoot} = ${pydanticTypeOf(inferred)}\n`;
  }

  return `${imports.join('\n')}\n\n\n${bodyStr}\n`;
}

function zodExprOf(node: InferredType): string {
  switch (node.kind) {
    case 'string': return node.isDateTime ? 'z.string().datetime()' : 'z.string()';
    case 'integer': return 'z.number().int()';
    case 'float': return 'z.number()';
    case 'boolean': return 'z.boolean()';
    case 'null': return 'z.null()';
    case 'unknown': return 'z.unknown()';
    case 'object': return `${node.name}Schema`;
    case 'array': return `z.array(${zodExprOf(node.element)})`;
    case 'union': {
      const nonNull = node.variants.filter((v) => v.kind !== 'null');
      const hasNull = nonNull.length !== node.variants.length;
      if (nonNull.length === 1) {
        return hasNull ? `${zodExprOf(nonNull[0])}.nullable()` : zodExprOf(nonNull[0]);
      }
      const unionExpr = `z.union([${nonNull.map(zodExprOf).join(', ')}])`;
      return hasNull ? `${unionExpr}.nullable()` : unionExpr;
    }
  }
}

export function generateZodSchema(data: unknown, rootName = 'RootPayload'): string {
  const cleanRoot = toPascalCase(rootName);
  const inferred = inferValue(data, cleanRoot);
  const objects = collectObjects(inferred);

  const lines: string[] = ["import { z } from 'zod';", ''];

  if (objects.length === 0) {
    lines.push(`export const ${cleanRoot}Schema = ${zodExprOf(inferred)};`);
    lines.push(`export type ${cleanRoot} = z.infer<typeof ${cleanRoot}Schema>;`);
    return lines.join('\n') + '\n';
  }

  for (const obj of objects) {
    const fieldLines = obj.fields.map((f) => {
      const key = isValidJsIdentifier(f.rawKey) ? f.rawKey : JSON.stringify(f.rawKey);
      const expr = zodExprOf(f.type) + (f.optional ? '.optional()' : '');
      return `  ${key}: ${expr},`;
    });
    lines.push(`export const ${obj.name}Schema = z.object({\n${fieldLines.join('\n')}\n});`);
    lines.push(`export type ${obj.name} = z.infer<typeof ${obj.name}Schema>;`);
    lines.push('');
  }

  if (inferred.kind !== 'object') {
    lines.push(`export const ${cleanRoot}Schema = ${zodExprOf(inferred)};`);
    lines.push(`export type ${cleanRoot} = z.infer<typeof ${cleanRoot}Schema>;`);
  }

  return lines.join('\n').trimEnd() + '\n';
}

export function generateSchemaForTarget(
  jsonText: string,
  target: SchemaTarget,
  rootName = 'RootPayload',
): { code: string; error: string | null } {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (target === 'typescript') return { code: generateTypeScript(parsed, rootName), error: null };
    if (target === 'csharp') return { code: generateCSharpDotNet10(parsed, rootName), error: null };
    if (target === 'pydantic') return { code: generatePydanticV2(parsed, rootName), error: null };
    return { code: generateZodSchema(parsed, rootName), error: null };
  } catch (err) {
    return {
      code: '',
      error: err instanceof Error ? err.message : 'Invalid JSON input',
    };
  }
}

export function formatJson(raw: string, indent = 2): { output: string; error: string | null } {
  try {
    const parsed: unknown = JSON.parse(raw);
    return { output: JSON.stringify(parsed, null, indent), error: null };
  } catch (err) {
    return { output: '', error: err instanceof Error ? err.message : 'Invalid JSON' };
  }
}

export function minifyJson(raw: string): { output: string; error: string | null } {
  try {
    const parsed: unknown = JSON.parse(raw);
    return { output: JSON.stringify(parsed), error: null };
  } catch (err) {
    return { output: '', error: err instanceof Error ? err.message : 'Invalid JSON' };
  }
}

/**
 * Lightweight, zero-dependency JSONPath evaluator supporting:
 * $, .prop, [0], [*], ..prop recursive descent, and [?(@.field > 100)] numeric/string comparisons.
 */
export function evaluateJsonPath(data: unknown, expression: string): { matches: unknown[]; error: string | null } {
  const expr = expression.trim();
  if (!expr.startsWith('$')) {
    return { matches: [], error: 'JSONPath must start with "$"' };
  }

  // Tokenize path segments
  const tokens: string[] = [];
  let i = 1;
  while (i < expr.length) {
    if (expr.startsWith('..', i)) {
      i += 2;
      let start = i;
      while (i < expr.length && expr[i] !== '.' && expr[i] !== '[') i++;
      tokens.push(`..${expr.slice(start, i)}`);
    } else if (expr[i] === '.') {
      i++;
      let start = i;
      while (i < expr.length && expr[i] !== '.' && expr[i] !== '[') i++;
      tokens.push(`.${expr.slice(start, i)}`);
    } else if (expr[i] === '[') {
      const end = expr.indexOf(']', i);
      if (end < 0) return { matches: [], error: 'Unclosed "[" bracket in JSONPath' };
      tokens.push(expr.slice(i, end + 1));
      i = end + 1;
    } else {
      return { matches: [], error: `Unexpected character "${expr[i]}" at position ${i}` };
    }
  }

  let current: unknown[] = [data];

  function collectRecursive(node: unknown, prop: string, out: unknown[]): void {
    if (Array.isArray(node)) {
      for (const item of node) collectRecursive(item, prop, out);
    } else if (node !== null && typeof node === 'object') {
      const rec = node as Record<string, unknown>;
      if (prop === '*' || Object.prototype.hasOwnProperty.call(rec, prop)) {
        if (prop === '*') {
          out.push(...Object.values(rec));
        } else {
          out.push(rec[prop]);
        }
      }
      for (const val of Object.values(rec)) {
        collectRecursive(val, prop, out);
      }
    }
  }

  for (const token of tokens) {
    const next: unknown[] = [];

    if (token.startsWith('..')) {
      const prop = token.slice(2);
      for (const item of current) collectRecursive(item, prop, next);
    } else if (token.startsWith('.')) {
      const prop = token.slice(1);
      for (const item of current) {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          const rec = item as Record<string, unknown>;
          if (prop === '*') {
            next.push(...Object.values(rec));
          } else if (Object.prototype.hasOwnProperty.call(rec, prop)) {
            next.push(rec[prop]);
          }
        }
      }
    } else if (token === '[*]') {
      for (const item of current) {
        if (Array.isArray(item)) next.push(...item);
        else if (item !== null && typeof item === 'object') next.push(...Object.values(item as Record<string, unknown>));
      }
    } else if (token.startsWith('[?(') && token.endsWith(')]')) {
      const cond = token.slice(3, -2).trim();
      const m = /^@\.([A-Za-z0-9_$-]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/.exec(cond);
      if (!m) return { matches: [], error: `Unsupported filter syntax: ${token}` };
      const [, field, op, rawVal] = m;
      const expectedVal = /^['"].*['"]$/.test(rawVal.trim())
        ? rawVal.trim().slice(1, -1)
        : rawVal.trim() === 'true'
          ? true
          : rawVal.trim() === 'false'
            ? false
            : Number(rawVal.trim());

      for (const item of current) {
        const list = Array.isArray(item) ? item : [item];
        for (const el of list) {
          if (el !== null && typeof el === 'object' && !Array.isArray(el)) {
            const actual = (el as Record<string, unknown>)[field];
            let pass = false;
            if (op === '==') pass = actual === expectedVal;
            else if (op === '!=') pass = actual !== expectedVal;
            else if (typeof actual === 'number' && typeof expectedVal === 'number') {
              if (op === '>') pass = actual > expectedVal;
              if (op === '>=') pass = actual >= expectedVal;
              if (op === '<') pass = actual < expectedVal;
              if (op === '<=') pass = actual <= expectedVal;
            }
            if (pass) next.push(el);
          }
        }
      }
    } else if (token.startsWith('[') && token.endsWith(']')) {
      const inner = token.slice(1, -1).trim();
      if (/^-?\d+$/.test(inner)) {
        const idx = Number.parseInt(inner, 10);
        for (const item of current) {
          if (Array.isArray(item)) {
            const resolved = idx < 0 ? item.length + idx : idx;
            if (resolved >= 0 && resolved < item.length) next.push(item[resolved]);
          }
        }
      } else {
        const key = inner.replace(/^['"]|['"]$/g, '');
        for (const item of current) {
          if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
            const rec = item as Record<string, unknown>;
            if (Object.prototype.hasOwnProperty.call(rec, key)) next.push(rec[key]);
          }
        }
      }
    }

    current = next;
  }

  return { matches: current, error: null };
}

export const SAMPLE_JSON_PAYLOAD = JSON.stringify(
  {
    orderId: 'TVTORD9821',
    createdAt: '2026-11-26T10:30:00Z',
    isPriority: true,
    totalVnd: 18500000,
    exchangeRate: 25450.5,
    customer: {
      id: 4092,
      fullName: 'Truong Van Tinh',
      email: 'tinhkun102@gmail.com',
      tier: 'ENTERPRISE',
    },
    items: [
      { sku: 'NET8-ARCH', qty: 2, unitPrice: 7500000, discountCode: 'VIP2026' },
      { sku: 'REDIS-LOCK', qty: 1, unitPrice: 3500000 },
    ],
  },
  null,
  2,
);
