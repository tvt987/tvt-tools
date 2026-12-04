export type DiagramKind = 'flowchart' | 'sequence' | 'c4' | 'erd';
export type DiagramTheme = 'dark' | 'light';
export type FlowNodeShape = 'rect' | 'round' | 'db' | 'diamond' | 'circle' | 'subroutine';

export interface LayoutNode {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
  shape: FlowNodeShape;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: 'cyan' | 'amber' | 'emerald' | 'rose' | 'slate';
  groupId?: string;
  fields?: Array<{ keyType: string; name: string; dataType: string }>;
}

export interface LayoutEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  style: 'solid' | 'dashed' | 'thick';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx?: number;
  cy?: number;
  stepNumber?: number;
  fromCard?: string;
  toCard?: string;
}

export interface LayoutGroup {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SequenceLifeline {
  id: string;
  label: string;
  x: number;
  topY: number;
  bottomY: number;
  boxW: number;
  boxH: number;
  accent: 'cyan' | 'amber' | 'emerald' | 'slate';
}

export interface SequenceNote {
  id: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DiagramLayout {
  kind: DiagramKind;
  direction: 'LR' | 'TD';
  width: number;
  height: number;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  groups: LayoutGroup[];
  lifelines: SequenceLifeline[];
  notes: SequenceNote[];
  warnings: string[];
}

export interface ArchDiagramPreset {
  id: string;
  kind: DiagramKind;
  labelVi: string;
  labelEn: string;
  dsl: string;
}

export const ARCH_DIAGRAM_PRESETS: readonly ArchDiagramPreset[] = [
  {
    id: 'dotnet10-redis-sql',
    kind: 'flowchart',
    labelVi: '.NET 10 + Redis + SQL Server (High-Concurrency)',
    labelEn: '.NET 10 + Redis + SQL Server (High-Concurrency)',
    dsl: `flowchart LR
  Client((Mobile & POS 700+)) -->|HTTPS TLS 1.3| Edge[Cloudflare WAF + Rate Limit]
  Edge -->|gRPC / REST| Api[[.NET 10 API Cluster]]
  subgraph Data & Cache Tier
    Api -->|Lock & Cache <2ms| Redis[(Redis 7 Cluster)]
    Api -->|Dapper Read/Write| Sql[(SQL Server 2022)]
    Api -.->|Outbox Events| Kafka((Kafka Event Bus))
  end
  Kafka -->|Async Workers| OTel[OpenTelemetry + Grafana]`,
  },
  {
    id: 'rag-agent-pipeline',
    kind: 'flowchart',
    labelVi: 'RAG Multi-Agent Pipeline (Hybrid + Guardrails)',
    labelEn: 'RAG Multi-Agent Pipeline (Hybrid + Guardrails)',
    dsl: `flowchart TD
  User((Enterprise User)) -->|Query| Guard{OWASP LLM01 Guard}
  Guard -->|Clean Prompt| Router[[Agent Orchestrator]]
  subgraph Retrieval & Memory
    Router -->|Dense + BM25| Vector[(Qdrant Vector DB)]
    Vector -->|Top-25 Chunks| Rerank[Cross-Encoder Reranker]
  end
  Rerank -->|Top-5 Grounded| Cache{Prompt Cache Hit?}
  Cache -->|Hit -90% Cost| LLM[Frontier LLM / vLLM]
  Cache -->|Miss| LLM
  LLM -->|Cited JSON| User`,
  },
  {
    id: 'oauth21-pkce-seq',
    kind: 'sequence',
    labelVi: 'OAuth 2.1 + PKCE S256 Sequence',
    labelEn: 'OAuth 2.1 + PKCE S256 Sequence',
    dsl: `sequenceDiagram
  participant SPA as Browser SPA
  participant AS as OAuth 2.1 Auth Server
  participant API as .NET 10 Resource API
  participant JWKS as OIDC JWKS Endpoint
  Note over SPA: Generate code_verifier & S256 challenge
  SPA->>AS: GET /authorize (code_challenge, state, nonce)
  AS-->>SPA: 302 Redirect (authorization_code, state)
  SPA->>AS: POST /token (code + code_verifier)
  Note over AS: Verify SHA256(verifier) == code_challenge
  AS-->>SPA: 200 OK (access_token JWT + id_token)
  SPA->>API: GET /v2/orders (Bearer access_token)
  API->>JWKS: Fetch public JWK by kid
  JWKS-->>API: RSA/EC Public Key
  API-->>SPA: 200 OK JSON Response`,
  },
  {
    id: 'c4-saas-container',
    kind: 'c4',
    labelVi: 'C4 Container — Multi-Tenant SaaS Platform',
    labelEn: 'C4 Container — Multi-Tenant SaaS Platform',
    dsl: `C4Container
  Person(user, "Enterprise Architect", "Designs APIs & reviews FinOps")
  Container(spa, "React 19 Web App", "TypeScript / Vite", "Zero-server client studio")
  Container(gw, "API Gateway", ".NET 10 YARP", "Auth, throttling & routing")
  Container(svc, "Billing & Metering", "C# / Dapper", "Usage ledger & webhooks")
  ContainerDb(db, "Primary Ledger DB", "PostgreSQL 17", "Multi-tenant RLS tables")
  System_Ext(stripe, "Stripe & Wise Rail", "External PSP", "B2B invoices & FX payouts")
  Rel(user, spa, "Uses", "HTTPS")
  Rel(spa, gw, "Calls API", "JSON/TLS")
  Rel(gw, svc, "Routes", "gRPC")
  Rel(svc, db, "Reads/Writes", "SQL")
  Rel(svc, stripe, "Settles", "Webhooks")`,
  },
  {
    id: 'fintech-ledger-erd',
    kind: 'erd',
    labelVi: 'ERD — Double-Entry Fintech Ledger',
    labelEn: 'ERD — Double-Entry Fintech Ledger',
    dsl: `erDiagram
  ACCOUNTS {
    uuid account_id PK
    string tenant_code
    string currency
    decimal balance_cents
  }
  TRANSFERS {
    uuid transfer_id PK
    uuid idempotency_key FK
    decimal amount_cents
    string status
  }
  LEDGER_ENTRIES {
    bigint entry_id PK
    uuid account_id FK
    uuid transfer_id FK
    string direction
  }
  IDEMPOTENCY_KEYS {
    uuid key_id PK
    string request_hash
    timestamp expires_at
  }
  ACCOUNTS ||--o{ LEDGER_ENTRIES : records
  TRANSFERS ||--|{ LEDGER_ENTRIES : splits_into
  IDEMPOTENCY_KEYS ||--|| TRANSFERS : guards`,
  },
];

function detectDiagramKind(firstLine: string): { kind: DiagramKind; direction: 'LR' | 'TD' } {
  const lower = firstLine.trim().toLowerCase();
  if (lower.startsWith('sequencediagram')) return { kind: 'sequence', direction: 'LR' };
  if (lower.startsWith('c4context') || lower.startsWith('c4container') || lower.startsWith('c4component')) {
    return { kind: 'c4', direction: 'TD' };
  }
  if (lower.startsWith('erdiagram')) return { kind: 'erd', direction: 'LR' };
  const dir: 'LR' | 'TD' = /\b(td|tb)\b/i.test(firstLine) ? 'TD' : 'LR';
  return { kind: 'flowchart', direction: dir };
}

function parseFlowNodeToken(raw: string): { id: string; label: string; shape: FlowNodeShape } {
  const s = raw.trim();
  const patterns: Array<{ re: RegExp; shape: FlowNodeShape }> = [
    { re: /^([A-Za-z0-9_-]+)\[\((.+)\)\]$/, shape: 'db' },
    { re: /^([A-Za-z0-9_-]+)\[\[(.+)\]\]$/, shape: 'subroutine' },
    { re: /^([A-Za-z0-9_-]+)\(\((.+)\)\)$/, shape: 'circle' },
    { re: /^([A-Za-z0-9_-]+)\{(.+)\}$/, shape: 'diamond' },
    { re: /^([A-Za-z0-9_-]+)\((.+)\)$/, shape: 'round' },
    { re: /^([A-Za-z0-9_-]+)\[(.+)\]$/, shape: 'rect' },
  ];
  for (const { re, shape } of patterns) {
    const m = s.match(re);
    if (m) {
      return {
        id: m[1].trim(),
        label: m[2].trim().replace(/^["']|["']$/g, ''),
        shape,
      };
    }
  }
  const cleanId = s.replace(/[^A-Za-z0-9_-]/g, '') || 'node';
  return { id: cleanId, label: s, shape: 'rect' };
}

function accentForShape(shape: FlowNodeShape): LayoutNode['accent'] {
  switch (shape) {
    case 'db': return 'emerald';
    case 'diamond': return 'amber';
    case 'circle': return 'cyan';
    case 'subroutine': return 'cyan';
    default: return 'slate';
  }
}

function parseFlowchart(lines: string[], direction: 'LR' | 'TD'): DiagramLayout {
  const nodeMap = new Map<string, { id: string; label: string; shape: FlowNodeShape; groupId?: string }>();
  const rawEdges: Array<{ from: string; to: string; label?: string; style: 'solid' | 'dashed' | 'thick' }> = [];
  const rawGroups: Array<{ id: string; label: string; nodeIds: Set<string> }> = [];
  const warnings: string[] = [];
  let activeGroup: { id: string; label: string; nodeIds: Set<string> } | null = null;

  const upsertNode = (token: string) => {
    const parsed = parseFlowNodeToken(token);
    const existing = nodeMap.get(parsed.id);
    if (!existing) {
      nodeMap.set(parsed.id, { ...parsed, groupId: activeGroup?.id });
    } else if (parsed.label !== parsed.id && existing.label === existing.id) {
      existing.label = parsed.label;
      existing.shape = parsed.shape;
    }
    if (activeGroup) {
      activeGroup.nodeIds.add(parsed.id);
      const cur = nodeMap.get(parsed.id);
      if (cur && !cur.groupId) cur.groupId = activeGroup.id;
    }
    return parsed.id;
  };

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('%%')) continue;

    if (/^subgraph\s+/i.test(line)) {
      const label = line.replace(/^subgraph\s+/i, '').trim().replace(/^["']|["']$/g, '');
      activeGroup = { id: `grp-${rawGroups.length + 1}`, label, nodeIds: new Set() };
      rawGroups.push(activeGroup);
      continue;
    }
    if (line.toLowerCase() === 'end') {
      activeGroup = null;
      continue;
    }

    // Match edge: Left (-->|-.->|==>|---) (|label|)? Right
    const edgeMatch = line.match(/^(.+?)\s*(-->|-\.->|==>|---)\s*(?:\|([^|]+)\|\s*)?(.+)$/);
    if (edgeMatch) {
      const fromId = upsertNode(edgeMatch[1]);
      const op = edgeMatch[2];
      const label = edgeMatch[3]?.trim();
      const toId = upsertNode(edgeMatch[4]);
      const style: 'solid' | 'dashed' | 'thick' =
        op === '-.->' ? 'dashed' : op === '==>' ? 'thick' : 'solid';
      rawEdges.push({ from: fromId, to: toId, label, style });
    } else {
      const single = parseFlowNodeToken(line);
      if (single.id) upsertNode(line);
      else warnings.push(`Skipped unrecognized line ${i + 1}: ${line}`);
    }
  }

  // Topological layering (longest-path BFS with cycle guard)
  const ids = Array.from(nodeMap.keys());
  const layer = new Map<string, number>();
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  ids.forEach((id) => {
    layer.set(id, 0);
    inDegree.set(id, 0);
    adj.set(id, []);
  });
  for (const e of rawEdges) {
    if (e.from === e.to) continue;
    adj.get(e.from)?.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  }

  const queue: string[] = ids.filter((id) => (inDegree.get(id) ?? 0) === 0);
  if (queue.length === 0 && ids.length > 0) queue.push(ids[0]);
  const visitedCount = new Map<string, number>();

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curLayer = layer.get(cur) ?? 0;
    for (const next of adj.get(cur) ?? []) {
      const visits = (visitedCount.get(`${cur}->${next}`) ?? 0) + 1;
      if (visits > 2) continue;
      visitedCount.set(`${cur}->${next}`, visits);
      if ((layer.get(next) ?? 0) < curLayer + 1) {
        layer.set(next, curLayer + 1);
        queue.push(next);
      }
    }
  }

  const buckets = new Map<number, string[]>();
  for (const id of ids) {
    const l = layer.get(id) ?? 0;
    const arr = buckets.get(l) ?? [];
    arr.push(id);
    buckets.set(l, arr);
  }

  const sortedLayers = Array.from(buckets.keys()).sort((a, b) => a - b);
  const nodeW = 168;
  const nodeH = 58;
  const gapX = direction === 'LR' ? 86 : 64;
  const gapY = direction === 'LR' ? 56 : 78;
  const padX = 48;
  const padY = 58;

  const maxPerLayer = Math.max(1, ...sortedLayers.map((l) => (buckets.get(l) ?? []).length));
  const nodes: LayoutNode[] = [];
  const placedMap = new Map<string, LayoutNode>();

  for (const l of sortedLayers) {
    const list = buckets.get(l) ?? [];
    for (let idx = 0; idx < list.length; idx += 1) {
      const info = nodeMap.get(list[idx])!;
      let x = 0;
      let y = 0;
      if (direction === 'LR') {
        const totalColH = list.length * nodeH + (list.length - 1) * gapY;
        const maxColH = maxPerLayer * nodeH + (maxPerLayer - 1) * gapY;
        x = padX + l * (nodeW + gapX);
        y = padY + (maxColH - totalColH) / 2 + idx * (nodeH + gapY);
      } else {
        const totalRowW = list.length * nodeW + (list.length - 1) * gapX;
        const maxRowW = maxPerLayer * nodeW + (maxPerLayer - 1) * gapX;
        x = padX + (maxRowW - totalRowW) / 2 + idx * (nodeW + gapX);
        y = padY + l * (nodeH + gapY);
      }

      const ln: LayoutNode = {
        id: info.id,
        label: info.label,
        shape: info.shape,
        x: Math.round(x),
        y: Math.round(y),
        w: nodeW,
        h: nodeH,
        accent: accentForShape(info.shape),
        groupId: info.groupId,
      };
      nodes.push(ln);
      placedMap.set(ln.id, ln);
    }
  }

  const groups: LayoutGroup[] = [];
  for (const g of rawGroups) {
    const members = Array.from(g.nodeIds)
      .map((id) => placedMap.get(id))
      .filter((n): n is LayoutNode => Boolean(n));
    if (members.length === 0) continue;
    const minX = Math.min(...members.map((m) => m.x)) - 22;
    const minY = Math.min(...members.map((m) => m.y)) - 34;
    const maxX = Math.max(...members.map((m) => m.x + m.w)) + 22;
    const maxY = Math.max(...members.map((m) => m.y + m.h)) + 20;
    groups.push({ id: g.id, label: g.label, x: minX, y: minY, w: maxX - minX, h: maxY - minY });
  }

  const edges: LayoutEdge[] = [];
  rawEdges.forEach((e, idx) => {
    const a = placedMap.get(e.from);
    const b = placedMap.get(e.to);
    if (!a || !b) return;
    let x1 = a.x + a.w;
    let y1 = a.y + a.h / 2;
    let x2 = b.x;
    let y2 = b.y + b.h / 2;

    if (direction === 'TD') {
      x1 = a.x + a.w / 2;
      y1 = a.y + a.h;
      x2 = b.x + b.w / 2;
      y2 = b.y;
      if (y2 < y1) {
        // Back edge (e.g., LLM -> User)
        x1 = a.x;
        y1 = a.y + a.h / 2;
        x2 = b.x;
        y2 = b.y + b.h / 2;
      }
    } else if (x2 < x1) {
      x1 = a.x;
      x2 = b.x + b.w;
    }

    const cx = direction === 'TD' && b.y < a.y ? Math.min(x1, x2) - 65 : (x1 + x2) / 2;
    const cy = direction === 'LR' && b.x < a.x ? Math.min(y1, y2) - 44 : (y1 + y2) / 2;
    edges.push({
      id: `edge-${idx}`,
      from: e.from,
      to: e.to,
      label: e.label,
      style: e.style,
      x1: Math.round(x1),
      y1: Math.round(y1),
      x2: Math.round(x2),
      y2: Math.round(y2),
      cx: Math.round(cx),
      cy: Math.round(cy),
    });
  });

  const maxRight = Math.max(640, ...nodes.map((n) => n.x + n.w + 48), ...groups.map((g) => g.x + g.w + 36));
  const maxBottom = Math.max(320, ...nodes.map((n) => n.y + n.h + 48), ...groups.map((g) => g.y + g.h + 36));

  return {
    kind: 'flowchart',
    direction,
    width: Math.round(maxRight),
    height: Math.round(maxBottom),
    nodes,
    edges,
    groups,
    lifelines: [],
    notes: [],
    warnings,
  };
}

function parseSequence(lines: string[]): DiagramLayout {
  const participants = new Map<string, string>();
  const events: Array<
    | { kind: 'msg'; from: string; to: string; label: string; style: 'solid' | 'dashed' }
    | { kind: 'note'; targets: string[]; text: string }
  > = [];
  const warnings: string[] = [];

  const ensureParticipant = (id: string, label?: string) => {
    if (!participants.has(id)) participants.set(id, label ?? id);
    else if (label) participants.set(id, label);
  };

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('%%')) continue;

    const pMatch = line.match(/^(?:participant|actor)\s+([A-Za-z0-9_-]+)(?:\s+as\s+(.+))?$/i);
    if (pMatch) {
      ensureParticipant(pMatch[1], pMatch[2]?.trim());
      continue;
    }

    const noteMatch = line.match(/^Note\s+(?:over|right of|left of)\s+([^:]+):(.+)$/i);
    if (noteMatch) {
      const targets = noteMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
      targets.forEach((t) => ensureParticipant(t));
      events.push({ kind: 'note', targets, text: noteMatch[2].trim() });
      continue;
    }

    const msgMatch = line.match(/^([A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)*)\s*(-->>|->>|-->|->|-x)\s*([A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)*)\s*:\s*(.*)$/);
    if (msgMatch) {
      const from = msgMatch[1];
      const op = msgMatch[2];
      const to = msgMatch[3];
      const label = msgMatch[4].trim();
      ensureParticipant(from);
      ensureParticipant(to);
      events.push({ kind: 'msg', from, to, label, style: op.startsWith('--') ? 'dashed' : 'solid' });
    } else {
      warnings.push(`Skipped sequence line ${i + 1}: ${line}`);
    }
  }

