import type {
  ErdJoinPlanResult,
  ErdRelationEdge,
  ErdTableNode,
  FinOpsDagResult,
  Owasp10RadarResult,
} from '../engines/liveArchBenchEngine';
import type { Lang } from '../i18n/toolsMeta';

export const LOGICAL_W = 740;
export const LOGICAL_H = 380;
export const CARD_W = 172;
export const CARD_H = 110;

export interface StageBox {
  id: 'prompt-guard' | 'vllm-pool' | 'k8s-hpa' | 'cloud-tco';
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getErdTransform(cssW: number, cssH: number) {
  const padX = Math.max(16, cssW * 0.028);
  const padTop = 52;
  const padBottom = 56;
  const availW = Math.max(220, cssW - padX * 2);
  const availH = Math.max(220, cssH - padTop - padBottom);
  return {
    padX,
    padTop,
    scaleX: availW / LOGICAL_W,
    scaleY: availH / LOGICAL_H,
  };
}

export function getOwaspRadarGeometry(cssW: number, cssH: number) {
  const compact = cssW < 520;
  const cx = cssW / 2;
  const cy = cssH / 2 - 14;
  const maxR = Math.min(cssW * 0.29, cssH * 0.305);
  const labelOffsetX = maxR + (compact ? 24 : 42);
  const labelOffsetY = maxR + (compact ? 22 : 28);
  return { compact, cx, cy, maxR, labelOffsetX, labelOffsetY };
}

export function computeFinOpsStageBoxes(cssW: number, cssH: number): StageBox[] {
  const padX = Math.max(16, cssW * 0.03);
  const topY = Math.max(54, cssH * 0.12);
  const botRibbonH = 66;
  const usableW = Math.max(280, cssW - padX * 2);
  const usableH = Math.max(220, cssH - topY - botRibbonH - 16);

  const gapX = cssW < 520 ? 18 : Math.max(96, usableW * 0.125);
  const gapY = Math.max(28, usableH * 0.14);
  const cardW = (usableW - gapX) / 2;
  const cardH = Math.min(176, (usableH - gapY) / 2);
  const startY = topY + Math.max(0, (usableH - (cardH * 2 + gapY)) / 2);

  return [
    { id: 'prompt-guard', x: padX, y: startY, w: cardW, h: cardH },
    { id: 'vllm-pool', x: padX + cardW + gapX, y: startY, w: cardW, h: cardH },
    { id: 'k8s-hpa', x: padX, y: startY + cardH + gapY, w: cardW, h: cardH },
    { id: 'cloud-tco', x: padX + cardW + gapX, y: startY + cardH + gapY, w: cardW, h: cardH },
  ];
}

function drawElevationShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  isDark: boolean,
): void {
  // Fast zero-blur two-tier elevation shadow (keeps SwiftShader locked at 60 FPS!)
  ctx.fillStyle = isDark ? 'rgba(2,6,20,0.42)' : 'rgba(15,23,42,0.08)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 7, w, h, radius);
  ctx.fill();
  ctx.fillStyle = isDark ? 'rgba(2,6,20,0.28)' : 'rgba(15,23,42,0.05)';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 3, w, h, radius);
  ctx.fill();
}

function drawHoverReadout(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  y: number,
  text: string,
  accent: string,
  isDark: boolean,
): void {
  if (cssW < 420) return;
  ctx.font = '700 10px "JetBrains Mono", monospace';
  const maxW = cssW - 44;
  const textW = Math.min(maxW - 20, ctx.measureText(text).width);
  const pillW = Math.min(maxW, textW + 24);
  const x = cssW - pillW - 14;

  ctx.fillStyle = isDark ? 'rgba(11,18,32,0.94)' : 'rgba(248,250,252,0.96)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(x, y, pillW, 22, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
  ctx.fillText(text, x + 12, y + 14.5, pillW - 22);
}

