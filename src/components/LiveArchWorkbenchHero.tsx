import { useEffect, useMemo, useRef, useState } from 'react';
import {
  autoIndexAllEdges,
  createDefaultMitigationMap,
  evaluateErdJoinPlan,
  evaluateOwaspRadar,
  INITIAL_ERD_EDGES,
  INITIAL_ERD_TABLES,
  moveErdTable,
  toggleEdgeCoveringIndex,
  type ErdRelationEdge,
  type ErdTableId,
  type ErdTableNode,
  type OwaspProbeId,
} from '../engines/liveArchBenchEngine';
import {
  clampFrameDelta,
  createFpsTracker,
  getReducedMotionPreference,
  shouldRunAnimationLoop,
  subscribeReducedMotion,
} from '../engines/v6/motionRuntime';
import { t, type Lang, type Theme, type ToolSlug } from '../i18n/toolsMeta';
import { IconArrowRight, IconCheck } from './Icons';

interface LiveArchWorkbenchHeroProps {
  lang: Lang;
  theme: Theme;
  onLaunchTool: (slug: ToolSlug) => void;
}

const CARD_W = 166;
const CARD_H = 104;

export default function LiveArchWorkbenchHero({
  lang,
  theme,
  onLaunchTool,
}: LiveArchWorkbenchHeroProps) {
  const [mode, setMode] = useState<'erd' | 'owasp'>('erd');
  const [tables, setTables] = useState<ErdTableNode[]>(() => [...INITIAL_ERD_TABLES]);
  const [edges, setEdges] = useState<ErdRelationEdge[]>(() => [...INITIAL_ERD_EDGES]);
  const [mitigated, setMitigated] = useState<Record<OwaspProbeId, boolean>>(() =>
    createDefaultMitigationMap(false),
  );
  const [draggingId, setDraggingId] = useState<ErdTableId | null>(null);
  const [liveFps, setLiveFps] = useState<number>(60);
  const [loopStatus, setLoopStatus] = useState<'running' | 'paused' | 'reduced'>(() =>
    getReducedMotionPreference() ? 'reduced' : 'running',
  );

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragOffsetRef = useRef({ dx: 0, dy: 0 });
  const tablesRef = useRef(tables);
  const edgesRef = useRef(edges);
  const modeRef = useRef(mode);
  const themeRef = useRef(theme);
  const simTimeMsRef = useRef(0);
  const drawFrameRef = useRef<((simMs: number) => void) | null>(null);

  const erdPlan = useMemo(() => evaluateErdJoinPlan(tables, edges), [tables, edges]);
  const owaspRadar = useMemo(() => evaluateOwaspRadar(mitigated), [mitigated]);
  const radarRef = useRef(owaspRadar);

  useEffect(() => {
    tablesRef.current = tables;
    edgesRef.current = edges;
    modeRef.current = mode;
    themeRef.current = theme;
    radarRef.current = owaspRadar;
    // Immediately re-paint frame when state changes (important when reduced-motion or paused)
    drawFrameRef.current?.(simTimeMsRef.current);
  }, [tables, edges, mode, theme, owaspRadar]);

  // 60fps HiDPI Canvas Render Loop with visibilitychange + IntersectionObserver + reduced-motion guard
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let prevNow: number | null = null;
    let documentHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isIntersecting = true;
    let reducedMotion = getReducedMotionPreference();
    const fpsTracker = createFpsTracker(500);

    const renderFrame = (simMs: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 760;
      const cssH = canvas.clientHeight || 355;
      const targetW = Math.floor(cssW * dpr);
      const targetH = Math.floor(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.save();
      ctx.scale(dpr, dpr);

      const isDark = themeRef.current === 'dark';
      ctx.fillStyle = isDark ? '#0b101b' : '#f8fafc';
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle Blueprint Grid
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < cssW; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, cssH);
        ctx.stroke();
      }
      for (let gy = 0; gy < cssH; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cssW, gy);
        ctx.stroke();
      }

      if (modeRef.current === 'erd') {
        const scaleX = cssW / 740;
        const scaleY = cssH / 355;
        const tMap = new Map(tablesRef.current.map((tbl) => [tbl.id, tbl]));

        // Draw Animated Bezier Join Wires + Query Packets
        for (let ei = 0; ei < edgesRef.current.length; ei += 1) {
          const edge = edgesRef.current[ei];
          const from = tMap.get(edge.fromTable);
          const to = tMap.get(edge.toTable);
          if (!from || !to) continue;

          const x1 = (from.x + CARD_W / 2) * scaleX;
          const y1 = (from.y + CARD_H / 2) * scaleY;
          const x2 = (to.x + CARD_W / 2) * scaleX;
          const y2 = (to.y + CARD_H / 2) * scaleY;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - 26;

          ctx.strokeStyle = edge.hasCoveringIndex ? '#10b981' : '#ef4444';
          ctx.lineWidth = edge.hasCoveringIndex ? 2.4 : 2.8;
          if (!edge.hasCoveringIndex) ctx.setLineDash([6, 4]);
          else ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(mx, my, x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Flowing query index packets
          const speed = edge.hasCoveringIndex ? 0.00075 : 0.00032;
          for (let p = 0; p < 3; p += 1) {
            const u = (simMs * speed + p / 3 + ei * 0.17) % 1;
            const inv = 1 - u;
            const px = inv * inv * x1 + 2 * inv * u * mx + u * u * x2;
            const py = inv * inv * y1 + 2 * inv * u * my + u * u * y2;
            ctx.beginPath();
            ctx.arc(px, py, edge.hasCoveringIndex ? 4 : 5, 0, Math.PI * 2);
            ctx.fillStyle = edge.hasCoveringIndex ? '#34d399' : '#f87171';
            ctx.fill();
          }

          // Edge Index Tag
          ctx.font = '700 10px "JetBrains Mono", monospace';
          const tag = edge.hasCoveringIndex ? 'IDX SEEK' : 'SEQ SCAN!';
          ctx.fillStyle = edge.hasCoveringIndex
            ? isDark
              ? '#34d399'
              : '#047857'
            : '#ef4444';
          ctx.fillText(tag, mx - 26, my - 4);
        }

        // Draw Draggable SQL Entity Cards
        for (const tbl of tablesRef.current) {
          const x = tbl.x * scaleX;
          const y = tbl.y * scaleY;
          const w = CARD_W * scaleX;
          const h = CARD_H * scaleY;

          ctx.fillStyle = isDark ? 'rgba(17,24,39,0.95)' : 'rgba(255,255,255,0.96)';
          ctx.strokeStyle = tbl.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 8);
          ctx.fill();
          ctx.stroke();

          // Header strip
          ctx.fillStyle = tbl.accent;
          ctx.beginPath();
          ctx.roundRect(x, y, w, 24, [8, 8, 0, 0]);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          const compact = cssW < 540;
          ctx.font = compact
            ? '700 9px "JetBrains Mono", monospace'
            : '700 11px "JetBrains Mono", monospace';
          ctx.fillText(tbl.name, x + 6, y + 16);
          if (!compact) {
            ctx.font = '500 9px "JetBrains Mono", monospace';
            ctx.fillText(`${(tbl.rows / 1000).toFixed(0)}k`, x + w - 34, y + 16);
          }

          // Columns
          ctx.font = compact
            ? '500 8.5px "JetBrains Mono", monospace'
            : '500 10px "JetBrains Mono", monospace';
          tbl.columns.slice(0, 3).forEach((col, ci) => {
            const cy = y + 40 + ci * 18;
            ctx.fillStyle = col.isPk
              ? '#f59e0b'
              : col.isFk
                ? '#06b6d4'
                : isDark
                  ? '#cbd5e1'
                  : '#334155';
            const prefix = col.isPk ? 'PK ' : col.isFk ? 'FK ' : '   ';
            ctx.fillText(`${prefix}${col.name}`, x + 6, cy);
            if (!compact) {
              ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
              ctx.fillText(col.type, x + w - 58, cy);
            }
          });
        }
      } else {
        // OWASP API Security 60fps Live Attack Probe Radar
        const cx = cssW / 2;
        const cy = cssH / 2;
        const maxR = Math.min(cssW, cssH) * 0.4;
        const radar = radarRef.current;

        // Concentric radar rings
        for (let r = 1; r <= 4; r += 1) {
          ctx.beginPath();
          ctx.arc(cx, cy, (maxR * r) / 4, 0, Math.PI * 2);
          ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.18)' : 'rgba(2,132,199,0.18)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Rotating sweep beam
        const sweepAngle = (simMs * 0.0014) % (Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, maxR, sweepAngle - 0.35, sweepAngle);
        ctx.closePath();
        ctx.fillStyle =
          radar.securityScore === 100
            ? 'rgba(16,185,129,0.22)'
            : 'rgba(239,68,68,0.2)';
        ctx.fill();

        // Central API Gateway Core Shield
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fillStyle = radar.securityScore === 100 ? '#059669' : '#0f172a';
        ctx.strokeStyle = radar.securityScore === 100 ? '#34d399' : '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 14px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${radar.securityScore}`, cx, cy + 4);
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText('OWASP', cx, cy + 16);

        // 5 Live Attack Probe Vectors firing from Perimeter -> Core Shield
        radar.probes.forEach((probe, idx) => {
          const ang = (idx / radar.probes.length) * Math.PI * 2 - Math.PI / 2;
          const ox = cx + Math.cos(ang) * (maxR + 18);
          const oy = cy + Math.sin(ang) * (maxR + 18);
          const stopDist = probe.mitigated ? maxR * 0.45 : 34;
          const tx = cx + Math.cos(ang) * stopDist;
          const ty = cy + Math.sin(ang) * stopDist;

          ctx.strokeStyle = probe.mitigated
            ? 'rgba(16,185,129,0.65)'
            : 'rgba(239,68,68,0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          // Incoming attack packet
          const prog = (simMs * 0.0009 + idx * 0.21) % 1;
          const px = ox + (tx - ox) * prog;
          const py = oy + (ty - oy) * prog;
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fillStyle = probe.mitigated ? '#10b981' : '#ef4444';
          ctx.fill();

          // Label
          const lx = cx + Math.cos(ang) * (maxR + 34);
          const ly = cy + Math.sin(ang) * (maxR + 28);
          ctx.fillStyle = probe.mitigated
            ? isDark
              ? '#34d399'
              : '#047857'
            : '#ef4444';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText(`${probe.owaspCode} ${probe.mitigated ? '403' : 'OPEN'}`, lx, ly);
        });
        ctx.textAlign = 'left';
      }

      ctx.restore();
    };

    drawFrameRef.current = renderFrame;

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevNow = null;
      fpsTracker.reset();
    };

    const tick = (now: number) => {
      if (!shouldRunAnimationLoop({ documentHidden, isIntersecting, reducedMotion })) {
        stopLoop();
        return;
      }

      // Clamped real delta: dt = Math.min((now - prev) / 1000, 0.05)
      const dt = clampFrameDelta(now, prevNow, 0.05);
      prevNow = now;
      simTimeMsRef.current += dt * 1000;

      const sampledFps = fpsTracker.sample(now);
      if (sampledFps !== null) {
        setLiveFps(sampledFps);
      }

      renderFrame(simTimeMsRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoopLifecycle = () => {
      if (reducedMotion) {
        stopLoop();
        setLoopStatus('reduced');
        renderFrame(simTimeMsRef.current);
        return;
      }

      if (shouldRunAnimationLoop({ documentHidden, isIntersecting, reducedMotion })) {
        setLoopStatus('running');
        if (rafId === 0) {
          prevNow = null;
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
        setLoopStatus('paused');
      }
    };

    const onVisibilityChange = () => {
      documentHidden = document.hidden;
      syncLoopLifecycle();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && sectionRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isIntersecting = entry.isIntersecting;
          syncLoopLifecycle();
        },
        { threshold: 0.05 },
      );
      observer.observe(sectionRef.current);
    }

    const unsubscribeMotion = subscribeReducedMotion((nextReduced) => {
      reducedMotion = nextReduced;
      syncLoopLifecycle();
    });

    const onResize = () => {
      renderFrame(simTimeMsRef.current);
    };
    window.addEventListener('resize', onResize, { passive: true });

    // Initial paint + lifecycle start
    renderFrame(simTimeMsRef.current);
    syncLoopLifecycle();

    return () => {
      stopLoop();
      drawFrameRef.current = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
      unsubscribeMotion();
    };
  }, []);

  // Pointer drag handlers for SQL ERD table nodes
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'erd' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = rect.width / 740;
    const scaleY = rect.height / 355;
    const mx = (e.clientX - rect.left) / scaleX;
    const my = (e.clientY - rect.top) / scaleY;

    for (let i = tables.length - 1; i >= 0; i -= 1) {
      const tbl = tables[i];
      if (mx >= tbl.x && mx <= tbl.x + CARD_W && my >= tbl.y && my <= tbl.y + CARD_H) {
        setDraggingId(tbl.id);
        dragOffsetRef.current = { dx: mx - tbl.x, dy: my - tbl.y };
        return;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingId || mode !== 'erd' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = rect.width / 740;
    const scaleY = rect.height / 355;
    const mx = (e.clientX - rect.left) / scaleX;
    const my = (e.clientY - rect.top) / scaleY;
    setTables((prev) =>
      moveErdTable(prev, draggingId, mx - dragOffsetRef.current.dx, my - dragOffsetRef.current.dy),
    );
  };

  const handlePointerUp = () => setDraggingId(null);

  return (
    <section
      ref={sectionRef}
      data-testid="tvt-tools-v3-workbench"
      className="surface-panel overflow-hidden rounded-2xl border border-[var(--border-strong)]"
    >
      {/* Top Workbench Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--accent-amber-soft)] px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-accent-amber">
              PRO TOOLS v7.0 · 60FPS INTERACTIVE BENCH
            </span>
            <span
              data-testid="bench-fps-badge"
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                loopStatus === 'running'
                  ? 'border-emerald-600/35 bg-[var(--accent-emerald-soft)] text-accent-emerald'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  loopStatus === 'running'
                    ? 'bg-emerald-500'
                    : loopStatus === 'reduced'
                      ? 'bg-cyan-500'
                      : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
              {loopStatus === 'running'
                ? `${liveFps} FPS`
                : loopStatus === 'reduced'
                  ? 'STATIC · REDUCED'
                  : 'PAUSED · 0% GPU'}
            </span>
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)] sm:text-base">
              {mode === 'erd'
                ? t(
                    lang,
                    'Kéo-Thả SQL ERD & Tối Ưu Chỉ Mục Join Trực Tiếp',
                    'Drag-and-Wire SQL ERD & Live Index Optimizer',
                  )
                : t(
                    lang,
                    'Radar Tấn Công Bảo Mật OWASP API & Tự Động Vá Lỗ Hổng',
                    'Live OWASP API Attack Probe Radar & Auto-Harden',
                  )}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {mode === 'erd'
              ? t(
                  lang,
                  'Kéo trực tiếp các bảng SQL trên canvas, bật/tắt Covering Index để loại bỏ Sequential Scan (<6ms)',
                  'Drag SQL tables directly on canvas & toggle covering indexes to eliminate Sequential Scans (<6ms)',
                )
              : t(
                  lang,
                  'Mô phỏng 5 vector tấn công OWASP API Top 10 (BOLA, JWT alg:none, SQLi, SSRF, DDoS) và vá 100/100 tức thì',
                  'Simulate 5 live OWASP API Top 10 attack probes (BOLA, JWT, SQLi, SSRF, DDoS) and harden to 100/100',
                )}
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1">
          <button
            type="button"
            data-testid="bench-mode-erd"
            onClick={() => setMode('erd')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold transition ${
              mode === 'erd'
                ? 'bg-[var(--bg-surface)] text-accent-cyan shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            SQL ERD CANVAS
          </button>
          <button
            type="button"
            data-testid="bench-mode-owasp"
            onClick={() => setMode('owasp')}
            className={`cursor-pointer rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold transition ${
              mode === 'owasp'
                ? 'bg-[var(--bg-surface)] text-accent-amber shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            OWASP RADAR ({owaspRadar.securityScore}/100)
          </button>
        </div>
      </div>

      {/* Main Split Grid: 60fps HiDPI Canvas + Telemetry/Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="relative lg:col-span-8">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`block h-[335px] w-full sm:h-[355px] ${
              mode === 'erd' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
            }`}
            aria-label="Interactive 60fps SQL ERD and OWASP API Security Canvas"
          />

          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
            {mode === 'erd' ? (
              <>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold backdrop-blur-sm ${
                    erdPlan.usesSeqScan
                      ? 'border-red-500/40 bg-red-950/80 text-red-200'
                      : 'border-emerald-500/40 bg-emerald-950/80 text-emerald-200'
                  }`}
                >
                  {erdPlan.grade} · {erdPlan.estimatedLatencyMs}ms
                </span>
                <span className="rounded-md border border-slate-500/40 bg-slate-900/80 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-slate-200">
                  SCAN: {erdPlan.estimatedRowsScanned.toLocaleString('en-US')} rows
                </span>
              </>
            ) : (
              <span
                className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold backdrop-blur-sm ${
                  owaspRadar.securityScore === 100
                    ? 'border-emerald-500/40 bg-emerald-950/80 text-emerald-200'
                    : 'border-red-500/40 bg-red-950/80 text-red-200'
                }`}
              >
                {owaspRadar.posture} · {owaspRadar.blockedCount}/5 BLOCKED
              </span>
            )}
          </div>
        </div>

        {/* Right Controls & Generated DDL / OWASP Mitigations */}
        <div className="flex flex-col justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 p-4 lg:col-span-4 lg:border-l lg:border-t-0">
          {mode === 'erd' ? (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    JOIN INDEX MATRIX ({erdPlan.indexedEdgesCount}/{erdPlan.totalEdgesCount})
                  </span>
                  <button
                    type="button"
                    data-testid="erd-auto-index-btn"
                    onClick={() => setEdges((prev) => autoIndexAllEdges(prev))}
                    className="cursor-pointer rounded-md bg-emerald-600 px-2.5 py-1 font-mono-num text-[10px] font-extrabold text-white transition hover:bg-emerald-700"
                  >
                    1-CLICK AUTO-INDEX
                  </button>
                </div>

                <div className="space-y-1.5">
                  {edges.map((edge) => (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => setEdges((prev) => toggleEdgeCoveringIndex(prev, edge.id))}
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-left font-mono-num text-[11px] transition hover:border-[var(--border-strong)]"
                    >
                      <span className="truncate text-[var(--text-primary)]">
                        {edge.fromTable}.{edge.fromCol} → {edge.toTable}
                      </span>
                      <span
                        className={`ml-2 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          edge.hasCoveringIndex
                            ? 'bg-emerald-600/15 text-accent-emerald'
                            : 'bg-red-600/15 text-red-500'
                        }`}
                      >
                        {edge.hasCoveringIndex ? 'INDEXED' : 'SEQ SCAN'}
                      </span>
                    </button>
                  ))}
                </div>

                {erdPlan.recommendedDdl.length > 0 ? (
                  <pre className="overflow-x-auto rounded-lg border border-red-500/30 bg-[#0b101b] p-2.5 font-mono-num text-[10px] leading-relaxed text-amber-300">
                    {erdPlan.recommendedDdl[0]}
                  </pre>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-[var(--accent-emerald-soft)] px-2.5 py-2 font-mono-num text-[11px] font-semibold text-accent-emerald">
                    <IconCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>Zero Sequential Scans · Sub-6ms Index-Only Plan</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onLaunchTool('sql-studio')}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:border-cyan-500"
              >
                <span>{t(lang, 'Mở SQL Studio & ERD Fullscreen', 'Open Full SQL Studio & ERD')}</span>
                <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[11px] font-bold uppercase text-[var(--text-muted)]">
                    LIVE ATTACK PROBES
                  </span>
                  <button
                    type="button"
                    data-testid="owasp-auto-harden-btn"
                    onClick={() => setMitigated(createDefaultMitigationMap(true))}
                    className="cursor-pointer rounded-md bg-emerald-600 px-2.5 py-1 font-mono-num text-[10px] font-extrabold text-white transition hover:bg-emerald-700"
                  >
                    AUTO-HARDEN 100/100
                  </button>
                </div>

                <div className="space-y-1.5">
                  {owaspRadar.probes.map((probe) => (
                    <button
                      key={probe.id}
                      type="button"
                      onClick={() =>
                        setMitigated((prev) => ({ ...prev, [probe.id]: !prev[probe.id] }))
                      }
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-left transition hover:border-[var(--border-strong)]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono-num text-[11px] font-bold text-[var(--text-primary)]">
                          {probe.owaspCode} · {lang === 'vi' ? probe.titleVi : probe.titleEn}
                        </div>
                        <div className="truncate font-mono-num text-[10px] text-[var(--text-muted)]">
                          {lang === 'vi' ? probe.fixTitleVi : probe.fixTitleEn}
                        </div>
                      </div>
                      <span
                        className={`ml-2 shrink-0 rounded px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold ${
                          probe.mitigated
                            ? 'bg-emerald-600/15 text-accent-emerald'
                            : 'bg-red-600/15 text-red-500'
                        }`}
                      >
                        {probe.mitigated ? '403' : 'VULN'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLaunchTool('api-diff-lab')}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:border-amber-500"
              >
                <span>
                  {t(lang, 'Mở API Diff & OpenAPI 3.1 OWASP Linter', 'Open API Diff & OpenAPI OWASP Linter')}
                </span>
                <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