  const pIds = Array.from(participants.keys());
  const colSpacing = 215;
  const startX = 120;
  const boxW = 156;
  const boxH = 42;
  const topY = 28;
  const rowStep = 50;
  const bottomY = topY + boxH + 34 + Math.max(3, events.length) * rowStep + 26;

  const accentPalette: Array<'cyan' | 'amber' | 'emerald' | 'slate'> = ['cyan', 'amber', 'emerald', 'slate'];
  const xById = new Map<string, number>();
  const lifelines: SequenceLifeline[] = pIds.map((id, idx) => {
    const x = startX + idx * colSpacing;
    xById.set(id, x);
    return {
      id,
      label: participants.get(id) ?? id,
      x,
      topY,
      bottomY,
      boxW,
      boxH,
      accent: accentPalette[idx % accentPalette.length],
    };
  });

  const nodes: LayoutNode[] = lifelines.map((lf) => ({
    id: lf.id,
    label: lf.label,
    shape: 'round',
    x: lf.x - lf.boxW / 2,
    y: lf.topY,
    w: lf.boxW,
    h: lf.boxH,
    accent: lf.accent,
  }));

  const edges: LayoutEdge[] = [];
  const notes: SequenceNote[] = [];
  let stepNum = 0;

  events.forEach((ev, idx) => {
    const y = topY + boxH + 42 + idx * rowStep;
    if (ev.kind === 'msg') {
      stepNum += 1;
      const x1 = xById.get(ev.from) ?? startX;
      const x2 = xById.get(ev.to) ?? startX + colSpacing;
      edges.push({
        id: `seq-${idx}`,
        from: ev.from,
        to: ev.to,
        label: ev.label,
        style: ev.style,
        x1,
        y1: y,
        x2,
        y2: y,
        stepNumber: stepNum,
      });
    } else {
      const xs = ev.targets.map((id) => xById.get(id) ?? startX);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const w = Math.max(210, maxX - minX + 160);
      const cx = (minX + maxX) / 2;
      notes.push({
        id: `note-${idx}`,
        text: ev.text,
        x: Math.round(cx - w / 2),
        y: y - 16,
        w: Math.round(w),
        h: 30,
      });
    }
  });