export function paintErdCanvas(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  simMs: number,
  isDark: boolean,
  tables: readonly ErdTableNode[],
  edges: readonly ErdRelationEdge[],
  plan: ErdJoinPlanResult,
  hoveredKey: string | null,
): void {
  const compact = cssW < 520;
  const { padX, padTop, scaleX, scaleY } = getErdTransform(cssW, cssH);
  const tMap = new Map(tables.map((tbl) => [tbl.id, tbl]));

  const tagDraws: Array<{ mx: number; my: number; indexed: boolean }> = [];

  for (let ei = 0; ei < edges.length; ei += 1) {
    const edge = edges[ei];
    const from = tMap.get(edge.fromTable);
    const to = tMap.get(edge.toTable);
    if (!from || !to) continue;

    const x1 = padX + (from.x + CARD_W / 2) * scaleX;
    const y1 = padTop + (from.y + CARD_H / 2) * scaleY;
    const x2 = padX + (to.x + CARD_W / 2) * scaleX;
    const y2 = padTop + (to.y + CARD_H / 2) * scaleY;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - (compact ? 14 : 26);

    ctx.strokeStyle = edge.hasCoveringIndex ? 'rgba(16,185,129,0.20)' : 'rgba(239,68,68,0.22)';
    ctx.lineWidth = edge.hasCoveringIndex ? 7 : 8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();

    ctx.strokeStyle = edge.hasCoveringIndex ? '#10b981' : '#ef4444';
    ctx.lineWidth = edge.hasCoveringIndex ? 2.4 : 2.8;
    ctx.setLineDash(edge.hasCoveringIndex ? [] : [7, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    const speed = edge.hasCoveringIndex ? 0.00072 : 0.00032;
    for (let p = 0; p < 3; p += 1) {
      const u = (simMs * speed + p / 3 + ei * 0.19) % 1;
      const inv = 1 - u;
      const px = inv * inv * x1 + 2 * inv * u * mx + u * u * x2;
      const py = inv * inv * y1 + 2 * inv * u * my + u * u * y2;
      ctx.beginPath();
      ctx.arc(px, py, edge.hasCoveringIndex ? 4 : 4.8, 0, Math.PI * 2);
      ctx.fillStyle = edge.hasCoveringIndex ? '#34d399' : '#f87171';
      ctx.fill();
    }

    tagDraws.push({ mx, my, indexed: edge.hasCoveringIndex });
  }

  for (const tbl of tables) {
    const x = padX + tbl.x * scaleX;
    const y = padTop + tbl.y * scaleY;
    const w = CARD_W * scaleX;
    const h = CARD_H * scaleY;
    const isHovered = hoveredKey === `erd:${tbl.id}`;

    drawElevationShadow(ctx, x, y, w, h, 9, isDark);

    ctx.fillStyle = isDark ? 'rgba(15,23,42,0.96)' : 'rgba(255,255,255,0.98)';
    ctx.strokeStyle = isHovered ? '#38bdf8' : tbl.accent;
    ctx.lineWidth = isHovered ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();

    const hdrH = Math.max(22, Math.min(30, h * 0.24));
    ctx.fillStyle = tbl.accent;
    ctx.beginPath();
    ctx.roundRect(x, y, w, hdrH, [9, 9, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = compact
      ? '700 9px "JetBrains Mono", monospace'
      : '700 12px "JetBrains Mono", monospace';
    ctx.fillText(tbl.name, x + 8, y + hdrH * 0.67);
    if (!compact) {
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${(tbl.rows / 1000).toFixed(0)}k rows`, x + w - 9, y + hdrH * 0.67);
      ctx.textAlign = 'left';
    }

    const rowStep = (h - hdrH - 10) / Math.max(3, tbl.columns.slice(0, 3).length);
    ctx.font = compact
      ? '500 8px "JetBrains Mono", monospace'
      : '500 11px "JetBrains Mono", monospace';
    tbl.columns.slice(0, 3).forEach((col, ci) => {
      const cy = y + hdrH + 17 + ci * rowStep;
      ctx.fillStyle = col.isPk
        ? '#f59e0b'
        : col.isFk
          ? '#06b6d4'
          : isDark
            ? '#cbd5e1'
            : '#334155';
      const prefix = col.isPk ? 'PK ' : col.isFk ? 'FK ' : '   ';
      ctx.fillText(`${prefix}${col.name}`, x + 8, cy);
      if (!compact) {
        ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
        ctx.textAlign = 'right';
        ctx.fillText(col.type, x + w - 9, cy);
        ctx.textAlign = 'left';
      }
    });
  }

  // Draw crisp edge tags cleanly on desktop (and compact badges only on wide enough gaps)
  if (!compact) {
    for (const td of tagDraws) {
      const tag = td.indexed ? 'B+ IDX SEEK' : 'SEQ SCAN!';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      const tw = ctx.measureText(tag).width + 12;
      ctx.fillStyle = td.indexed
        ? isDark
          ? 'rgba(6,78,59,0.95)'
          : 'rgba(209,250,229,0.97)'
        : isDark
          ? 'rgba(127,29,29,0.95)'
          : 'rgba(254,226,226,0.97)';
      ctx.beginPath();
      ctx.roundRect(td.mx - tw / 2, td.my - 12, tw, 17, 4);
      ctx.fill();
      ctx.fillStyle = td.indexed
        ? isDark
          ? '#6ee7b7'
          : '#047857'
        : isDark
          ? '#fca5a5'
          : '#b91c1c';
      ctx.textAlign = 'center';
      ctx.fillText(tag, td.mx, td.my);
      ctx.textAlign = 'left';
    }
  }

  const barY = cssH - 42;
  ctx.fillStyle = isDark ? 'rgba(9,13,24,0.90)' : 'rgba(255,255,255,0.94)';
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(14, barY, cssW - 28, 30, 7);
  ctx.fill();
  ctx.stroke();

  ctx.font = compact
    ? '700 9.5px "JetBrains Mono", monospace'
    : '700 10.5px "JetBrains Mono", monospace';
  ctx.fillStyle = plan.usesSeqScan ? '#f87171' : '#34d399';
  ctx.fillText(`EXPLAIN ANALYZE · ${plan.grade} · ${plan.estimatedLatencyMs}ms`, 24, barY + 19);
  if (!compact) {
    ctx.textAlign = 'right';
    ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
    ctx.fillText(
      `INDEXED ${plan.indexedEdgesCount}/${plan.totalEdgesCount} · DRAG TABLES TO REWIRE`,
      cssW - 24,
      barY + 19,
    );
    ctx.textAlign = 'left';
  }

  if (hoveredKey?.startsWith('erd:')) {
    const tbl = tMap.get(hoveredKey.slice(4) as ErdTableNode['id']);
    if (tbl) {
      drawHoverReadout(
        ctx,
        cssW,
        12,
        `INSPECT ${tbl.name} · ${tbl.rows.toLocaleString('en-US')} rows · ${tbl.columns.length} cols`,
        tbl.accent,
        isDark,
      );
    }
  }
}

export function paintOwasp10Canvas(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  simMs: number,
  pulseTimeMs: number,
  isDark: boolean,
  radar: Owasp10RadarResult,
  hoveredKey: string | null,
): void {
  const { compact, cx, cy, maxR, labelOffsetX, labelOffsetY } = getOwaspRadarGeometry(cssW, cssH);
  const fullZeroTrust = radar.securityScore === 100;

  // Deterministic SplitMix32 Cryptographic Entropy Lattice perimeter (zero heap alloc)
  if (!compact) {
    let smState = 0x2026_0800 >>> 0;
    const latticeCount = 24;
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i < latticeCount; i += 1) {
      smState = (smState + 0x9e3779b9) >>> 0;
      let z = smState;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
      const u = (z ^ (z >>> 16)) >>> 0;
      const frac = u / 4294967296;
      const ang = (i / latticeCount) * Math.PI * 2 + simMs * 0.00008;
      const rad = maxR * (1.28 + (frac - 0.5) * 0.24);
      const lx = cx + Math.cos(ang) * rad * 1.18;
      const ly = cy + Math.sin(ang) * rad * 0.88;
      pts.push([lx, ly, u & 0xff]);
    }
    ctx.strokeStyle = fullZeroTrust
      ? isDark
        ? 'rgba(52,211,153,0.16)'
        : 'rgba(4,120,87,0.12)'
      : isDark
        ? 'rgba(245,158,11,0.15)'
        : 'rgba(180,83,9,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const c = pts[(i + 5) % pts.length];
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      if (i % 3 === 0) {
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(c[0], c[1]);
      }
    }
    ctx.stroke();

    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    for (let i = 0; i < pts.length; i += 2) {
      const [lx, ly, byteVal] = pts[i];
      ctx.beginPath();
      ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = fullZeroTrust ? 'rgba(52,211,153,0.62)' : 'rgba(245,158,11,0.58)';
      ctx.fill();
      if (i % 4 === 0 && lx > 24 && lx < cssW - 44 && ly > 44 && ly < cssH - 54) {
        ctx.fillStyle = isDark ? 'rgba(148,163,184,0.48)' : 'rgba(71,85,105,0.52)';
        ctx.fillText(`0x${byteVal.toString(16).toUpperCase().padStart(2, '0')}`, lx + 5, ly + 3);
      }
    }
  }

  for (let r = 1; r <= 4; r += 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, (maxR * r) / 4, 0, Math.PI * 2);
    ctx.strokeStyle = isDark
      ? fullZeroTrust
        ? 'rgba(16,185,129,0.24)'
        : 'rgba(56,189,248,0.18)'
      : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = r === 4 ? 1.5 : 1;
    ctx.stroke();
  }

  const sincePulse = simMs - pulseTimeMs;
  if (sincePulse >= 0 && sincePulse < 900) {
    const prog = sincePulse / 900;
    ctx.beginPath();
    ctx.arc(cx, cy, 40 + prog * maxR * 1.05, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(16,185,129,${(1 - prog) * 0.72})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const sweepAngle = (simMs * 0.00125) % (Math.PI * 2);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, maxR, sweepAngle - 0.42, sweepAngle);
  ctx.closePath();
  ctx.fillStyle = fullZeroTrust ? 'rgba(16,185,129,0.22)' : 'rgba(245,158,11,0.18)';
  ctx.fill();

  ctx.beginPath();
  radar.vectors.forEach((vec, idx) => {
    const ang = (idx / radar.vectors.length) * Math.PI * 2 - Math.PI / 2;
    const radius = vec.mitigated ? maxR * 0.92 : maxR * 0.34;
    const px = cx + Math.cos(ang) * radius;
    const py = cy + Math.sin(ang) * radius;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = fullZeroTrust
    ? 'rgba(16,185,129,0.24)'
    : radar.securityScore >= 65
      ? 'rgba(6,182,212,0.20)'
      : 'rgba(239,68,68,0.22)';
  ctx.strokeStyle = fullZeroTrust ? '#34d399' : '#f59e0b';
  ctx.lineWidth = 2.4;
  ctx.fill();
  ctx.stroke();

  radar.vectors.forEach((vec, idx) => {
    const ang = (idx / radar.vectors.length) * Math.PI * 2 - Math.PI / 2;
    const ox = cx + Math.cos(ang) * (maxR + 8);
    const oy = cy + Math.sin(ang) * (maxR + 8);
    const stopDist = vec.mitigated ? maxR * 0.56 : 44;
    const tx = cx + Math.cos(ang) * stopDist;
    const ty = cy + Math.sin(ang) * stopDist;
    const isHovered = hoveredKey === `owasp:${vec.id}`;

    ctx.strokeStyle = vec.mitigated ? 'rgba(16,185,129,0.58)' : 'rgba(239,68,68,0.78)';
    ctx.lineWidth = isHovered ? 3 : 1.8;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    const prog = (simMs * 0.00085 + idx * 0.13) % 1;
    const px = ox + (tx - ox) * prog;
    const py = oy + (ty - oy) * prog;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fillStyle = vec.mitigated ? '#34d399' : '#f87171';
    ctx.fill();

    if (vec.mitigated) {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.56, ang - 0.22, ang + 0.22);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }

    const nx = cx + Math.cos(ang) * labelOffsetX;
    const ny = cy + Math.sin(ang) * labelOffsetY;
    const label = `${vec.code} ${vec.mitigated ? '403' : 'OPEN'}`;
    ctx.font = compact
      ? '700 8.5px "JetBrains Mono", monospace'
      : '700 10px "JetBrains Mono", monospace';
    const pillW = ctx.measureText(label).width + 14;
    const pillH = 20;

    drawElevationShadow(ctx, nx - pillW / 2, ny - pillH / 2, pillW, pillH, 5, isDark);

    ctx.fillStyle = vec.mitigated
      ? isDark
        ? 'rgba(6,78,59,0.95)'
        : 'rgba(209,250,229,0.97)'
      : isDark
        ? 'rgba(127,29,29,0.95)'
        : 'rgba(254,226,226,0.97)';
    ctx.strokeStyle = isHovered ? '#38bdf8' : vec.mitigated ? '#10b981' : '#ef4444';
    ctx.lineWidth = isHovered ? 2 : 1.2;
    ctx.beginPath();
    ctx.roundRect(nx - pillW / 2, ny - pillH / 2, pillW, pillH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = vec.mitigated
      ? isDark
        ? '#6ee7b7'
        : '#065f46'
      : isDark
        ? '#fecaca'
        : '#991b1b';
    ctx.textAlign = 'center';
    ctx.fillText(label, nx, ny + 3.5);
    ctx.textAlign = 'left';
  });

  // Central Core Shield Ring (no CPU blur, crisp halo ring)
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fillStyle = fullZeroTrust ? 'rgba(16,185,129,0.18)' : 'rgba(245,158,11,0.16)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 41, 0, Math.PI * 2);
  ctx.fillStyle = fullZeroTrust ? '#047857' : '#0f172a';
  ctx.strokeStyle = fullZeroTrust ? '#34d399' : '#f59e0b';
  ctx.lineWidth = 3;
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.fillText(`${radar.securityScore}`, cx, cy + 5);
  ctx.font = '700 9px "JetBrains Mono", monospace';
  ctx.fillStyle = fullZeroTrust ? '#a7f3d0' : '#fcd34d';
  ctx.fillText('OWASP 10V', cx, cy + 19);
  ctx.textAlign = 'left';

  const barY = cssH - 40;
  ctx.fillStyle = isDark ? 'rgba(9,13,24,0.90)' : 'rgba(255,255,255,0.94)';
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.12)';
  ctx.beginPath();
  ctx.roundRect(14, barY, cssW - 28, 28, 7);
  ctx.fill();
  ctx.stroke();
  ctx.font = compact
    ? '700 9px "JetBrains Mono", monospace'
    : '700 10.5px "JetBrains Mono", monospace';
  ctx.fillStyle = fullZeroTrust ? '#34d399' : '#f59e0b';
  ctx.fillText(
    `${radar.posture} · ${radar.blockedCount}/10 VECTORS SHIELDED (API + LLM01 + MCP)`,
    24,
    barY + 18,
  );

  if (hoveredKey?.startsWith('owasp:')) {
    const vec = radar.vectors.find((v) => v.id === hoveredKey.slice(6));
    if (vec) {
      drawHoverReadout(
        ctx,
        cssW,
        12,
        `${vec.code} (${vec.weight}pts) · ${vec.mitigated ? 'SHIELDED' : 'OPEN'} · ${vec.fixEn}`,
        vec.mitigated ? '#10b981' : '#f59e0b',
        isDark,
      );
    }
  }
}

export function paintFinOpsDagCanvas(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  simMs: number,
  isDark: boolean,
  lang: Lang,
  data: FinOpsDagResult,
  hoveredKey: string | null,
): void {
  const compact = cssW < 520;
  const boxes = computeFinOpsStageBoxes(cssW, cssH);

  const links: Array<[number, number, string]> = [
    [0, 1, `${data.cacheHitPct}% CACHE`],
    [1, 2, `${(data.tokensPerSecPerReplica / 1000).toFixed(1)}k tok/s`],
    [2, 3, `${data.totalGpus}x GPU`],
  ];
  const linkTags: Array<{ mx: number; my: number; tag: string; wireCol: string }> = [];

  links.forEach(([fromIdx, toIdx, tag], li) => {
    const a = boxes[fromIdx];
    const b = boxes[toIdx];
    const x1 = fromIdx === 1 ? a.x + a.w * 0.5 : a.x + a.w;
    const y1 = fromIdx === 1 ? a.y + a.h : a.y + a.h * 0.5;
    const x2 = fromIdx === 1 ? b.x + b.w * 0.5 : b.x;
    const y2 = fromIdx === 1 ? b.y : b.y + b.h * 0.5;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const cyCtrl = my - (fromIdx === 1 ? 0 : 8);
    const wireCol = data.oomRisk === 'CRITICAL' && fromIdx >= 1 ? '#ef4444' : '#10b981';

    ctx.strokeStyle =
      data.oomRisk === 'CRITICAL' && fromIdx >= 1
        ? 'rgba(239,68,68,0.22)'
        : 'rgba(16,185,129,0.20)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, cyCtrl, x2, y2);
    ctx.stroke();

    ctx.strokeStyle = wireCol;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, cyCtrl, x2, y2);
    ctx.stroke();

    const speed = Math.min(0.0014, 0.00045 + data.aggregateTokensPerSec / 180_000);
    const count = data.rps >= 300 ? 5 : data.rps >= 140 ? 4 : 3;
    for (let p = 0; p < count; p += 1) {
      const u = (simMs * speed + p / count + li * 0.23) % 1;
      const inv = 1 - u;
      const px = inv * inv * x1 + 2 * inv * u * mx + u * u * x2;
      const py = inv * inv * y1 + 2 * inv * u * cyCtrl + u * u * y2;
      ctx.beginPath();
      ctx.arc(px, py, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = data.oomRisk === 'CRITICAL' && fromIdx >= 1 ? '#fca5a5' : '#34d399';
      ctx.fill();
    }

    linkTags.push({ mx, my, tag, wireCol });
  });

  data.stages.forEach((stage, idx) => {
    const box = boxes[idx];
    const isHovered = hoveredKey === `finops:${stage.id}`;
    const borderCol = stage.status === 'critical' ? '#ef4444' : isHovered ? '#38bdf8' : stage.accent;

    drawElevationShadow(ctx, box.x, box.y, box.w, box.h, 11, isDark);

    ctx.fillStyle = isDark ? 'rgba(15,23,42,0.96)' : 'rgba(255,255,255,0.98)';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = isHovered ? 2.5 : 1.7;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, 11);
    ctx.fill();
    ctx.stroke();

    const hdrH = 29;
    ctx.fillStyle = stage.status === 'critical' ? '#dc2626' : stage.accent;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, hdrH, [11, 11, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = compact
      ? '700 9.5px "JetBrains Mono", monospace'
      : '700 11px "JetBrains Mono", monospace';
    const title = lang === 'vi' ? stage.titleVi : stage.titleEn;
    ctx.fillText(`${stage.index} · ${title.toUpperCase()}`, box.x + 11, box.y + 18.5);

    if (!compact) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      const hint = lang === 'vi' ? stage.actionHintVi : stage.actionHintEn;
      ctx.fillText(`[${hint}]`, box.x + box.w - 10, box.y + 18.5);
      ctx.textAlign = 'left';
    }

    ctx.font = compact
      ? '800 13.5px "JetBrains Mono", monospace'
      : '800 19px "JetBrains Mono", monospace';
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.fillText(stage.primaryMetric, box.x + 13, box.y + 60);

    ctx.font = compact
      ? '500 9px "JetBrains Mono", monospace'
      : '600 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = stage.status === 'critical' ? '#f87171' : isDark ? '#94a3b8' : '#475569';
    ctx.fillText(stage.secondaryMetric, box.x + 13, box.y + 82);

    const meterX = box.x + 13;
    const meterW = box.w - 26;
    const meterY = box.y + box.h - 32;

    if (stage.id === 'prompt-guard') {
      ctx.fillStyle = isDark ? 'rgba(30,41,59,0.9)' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW, 11, 5);
      ctx.fill();
      ctx.fillStyle = data.state.promptGuardStrict ? '#06b6d4' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW * (data.cacheHitPct / 100), 11, 5);
      ctx.fill();
    } else if (stage.id === 'vllm-pool') {
      const vramRatio = Math.min(1, data.totalVramPerReplicaGb / Math.max(1, data.gpuCapacityPerReplicaGb));
      ctx.fillStyle = isDark ? 'rgba(30,41,59,0.9)' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW, 11, 5);
      ctx.fill();
      ctx.fillStyle = data.oomRisk === 'CRITICAL' ? '#ef4444' : data.oomRisk === 'TIGHT' ? '#f59e0b' : '#10b981';
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW * vramRatio, 11, 5);
      ctx.fill();
    } else if (stage.id === 'k8s-hpa') {
      const slots = 16;
      const cellGap = 3.5;
      const cellW = (meterW - cellGap * (slots - 1)) / slots;
      for (let s = 0; s < slots; s += 1) {
        const active = s < Math.min(slots, data.hpaReplicas);
        ctx.fillStyle = active
          ? data.oomRisk === 'CRITICAL'
            ? '#ef4444'
            : '#8b5cf6'
          : isDark
            ? 'rgba(51,65,85,0.65)'
            : '#e2e8f0';
        ctx.beginPath();
        ctx.roundRect(meterX + s * (cellW + cellGap), meterY, cellW, 11, 2.5);
        ctx.fill();
      }
    } else {
      const efficiency = Math.max(0.15, Math.min(1, 1 - data.costPer1MTokensUsd / 0.45));
      ctx.fillStyle = isDark ? 'rgba(30,41,59,0.9)' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW, 11, 5);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW * efficiency, 11, 5);
      ctx.fill();
    }
  });

  // Draw crisp connector badges cleanly centered in the generous gaps ON TOP
  if (!compact) {
    for (const lt of linkTags) {
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(lt.tag).width + 14;
      ctx.fillStyle = isDark ? 'rgba(9,13,24,0.96)' : 'rgba(255,255,255,0.98)';
      ctx.strokeStyle = lt.wireCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lt.mx - tw / 2, lt.my - 10, tw, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.textAlign = 'center';
      ctx.fillText(lt.tag, lt.mx, lt.my + 3);
      ctx.textAlign = 'left';
    }
  }

  const ribY = cssH - 50;
  ctx.fillStyle = isDark ? 'rgba(9,13,24,0.92)' : 'rgba(255,255,255,0.95)';
  ctx.strokeStyle =
    data.oomRisk === 'CRITICAL'
      ? 'rgba(239,68,68,0.55)'
      : isDark
        ? 'rgba(16,185,129,0.32)'
        : 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(14, ribY, cssW - 28, 36, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = compact
    ? '700 9.5px "JetBrains Mono", monospace'
    : '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = data.oomRisk === 'CRITICAL' ? '#f87171' : '#34d399';
  ctx.fillText(
    `VRAM ${data.totalVramPerReplicaGb}/${data.gpuCapacityPerReplicaGb}GB · OOM ${data.oomRisk} (${data.oomHeadroomPct >= 0 ? '+' : ''}${data.oomHeadroomPct}%)`,
    24,
    ribY + 22,
  );
  if (!compact) {
    ctx.textAlign = 'right';
    ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
    ctx.fillText(
      `${data.cloudLabel} · ${data.aggregateTokensPerSec.toLocaleString('en-US')} tok/s · $${data.costPer1MTokensUsd.toFixed(3)}/1M`,
      cssW - 24,
      ribY + 22,
    );
    ctx.textAlign = 'left';
  }

  if (hoveredKey?.startsWith('finops:')) {
    const stage = data.stages.find((s) => s.id === hoveredKey.slice(7));
    if (stage) {
      drawHoverReadout(
        ctx,
        cssW,
        12,
        `${stage.index} ${stage.titleEn}: ${stage.primaryMetric} · ${stage.actionHintEn}`,
        stage.accent,
        isDark,
      );
    }
  }
}
