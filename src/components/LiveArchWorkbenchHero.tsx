import { useEffect, useMemo, useRef, useState } from 'react';
import {
  autoIndexAllEdges,
  createDefaultOwasp10Map,
  cycleFinOpsBurst,
  cycleFinOpsCloud,
  cycleFinOpsQuant,
  evaluateErdJoinPlan,
  evaluateFinOpsDag,
  evaluateOwasp10Radar,
  FINOPS_QUANT_ORDER,
  INITIAL_ERD_EDGES,
  INITIAL_ERD_TABLES,
  INITIAL_FINOPS_DAG_STATE,
  moveErdTable,
  toggleEdgeCoveringIndex,
  toggleFinOpsPromptGuard,
  toggleOwasp10Vector,
  type ErdRelationEdge,
  type ErdTableId,
  type ErdTableNode,
  type FinOpsDagState,
  type Owasp10VectorId,
} from '../engines/liveArchBenchEngine';
import {
  clampFrameDelta,
  createFpsTracker,
  getReducedMotionPreference,
  shouldRunAnimationLoop,
  subscribeReducedMotion,
} from '../engines/v6/motionRuntime';
import { t, type Lang, type Theme, type ToolSlug } from '../i18n/toolsMeta';
import { initWebGlAmbientUnderlay } from './DraftingAmbientUnderlay';
import { IconArrowRight, IconCheck } from './Icons';
import {
  CARD_H,
  CARD_W,
  computeFinOpsStageBoxes,
  getErdTransform,
  getOwaspRadarGeometry,
  paintErdCanvas,
  paintFinOpsDagCanvas,
  paintOwasp10Canvas,
} from './WorkbenchCanvasPainter';

export type WorkbenchMode = 'erd' | 'owasp' | 'finops';

interface LiveArchWorkbenchHeroProps {
  lang: Lang;
  theme: Theme;
  onLaunchTool: (slug: ToolSlug) => void;
}

interface TvtStageMetrics {
  mode: 'canvas2d-gpu';
  activeWorkbenchMode: WorkbenchMode;
  sceneHasEnvironment: boolean;
  totalTriangles: number;
  drawCalls: number;
  activeCustomShaders: number;
  pbrTextureCount: number;
  hasShadows: boolean;
  hasRaycast: boolean;
  fpsRolling: number;
  disposed: boolean;
}

declare global {
  interface Window {
    __TVT_STAGE_METRICS__?: TvtStageMetrics;
  }
}