  const width = Math.max(680, startX * 2 + Math.max(0, pIds.length - 1) * colSpacing);
  const height = bottomY + 34;

  return {
    kind: 'sequence',
    direction: 'LR',
    width,
    height,
    nodes,
    edges,
    groups: [],
    lifelines,
    notes,
    warnings,
  };
}

function splitC4Args(raw: string): string[] {
  const args: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '"' || ch === "'") {
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === ',' && !inQuotes) {
      args.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function parseC4(lines: string[]): DiagramLayout {
  interface RawC4Node {
    id: string;
    kind: string;
    label: string;
    tech?: string;
    desc?: string;
  }
  const c4Nodes: RawC4Node[] = [];
  const rawRels: Array<{ from: string; to: string; label: string }> = [];
  const warnings: string[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('%%')) continue;
    const fnMatch = line.match(/^([A-Za-z0-9_]+)\((.+)\)$/);
    if (!fnMatch) {
      warnings.push(`Skipped C4 line ${i + 1}: ${line}`);
      continue;
    }
    const fn = fnMatch[1];
    const args = splitC4Args(fnMatch[2]);
    if (fn === 'Rel' && args.length >= 3) {
      rawRels.push({
        from: args[0],
        to: args[1],
        label: args[3] ? `${args[2]} [${args[3]}]` : args[2],
      });
    } else if (args.length >= 2) {
      const isContainer = fn.startsWith('Container');
      c4Nodes.push({
        id: args[0],
        kind: fn,
        label: args[1],
        tech: isContainer ? args[2] : undefined,
        desc: isContainer ? args[3] : args[2],
      });
    }
  }

  // Row tiers: Person = 0, Container/System = 1, ContainerDb/System_Ext = 2
  const tiers: Record<number, RawC4Node[]> = { 0: [], 1: [], 2: [] };
  for (const n of c4Nodes) {
    const tier = n.kind === 'Person' ? 0 : n.kind === 'ContainerDb' || n.kind === 'System_Ext' ? 2 : 1;
    tiers[tier].push(n);
  }

  const boxW = 200;
  const boxH = 82;
  const gapX = 48;
  const gapY = 74;
  const maxCols = Math.max(1, tiers[0].length, tiers[1].length, tiers[2].length);
  const totalWidth = Math.max(720, maxCols * boxW + (maxCols - 1) * gapX + 96);

  const nodes: LayoutNode[] = [];
  const map = new Map<string, LayoutNode>();

  [0, 1, 2].forEach((tierIdx) => {
    const row = tiers[tierIdx];
    const rowW = row.length * boxW + Math.max(0, row.length - 1) * gapX;
    const startX = (totalWidth - rowW) / 2;
    const y = 44 + tierIdx * (boxH + gapY);

    row.forEach((item, colIdx) => {
      const accent: LayoutNode['accent'] =
        item.kind === 'Person'
          ? 'amber'
          : item.kind === 'ContainerDb'
            ? 'emerald'
            : item.kind === 'System_Ext'
              ? 'slate'
              : 'cyan';
      const ln: LayoutNode = {
        id: item.id,
        label: item.label,
        sublabel: item.desc || item.tech,
        badge: item.tech ? `${item.kind} · ${item.tech}` : item.kind,
        shape: item.kind === 'ContainerDb' ? 'db' : 'round',
        x: Math.round(startX + colIdx * (boxW + gapX)),
        y: Math.round(y),
        w: boxW,
        h: boxH,
        accent,
      };
      nodes.push(ln);
      map.set(ln.id, ln);
    });
  });

  const edges: LayoutEdge[] = [];
  rawRels.forEach((r, idx) => {
    const a = map.get(r.from);
    const b = map.get(r.to);
    if (!a || !b) return;
    const sameRow = Math.abs(a.y - b.y) < 10;
    const x1 = sameRow ? (a.x < b.x ? a.x + a.w : a.x) : a.x + a.w / 2;
    const y1 = sameRow ? a.y + a.h / 2 : a.y < b.y ? a.y + a.h : a.y;
    const x2 = sameRow ? (a.x < b.x ? b.x : b.x + b.w) : b.x + b.w / 2;
    const y2 = sameRow ? b.y + b.h / 2 : a.y < b.y ? b.y : b.y + b.h;
    edges.push({
      id: `c4-rel-${idx}`,
      from: r.from,
      to: r.to,
      label: r.label,
      style: 'solid',
      x1: Math.round(x1),
      y1: Math.round(y1),
      x2: Math.round(x2),
      y2: Math.round(y2),
      cx: Math.round((x1 + x2) / 2),
      cy: Math.round((y1 + y2) / 2),
    });
  });

  return {
    kind: 'c4',
    direction: 'TD',
    width: Math.round(totalWidth),
    height: Math.round(44 + 3 * boxH + 2 * gapY + 44),
    nodes,
    edges,
    groups: [],
    lifelines: [],
    notes: [],
    warnings,
  };
}

function parseErd(lines: string[]): DiagramLayout {
  const entities = new Map<string, Array<{ keyType: string; name: string; dataType: string }>>();
  const rels: Array<{ from: string; to: string; fromCard: string; toCard: string; label: string }> = [];
  const warnings: string[] = [];
  let activeEntity: string | null = null;

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('%%')) continue;

