export interface SqlLintIssue {
  id: string;
  severity: 'ERROR' | 'WARN' | 'INFO';
  rule: string;
  message: string;
  suggestion: string;
}

export interface ErdColumn {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isNotNull: boolean;
  isUnique: boolean;
  references?: { table: string; column: string };
}

export interface ErdTable {
  name: string;
  columns: ErdColumn[];
}

export interface ErdRelation {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

export interface ErdSchema {
  tables: ErdTable[];
  relations: ErdRelation[];
}

export interface ErdNodeLayout {
  table: ErdTable;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ErdEdgeLayout {
  relation: ErdRelation;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  path: string;
}

export interface ErdDiagramLayout {
  width: number;
  height: number;
  nodes: ErdNodeLayout[];
  edges: ErdEdgeLayout[];
}

const SQL_KEYWORDS = [
  'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN',
  'FULL OUTER JOIN', 'CROSS JOIN', 'JOIN', 'ON', 'AND', 'OR', 'GROUP BY', 'HAVING',
  'ORDER BY', 'LIMIT', 'OFFSET', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM',
  'CREATE TABLE', 'ALTER TABLE', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'NOT NULL',
  'UNIQUE', 'DEFAULT', 'CONSTRAINT', 'AS', 'IN', 'EXISTS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
];

export function formatSql(rawSql: string): string {
  const trimmed = rawSql.trim();
  if (!trimmed) return '';

  // Protect string literals
  const strings: string[] = [];
  let work = trimmed.replace(/'(?:''|[^'])*'/g, (match) => {
    strings.push(match);
    return `__SQL_STR_${strings.length - 1}__`;
  });

  // Normalize whitespace
  work = work.replace(/\s+/g, ' ');

  // Uppercase keywords longest-first
  const sortedKw = [...SQL_KEYWORDS].sort((a, b) => b.length - a.length);
  for (const kw of sortedKw) {
    const escaped = kw.replace(/\s+/g, '\\s+');
    work = work.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), kw);
  }

  // Format DDL statements cleanly if CREATE TABLE is present
  if (/\bCREATE TABLE\b/i.test(work)) {
    const statements = work
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    const formatted = statements.map((stmt) => {
      if (/^CREATE TABLE\b/i.test(stmt)) {
        const openIdx = stmt.indexOf('(');
        const closeIdx = stmt.lastIndexOf(')');
        if (openIdx > 0 && closeIdx > openIdx) {
          const head = stmt.slice(0, openIdx).trim();
          const body = stmt.slice(openIdx + 1, closeIdx);
          const cols = splitTopLevelComma(body).map((c) => `  ${c.trim()}`);
          return `${head} (\n${cols.join(',\n')}\n);`;
        }
      }
      return `${stmt};`;
    });

    work = formatted.join('\n\n');
  } else {
    // Format SELECT / DML clauses onto clean lines
    const newlineClauses = [
      'SELECT',
      'FROM',
      'LEFT JOIN',
      'RIGHT JOIN',
      'INNER JOIN',
      'FULL OUTER JOIN',
      'CROSS JOIN',
      'JOIN',
      'WHERE',
      'GROUP BY',
      'HAVING',
      'ORDER BY',
      'LIMIT',
      'OFFSET',
    ];
    for (const clause of newlineClauses) {
      work = work.replace(new RegExp(`\\s+(${clause})\\b`, 'g'), `\n$1`);
    }
    work = work.replace(/\s+(AND|OR)\b/g, '\n  $1');
    work = work.replace(/\bSELECT\s+/g, 'SELECT\n  ');
    // Indent select projection commas cleanly before FROM
    const fromPos = work.indexOf('\nFROM');
    if (fromPos > 0) {
      const selectPart = work.slice(0, fromPos).replace(/,\s*/g, ',\n  ');
      work = selectPart + work.slice(fromPos);
    }
  }

  // Restore string literals
  return work.replace(/__SQL_STR_(\d+)__/g, (_, idx: string) => strings[Number(idx)] ?? '');
}