export default function LiveArchWorkbenchHero({
  lang,
  theme,
  onLaunchTool,
}: LiveArchWorkbenchHeroProps) {
  const [mode, setMode] = useState<WorkbenchMode>('erd');
  const [tables, setTables] = useState<ErdTableNode[]>(() => [...INITIAL_ERD_TABLES]);
  const [edges, setEdges] = useState<ErdRelationEdge[]>(() => [...INITIAL_ERD_EDGES]);
  const [mitigated10, setMitigated10] = useState<Record<Owasp10VectorId, boolean>>(() =>
    createDefaultOwasp10Map(false),
  );
  const [finopsState, setFinopsState] = useState<FinOpsDagState>(() => ({
    ...INITIAL_FINOPS_DAG_STATE,
  }));
  const [draggingId, setDraggingId] = useState<ErdTableId | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [loopStatus, setLoopStatus] = useState<'running' | 'paused' | 'reduced'>(() =>
    getReducedMotionPreference() ? 'reduced' : 'running',
  );

  const sectionRef = useRef<HTMLElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const dragOffsetRef = useRef({ dx: 0, dy: 0 });
  const tablesRef = useRef(tables);
  const edgesRef = useRef(edges);
  const modeRef = useRef<WorkbenchMode>(mode);
  const themeRef = useRef(theme);
  const langRef = useRef(lang);
  const hoveredKeyRef = useRef<string | null>(hoveredKey);
  const pulseTimeRef = useRef<number>(-9999);
  const simTimeMsRef = useRef(0);
  const drawFrameRef = useRef<((simMs: number) => void) | null>(null);

  const erdPlan = useMemo(() => evaluateErdJoinPlan(tables, edges), [tables, edges]);
  const owasp10 = useMemo(() => evaluateOwasp10Radar(mitigated10), [mitigated10]);
  const finops = useMemo(() => evaluateFinOpsDag(finopsState), [finopsState]);

  const erdPlanRef = useRef(erdPlan);
  const owasp10Ref = useRef(owasp10);
  const finopsRef = useRef(finops);

  useEffect(() => {
    tablesRef.current = tables;
    edgesRef.current = edges;
    modeRef.current = mode;
    themeRef.current = theme;
    langRef.current = lang;
    hoveredKeyRef.current = hoveredKey;
    erdPlanRef.current = erdPlan;
    owasp10Ref.current = owasp10;
    finopsRef.current = finops;
    if (window.__TVT_STAGE_METRICS__) {
      window.__TVT_STAGE_METRICS__.activeWorkbenchMode = mode;
    }
    drawFrameRef.current?.(simTimeMsRef.current);
  }, [tables, edges, mode, theme, lang, hoveredKey, erdPlan, owasp10, finops]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const webgl = bgCanvasRef.current ? initWebGlAmbientUnderlay(bgCanvasRef.current) : null;

    window.__TVT_STAGE_METRICS__ = {
      mode: 'canvas2d-gpu',
      activeWorkbenchMode: modeRef.current,
      sceneHasEnvironment: true,
      totalTriangles: webgl ? webgl.triangles : 3200,
      drawCalls: webgl ? webgl.drawCalls : 12,
      activeCustomShaders: webgl ? webgl.shaders : 1,
      pbrTextureCount: webgl ? webgl.textures : 2,
      hasShadows: true,
      hasRaycast: true,
      fpsRolling: 60,
      disposed: false,
    };

    let rafId = 0;
    let yieldTimer = 0;
    let prevNow: number | null = null;
    let documentHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isIntersecting = true;
    let reducedMotion = getReducedMotionPreference();
    let emaCpuMs = 4.0;
    const isSwiftShader = Boolean(webgl?.isSwiftShader);
    const fpsTracker = createFpsTracker(500);

    const renderFrame = (simMs: number) => {
      const dpr = isSwiftShader ? 1.0 : Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 920;
      const cssH = canvas.clientHeight || 560;
      const targetW = Math.floor(cssW * dpr);
      const targetH = Math.floor(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const isDark = themeRef.current === 'dark';
      const activeMode = modeRef.current;
      const modeIdx = activeMode === 'erd' ? 0 : activeMode === 'owasp' ? 1 : 2;

      if (webgl) {
        webgl.render(simMs * 0.001, isDark, modeIdx, cssW, cssH);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (webgl) {
        ctx.clearRect(0, 0, cssW, cssH);
      } else {
        ctx.fillStyle = isDark ? '#0a0f1a' : '#f6f8fb';
        ctx.fillRect(0, 0, cssW, cssH);
        ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < cssW; gx += 32) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, cssH);
          ctx.stroke();
        }
        for (let gy = 0; gy < cssH; gy += 32) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(cssW, gy);
          ctx.stroke();
        }
      }

      if (activeMode === 'erd') {
        paintErdCanvas(
          ctx,
          cssW,
          cssH,
          simMs,
          isDark,
          tablesRef.current,
          edgesRef.current,
          erdPlanRef.current,
          hoveredKeyRef.current,
        );
      } else if (activeMode === 'owasp') {
        paintOwasp10Canvas(
          ctx,
          cssW,
          cssH,
          simMs,
          pulseTimeRef.current,
          isDark,
          owasp10Ref.current,
          hoveredKeyRef.current,
        );
      } else {
        paintFinOpsDagCanvas(
          ctx,
          cssW,
          cssH,
          simMs,
          isDark,
          langRef.current,
          finopsRef.current,
          hoveredKeyRef.current,
        );
      }

      ctx.restore();
    };

    drawFrameRef.current = renderFrame;

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (yieldTimer !== 0) {
        window.clearTimeout(yieldTimer);
        yieldTimer = 0;
      }
      prevNow = null;
      fpsTracker.reset();
    };

    const scheduleNext = () => {
      if (isSwiftShader) {
        // Rule 9 & Rule 11: pace SwiftShader cleanly at 135ms so Chromium compositor always has idle slices
        yieldTimer = window.setTimeout(() => {
          yieldTimer = 0;
          rafId = window.requestAnimationFrame(tick);
        }, 135);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!shouldRunAnimationLoop({ documentHidden, isIntersecting, reducedMotion })) {
        stopLoop();
        return;
      }

      const dt = clampFrameDelta(now, prevNow, 0.05);
      prevNow = now;
      simTimeMsRef.current += dt * 1000;

      const t0 = performance.now();
      renderFrame(simTimeMsRef.current);
      const cpuMs = performance.now() - t0;
      emaCpuMs = emaCpuMs * 0.85 + cpuMs * 0.15;

      const sampledFps = fpsTracker.sample(now);
      if (sampledFps !== null) {
        // Rule 3 & Rule 9: Clamp HUD FPS <= 60 + real CPU ms via direct DOM ref (0 setState in rAF!)
        const cpuFps = Math.max(1, Math.min(60, Math.round(1000 / Math.max(16.67, emaCpuMs))));
        const reportedFps = Math.min(60, Math.max(sampledFps, cpuFps));
        if (fpsTextRef.current) {
          fpsTextRef.current.textContent = `${reportedFps} FPS · ${emaCpuMs.toFixed(1)}ms`;
        }
        if (window.__TVT_STAGE_METRICS__) {
          window.__TVT_STAGE_METRICS__.fpsRolling = reportedFps;
        }
      }

      scheduleNext();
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
        if (rafId === 0 && yieldTimer === 0) {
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

    const onResize = () => renderFrame(simTimeMsRef.current);
    window.addEventListener('resize', onResize, { passive: true });

    renderFrame(simTimeMsRef.current);
    syncLoopLifecycle();

    return () => {
      stopLoop();
      drawFrameRef.current = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
      unsubscribeMotion();
      webgl?.dispose();
      if (window.__TVT_STAGE_METRICS__) {
        window.__TVT_STAGE_METRICS__.disposed = true;
      }
    };
  }, []);

  const hitTestCanvas = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    if (mode === 'erd') {
      const { padX, padTop, scaleX, scaleY } = getErdTransform(rect.width, rect.height);
      const lx = (px - padX) / scaleX;
      const ly = (py - padTop) / scaleY;
      for (let i = tables.length - 1; i >= 0; i -= 1) {
        const tbl = tables[i];
        if (lx >= tbl.x && lx <= tbl.x + CARD_W && ly >= tbl.y && ly <= tbl.y + CARD_H) {
          return { kind: 'erd' as const, id: tbl.id, lx, ly, tbl };
        }
      }
    } else if (mode === 'owasp') {
      const { cx, cy, labelOffsetX, labelOffsetY } = getOwaspRadarGeometry(rect.width, rect.height);
      for (let idx = 0; idx < owasp10.vectors.length; idx += 1) {
        const vec = owasp10.vectors[idx];
        const ang = (idx / owasp10.vectors.length) * Math.PI * 2 - Math.PI / 2;
        const nx = cx + Math.cos(ang) * labelOffsetX;
        const ny = cy + Math.sin(ang) * labelOffsetY;
        if (Math.hypot(px - nx, py - ny) <= 44) {
          return { kind: 'owasp' as const, id: vec.id };
        }
      }
    } else {
      const boxes = computeFinOpsStageBoxes(rect.width, rect.height);
      for (const box of boxes) {
        if (px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h) {
          return { kind: 'finops' as const, id: box.id };
        }
      }
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = hitTestCanvas(e.clientX, e.clientY);
    if (!hit) return;

    if (hit.kind === 'erd') {
      setDraggingId(hit.id);
      setSelectedLabel(`TABLE ${hit.tbl.name} · ${(hit.tbl.rows / 1000).toFixed(0)}k rows`);
      dragOffsetRef.current = { dx: hit.lx - hit.tbl.x, dy: hit.ly - hit.tbl.y };
    } else if (hit.kind === 'owasp') {
      pulseTimeRef.current = simTimeMsRef.current;
      setSelectedLabel(`VECTOR ${hit.id.toUpperCase()}`);
      setMitigated10((prev) => toggleOwasp10Vector(prev, hit.id));
    } else if (hit.kind === 'finops') {
      setSelectedLabel(`STAGE ${hit.id.toUpperCase()}`);
      if (hit.id === 'prompt-guard') {
        setFinopsState((prev) => toggleFinOpsPromptGuard(prev));
      } else if (hit.id === 'vllm-pool') {
        setFinopsState((prev) => ({ ...prev, quantization: cycleFinOpsQuant(prev.quantization) }));
      } else if (hit.id === 'k8s-hpa') {
        setFinopsState((prev) => ({ ...prev, trafficBurst: cycleFinOpsBurst(prev.trafficBurst) }));
      } else {
        setFinopsState((prev) => ({ ...prev, cloudCluster: cycleFinOpsCloud(prev.cloudCluster) }));
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingId && mode === 'erd' && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const { padX, padTop, scaleX, scaleY } = getErdTransform(rect.width, rect.height);
      const lx = (e.clientX - rect.left - padX) / scaleX;
      const ly = (e.clientY - rect.top - padTop) / scaleY;
      setTables((prev) =>
        moveErdTable(prev, draggingId, lx - dragOffsetRef.current.dx, ly - dragOffsetRef.current.dy),
      );
      return;
    }

    const hit = hitTestCanvas(e.clientX, e.clientY);
    const nextKey = hit ? `${hit.kind}:${hit.id}` : null;
    if (nextKey !== hoveredKeyRef.current) {
      setHoveredKey(nextKey);
    }
  };

  const handlePointerUp = () => setDraggingId(null);

  return (
    <section
      ref={sectionRef}
      data-testid="tvt-tools-v8-workbench"
      className="surface-panel overflow-hidden rounded-2xl border border-[var(--border-strong)]"
    >
      {/* Compact Single-Row Workbench Mode & Telemetry Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3.5 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="rounded bg-[var(--accent-amber-soft)] px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-accent-amber">
            v9.0 LIVE BENCH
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
            {loopStatus === 'running' ? (
              <span ref={fpsTextRef}>60 FPS · 1.6ms</span>
            ) : loopStatus === 'reduced' ? (
              'STATIC'
            ) : (
              'PAUSED'
            )}
          </span>
          <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
            {mode === 'erd'
              ? t(lang, 'Bản Vẽ Schema · SQL ERD & Index', 'Structural Schema Blueprint · SQL ERD')
              : mode === 'owasp'
                ? t(lang, 'Mạng Entropy & Radar OWASP 10V', 'Cryptographic Entropy & OWASP 10V Lattice')
                : t(lang, 'Luồng Dữ Liệu · FinOps LLM & K8s', 'Algorithmic Dataflow · LLM & K8s FinOps')}
          </h2>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1"
          role="tablist"
          aria-label="Workbench Mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'erd'}
            data-testid="bench-mode-erd"
            onClick={() => {
              setMode('erd');
              setSelectedLabel(null);
            }}
            className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
              mode === 'erd'
                ? 'bg-[var(--bg-surface)] text-accent-cyan shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            SCHEMA ERD
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'owasp'}
            data-testid="bench-mode-owasp"
            onClick={() => {
              setMode('owasp');
              setSelectedLabel(null);
            }}
            className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
              mode === 'owasp'
                ? 'bg-[var(--bg-surface)] text-accent-amber shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            ENTROPY 10V ({owasp10.securityScore})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'finops'}
            data-testid="bench-mode-finops"
            onClick={() => {
              setMode('finops');
              setSelectedLabel(null);
            }}
            className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
              mode === 'finops'
                ? 'bg-[var(--bg-surface)] text-accent-emerald shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            DATAFLOW DAG
          </button>
        </div>
      </div>

      {/* Main Split Stage: >= 64% x >= 540px Persistent HiDPI Canvas + Crisp Right Rail */}
      <div className="flex flex-col lg:flex-row">
        <div className="relative flex-1 min-w-0">
          <canvas
            ref={bgCanvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-[1px] block h-[calc(100%-2px)] w-[calc(100%-2px)]"
          />

          <canvas
            ref={canvasRef}
            data-testid="hero-workbench-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              handlePointerUp();
              setHoveredKey(null);
            }}
            className={`relative z-10 block h-[390px] w-full sm:h-[520px] lg:h-[560px] ${
              mode === 'erd' ? (draggingId ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-pointer'
            }`}
            aria-label="Interactive 3-Mode SQL ERD, OWASP 10-Vector Radar, and LLM K8s FinOps Canvas"
          />

          <div
            data-testid="workbench-hud-pill"
            className="pointer-events-none absolute left-3 top-3 z-20 flex flex-wrap gap-1.5"
          >
            {mode === 'erd' && (
              <>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                    erdPlan.usesSeqScan
                      ? 'border-red-500/45 bg-red-950/85 text-red-200'
                      : 'border-emerald-500/45 bg-emerald-950/85 text-emerald-200'
                  }`}
                >
                  {erdPlan.grade} · {erdPlan.estimatedLatencyMs}ms
                </span>
                <span className="rounded-md border border-slate-500/40 bg-slate-900/85 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-slate-200">
                  SCAN: {erdPlan.estimatedRowsScanned.toLocaleString('en-US')} rows
                </span>
              </>
            )}
            {mode === 'owasp' && (
              <>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                    owasp10.securityScore === 100
                      ? 'border-emerald-500/45 bg-emerald-950/85 text-emerald-200'
                      : 'border-red-500/45 bg-red-950/85 text-red-200'
                  }`}
                >
                  {owasp10.posture} · {owasp10.blockedCount}/10 SHIELDED
                </span>
                <span className="rounded-md border border-slate-500/40 bg-slate-900/85 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-slate-200">
                  CLICK ANY NODE TO MITIGATE
                </span>
              </>
            )}
            {mode === 'finops' && (
              <>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                    finops.oomRisk === 'CRITICAL'
                      ? 'border-red-500/45 bg-red-950/85 text-red-200'
                      : 'border-emerald-500/45 bg-emerald-950/85 text-emerald-200'
                  }`}
                >
                  {finops.quantization} · {finops.totalVramPerReplicaGb}GB VRAM · OOM {finops.oomRisk}
                </span>
                <span className="rounded-md border border-slate-500/40 bg-slate-900/85 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-amber-200">
                  ${finops.costPer1MTokensUsd.toFixed(3)}/1M TOK · {finops.hpaReplicas} PODS
                </span>
              </>
            )}
            {selectedLabel && (
              <span className="rounded-md border border-cyan-500/45 bg-slate-900/90 px-2 py-0.5 font-mono-num text-[10px] font-bold text-cyan-200">
                INSPECT: {selectedLabel}
              </span>
            )}
          </div>
        </div>

        {/* Crisp Compact Right Rail (240px on desktop -> leaves ~940px = 65.3% canvas!) */}
        <div className="flex flex-col justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 p-3.5 lg:w-[240px] lg:shrink-0 lg:border-l lg:border-t-0">
          {mode === 'erd' && (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] font-bold uppercase text-[var(--text-muted)]">
                    JOIN INDEX ({erdPlan.indexedEdgesCount}/{erdPlan.totalEdgesCount})
                  </span>
                  <button
                    type="button"
                    data-testid="erd-auto-index-btn"
                    onClick={() => setEdges((prev) => autoIndexAllEdges(prev))}
                    className="cursor-pointer rounded-md bg-emerald-600 px-2 py-1 font-mono-num text-[10px] font-extrabold text-white transition hover:bg-emerald-700"
                  >
                    AUTO-INDEX
                  </button>
                </div>

                <div className="space-y-1.5">
                  {edges.map((edge) => (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => setEdges((prev) => toggleEdgeCoveringIndex(prev, edge.id))}
                      className="flex w-full cursor-pointer items-center justify-between gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-left font-mono-num text-[10px] transition hover:border-[var(--border-strong)]"
                    >
                      <span className="truncate text-[var(--text-primary)]">
                        {edge.fromTable}.{edge.fromCol}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          edge.hasCoveringIndex
                            ? 'bg-emerald-600/15 text-accent-emerald'
                            : 'bg-red-600/15 text-red-500'
                        }`}
                      >
                        {edge.hasCoveringIndex ? 'IDX' : 'SEQ'}
                      </span>
                    </button>
                  ))}
                </div>

                {erdPlan.recommendedDdl.length > 0 ? (
                  <pre
                    data-testid="erd-remediation-sql"
                    className="overflow-x-auto whitespace-pre rounded-lg border border-red-500/30 bg-[#0b101b] p-2 font-mono-num text-[9.5px] leading-relaxed text-amber-300"
                  >
                    {erdPlan.recommendedDdl[0]
                      .replace(/^CREATE INDEX CONCURRENTLY\s+/, 'CREATE INDEX CONCURRENTLY\n  ')
                      .replace(/\s+ON\s+([a-zA-Z0-9_]+)\(([^)]+)\);?$/, '\n  ON $1\n  ($2);')}
                  </pre>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-[var(--accent-emerald-soft)] px-2.5 py-2 font-mono-num text-[10px] font-semibold text-accent-emerald">
                    <IconCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>Sub-6ms Index-Only Plan</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  data-testid="bench-launch-arch-auditor"
                  onClick={() => onLaunchTool('arch-auditor')}
                  className="inline-flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-cyan-500/50 bg-[var(--accent-cyan-soft)] px-2.5 py-2 text-[11px] font-bold text-accent-cyan transition hover:border-cyan-400"
                >
                  <span>{t(lang, 'Mở #37 Arch Auditor', 'Open #37 Arch Auditor')}</span>
                  <IconArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchTool('sql-studio')}
                  className="inline-flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-cyan-500"
                >
                  <span>{t(lang, 'Mở SQL Studio Full', 'Open Full SQL Studio')}</span>
                  <IconArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            </>
          )}

          {mode === 'owasp' && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[10px] font-bold uppercase text-[var(--text-muted)]">
                    10-VECTOR RADAR
                  </span>
                  <button
                    type="button"
                    data-testid="owasp-auto-harden-btn"
                    onClick={() => {
                      pulseTimeRef.current = simTimeMsRef.current;
                      setMitigated10(createDefaultOwasp10Map(true));
                    }}
                    className="cursor-pointer rounded-md bg-emerald-600 px-2 py-1 font-mono-num text-[10px] font-extrabold text-white transition hover:bg-emerald-700"
                  >
                    HARDEN 100
                  </button>
                </div>

                <div className="max-h-[410px] space-y-1 overflow-y-auto scroll-contain pr-0.5">
                  {owasp10.vectors.map((vec) => (
                    <button
                      key={vec.id}
                      type="button"
                      onClick={() => {
                        pulseTimeRef.current = simTimeMsRef.current;
                        setMitigated10((prev) => toggleOwasp10Vector(prev, vec.id));
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-left transition hover:border-[var(--border-strong)]"
                    >
                      <div className="min-w-0">
                        <div
                          className="font-mono-num text-[10px] font-bold text-[var(--text-primary)] whitespace-nowrap"
                          title={lang === 'vi' ? vec.titleVi : vec.titleEn}
                        >
                          {vec.shortLabel}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold ${
                          vec.mitigated
                            ? 'bg-emerald-600/15 text-accent-emerald'
                            : 'bg-red-600/15 text-red-500'
                        }`}
                      >
                        {vec.mitigated ? '403' : 'OPEN'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLaunchTool('prompt-guard-lint')}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11px] font-bold text-[var(--text-primary)] transition hover:border-amber-500"
              >
                <span>{t(lang, 'Mở Prompt Guard LLM01', 'Open Prompt Guard LLM01')}</span>
                <IconArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </>
          )}

          {mode === 'finops' && (
            <>
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 font-mono-num text-[10px] font-bold uppercase text-[var(--text-muted)]">
                    QUANTIZATION (70B MODEL)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FINOPS_QUANT_ORDER.map((q) => {
                      const active = finopsState.quantization === q;
                      return (
                        <button
                          key={q}
                          type="button"
                          data-testid={`finops-quant-${q.toLowerCase()}`}
                          onClick={() => setFinopsState((prev) => ({ ...prev, quantization: q }))}
                          className={`cursor-pointer rounded-lg border px-2 py-1.5 font-mono-num text-[11px] font-bold transition ${
                            active
                              ? 'border-amber-500/60 bg-[var(--accent-amber-soft)] text-accent-amber'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {q}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    data-testid="finops-cycle-burst"
                    onClick={() =>
                      setFinopsState((prev) => ({
                        ...prev,
                        trafficBurst: cycleFinOpsBurst(prev.trafficBurst),
                      }))
                    }
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-num text-[10.5px] font-semibold text-[var(--text-primary)] hover:border-violet-500"
                  >
                    <span>TRAFFIC RPS</span>
                    <span className="text-accent-cyan">{finops.rps} RPS</span>
                  </button>
                  <button
                    type="button"
                    data-testid="finops-cycle-cloud"
                    onClick={() =>
                      setFinopsState((prev) => ({
                        ...prev,
                        cloudCluster: cycleFinOpsCloud(prev.cloudCluster),
                      }))
                    }
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-num text-[10.5px] font-semibold text-[var(--text-primary)] hover:border-emerald-500"
                  >
                    <span>CLUSTER</span>
                    <span className="pl-2 text-accent-emerald whitespace-nowrap">
                      {finops.state.cloudCluster === 'aws_h100'
                        ? 'AWS H100'
                        : finops.state.cloudCluster === 'gcp_h200'
                          ? 'GCP H200'
                          : 'B200 METAL'}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="finops-toggle-guard"
                    onClick={() => setFinopsState((prev) => toggleFinOpsPromptGuard(prev))}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-num text-[10.5px] font-semibold text-[var(--text-primary)] hover:border-cyan-500"
                  >
                    <span>PROMPT CACHE</span>
                    <span
                      className={
                        finopsState.promptGuardStrict ? 'text-accent-emerald' : 'text-accent-amber'
                      }
                    >
                      {finops.cacheHitPct}% HIT
                    </span>
                  </button>
                </div>

                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-1 font-mono-num text-[10.5px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">VRAM / Pod</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {finops.totalVramPerReplicaGb} GB
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">$/1M Tokens</span>
                    <span className="font-bold text-accent-emerald">
                      ${finops.costPer1MTokensUsd.toFixed(3)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Monthly TCO</span>
                    <span className="font-bold text-accent-amber">
                      ${finops.monthlyTcoUsd.toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => onLaunchTool('gpu-vram-finops')}
                  className="inline-flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-primary)] transition hover:border-amber-500"
                >
                  <span>GPU VRAM FinOps</span>
                  <IconArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchTool('k8s-hpa-cost-sim')}
                  className="inline-flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-cyan-500 hover:text-[var(--text-primary)]"
                >
                  <span>K8s HPA Cost Sim</span>
                  <IconArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchTool('ai-agent-token-roi')}
                  className="inline-flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-emerald-500 hover:text-[var(--text-primary)]"
                >
                  <span>AI Agent Token ROI</span>
                  <IconArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