    if (activeEntity) {
      if (line === '}') {
        activeEntity = null;
        continue;
      }
      const parts = line.split(/\s+/);
      if (parts.length >= 2) {
        entities.get(activeEntity)?.push({
          dataType: parts[0],
          name: parts[1],
          keyType: parts[2] ?? '',
        });
      }
      continue;
    }

    const entStart = line.match(/^([A-Za-z0-9_-]+)\s*\{$/);
    if (entStart) {
      activeEntity = entStart[1];
      if (!entities.has(activeEntity)) entities.set(activeEntity, []);
      continue;
    }

    const relMatch = line.match(/^([A-Za-z0-9_-]+)\s+([|}o]{2})--([|{o]{2})\s+([A-Za-z0-9_-]+)\s*:\s*(.+)$/);
    if (relMatch) {
      const from = relMatch[1];
      const to = relMatch[4];
      if (!entities.has(from)) entities.set(from, []);
      if (!entities.has(to)) entities.set(to, []);
      rels.push({
        from,
        to,
        fromCard: relMatch[2].includes('{') || relMatch[2].includes('}') ? 'N' : '1',
        toCard: relMatch[3].includes('{') || relMatch[3].includes('}') ? 'N' : '1',
        label: relMatch[5].trim(),
      });
    } else {
      warnings.push(`Skipped ERD line ${i + 1}: ${line}`);
    }
  }