export function lintSql(sql: string): SqlLintIssue[] {
  const issues: SqlLintIssue[] = [];
  const normalized = sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');

  if (/\bSELECT\s+\*/i.test(normalized)) {
    issues.push({
      id: 'SQL-001',
      severity: 'WARN',
      rule: 'Avoid SELECT *',
      message: 'Wildcard projection fetches unnecessary columns and prevents covering index scans.',
      suggestion: 'Explicitly enumerate required columns (e.g. SELECT id, status, total_vnd).',
    });
  }

  if (/\b(?:DELETE\s+FROM|UPDATE\s+\w+\s+SET)\b[\s\S]*?(?:;|$)/i.test(normalized)) {
    const stmts = normalized.split(';').filter((s) => /\b(DELETE\s+FROM|UPDATE)\b/i.test(s));
    for (const s of stmts) {
      if (!/\bWHERE\b/i.test(s)) {
        issues.push({
          id: 'SQL-002',
          severity: 'ERROR',
          rule: 'Unbounded DELETE / UPDATE',
          message: 'Write statement detected without a WHERE clause — risks full-table mutation or data loss.',
          suggestion: 'Always scope DELETE/UPDATE statements with an indexed WHERE predicate.',
        });
      }
    }
  }

  if (/\bLIKE\s+'%[^']+'/i.test(normalized)) {
    issues.push({
      id: 'SQL-003',
      severity: 'WARN',
      rule: 'Leading Wildcard LIKE',
      message: "Pattern LIKE '%...' disables B-Tree index seek and forces a full table scan.",
      suggestion: 'Use prefix search (LIKE \'abc%\'), trigram GIN index, or full-text search.',
    });
  }

  if (/\bWHERE\b[\s\S]*?\b(?:YEAR|MONTH|LOWER|UPPER|COALESCE|CAST)\s*\(/i.test(normalized)) {
    issues.push({
      id: 'SQL-004',
      severity: 'WARN',
      rule: 'Non-SARGable Predicate',
      message: 'Wrapping an indexed column inside a scalar function in WHERE defeats index seek.',
      suggestion: 'Rewrite as a range query (e.g. created_at >= \'2026-01-01\' AND created_at < \'2027-01-01\') or functional index.',
    });
  }

  if (/\bNOT\s+IN\s*\(\s*SELECT\b/i.test(normalized)) {
    issues.push({
      id: 'SQL-005',
      severity: 'WARN',
      rule: 'NOT IN Subquery NULL Trap',
      message: 'NOT IN (SELECT ...) returns 0 rows if any subquery value is NULL.',
      suggestion: 'Prefer NOT EXISTS (SELECT 1 FROM ...) for NULL-safe anti-joins.',
    });
  }

  if (/\bOFFSET\s+\d{4,}\b/i.test(normalized)) {
    issues.push({
      id: 'SQL-006',
      severity: 'INFO',
      rule: 'Deep OFFSET Pagination',
      message: 'Large OFFSET forces the engine to scan and discard thousands of rows.',
      suggestion: 'Switch to keyset / cursor pagination (WHERE id > @lastId ORDER BY id LIMIT 50).',
    });
  }

  if (/\b(price|amount|total|salary|balance|fee)\w*\s+(FLOAT|DOUBLE|REAL)\b/i.test(normalized)) {
    issues.push({
      id: 'SQL-007',
      severity: 'ERROR',
      rule: 'Floating-Point Monetary Column',
      message: 'Using FLOAT/DOUBLE for currency causes IEEE-754 rounding drift in financial reconciliation.',
      suggestion: 'Use DECIMAL(18, 2) or BIGINT minor units (VND integer).',
    });
  }

  const parsed = parseSqlDdlToErd(normalized);
  for (const t of parsed.tables) {
    if (!t.columns.some((c) => c.isPrimaryKey)) {
      issues.push({
        id: `SQL-008-${t.name}`,
        severity: 'WARN',
        rule: `Missing Primary Key on "${t.name}"`,
        message: `Table "${t.name}" does not declare a PRIMARY KEY constraint.`,
        suggestion: 'Add an explicit PRIMARY KEY (e.g. BIGINT / UUID v7) for replication and clustering.',
      });
    }
  }

  return issues;
}

function splitTopLevelComma(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function cleanIdentifier(id: string): string {
  const stripped = id.replace(/[`"[\]]/g, '').trim();
  const dot = stripped.lastIndexOf('.');
  return dot >= 0 ? stripped.slice(dot + 1) : stripped;
}

export function parseSqlDdlToErd(sql: string): ErdSchema {
  const cleanSql = sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const tables: ErdTable[] = [];
  const relations: ErdRelation[] = [];

  const tableRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"\[\]\w.]+)\s*\(/gi;
  let match: RegExpExecArray | null;

  while ((match = tableRe.exec(cleanSql)) !== null) {
    const tableName = cleanIdentifier(match[1]);
    // Find matching closing parenthesis
    let depth = 1;
    let i = tableRe.lastIndex;
    while (i < cleanSql.length && depth > 0) {
      if (cleanSql[i] === '(') depth++;
      else if (cleanSql[i] === ')') depth--;
      i++;
    }
    const body = cleanSql.slice(tableRe.lastIndex, i - 1);
    const segments = splitTopLevelComma(body);
    const columns: ErdColumn[] = [];
    const tablePkCols = new Set<string>();

    for (const seg of segments) {
      const pkConstraint = /^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i.exec(seg);
      if (pkConstraint) {
        pkConstraint[1].split(',').forEach((c) => tablePkCols.add(cleanIdentifier(c)));
        continue;
      }

      const fkConstraint =
        /^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"\[\]\w.]+)\s*\(([^)]+)\)/i.exec(
          seg,
        );
      if (fkConstraint) {
        const fromCol = cleanIdentifier(fkConstraint[1].split(',')[0]);
        const toTable = cleanIdentifier(fkConstraint[2]);
        const toCol = cleanIdentifier(fkConstraint[3].split(',')[0]);
        relations.push({ fromTable: tableName, fromColumn: fromCol, toTable, toColumn: toCol });
        continue;
      }

      if (/^(?:CONSTRAINT|UNIQUE|CHECK|INDEX|KEY)\b/i.test(seg)) {
        continue;
      }

      const colMatch = /^([`"\[\]\w]+)\s+([A-Za-z]+(?:\s*\([^)]+\))?)(.*)$/i.exec(seg);
      if (!colMatch) continue;

      const colName = cleanIdentifier(colMatch[1]);
      const colType = colMatch[2].toUpperCase().replace(/\s+/g, '');
      const rest = colMatch[3] ?? '';

      const isPk = /\bPRIMARY\s+KEY\b/i.test(rest);
      const isNotNull = isPk || /\bNOT\s+NULL\b/i.test(rest);
      const isUnique = /\bUNIQUE\b/i.test(rest);

      let references: { table: string; column: string } | undefined;
      const inlineRef = /\bREFERENCES\s+([`"\[\]\w.]+)\s*\(([^)]+)\)/i.exec(rest);
      if (inlineRef) {
        references = {
          table: cleanIdentifier(inlineRef[1]),
          column: cleanIdentifier(inlineRef[2]),
        };
        relations.push({
          fromTable: tableName,
          fromColumn: colName,
          toTable: references.table,
          toColumn: references.column,
        });
      }

      columns.push({
        name: colName,
        type: colType,
        isPrimaryKey: isPk,
        isForeignKey: Boolean(references),
        isNotNull,
        isUnique,
        references,
      });
    }

    // Apply table-level PK and FK flags
    for (const col of columns) {
      if (tablePkCols.has(col.name)) {
        col.isPrimaryKey = true;
        col.isNotNull = true;
      }
      const fk = relations.find((r) => r.fromTable === tableName && r.fromColumn === col.name);
      if (fk) {
        col.isForeignKey = true;
        col.references = { table: fk.toTable, column: fk.toColumn };
      }
    }

    tables.push({ name: tableName, columns });
  }

  // Also parse ALTER TABLE ... ADD FOREIGN KEY
  const alterFkRe =
    /ALTER\s+TABLE\s+([`"\[\]\w.]+)\s+ADD\s+(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"\[\]\w.]+)\s*\(([^)]+)\)/gi;
  let alterMatch: RegExpExecArray | null;
  while ((alterMatch = alterFkRe.exec(cleanSql)) !== null) {
    const fromTable = cleanIdentifier(alterMatch[1]);
    const fromColumn = cleanIdentifier(alterMatch[2]);
    const toTable = cleanIdentifier(alterMatch[3]);
    const toColumn = cleanIdentifier(alterMatch[4]);
    relations.push({ fromTable, fromColumn, toTable, toColumn });
    const t = tables.find((tbl) => tbl.name === fromTable);
    const c = t?.columns.find((col) => col.name === fromColumn);
    if (c) {
      c.isForeignKey = true;
      c.references = { table: toTable, column: toColumn };
    }
  }

  return { tables, relations };
}

export function layoutErdDiagram(schema: ErdSchema): ErdDiagramLayout {
  const CARD_WIDTH = 248;
  const HEADER_H = 38;
  const ROW_H = 26;
  const PAD_X = 68;
  const PAD_Y = 56;
  const MARGIN = 36;

  const colsPerRow = schema.tables.length <= 2 ? schema.tables.length || 1 : schema.tables.length <= 4 ? 2 : 3;
  const nodes: ErdNodeLayout[] = [];
  const rowHeights: number[] = [];

  schema.tables.forEach((table, idx) => {
    const row = Math.floor(idx / colsPerRow);
    const height = HEADER_H + Math.max(1, table.columns.length) * ROW_H + 10;
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, height);
  });

  schema.tables.forEach((table, idx) => {
    const col = idx % colsPerRow;
    const row = Math.floor(idx / colsPerRow);
    const x = MARGIN + col * (CARD_WIDTH + PAD_X);
    let y = MARGIN;
    for (let r = 0; r < row; r++) {
      y += (rowHeights[r] ?? 160) + PAD_Y;
    }
    const height = HEADER_H + Math.max(1, table.columns.length) * ROW_H + 10;
    nodes.push({ table, x, y, width: CARD_WIDTH, height });
  });

  const nodeMap = new Map(nodes.map((n) => [n.table.name.toLowerCase(), n]));
  const edges: ErdEdgeLayout[] = [];

  for (const rel of schema.relations) {
    const src = nodeMap.get(rel.fromTable.toLowerCase());
    const dst = nodeMap.get(rel.toTable.toLowerCase());
    if (!src || !dst) continue;

    const srcColIdx = Math.max(0, src.table.columns.findIndex((c) => c.name.toLowerCase() === rel.fromColumn.toLowerCase()));
    const dstColIdx = Math.max(0, dst.table.columns.findIndex((c) => c.name.toLowerCase() === rel.toColumn.toLowerCase()));

    const y1 = src.y + HEADER_H + srcColIdx * ROW_H + ROW_H / 2;
    const y2 = dst.y + HEADER_H + dstColIdx * ROW_H + ROW_H / 2;

    const srcCenterX = src.x + src.width / 2;
    const dstCenterX = dst.x + dst.width / 2;

    let x1: number;
    let x2: number;
    if (srcCenterX < dstCenterX) {
      x1 = src.x + src.width;
      x2 = dst.x;
    } else if (srcCenterX > dstCenterX) {
      x1 = src.x;
      x2 = dst.x + dst.width;
    } else {
      x1 = src.x + src.width;
      x2 = dst.x + dst.width;
    }

    const dx = Math.max(44, Math.abs(x2 - x1) * 0.45);
    const c1x = x1 === src.x ? x1 - dx : x1 + dx;
    const c2x = x2 === dst.x ? x2 - dx : x2 + dx;
    const path = `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;

    edges.push({ relation: rel, x1, y1, x2, y2, path });
  }

  const maxRight = nodes.reduce((m, n) => Math.max(m, n.x + n.width), 360);
  const maxBottom = nodes.reduce((m, n) => Math.max(m, n.y + n.height), 240);

  return {
    width: maxRight + MARGIN,
    height: maxBottom + MARGIN,
    nodes,
    edges,
  };
}

export function renderErdToStandaloneSvg(layout: ErdDiagramLayout): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const edgeSvg = layout.edges
    .map(
      (e) =>
        `<path d="${e.path}" fill="none" stroke="#06b6d4" stroke-width="2" stroke-opacity="0.85" />` +
        `<circle cx="${e.x1}" cy="${e.y1}" r="4" fill="#f59e0b" />` +
        `<circle cx="${e.x2}" cy="${e.y2}" r="4" fill="#06b6d4" />`,
    )
    .join('\n  ');

  const nodeSvg = layout.nodes
    .map((n) => {
      const cols = n.table.columns
        .map((c, idx) => {
          const cy = n.y + 38 + idx * 26 + 17;
          const badge = c.isPrimaryKey ? 'PK' : c.isForeignKey ? 'FK' : '';
          const badgeColor = c.isPrimaryKey ? '#f59e0b' : '#06b6d4';
          return [
            badge
              ? `<text x="${n.x + 12}" y="${cy}" fill="${badgeColor}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${badge}</text>`
              : '',
            `<text x="${n.x + 36}" y="${cy}" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="11.5">${esc(c.name)}</text>`,
            `<text x="${n.x + n.width - 12}" y="${cy}" text-anchor="end" fill="#64748b" font-family="JetBrains Mono, monospace" font-size="10.5">${esc(c.type)}</text>`,
          ].join('');
        })
        .join('\n    ');

      return [
        `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="10" fill="#0f1219" stroke="#334155" stroke-width="1.2" />`,
        `<path d="M ${n.x} ${n.y + 10} Q ${n.x} ${n.y} ${n.x + 10} ${n.y} H ${n.x + n.width - 10} Q ${n.x + n.width} ${n.y} ${n.x + n.width} ${n.y + 10} V ${n.y + 38} H ${n.x} Z" fill="#171d2a" />`,
        `<line x1="${n.x}" y1="${n.y + 38}" x2="${n.x + n.width}" y2="${n.y + 38}" stroke="#334155" stroke-width="1" />`,
        `<text x="${n.x + 12}" y="${n.y + 24}" fill="#f8fafc" font-family="Space Grotesk, sans-serif" font-size="13" font-weight="700">${esc(n.table.name)}</text>`,
        cols,
      ].join('\n  ');
    })
    .join('\n  ');

  const svgW = layout.width + 48;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${layout.height}" viewBox="0 0 ${svgW} ${layout.height}">
  <rect width="100%" height="100%" fill="#090b10" />
  ${edgeSvg}
  ${nodeSvg}
</svg>`;
}

export const SAMPLE_SQL_DDL = `CREATE TABLE customers (
  id BIGINT PRIMARY KEY,
  email VARCHAR(160) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  tier VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE orders (
  id BIGINT PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  order_code VARCHAR(32) NOT NULL UNIQUE,
  total_vnd DECIMAL(18,2) NOT NULL,
  status VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE vouchers (
  id BIGINT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  discount_vnd DECIMAL(18,2) NOT NULL,
  version_stamp INT NOT NULL
);

CREATE TABLE order_vouchers (
  id BIGINT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  voucher_id BIGINT NOT NULL,
  applied_vnd DECIMAL(18,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (voucher_id) REFERENCES vouchers(id)
);`;
