import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import {
  type ChaosFaultConfig,
  type SloPolicy,
} from '../engines/v9/chaosSloStressEngine';
import {
  CHAOS_REPLAY_APP_ID,
  CHAOS_SLO_PRESETS,
  executeChaosLabPlan,
  exportChaosPostmortemMarkdown,
  formatLatencyUsReadable,
  generatePrometheusBurnRulesYaml,
  getBurnSeverityMeta,
  signChaosReplayState,
  verifyAndHydrateChaosReplayToken,
  type ChaosLabState,
  type ChaosSloPreset,
} from '../engines/v9/chaosSloPresets';
import { buildShareableUrl } from '../engines/urlPresetState';
import { t, type Lang } from '../i18n/toolsMeta';
import {
  IconAlert,
  IconCheck,
  IconDownload,
  IconLink,
  IconRefresh,
  IconShield,
} from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

interface ChaosSloLabToolProps {
  lang: Lang;
  routeParams?: Record<string, string>;
  onUpdateRouteParams?: (next: Record<string, string | undefined | null>) => void;
}

type LabOutputTab = 'histogram' | 'replay' | 'prometheus';

function resolveInitialPreset(routeParams?: Record<string, string>): ChaosSloPreset {
  const key = routeParams?.preset?.trim().toLowerCase();
  if (key) {
    const found = CHAOS_SLO_PRESETS.find((p) => p.id === key);
    if (found) return found;
  }
  return CHAOS_SLO_PRESETS[0];
}

function readInitialReplayQueryParam(routeParams?: Record<string, string>): string {
  if (routeParams?.replay && routeParams.replay.trim().length > 0) {
    return routeParams.replay.trim();
  }
  if (typeof window !== 'undefined' && window.location.search) {
    try {
      const q = new URLSearchParams(window.location.search).get('replay');
      if (q && q.trim().length > 0) return q.trim();
    } catch {
      // ignore malformed query
    }
  }
  return '';
}

function mutateTamperedToken(token: string): string {
  if (!token || token.length < 12) return 'eyJwIjp7fSwicyI6IjAwIn0';
  const idx = Math.max(4, token.length - 8);
  const ch = token[idx];
  const flipped = ch === 'a' ? 'b' : 'a';
  return `${token.slice(0, idx)}${flipped}${token.slice(idx + 1)}`;
}