  const names = Array.from(entities.keys());
  const cols = Math.min(2, Math.max(1, names.length));
  const boxW = 248;
  const gapX = 110;
  const gapY = 64;

  const nodes: LayoutNode[] = [];
  const map = new Map<string, LayoutNode>();

  names.forEach((name, idx) => {
    const fields = entities.get(name) ?? [];
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const h = 36 + Math.max(1, fields.length) * 22 + 12;
    const x = 52 + col * (boxW + gapX);
    const y = 44 + row * (166 + gapY);
    const ln: LayoutNode = {
      id: name,
      label: name,
      shape: 'rect',
      x,
      y,
      w: boxW,
      h,
      accent: idx % 2 === 0 ? 'cyan' : 'amber',
      fields,
    };
    nodes.push(ln);
    map.set(name, ln);
  });

  const edges: LayoutEdge[] = [];
  rels.forEach((r, idx) => {
    const a = map.get(r.from);
    const b = map.get(r.to);
    if (!a || !b) return;
    const horizontal = Math.abs(a.y - b.y) < 40;
    const x1 = horizontal ? (a.x < b.x ? a.x + a.w : a.x) : a.x + a.w / 2;
    const y1 = horizontal ? a.y + a.h / 2 : a.y < b.y ? a.y + a.h : a.y;
    const x2 = horizontal ? (a.x < b.x ? b.x : b.x + b.w) : b.x + b.w / 2;
    const y2 = horizontal ? b.y + b.h / 2 : a.y < b.y ? b.y : b.y + b.h;
    edges.push({
      id: `erd-${idx}`,
      from: r.from,
      to: r.to,
      label: `${r.label} (${r.fromCard}:${r.toCard})`,
      style: 'solid',
      x1: Math.round(x1),
      y1: Math.round(y1),
      x2: Math.round(x2),
      y2: Math.round(y2),
      cx: Math.round((x1 + x2) / 2),
      cy: Math.round((y1 + y2) / 2),
      fromCard: r.fromCard,
      toCard: r.toCard,
    });
  });

  const maxRight = Math.max(680, ...nodes.map((n) => n.x + n.w + 52));
  const maxBottom = Math.max(360, ...nodes.map((n) => n.y + n.h + 52));

  return {
    kind: 'erd',
    direction: 'LR',
    width: Math.round(maxRight),
    height: Math.round(maxBottom),
    nodes,
    edges,
    groups: [],
    lifelines: [],
    notes: [],
    warnings,
  };
}

export function parseArchitectureDsl(dsl: string): DiagramLayout {
  const lines = dsl
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith('%%'));

  if (lines.length === 0) {
    return {
      kind: 'flowchart',
      direction: 'LR',
      width: 640,
      height: 280,
      nodes: [],
      edges: [],
      groups: [],
      lifelines: [],
      notes: [],
      warnings: ['Empty diagram source.'],
    };
  }

  const { kind, direction } = detectDiagramKind(lines[0]);
  if (kind === 'sequence') return parseSequence(lines);
  if (kind === 'c4') return parseC4(lines);
  if (kind === 'erd') return parseErd(lines);
  return parseFlowchart(lines, direction);
}

export interface DiagramThemePalette {
  bg: string;
  grid: string;
  cardBg: string;
  groupBg: string;
  groupBorder: string;
  textPrimary: string;
  textSecondary: string;
  edgeStroke: string;
  labelBg: string;
  noteBg: string;
  accentHex: Record<LayoutNode['accent'], string>;
}