export function ChaosSloLabTool({
  lang,
  routeParams,
  onUpdateRouteParams,
}: ChaosSloLabToolProps) {
  const initialPreset = resolveInitialPreset(routeParams);
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [labState, setLabState] = useState<ChaosLabState>(initialPreset.state);
  const [activeTab, setActiveTab] = useState<LabOutputTab>(() =>
    readInitialReplayQueryParam(routeParams) ? 'replay' : 'histogram',
  );
  const [outageRecoveryStepMs, setOutageRecoveryStepMs] = useState<number>(45_000);

  // Signed ?replay= state
  const [signedBundle, setSignedBundle] = useState<{
    token: string;
    digestHex: string;
    canonicalJson: string;
  } | null>(null);
  const [verifyInput, setVerifyInput] = useState<string>(() =>
    readInitialReplayQueryParam(routeParams),
  );
  const [verifyStatus, setVerifyStatus] = useState<{
    kind: 'idle' | 'verified' | 'rejected';
    reason: string;
    digestHex: string | null;
    prngCheck: string | null;
  }>({ kind: 'idle', reason: '', digestHex: null, prngCheck: null });

  const hydratedTokenRef = useRef<string>('');

  // Auto-hydrate ?replay= from hash or search query param on mount / URL change
  useEffect(() => {
    const incomingToken = readInitialReplayQueryParam(routeParams);
    if (!incomingToken || incomingToken === hydratedTokenRef.current) return;
    hydratedTokenRef.current = incomingToken;

    let cancelled = false;
    void (async () => {
      const res = await verifyAndHydrateChaosReplayToken(incomingToken);
      if (cancelled) return;
      if (res.valid && res.state) {
        startTransition(() => {
          setActivePresetId('custom-replay');
          setLabState(res.state!);
          setVerifyInput(incomingToken);
          setVerifyStatus({
            kind: 'verified',
            reason: 'OK',
            digestHex: res.digestHex,
            prngCheck: res.prngCheck,
          });
        });
      } else {
        setVerifyInput(incomingToken);
        setVerifyStatus({
          kind: 'rejected',
          reason: res.reason,
          digestHex: null,
          prngCheck: null,
        });
        setActiveTab('replay');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [routeParams]);

  const { snapshot, prngFingerprint, lastSimTsMs } = useMemo(
    () => executeChaosLabPlan(labState),
    [labState],
  );

  const severityMeta = useMemo(
    () => getBurnSeverityMeta(snapshot.alertSeverity),
    [snapshot.alertSeverity],
  );

  const prometheusYaml = useMemo(
    () => generatePrometheusBurnRulesYaml(labState.slo),
    [labState.slo],
  );

  const postmortemMd = useMemo(
    () =>
      exportChaosPostmortemMarkdown(
        labState,
        snapshot,
        prngFingerprint,
        signedBundle?.token,
      ),
    [labState, snapshot, prngFingerprint, signedBundle?.token],
  );

  const updateFault = (patch: Partial<ChaosFaultConfig>) => {
    startTransition(() => {
      setActivePresetId('custom');
      setSignedBundle(null);
      setLabState((prev) => ({
        ...prev,
        fault: { ...prev.fault, ...patch },
      }));
    });
  };

  const updateSlo = (patch: Partial<SloPolicy>) => {
    startTransition(() => {
      setActivePresetId('custom');
      setSignedBundle(null);
      setLabState((prev) => ({
        ...prev,
        slo: { ...prev.slo, ...patch },
      }));
    });
  };

  const applyPreset = (preset: ChaosSloPreset) => {
    startTransition(() => {
      setActivePresetId(preset.id);
      setLabState(preset.state);
      setSignedBundle(null);
      setVerifyStatus({ kind: 'idle', reason: '', digestHex: null, prngCheck: null });
      onUpdateRouteParams?.({ preset: preset.id, replay: null });
    });
  };

  const handleTriggerOutageStart = () => {
    startTransition(() => {
      setSignedBundle(null);
      setLabState((prev) => {
        const nextTs = lastSimTsMs + 1_000;
        const nextFrame = Math.min(1_000_000, Math.round(nextTs / 100));
        return {
          ...prev,
          events: [...prev.events.slice(-63), { frame: nextFrame, action: 'outage.start', value: nextTs }],
        };
      });
    });
  };

  const handleTriggerOutageRecover = () => {
    startTransition(() => {
      setSignedBundle(null);
      setLabState((prev) => {
        const nextTs = lastSimTsMs + Math.max(1_000, outageRecoveryStepMs);
        const nextFrame = Math.min(1_000_000, Math.round(nextTs / 100));
        return {
          ...prev,
          events: [...prev.events.slice(-63), { frame: nextFrame, action: 'outage.recover', value: nextTs }],
        };
      });
    });
  };

  const handleSimulateExtraBatch = () => {
    startTransition(() => {
      setSignedBundle(null);
      setLabState((prev) => {
        const nextTs = lastSimTsMs + 5_000;
        const nextFrame = Math.min(1_000_000, Math.round(nextTs / 100));
        return {
          ...prev,
          events: [
            ...prev.events.slice(-63),
            { frame: nextFrame, action: 'batch.run', value: prev.batchCount },
          ],
        };
      });
    });
  };

  const handleResetTimeline = () => {
    startTransition(() => {
      setSignedBundle(null);
      setLabState((prev) => ({ ...prev, events: [] }));
    });
  };

  const handleSignReplayBundle = async () => {
    const res = await signChaosReplayState(labState);
    hydratedTokenRef.current = res.token;
    setSignedBundle(res);
    setVerifyInput(res.token);
    setVerifyStatus({
      kind: 'verified',
      reason: 'OK',
      digestHex: res.digestHex,
      prngCheck: prngFingerprint,
    });
    onUpdateRouteParams?.({ preset: null, replay: res.token });
    setActiveTab('replay');
  };

  const handleVerifyToken = async (overrideToken?: string) => {
    const target = overrideToken ?? verifyInput;
    if (overrideToken !== undefined) {
      setVerifyInput(overrideToken);
    }
    const res = await verifyAndHydrateChaosReplayToken(target);
    if (res.valid && res.state) {
      hydratedTokenRef.current = target.trim();
      startTransition(() => {
        setActivePresetId('custom-replay');
        setLabState(res.state!);
        setVerifyStatus({
          kind: 'verified',
          reason: 'OK',
          digestHex: res.digestHex,
          prngCheck: res.prngCheck,
        });
      });
    } else {
      setVerifyStatus({
        kind: 'rejected',
        reason: res.reason,
        digestHex: null,
        prngCheck: null,
      });
    }
  };

  // Logarithmic SVG HDR Latency Chart geometry
  const chartBars = useMemo(() => {
    const lat = snapshot.latency;
    const rawItems = [
      { key: 'MIN', label: 'MIN', us: lat.minUs },
      { key: 'MEAN', label: 'MEAN', us: Math.round(lat.meanUs) },
      { key: 'P50', label: 'P50', us: lat.p50Us },
      { key: 'P95', label: 'P95', us: lat.p95Us },
      { key: 'P99', label: 'P99', us: lat.p99Us },
      { key: 'P99.9', label: 'P99.9', us: lat.p999Us },
      { key: 'MAX', label: 'MAX', us: lat.maxUs },
    ];
    const maxScaleLog = Math.log10(
      Math.max(1_000_000, lat.maxUs * 1.25, labState.slo.latencyBudgetUs * 2),
    );
    const minScaleLog = 1.5; // ~31 us floor
    const toNorm = (us: number) => {
      if (us <= 0) return 0;
      const lg = Math.log10(Math.max(32, us));
      return Math.max(0.03, Math.min(1, (lg - minScaleLog) / (maxScaleLog - minScaleLog)));
    };
    return {
      budgetNorm: toNorm(labState.slo.latencyBudgetUs),
      bars: rawItems.map((item) => ({
        ...item,
        norm: toNorm(item.us),
        breached: item.us > labState.slo.latencyBudgetUs,
      })),
    };
  }, [snapshot.latency, labState.slo.latencyBudgetUs]);

  const shareableReplayUrl = useMemo(() => {
    if (!signedBundle) return '';
    const href = typeof window !== 'undefined' ? window.location.href : 'https://tvt987.github.io/tvt-tools/';
    return buildShareableUrl(href, 'chaos-slo-lab', { replay: signedBundle.token });
  }, [signedBundle]);

  const exhaustionText =
    snapshot.timeToExhaustionHours === null
      ? t(lang, 'An toàn (0 đốt lỗi)', 'Infinite (0 burn)')
      : snapshot.timeToExhaustionHours >= 24
        ? `${(snapshot.timeToExhaustionHours / 24).toFixed(1)}d (${snapshot.timeToExhaustionHours.toFixed(1)}h)`
        : `${snapshot.timeToExhaustionHours.toFixed(2)}h`;

  return (
    <div className="space-y-5" data-testid="chaos-slo-lab-tool">
      <ToolHeader
        code="38"
        accent="cyan"
        title={t(
          lang,
          'Phòng Lab SRE Chaos, HDR Latency & SLO Burn-Rate',
          'SRE Chaos, HDR Histogram & SLO Burn-Rate Lab',
        )}
        subtitle={t(
          lang,
          'Mô phỏng tiêm lỗi Chaos 4 chiều (mất gói, phân vùng mạng, nghẽn nhiệt, noisy neighbor) với Gil Tene HDR Histogram bit-exact (p50 -> p99.9), cảnh báo Google SRE 2x/6x/14.4x, MTTR mili-giây và xuất chứng chỉ ?replay= ký WebCrypto SHA-256.',
          'Deterministic 4-vector SRE chaos injector powered by bitwise Gil Tene HDR latency histograms (p50 -> p99.9), Google SRE 2x/6x/14.4x multi-window burn-rate alerts, exact integer-ms MTTR, and WebCrypto SHA-256 signed ?replay= proof bundles.',
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="chaos-sign-replay-btn"
              onClick={() => void handleSignReplayBundle()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-[var(--accent-cyan-soft)] px-3 py-1.5 text-xs font-semibold text-accent-cyan hover:border-cyan-400 cursor-pointer"
            >
              <IconShield className="w-3.5 h-3.5" />
              <span>{t(lang, 'Ký & Xuất ?replay=', 'Sign ?replay= Proof')}</span>
            </button>
            <button
              type="button"
              data-testid="chaos-export-md-btn"
              onClick={() =>
                downloadTextFile(
                  `tvt-chaos-slo-${activePresetId}.md`,
                  postmortemMd,
                  'text/markdown;charset=utf-8',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>{t(lang, 'Xuất Post-Mortem .MD', 'Export .MD')}</span>
            </button>
          </div>
        }
      />

      {/* Preset Bar + Seed + Incident Outage/Recovery Controls */}
      <div className="surface-panel rounded-xl p-3.5 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {CHAOS_SLO_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`chaos-preset-${preset.id}`}
                  onClick={() => applyPreset(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'border-cyan-500/50 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {lang === 'vi' ? preset.labelVi : preset.labelEn}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="chaos-outage-start-btn"
              disabled={snapshot.outageActive}
              onClick={handleTriggerOutageStart}
              className="rounded-lg border border-rose-500/45 bg-[var(--accent-rose-soft)] disabled:opacity-40 px-2.5 py-1.5 font-mono-num text-[11px] font-bold text-accent-rose cursor-pointer"
            >
              {t(lang, 'Bắt Đầu Sự Cố (Outage)', 'Start Outage')}
            </button>
            <button
              type="button"
              data-testid="chaos-outage-recover-btn"
              disabled={!snapshot.outageActive}
              onClick={handleTriggerOutageRecover}
              className="rounded-lg border border-emerald-600/45 bg-[var(--accent-emerald-soft)] disabled:opacity-40 px-2.5 py-1.5 font-mono-num text-[11px] font-bold text-accent-emerald cursor-pointer"
            >
              {t(
                lang,
                `Khôi Phục (+${Math.round(outageRecoveryStepMs / 1000)}s MTTR)`,
                `Recover (+${Math.round(outageRecoveryStepMs / 1000)}s MTTR)`,
              )}
            </button>
            <button
              type="button"
              data-testid="chaos-inject-batch-btn"
              onClick={handleSimulateExtraBatch}
              className="rounded-lg border border-amber-500/45 bg-[var(--accent-amber-soft)] px-2.5 py-1.5 font-mono-num text-[11px] font-bold text-accent-amber cursor-pointer"
            >
              +{(labState.batchCount / 1000).toFixed(0)}k {t(lang, 'mẫu', 'Batch')}
            </button>
            {labState.events.length > 0 && (
              <button
                type="button"
                onClick={handleResetTimeline}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono-num text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t(lang, `Xóa mốc (${labState.events.length})`, `Reset Events (${labState.events.length})`)}
              </button>
            )}
          </div>
        </div>

        {/* Google SRE Burn-Rate Status Banner */}
        <div
          data-testid="chaos-burn-banner"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            severityMeta.badgeTone === 'rose'
              ? 'border-rose-500/45 bg-[var(--accent-rose-soft)] text-accent-rose'
              : severityMeta.badgeTone === 'amber'
                ? 'border-amber-500/45 bg-[var(--accent-amber-soft)] text-accent-amber'
                : severityMeta.badgeTone === 'cyan'
                  ? 'border-cyan-500/45 bg-[var(--accent-cyan-soft)] text-accent-cyan'
                  : 'border-emerald-600/35 bg-[var(--accent-emerald-soft)] text-accent-emerald'
          }`}
        >
          <div className="flex items-center gap-2 font-mono-num font-bold">
            {severityMeta.badgeTone === 'emerald' ? (
              <IconCheck className="w-4 h-4 shrink-0" />
            ) : (
              <IconAlert className="w-4 h-4 shrink-0" />
            )}
            <span>[{snapshot.alertSeverity}]</span>
            <span>{severityMeta.shortLabel}</span>
          </div>
          <div className="text-[var(--text-primary)] font-medium">
            {lang === 'vi' ? severityMeta.sreActionVi : severityMeta.sreActionEn}
          </div>
        </div>
      </div>

      {/* 4 Executive Telemetry KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label={t(lang, 'Tốc Độ Đốt Ngân Sách Lỗi', 'Google SRE Burn-Rate')}
          value={`${snapshot.burnRate.toFixed(2)}x`}
          sub={`${snapshot.alertSeverity} · Err ${(snapshot.observedErrorRate * 100).toFixed(3)}%`}
          tone={severityMeta.badgeTone}
        />
        <StatTile
          label={t(lang, 'Độ Trễ Đuôi HDR P99 / P99.9', 'HDR Tail P99 / P99.9')}
          value={`${formatLatencyUsReadable(snapshot.latency.p99Us)} / ${formatLatencyUsReadable(snapshot.latency.p999Us)}`}
          sub={`P50 ${formatLatencyUsReadable(snapshot.latency.p50Us)} · Budget ${formatLatencyUsReadable(labState.slo.latencyBudgetUs)}`}
          tone={snapshot.latency.p99Us > labState.slo.latencyBudgetUs ? 'rose' : 'cyan'}
        />
        <StatTile
          label={t(lang, 'Ngân Sách Lỗi Còn Lại', 'Error Budget Remaining')}
          value={`${snapshot.errorBudgetRemainingPct.toFixed(2)}%`}
          sub={`${t(lang, 'Cạn sau', 'Exhaustion')}: ${exhaustionText}`}
          tone={
            snapshot.errorBudgetRemainingPct <= 15
              ? 'rose'
              : snapshot.errorBudgetRemainingPct <= 50
                ? 'amber'
                : 'emerald'
          }
        />
        <StatTile
          label={t(lang, 'MTTR & Sự Cố Đã Xử Lý', 'Incident MTTR & Outages')}
          value={
            snapshot.resolvedIncidents > 0
              ? `${(snapshot.mttrMs / 1000).toFixed(2)}s (${Math.round(snapshot.mttrMs)}ms)`
              : snapshot.outageActive
                ? t(lang, 'ĐANG SỰ CỐ', 'OUTAGE ACTIVE')
                : '0 ms'
          }
          sub={`${snapshot.resolvedIncidents} ${t(lang, 'sự cố khôi phục', 'resolved')} · ${snapshot.totalRequests.toLocaleString('en-US')} reqs`}
          tone={snapshot.outageActive ? 'rose' : 'emerald'}
        />
      </div>

      {/* Dual Interactive Controls: Chaos 4-Vector Faults + SLO Policy & SplitMix32 Seed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel
          title={t(lang, '1. Bộ Tiêm Lỗi Chaos 4 Chiều (ChaosFaultConfig)', '1. 4-Vector Chaos Fault Injector (ChaosFaultConfig)')}
          className="lg:col-span-7"
          right={
            <span className="font-mono-num text-[11px] text-accent-cyan">
              {snapshot.failedRequests.toLocaleString('en-US')} drops · {snapshot.latencyBreaches.toLocaleString('en-US')} slow
            </span>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-[var(--text-secondary)]">Base Latency</span>
                <span className="font-bold text-[var(--text-primary)]">
                  {formatLatencyUsReadable(labState.fault.baseLatencyUs)}
                </span>
              </div>
              <input
                type="range"
                min={500}
                max={120_000}
                step={500}
                value={labState.fault.baseLatencyUs}
                onChange={(e) => updateFault({ baseLatencyUs: Number(e.target.value) })}
                aria-label="Base Latency Microseconds"
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-[var(--text-secondary)]">Symmetric Jitter</span>
                <span className="font-bold text-[var(--text-primary)]">
                  +/- {formatLatencyUsReadable(labState.fault.jitterUs)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={60_000}
                step={500}
                value={labState.fault.jitterUs}
                onChange={(e) => updateFault({ jitterUs: Number(e.target.value) })}
                aria-label="Latency Jitter Microseconds"
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-[var(--text-secondary)]">Packet Loss Rate</span>
                <span className="font-bold text-accent-amber">
                  {(labState.fault.packetLossRate * 100).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.25}
                step={0.002}
                value={labState.fault.packetLossRate}
                onChange={(e) => updateFault({ packetLossRate: Number(e.target.value) })}
                aria-label="Packet Loss Rate"
                className="w-full accent-amber-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-[var(--text-secondary)]">
                  Retry Timeout (Max {labState.fault.maxRetries}x)
                </span>
                <span className="font-bold text-[var(--text-primary)]">
                  {formatLatencyUsReadable(labState.fault.retryTimeoutUs)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={10_000}
                  max={300_000}
                  step={5_000}
                  value={labState.fault.retryTimeoutUs}
                  onChange={(e) => updateFault({ retryTimeoutUs: Number(e.target.value) })}
                  aria-label="Retry Timeout Microseconds"
                  className="flex-1 accent-cyan-500 cursor-pointer"
                />
                <select
                  value={labState.fault.maxRetries}
                  onChange={(e) => updateFault({ maxRetries: Number(e.target.value) })}
                  aria-label="Max Retries"
                  className="input-pro rounded px-1.5 py-1 font-mono-num text-[11px]"
                >
                  {[0, 1, 2, 3, 4, 5].map((r) => (
                    <option key={r} value={r}>
                      {r}x
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <label className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-[var(--text-secondary)]">CPU Thermal Throttle</span>
                <span className="font-bold text-accent-amber">
                  {Math.round(labState.fault.thermalThrottlePct * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.05}
                value={labState.fault.thermalThrottlePct}
                onChange={(e) => updateFault({ thermalThrottlePct: Number(e.target.value) })}
                aria-label="Thermal Throttle Percent"
                className="w-full accent-amber-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-[var(--text-secondary)]">Noisy Neighbor (M/M/1)</span>
                <span className="font-bold text-accent-amber">
                  {Math.round(labState.fault.noisyNeighborIntensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.02}
                value={labState.fault.noisyNeighborIntensity}
                onChange={(e) => updateFault({ noisyNeighborIntensity: Number(e.target.value) })}
                aria-label="Noisy Neighbor Intensity"
                className="w-full accent-amber-500 cursor-pointer"
              />
            </label>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 p-2.5">
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={labState.fault.networkPartitionActive}
                  onChange={(e) =>
                    updateFault({
                      networkPartitionActive: e.target.checked,
                      partitionBlastPct:
                        e.target.checked && labState.fault.partitionBlastPct === 0
                          ? 0.25
                          : labState.fault.partitionBlastPct,
                    })
                  }
                  className="accent-rose-500 w-4 h-4 cursor-pointer"
                />
                <span>
                  {t(lang, 'Kích Hoạt Phân Vùng Mạng (Split-Brain)', 'Active Network Partition (Split-Brain)')}
                </span>
              </label>

              <div className="flex items-center gap-2 font-mono-num">
                <span className="text-[11px] text-[var(--text-muted)]">Blast Radius:</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={!labState.fault.networkPartitionActive}
                  value={labState.fault.partitionBlastPct}
                  onChange={(e) => updateFault({ partitionBlastPct: Number(e.target.value) })}
                  aria-label="Partition Blast Radius"
                  className="w-28 accent-rose-500 cursor-pointer disabled:opacity-40"
                />
                <span className="w-10 text-right font-bold text-accent-rose">
                  {Math.round(labState.fault.partitionBlastPct * 100)}%
                </span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel
          title={t(lang, '2. Chính Sách SLO & Hạt Giống SplitMix32', '2. SLO Policy & Deterministic SplitMix32 Seed')}
          className="lg:col-span-5"
          right={
            <span className="font-mono-num text-[11px] text-accent-amber">
              PRNG {prngFingerprint}
            </span>
          }
        >
          <div className="space-y-3.5 text-xs">
            <div>
              <div className="flex justify-between font-mono-num mb-1.5">
                <span className="text-[var(--text-secondary)]">SLO Availability Target</span>
                <span className="font-bold text-accent-emerald">
                  {(labState.slo.sloTarget * 100).toFixed(3)}% (Budget {(snapshot.errorBudget * 100).toFixed(3)}%)
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[0.99, 0.995, 0.999, 0.9995, 0.9999].map((target) => {
                  const active = Math.abs(labState.slo.sloTarget - target) < 1e-6;
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => updateSlo({ sloTarget: target })}
                      className={`py-1.5 rounded-md font-mono-num text-[11px] font-bold border cursor-pointer ${
                        active
                          ? 'border-emerald-500/50 bg-[var(--accent-emerald-soft)] text-accent-emerald'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {(target * 100).toFixed(target >= 0.9995 ? 2 : 1)}%
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-[var(--text-secondary)]">SLO Latency Budget Threshold</span>
                <span className="font-bold text-accent-cyan">
                  {formatLatencyUsReadable(labState.slo.latencyBudgetUs)}
                </span>
              </div>
              <input
                type="range"
                min={2_000}
                max={250_000}
                step={2_000}
                value={labState.slo.latencyBudgetUs}
                onChange={(e) => updateSlo({ latencyBudgetUs: Number(e.target.value) })}
                aria-label="SLO Latency Budget Microseconds"
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="block font-mono-num text-[11px] text-[var(--text-secondary)]">
                  SLO Window (Hours)
                </span>
                <select
                  value={labState.slo.windowHours}
                  onChange={(e) => updateSlo({ windowHours: Number(e.target.value) })}
                  aria-label="SLO Window Hours"
                  className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                >
                  <option value={24}>24h (1 Day)</option>
                  <option value={168}>168h (7 Days)</option>
                  <option value={720}>720h (30 Days)</option>
                  <option value={2160}>2160h (90 Days)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block font-mono-num text-[11px] text-[var(--text-secondary)]">
                  Recovery Step (MTTR)
                </span>
                <select
                  value={outageRecoveryStepMs}
                  onChange={(e) => setOutageRecoveryStepMs(Number(e.target.value))}
                  aria-label="Recovery Step Duration"
                  className="input-pro w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                >
                  <option value={15_000}>+15s Fast Failover</option>
                  <option value={45_000}>+45s Raft Re-Election</option>
                  <option value={180_000}>+180s Pod Rollback</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <label className="space-y-1">
                <span className="block font-mono-num text-[11px] text-[var(--text-secondary)]">
                  Batch Requests ({labState.batchCount.toLocaleString('en-US')})
                </span>
                <input
                  type="range"
                  min={2_000}
                  max={100_000}
                  step={2_000}
                  value={labState.batchCount}
                  onChange={(e) => {
                    const nextBatch = Number(e.target.value);
                    startTransition(() => {
                      setSignedBundle(null);
                      setLabState((prev) => ({ ...prev, batchCount: nextBatch }));
                    });
                  }}
                  aria-label="Simulated Batch Count"
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </label>

              <div className="space-y-1">
                <span className="block font-mono-num text-[11px] text-[var(--text-secondary)]">
                  SplitMix32 Seed
                </span>
                <button
                  type="button"
                  data-testid="chaos-rotate-seed-btn"
                  onClick={() =>
                    startTransition(() => {
                      setSignedBundle(null);
                      setLabState((prev) => ({ ...prev, seed: (prev.seed + 0x9e3779b9) >>> 0 }));
                    })
                  }
                  className="inline-flex w-full items-center justify-between gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono-num text-xs font-semibold text-[var(--text-primary)] hover:border-amber-500 cursor-pointer"
                >
                  <span>0x{(labState.seed >>> 0).toString(16).toUpperCase().padStart(8, '0')}</span>
                  <IconRefresh className="w-3.5 h-3.5 text-accent-amber shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Output Workbench Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<LabOutputTab>
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: 'histogram',
              label: t(lang, 'Biểu Đồ HDR Latency & Burn-Rate', 'HDR Percentile Curve & Burn Ladder'),
            },
            {
              value: 'replay',
              label: t(lang, 'Chứng Chỉ ?replay= SHA-256', 'Signed ?replay= SHA-256 Proof'),
            },
            {
              value: 'prometheus',
              label: t(lang, 'Prometheus YAML & Post-Mortem', 'Prometheus Alert YAML & Report'),
            },
          ]}
        />
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          2,560 BigUint64 Buckets · &lt;= 0.78125% Quantization Error
        </span>
      </div>

      {/* Tab 1: Logarithmic SVG HDR Latency Percentile Visualization + Multi-Window Burn Ladder */}
      {activeTab === 'histogram' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Panel
            title={t(
              lang,
              'Phân Phối Độ Trễ Logarit Gil Tene HDR (MIN -> P99.9 -> MAX vs Ngưỡng SLO)',
              'Logarithmic Gil Tene HDR Latency Distribution (MIN -> P99.9 -> MAX vs SLO Budget)',
            )}
            className="lg:col-span-8"
          >
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[#090d16] p-3 overflow-x-auto">
              <svg
                viewBox="0 0 740 250"
                className="w-full min-w-[560px] h-auto block"
                role="img"
                aria-label="Logarithmic HDR Latency Percentile Histogram"
              >
                {/* Horizontal log guide lines */}
                {[0.25, 0.5, 0.75, 1].map((g) => {
                  const y = 205 - g * 165;
                  return (
                    <line
                      key={g}
                      x1="44"
                      y1={y}
                      x2="716"
                      y2={y}
                      stroke="#1e293b"
                      strokeWidth="1"
                    />
                  );
                })}

                {/* SLO Latency Budget Threshold Line */}
                {(() => {
                  const by = 205 - chartBars.budgetNorm * 165;
                  return (
                    <g>
                      <line
                        x1="44"
                        y1={by}
                        x2="716"
                        y2={by}
                        stroke="#f59e0b"
                        strokeWidth="1.6"
                        strokeDasharray="6 4"
                      />
                      <text
                        x="712"
                        y={Math.max(16, by - 6)}
                        textAnchor="end"
                        fill="#fbbf24"
                        fontFamily="JetBrains Mono, monospace"
                        fontSize="10"
                        fontWeight="700"
                      >
                        SLO BUDGET: {formatLatencyUsReadable(labState.slo.latencyBudgetUs)}
                      </text>
                    </g>
                  );
                })()}

                {/* Bars + Connecting Envelope Curve */}
                {(() => {
                  const pts = chartBars.bars.map((b, idx) => {
                    const cx = 88 + idx * 94;
                    const topY = 205 - b.norm * 165;
                    return { ...b, cx, topY };
                  });
                  const poly = pts.map((p) => `${p.cx},${p.topY}`).join(' ');
                  return (
                    <>
                      <polyline
                        points={poly}
                        fill="none"
                        stroke="#06b6d4"
                        strokeWidth="2.2"
                        strokeOpacity="0.85"
                      />
                      {pts.map((p) => {
                        const barH = Math.max(4, 205 - p.topY);
                        const fill = p.breached ? '#f43f5e' : '#10b981';
                        return (
                          <g key={p.key}>
                            <rect
                              x={p.cx - 24}
                              y={p.topY}
                              width="48"
                              height={barH}
                              rx="5"
                              fill={fill}
                              fillOpacity="0.26"
                              stroke={fill}
                              strokeWidth="1.4"
                            />
                            <circle cx={p.cx} cy={p.topY} r="3.8" fill={fill} />
                            <text
                              x={p.cx}
                              y={Math.max(14, p.topY - 8)}
                              textAnchor="middle"
                              fill={p.breached ? '#fda4af' : '#a7f3d0'}
                              fontFamily="JetBrains Mono, monospace"
                              fontSize="10"
                              fontWeight="700"
                            >
                              {formatLatencyUsReadable(p.us)}
                            </text>
                            <text
                              x={p.cx}
                              y="228"
                              textAnchor="middle"
                              fill="#e2e8f0"
                              fontFamily="JetBrains Mono, monospace"
                              fontSize="11"
                              fontWeight="700"
                            >
                              {p.label}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>
          </Panel>

          <Panel
            title={t(lang, 'Bậc Cảnh Báo Đa Cửa Sổ Google SRE', 'Google SRE Multi-Window Burn Ladder')}
            className="lg:col-span-4"
          >
            <div className="space-y-3 text-xs font-mono-num">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[var(--text-secondary)]">Error Budget Remaining</span>
                  <span className="font-bold text-[var(--text-primary)]">
                    {snapshot.errorBudgetRemainingPct.toFixed(2)}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden border border-[var(--border-hairline)]">
                  <div
                    className={`h-full transition-all ${
                      snapshot.errorBudgetRemainingPct <= 15
                        ? 'bg-rose-500'
                        : snapshot.errorBudgetRemainingPct <= 50
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, snapshot.errorBudgetRemainingPct))}%` }}
                  />
                </div>
              </div>

              {(
                [
                  ['CRITICAL_14.4X', '14.4x · 5m + 1h Window', 'Page (2% budget / 1h)'],
                  ['PAGE_6X', '6.0x · 30m + 6h Window', 'Page (5% budget / 6h)'],
                  ['TICKET_2X', '2.0x · 6h + 3d Window', 'Ticket (10% budget / 3d)'],
                  ['OK', '< 2.0x · Baseline', 'Healthy Release Velocity'],
                ] as const
              ).map(([tier, win, desc]) => {
                const active = snapshot.alertSeverity === tier;
                return (
                  <div
                    key={tier}
                    className={`rounded-lg border px-3 py-2 ${
                      active
                        ? 'border-cyan-500/55 bg-[var(--accent-cyan-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/45 text-[var(--text-muted)]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{tier}</span>
                      <span>{win}</span>
                    </div>
                    <div className="text-[10.5px] mt-0.5">{desc}</div>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      )}

      {/* Tab 2: Signed ?replay= SHA-256 Proof Export & Verifier */}
      {activeTab === 'replay' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel
            title={t(
              lang,
              'Xuất Mã Tái Hiện Xác Định ?replay= (WebCrypto SHA-256)',
              'Export Deterministic ?replay= Proof Bundle (WebCrypto SHA-256)',
            )}
            right={
              <span className="font-mono-num text-[11px] text-accent-cyan">
                {CHAOS_REPLAY_APP_ID}
              </span>
            }
          >
            <div className="space-y-3 text-xs">
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {t(
                  lang,
                  'Đóng gói hạt giống SplitMix32, cấu hình Chaos 4 chiều, chính sách SLO và chuỗi sự cố thành chuỗi JSON chính tắc micro-integer kèm chữ ký SHA-256 chống giả mạo.',
                  'Serializes SplitMix32 seed, 4-vector Chaos parameters, SLO policy, and incident events into micro-integer canonical JSON sealed with a constant-time WebCrypto SHA-256 digest.',
                )}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSignReplayBundle()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
                >
                  <IconShield className="w-3.5 h-3.5" />
                  <span>{t(lang, 'Tạo & Ký Token ?replay=', 'Generate & Sign ?replay= Token')}</span>
                </button>
                {signedBundle && (
                  <>
                    <CopyButton
                      text={signedBundle.token}
                      label={t(lang, 'Chép Token', 'Copy Token')}
                      copiedLabel={t(lang, 'Đã chép', 'Copied')}
                    />
                    <CopyButton
                      text={shareableReplayUrl}
                      label={t(lang, 'Chép URL Đầy Đủ', 'Copy ?replay= URL')}
                      copiedLabel={t(lang, 'Đã chép URL', 'URL Copied')}
                    />
                  </>
                )}
              </div>

              {signedBundle ? (
                <div className="space-y-2 font-mono-num text-[11px]">
                  <div className="rounded-lg border border-emerald-600/35 bg-[var(--accent-emerald-soft)] p-2.5 text-accent-emerald">
                    <div className="font-bold flex items-center gap-1.5">
                      <IconLink className="w-3.5 h-3.5 shrink-0" />
                      <span>SHA-256: {signedBundle.digestHex}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)] mb-1">CANONICAL WIRE PAYLOAD:</div>
                    <pre className="overflow-x-auto whitespace-pre rounded-lg border border-[var(--border-hairline)] bg-[#0b101b] p-2.5 text-cyan-300">
                      {signedBundle.canonicalJson}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/55 p-3 font-mono-num text-[11px] text-[var(--text-muted)]">
                  {t(
                    lang,
                    'Nhấn "Tạo & Ký Token ?replay=" để sinh mã Base64URL xác định và cập nhật URL chia sẻ.',
                    'Click "Generate & Sign ?replay= Token" to compute the canonical Base64URL bundle and update the route.',
                  )}
                </div>
              )}
            </div>
          </Panel>

          <Panel
            title={t(
              lang,
              'Kiểm Chứng & Nạp Lại Token ?replay= (Chặn Giả Mạo / __proto__)',
              'Verify & Hydrate ?replay= Token (Tamper & __proto__ Guard)',
            )}
          >
            <div className="space-y-3 text-xs">
              <textarea
                rows={4}
                value={verifyInput}
                onChange={(e) => setVerifyInput(e.target.value)}
                spellCheck={false}
                placeholder={t(
                  lang,
                  'Dán mã token Base64URL hoặc đường dẫn có ?replay=... vào đây để kiểm chứng SHA-256...',
                  'Paste a Base64URL replay token or full ?replay=... URL here to verify SHA-256 & hydrate...',
                )}
                data-testid="chaos-verify-replay-input"
                className="input-pro w-full rounded-lg p-2.5 font-mono-num text-[11px] leading-relaxed"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="chaos-verify-replay-btn"
                  onClick={() => void handleVerifyToken()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-[var(--accent-cyan-soft)] px-3 py-1.5 text-xs font-semibold text-accent-cyan cursor-pointer"
                >
                  <IconCheck className="w-3.5 h-3.5" />
                  <span>{t(lang, 'Kiểm Chứng & Nạp Kịch Bản', 'Verify & Hydrate State')}</span>
                </button>
                {verifyInput.trim().length > 12 && (
                  <button
                    type="button"
                    data-testid="chaos-simulate-tamper-btn"
                    onClick={() => void handleVerifyToken(mutateTamperedToken(verifyInput.trim()))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-[var(--accent-rose-soft)] px-3 py-1.5 text-xs font-semibold text-accent-rose cursor-pointer"
                  >
                    <IconAlert className="w-3.5 h-3.5" />
                    <span>{t(lang, 'Thử Sửa 1 Byte (Test Tamper)', 'Flip 1 Byte (Tamper Test)')}</span>
                  </button>
                )}
              </div>

              {verifyStatus.kind === 'verified' && (
                <div
                  data-testid="chaos-verify-status-ok"
                  className="rounded-lg border border-emerald-600/40 bg-[var(--accent-emerald-soft)] p-3 font-mono-num text-[11px] text-accent-emerald space-y-1"
                >
                  <div className="font-bold">VERIFIED · SHA-256 &amp; CANONICAL WIRE ENVELOPE OK</div>
                  <div>PRNG Check: {verifyStatus.prngCheck} · Digest: {verifyStatus.digestHex?.slice(0, 24)}...</div>
                </div>
              )}

              {verifyStatus.kind === 'rejected' && (
                <div
                  data-testid="chaos-verify-status-err"
                  className="rounded-lg border border-rose-500/45 bg-[var(--accent-rose-soft)] p-3 font-mono-num text-[11px] text-accent-rose space-y-1"
                >
                  <div className="font-bold">REJECTED · {verifyStatus.reason}</div>
                  <div>
                    {t(
                      lang,
                      'Token không hợp lệ, sai chữ ký SHA-256 hoặc chứa khóa độc hại (__proto__). Trạng thái mô phỏng được giữ nguyên an toàn.',
                      'Invalid signature, non-canonical wire format, or blocked prototype-pollution payload. Lab state remained untouched.',
                    )}
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </div>
      )}

      {/* Tab 3: Prometheus Multi-Window Alert Rules YAML & Post-Mortem Markdown */}
      {activeTab === 'prometheus' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel
            title={t(lang, 'Cấu Hình Prometheus Multi-Window Burn-Rate (.YAML)', 'Prometheus Multi-Window Burn-Rate Rules (.YAML)')}
            right={
              <CopyButton
                text={prometheusYaml}
                label={t(lang, 'Chép YAML', 'Copy YAML')}
                copiedLabel={t(lang, 'Đã chép', 'Copied')}
              />
            }
          >
            <pre className="overflow-x-auto whitespace-pre rounded-lg border border-[var(--border-hairline)] bg-[#0b101b] p-3 font-mono-num text-[11px] leading-relaxed text-amber-300">
              {prometheusYaml}
            </pre>
          </Panel>

          <Panel
            title={t(lang, 'Báo Cáo Hậu Kiểm SRE Post-Mortem (.MD)', 'SRE Chaos Post-Mortem Report (.MD)')}
            right={
              <CopyButton
                text={postmortemMd}
                label={t(lang, 'Chép MD', 'Copy MD')}
                copiedLabel={t(lang, 'Đã chép', 'Copied')}
              />
            }
          >
            <pre className="max-h-[300px] overflow-auto whitespace-pre rounded-lg border border-[var(--border-hairline)] bg-[#0b101b] p-3 font-mono-num text-[11px] leading-relaxed text-slate-200">
              {postmortemMd}
            </pre>
          </Panel>
        </div>
      )}
    </div>
  );
}

export default ChaosSloLabTool;