export function getDiagramThemePalette(theme: DiagramTheme): DiagramThemePalette {
  if (theme === 'light') {
    return {
      bg: '#F8F7F4',
      grid: 'rgba(15,23,42,0.06)',
      cardBg: '#FFFFFF',
      groupBg: 'rgba(14,116,144,0.05)',
      groupBorder: '#CBD5E1',
      textPrimary: '#111318',
      textSecondary: '#475569',
      edgeStroke: '#475569',
      labelBg: '#FFFFFF',
      noteBg: '#FEF3C7',
      accentHex: {
        cyan: '#0E7490',
        amber: '#B45309',
        emerald: '#047857',
        rose: '#BE123C',
        slate: '#334155',
      },
    };
  }
  return {
    bg: '#090D16',
    grid: 'rgba(148,163,184,0.08)',
    cardBg: '#111827',
    groupBg: 'rgba(6,182,212,0.06)',
    groupBorder: 'rgba(148,163,184,0.28)',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    edgeStroke: '#94A3B8',
    labelBg: '#0F172A',
    noteBg: 'rgba(245,158,11,0.16)',
    accentHex: {
      cyan: '#06B6D4',
      amber: '#F59E0B',
      emerald: '#10B981',
      rose: '#F43F5E',
      slate: '#64748B',
    },
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeDiagramToSvg(layout: DiagramLayout, theme: DiagramTheme): string {
  const p = getDiagramThemePalette(theme);
  const parts: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">`,
    `<defs>`,
    `  <pattern id="archGrid" width="28" height="28" patternUnits="userSpaceOnUse">`,
    `    <path d="M 28 0 L 0 0 0 28" fill="none" stroke="${p.grid}" stroke-width="1"/>`,
    `  </pattern>`,
    `  <marker id="arrowHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">`,
    `    <path d="M 0 1 L 10 5 L 0 9 z" fill="${p.edgeStroke}"/>`,
    `  </marker>`,
    `</defs>`,
    `<rect width="100%" height="100%" fill="${p.bg}"/>`,
    `<rect width="100%" height="100%" fill="url(#archGrid)"/>`,
  ];

  // Groups
  for (const g of layout.groups) {
    parts.push(
      `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="12" fill="${p.groupBg}" stroke="${p.groupBorder}" stroke-dasharray="6 4" stroke-width="1.5"/>`,
      `<text x="${g.x + 12}" y="${g.y + 20}" fill="${p.textSecondary}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">${escapeXml(g.label.toUpperCase())}</text>`,
    );
  }

  // Lifelines
  for (const lf of layout.lifelines) {
    parts.push(
      `<line x1="${lf.x}" y1="${lf.topY + lf.boxH}" x2="${lf.x}" y2="${lf.bottomY}" stroke="${p.groupBorder}" stroke-dasharray="5 5" stroke-width="1.5"/>`,
    );
  }

  // Edges
  for (const e of layout.edges) {
    const dash = e.style === 'dashed' ? ' stroke-dasharray="6 4"' : '';
    const sw = e.style === 'thick' ? '3' : '1.8';
    const d =
      e.cx !== undefined && e.cy !== undefined && layout.kind !== 'sequence'
        ? `M ${e.x1} ${e.y1} Q ${e.cx} ${e.cy} ${e.x2} ${e.y2}`
        : `M ${e.x1} ${e.y1} L ${e.x2} ${e.y2}`;
    parts.push(`<path d="${d}" fill="none" stroke="${p.edgeStroke}" stroke-width="${sw}"${dash} marker-end="url(#arrowHead)"/>`);

    if (e.label) {
      const mx = e.cx ?? (e.x1 + e.x2) / 2;
      const my = (e.cy ?? (e.y1 + e.y2) / 2) - (layout.kind === 'sequence' ? 10 : 4);
      const textLabel = e.stepNumber ? `${e.stepNumber}. ${e.label}` : e.label;
      const bw = Math.min(260, textLabel.length * 6.4 + 14);
      parts.push(
        `<rect x="${Math.round(mx - bw / 2)}" y="${Math.round(my - 11)}" width="${Math.round(bw)}" height="18" rx="4" fill="${p.labelBg}" stroke="${p.groupBorder}" stroke-width="0.8"/>`,
        `<text x="${Math.round(mx)}" y="${Math.round(my + 2)}" text-anchor="middle" fill="${p.textPrimary}" font-family="JetBrains Mono, monospace" font-size="10">${escapeXml(textLabel)}</text>`,
      );
    }
  }

  // Notes
  for (const note of layout.notes) {
    parts.push(
      `<rect x="${note.x}" y="${note.y}" width="${note.w}" height="${note.h}" rx="6" fill="${p.noteBg}" stroke="${p.accentHex.amber}" stroke-width="1.2"/>`,
      `<text x="${Math.round(note.x + note.w / 2)}" y="${Math.round(note.y + 19)}" text-anchor="middle" fill="${p.textPrimary}" font-family="Inter, sans-serif" font-size="11" font-weight="600">${escapeXml(note.text)}</text>`,
    );
  }

  // Nodes
  for (const n of layout.nodes) {
    const stroke = p.accentHex[n.accent];
    if (layout.kind === 'erd') {
      parts.push(
        `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8" fill="${p.cardBg}" stroke="${stroke}" stroke-width="1.8"/>`,
        `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="30" rx="8" fill="${stroke}"/>`,
        `<text x="${n.x + 12}" y="${n.y + 20}" fill="#FFFFFF" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">${escapeXml(n.label)}</text>`,
      );
      (n.fields ?? []).forEach((f, fi) => {
        const fy = n.y + 48 + fi * 22;
        const badge = f.keyType ? `${f.keyType} ` : '';
        parts.push(
          `<text x="${n.x + 12}" y="${fy}" fill="${f.keyType === 'PK' ? p.accentHex.amber : p.textPrimary}" font-family="JetBrains Mono, monospace" font-size="11">${escapeXml(`${badge}${f.name}`)}</text>`,
          `<text x="${n.x + n.w - 12}" y="${fy}" text-anchor="end" fill="${p.textSecondary}" font-family="JetBrains Mono, monospace" font-size="10">${escapeXml(f.dataType)}</text>`,
        );
      });
    } else if (n.shape === 'diamond') {
      const mx = n.x + n.w / 2;
      const my = n.y + n.h / 2;
      parts.push(
        `<polygon points="${mx},${n.y - 6} ${n.x + n.w + 4},${my} ${mx},${n.y + n.h + 6} ${n.x - 4},${my}" fill="${p.cardBg}" stroke="${stroke}" stroke-width="1.8"/>`,
        `<text x="${mx}" y="${my + 4}" text-anchor="middle" fill="${p.textPrimary}" font-family="Inter, sans-serif" font-size="11" font-weight="600">${escapeXml(n.label)}</text>`,
      );
    } else {
      const rx = n.shape === 'circle' ? 28 : n.shape === 'round' || n.shape === 'db' ? 12 : 6;
      parts.push(
        `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${rx}" fill="${p.cardBg}" stroke="${stroke}" stroke-width="1.8"/>`,
      );
      if (n.shape === 'db') {
        parts.push(`<ellipse cx="${n.x + n.w / 2}" cy="${n.y + 10}" rx="${n.w / 2 - 4}" ry="6" fill="none" stroke="${stroke}" stroke-width="1.2" opacity="0.65"/>`);
      }
      if (n.badge) {
        parts.push(`<text x="${n.x + n.w / 2}" y="${n.y + 20}" text-anchor="middle" fill="${stroke}" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">${escapeXml(n.badge)}</text>`);
        parts.push(`<text x="${n.x + n.w / 2}" y="${n.y + 42}" text-anchor="middle" fill="${p.textPrimary}" font-family="Inter, sans-serif" font-size="12" font-weight="700">${escapeXml(n.label)}</text>`);
        if (n.sublabel) {
          parts.push(`<text x="${n.x + n.w / 2}" y="${n.y + 62}" text-anchor="middle" fill="${p.textSecondary}" font-family="Inter, sans-serif" font-size="10">${escapeXml(n.sublabel)}</text>`);
        }
      } else {
        parts.push(`<text x="${n.x + n.w / 2}" y="${n.y + n.h / 2 + 4}" text-anchor="middle" fill="${p.textPrimary}" font-family="Inter, sans-serif" font-size="11.5" font-weight="600">${escapeXml(n.label)}</text>`);
      }
    }
  }

  parts.push(`</svg>`);
  return parts.join('\n');
}
