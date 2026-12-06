import {
  ChaosSloStressEngine,
  DEFAULT_CHAOS_CONFIG,
  DEFAULT_SLO_POLICY,
  HDR_MAX_LATENCY_US,
  type BurnAlertSeverity,
  type ChaosFaultConfig,
  type SloBurnAndMttrSnapshot,
  type SloPolicy,
} from './chaosSloStressEngine';
import {
  computePrngFingerprint,
  decodeAndVerifyReplayToken,
  encodeReplayToken,
  type CanonicalReplayPayload,
  type ReplayBundleInput,
  type ReplayEvent,
} from './deterministicReplayCodec';

export const CHAOS_REPLAY_APP_ID = 'tvt-tools-chaos-slo';

export interface ChaosLabState {
  readonly seed: number;
  readonly batchCount: number;
  readonly fault: ChaosFaultConfig;
  readonly slo: SloPolicy;
  readonly events: readonly ReplayEvent[];
}

export interface ChaosSloPreset {
  readonly id: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly state: ChaosLabState;
}

export const CHAOS_SLO_PRESETS: readonly ChaosSloPreset[] = [
  {
    id: 'healthy-baseline',
    labelVi: 'Chuẩn Ổn Định 99.9%',
    labelEn: 'Healthy Baseline 99.9%',
    summaryVi: 'Cụm microservice ổn định p99 ~ 11ms dưới ngưỡng 50ms, burn-rate < 1x (OK).',
    summaryEn: 'Nominal steady-state cluster with sub-12ms p99 under 50ms budget and OK burn-rate.',
    state: {
      seed: 0x20261206,
      batchCount: 25_000,
      fault: {
        ...DEFAULT_CHAOS_CONFIG,
        baseLatencyUs: 8_000,
        jitterUs: 2_500,
        packetLossRate: 0,
        maxRetries: 2,
        retryTimeoutUs: 80_000,
        networkPartitionActive: false,
        partitionBlastPct: 0,
        thermalThrottlePct: 0,
        noisyNeighborIntensity: 0.08,
      },
      slo: {
        ...DEFAULT_SLO_POLICY,
        sloTarget: 0.999,
        latencyBudgetUs: 50_000,
        windowHours: 720,
      },
      events: [],
    },
  },
  {
    id: 'redis-noisy-neighbor',
    labelVi: 'Nghẽn Hàng Đợi Redis/DB',
    labelEn: 'Redis/DB Noisy Neighbor',
    summaryVi: 'Tranh chấp CPU/IOPS (noisy neighbor 74% + nghẽn nhiệt 35%) đẩy đuôi p99/p99.9 vượt SLO.',
    summaryEn: '74% M/M/1 noisy-neighbor contention + 35% thermal throttle driving p99/p99.9 tail burn.',
    state: {
      seed: 0x51a07999,
      batchCount: 25_000,
      fault: {
        baseLatencyUs: 13_500,
        jitterUs: 4_200,
        packetLossRate: 0.002,
        maxRetries: 2,
        retryTimeoutUs: 65_000,
        networkPartitionActive: false,
        partitionBlastPct: 0,
        thermalThrottlePct: 0.35,
        noisyNeighborIntensity: 0.74,
      },
      slo: {
        sloTarget: 0.999,
        latencyBudgetUs: 50_000,
        windowHours: 720,
      },
      events: [],
    },
  },
  {
    id: 'cross-az-packet-loss',
    labelVi: 'Mất Gói Liên Vùng 4%',
    labelEn: 'Cross-AZ Packet Loss 4%',
    summaryVi: 'Mất gói TCP 4% kích hoạt backoff retry mũ (75ms -> 150ms) làm nổ ngân sách lỗi 14.4x.',
    summaryEn: '4% cross-AZ packet loss triggering exponential retry timeouts and 14.4x page-worthy burn.',
    state: {
      seed: 0x99f00d42,
      batchCount: 25_000,
      fault: {
        baseLatencyUs: 10_500,
        jitterUs: 3_000,
        packetLossRate: 0.04,
        maxRetries: 2,
        retryTimeoutUs: 75_000,
        networkPartitionActive: false,
        partitionBlastPct: 0,
        thermalThrottlePct: 0.1,
        noisyNeighborIntensity: 0.22,
      },
      slo: {
        sloTarget: 0.999,
        latencyBudgetUs: 55_000,
        windowHours: 720,
      },
      events: [],
    },
  },
  {
    id: 'split-brain-partition-recovery',
    labelVi: 'Split-Brain & Hồi Phục MTTR',
    labelEn: 'Split-Brain Outage + Recovery',
    summaryVi: 'Phân vùng mạng 35% blast radius kèm kịch bản khôi phục sau 48.4s ghi nhận MTTR chính xác.',
    summaryEn: '35% split-brain network partition followed by deterministic 48.4s recovery and exact MTTR.',
    state: {
      seed: 0xc0ffee88,
      batchCount: 20_000,
      fault: {
        baseLatencyUs: 11_000,
        jitterUs: 3_200,
        packetLossRate: 0.015,
        maxRetries: 2,
        retryTimeoutUs: 90_000,
        networkPartitionActive: true,
        partitionBlastPct: 0.35,
        thermalThrottlePct: 0.2,
        noisyNeighborIntensity: 0.32,
      },
      slo: {
        sloTarget: 0.999,
        latencyBudgetUs: 50_000,
        windowHours: 720,
      },
      events: [{ frame: 584, action: 'outage.recover', value: 49_400 }],
    },
  },
];

function clampNum(v: unknown, fallback: number, lo: number, hi: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return v < lo ? lo : v > hi ? hi : v;
}

/** Deterministic execution of primary batch + ordered ReplayEvent timeline. */
export function executeChaosLabPlan(state: ChaosLabState): {
  snapshot: SloBurnAndMttrSnapshot;
  prngFingerprint: string;
  lastSimTsMs: number;
} {
  const safeSeed = (Number.isFinite(state.seed) ? Math.trunc(state.seed) : 0x20261206) >>> 0;
  const safeBatch = Math.round(clampNum(state.batchCount, 25_000, 100, 250_000));
  const engine = new ChaosSloStressEngine(safeSeed, state.slo, state.fault);

  let currentTsMs = 1_000;
  engine.simulateBatch(safeBatch, currentTsMs);

  for (const ev of state.events) {
    if (ev.action === 'outage.start') {
      const ts = Math.max(currentTsMs, Math.round(clampNum(ev.value, currentTsMs + 1_000, 0, 1_000_000_000)));
      engine.markOutageStart(ts);
      currentTsMs = ts;
    } else if (ev.action === 'outage.recover') {
      const ts = Math.max(currentTsMs, Math.round(clampNum(ev.value, currentTsMs + 45_000, 0, 1_000_000_000)));
      engine.markOutageRecovered(ts);
      currentTsMs = ts;
    } else if (ev.action === 'batch.run') {
      const extraCount = Math.round(clampNum(ev.value, safeBatch, 1, 250_000));
      const frameTs = ev.frame * 100;
      const ts = Math.max(currentTsMs + 1_000, frameTs);
      engine.simulateBatch(extraCount, ts);
      currentTsMs = ts;
    }
  }

  return {
    snapshot: engine.getSnapshot(),
    prngFingerprint: computePrngFingerprint(safeSeed, 16),
    lastSimTsMs: currentTsMs,
  };
}

export function buildChaosReplayBundleInput(state: ChaosLabState): ReplayBundleInput {
  const safeSeed = (Number.isFinite(state.seed) ? Math.trunc(state.seed) : 0x20261206) >>> 0;
  const stepCount = Math.round(clampNum(state.batchCount, 25_000, 100, 250_000));
  const f = state.fault;
  const s = state.slo;

  return {
    appId: CHAOS_REPLAY_APP_ID,
    seed: safeSeed,
    stepCount,
    params: {
      baseLatencyUs: Math.round(clampNum(f.baseLatencyUs, 8_000, 100, 10_000_000)),
      jitterUs: Math.round(clampNum(f.jitterUs, 2_500, 0, 5_000_000)),
      packetLossRate: Number(clampNum(f.packetLossRate, 0, 0, 1).toFixed(6)),
      maxRetries: Math.round(clampNum(f.maxRetries, 2, 0, 5)),
      retryTimeoutUs: Math.round(clampNum(f.retryTimeoutUs, 80_000, 5_000, 5_000_000)),
      networkPartitionActive: Boolean(f.networkPartitionActive),
      partitionBlastPct: Number(clampNum(f.partitionBlastPct, 0, 0, 1).toFixed(6)),
      thermalThrottlePct: Number(clampNum(f.thermalThrottlePct, 0, 0, 0.95).toFixed(6)),
      noisyNeighborIntensity: Number(clampNum(f.noisyNeighborIntensity, 0, 0, 1).toFixed(6)),
      sloTarget: Number(clampNum(s.sloTarget, 0.999, 0.5, 0.999999).toFixed(6)),
      latencyBudgetUs: Math.round(clampNum(s.latencyBudgetUs, 50_000, 100, HDR_MAX_LATENCY_US)),
      windowHours: Math.round(clampNum(s.windowHours, 720, 1, 8760)),
    },
    events: state.events.slice(-64).map((ev, idx) => ({
      frame: Math.min(1_000_000, Math.max(0, Math.round(clampNum(ev.frame, idx + 1, 0, 1_000_000)))),
      action: ev.action,
      value: Math.round(clampNum(ev.value, 0, 0, 1_000_000_000)),
    })),
  };
}

export function hydrateChaosStateFromPayload(payload: CanonicalReplayPayload): ChaosLabState | null {
  if (payload.appId !== CHAOS_REPLAY_APP_ID) return null;
  const p = payload.params;
  const num = (k: string, fb: number, lo: number, hi: number): number =>
    clampNum(typeof p[k] === 'number' ? p[k] : fb, fb, lo, hi);

  const allowedActions = new Set(['outage.start', 'outage.recover', 'batch.run']);
  const events: ReplayEvent[] = payload.events
    .filter((e) => allowedActions.has(e.action))
    .slice(0, 64)
    .map((e) => ({
      frame: Math.min(1_000_000, Math.max(0, Math.trunc(e.frame))),
      action: e.action,
      value: clampNum(e.value, 0, 0, 1_000_000_000),
    }));

  return {
    seed: payload.seed >>> 0,
    batchCount: Math.round(clampNum(payload.stepCount, 25_000, 100, 250_000)),
    fault: {
      baseLatencyUs: Math.round(num('baseLatencyUs', DEFAULT_CHAOS_CONFIG.baseLatencyUs, 100, 10_000_000)),
      jitterUs: Math.round(num('jitterUs', DEFAULT_CHAOS_CONFIG.jitterUs, 0, 5_000_000)),
      packetLossRate: num('packetLossRate', DEFAULT_CHAOS_CONFIG.packetLossRate, 0, 1),
      maxRetries: Math.round(num('maxRetries', DEFAULT_CHAOS_CONFIG.maxRetries, 0, 5)),
      retryTimeoutUs: Math.round(num('retryTimeoutUs', DEFAULT_CHAOS_CONFIG.retryTimeoutUs, 5_000, 5_000_000)),
      networkPartitionActive:
        typeof p.networkPartitionActive === 'boolean'
          ? p.networkPartitionActive
          : DEFAULT_CHAOS_CONFIG.networkPartitionActive,
      partitionBlastPct: num('partitionBlastPct', DEFAULT_CHAOS_CONFIG.partitionBlastPct, 0, 1),
      thermalThrottlePct: num('thermalThrottlePct', DEFAULT_CHAOS_CONFIG.thermalThrottlePct, 0, 0.95),
      noisyNeighborIntensity: num('noisyNeighborIntensity', DEFAULT_CHAOS_CONFIG.noisyNeighborIntensity, 0, 1),
    },
    slo: {
      sloTarget: num('sloTarget', DEFAULT_SLO_POLICY.sloTarget, 0.5, 0.999999),
      latencyBudgetUs: Math.round(num('latencyBudgetUs', DEFAULT_SLO_POLICY.latencyBudgetUs, 100, HDR_MAX_LATENCY_US)),
      windowHours: Math.round(num('windowHours', DEFAULT_SLO_POLICY.windowHours, 1, 8760)),
    },
    events,
  };
}

export async function signChaosReplayState(state: ChaosLabState): Promise<{
  token: string;
  digestHex: string;
  canonicalJson: string;
}> {
  const res = await encodeReplayToken(buildChaosReplayBundleInput(state));
  return { token: res.token, digestHex: res.digestHex, canonicalJson: res.canonicalJson };
}

export async function verifyAndHydrateChaosReplayToken(rawInput: string): Promise<{
  valid: boolean;
  reason: string;
  digestHex: string | null;
  prngCheck: string | null;
  state: ChaosLabState | null;
}> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, reason: 'EMPTY_TOKEN', digestHex: null, prngCheck: null, state: null };
  }

  // Allow pasting either raw Base64URL token or full URL containing ?replay=<token>
  let extracted = trimmed;
  if (trimmed.includes('replay=')) {
    const match = /[?&]replay=([^&#\s]+)/.exec(trimmed);
    if (match?.[1]) {
      try {
        extracted = decodeURIComponent(match[1]);
      } catch {
        extracted = match[1];
      }
    }
  }

  const decoded = await decodeAndVerifyReplayToken(extracted);
  if (!decoded.valid || !decoded.payload) {
    return {
      valid: false,
      reason: decoded.reason,
      digestHex: null,
      prngCheck: null,
      state: null,
    };
  }

  const hydrated = hydrateChaosStateFromPayload(decoded.payload);
  if (!hydrated) {
    return {
      valid: false,
      reason: 'APP_ID_MISMATCH',
      digestHex: null,
      prngCheck: null,
      state: null,
    };
  }

  return {
    valid: true,
    reason: 'OK',
    digestHex: decoded.digestHex,
    prngCheck: decoded.payload.prngCheck,
    state: hydrated,
  };
}

export function formatLatencyUsReadable(us: number): string {
  if (!Number.isFinite(us) || us <= 0) return '0 us';
  if (us < 1_000) return `${Math.round(us)} us`;
  if (us < 1_000_000) return `${(us / 1_000).toFixed(2)} ms`;
  return `${(us / 1_000_000).toFixed(2)} s`;
}

export function getBurnSeverityMeta(severity: BurnAlertSeverity): {
  badgeTone: 'emerald' | 'cyan' | 'amber' | 'rose';
  shortLabel: string;
  sreActionEn: string;
  sreActionVi: string;
} {
  switch (severity) {
    case 'CRITICAL_14.4X':
      return {
        badgeTone: 'rose',
        shortLabel: 'CRITICAL 14.4X (PAGE 2m)',
        sreActionEn: 'Page primary on-call immediately (5m/1h window >= 14.4x; 2% budget burned per hour).',
        sreActionVi: 'Báo động PagerDuty khẩn cấp (cửa sổ 5m/1h >= 14.4x; đốt 2% ngân sách lỗi mỗi giờ).',
      };
    case 'PAGE_6X':
      return {
        badgeTone: 'amber',
        shortLabel: 'PAGE 6.0X (PAGE 15m)',
        sreActionEn: 'Page SRE on-call (30m/6h window >= 6.0x; 5% error budget burned in 6 hours).',
        sreActionVi: 'Gọi trực chiến SRE (cửa sổ 30m/6h >= 6.0x; đốt 5% ngân sách lỗi trong 6 giờ).',
      };
    case 'TICKET_2X':
      return {
        badgeTone: 'cyan',
        shortLabel: 'TICKET 2.0X (JIRA)',
        sreActionEn: 'Create next-business-day SRE remediation ticket (6h/3d window >= 2.0x).',
        sreActionVi: 'Tạo ticket xử lý trong giờ hành chính (cửa sổ 6h/3d >= 2.0x).',
      };
    default:
      return {
        badgeTone: 'emerald',
        shortLabel: 'OK (< 2.0X)',
        sreActionEn: 'Within error budget envelope. Release velocity unlocked.',
        sreActionVi: 'Trong ngưỡng ngân sách lỗi an toàn. Cho phép tiếp tục release.',
      };
  }
}

export function generatePrometheusBurnRulesYaml(slo: SloPolicy): string {
  const errBudget = Number((1 - slo.sloTarget).toFixed(6));
  const latSec = Number((slo.latencyBudgetUs / 1_000_000).toFixed(6));
  return [
    '# TVT Pro Tools v9.0 — Google SRE Multi-Window Burn-Rate Alerts (#38)',
    'groups:',
    '  - name: tvt-sre-chaos-slo-burn',
    '    rules:',
    '      - alert: SloBurnCritical14_4x',
    `        expr: (slo:bad_events:rate5m > (14.4 * ${errBudget})) and (slo:bad_events:rate1h > (14.4 * ${errBudget}))`,
    '        for: 2m',
    '        labels:',
    '          severity: page-critical',
    `          slo_target: "${(slo.sloTarget * 100).toFixed(3)}%"`,
    `          latency_budget_seconds: "${latSec}"`,
    '      - alert: SloBurnPage6x',
    `        expr: (slo:bad_events:rate30m > (6 * ${errBudget})) and (slo:bad_events:rate6h > (6 * ${errBudget}))`,
    '        for: 15m',
    '        labels:',
    '          severity: page-warning',
    '      - alert: SloBurnTicket2x',
    `        expr: (slo:bad_events:rate6h > (2 * ${errBudget})) and (slo:bad_events:rate3d > (2 * ${errBudget}))`,
    '        for: 1h',
    '        labels:',
    '          severity: ticket',
  ].join('\n');
}

export function exportChaosPostmortemMarkdown(
  state: ChaosLabState,
  snap: SloBurnAndMttrSnapshot,
  prngHex: string,
  replayToken?: string,
): string {
  const lat = snap.latency;
  return [
    '# TVT Pro Tools v9.0 — SRE Chaos & HDR-Histogram SLO Report (#38)',
    '',
    `- **App ID:** \`${CHAOS_REPLAY_APP_ID}\``,
    `- **SplitMix32 Seed / Fingerprint:** \`0x${(state.seed >>> 0).toString(16).toUpperCase().padStart(8, '0')}\` / \`${prngHex}\``,
    `- **SLO Target / Window:** \`${(snap.sloTarget * 100).toFixed(3)}%\` (\`${state.slo.windowHours}h\`, Latency Budget \`${formatLatencyUsReadable(state.slo.latencyBudgetUs)}\`)`,
    `- **SRE Burn-Rate Alert:** \`${snap.alertSeverity}\` (\`${snap.burnRate.toFixed(2)}x\`, Error Budget Remaining \`${snap.errorBudgetRemainingPct.toFixed(2)}%\`)`,
    `- **Requests Analyzed:** \`${snap.totalRequests.toString()}\` total · \`${snap.badRequests.toString()}\` bad (\`${snap.failedRequests.toString()}\` failed, \`${snap.latencyBreaches.toString()}\` > budget)`,
    `- **Incident MTTR:** \`${snap.mttrMs.toFixed(0)} ms\` across \`${snap.resolvedIncidents}\` resolved incident(s) (Total Downtime \`${snap.totalDowntimeMs} ms\`)`,
    '',
    '## Gil Tene Bitwise HDR Latency Percentiles',
    '',
    '| Metric | Microseconds (us) | Readable | vs Budget |',
    '| :--- | ---: | ---: | :--- |',
    `| MIN | ${lat.minUs} | ${formatLatencyUsReadable(lat.minUs)} | ${lat.minUs <= state.slo.latencyBudgetUs ? 'PASS' : 'BREACH'} |`,
    `| MEAN | ${Math.round(lat.meanUs)} | ${formatLatencyUsReadable(lat.meanUs)} | ${lat.meanUs <= state.slo.latencyBudgetUs ? 'PASS' : 'BREACH'} |`,
    `| P50 | ${lat.p50Us} | ${formatLatencyUsReadable(lat.p50Us)} | ${lat.p50Us <= state.slo.latencyBudgetUs ? 'PASS' : 'BREACH'} |`,
    `| P95 | ${lat.p95Us} | ${formatLatencyUsReadable(lat.p95Us)} | ${lat.p95Us <= state.slo.latencyBudgetUs ? 'PASS' : 'BREACH'} |`,
    `| P99 | ${lat.p99Us} | ${formatLatencyUsReadable(lat.p99Us)} | ${lat.p99Us <= state.slo.latencyBudgetUs ? 'PASS' : 'BREACH'} |`,
    `| P99.9 | ${lat.p999Us} | ${formatLatencyUsReadable(lat.p999Us)} | ${lat.p999Us <= state.slo.latencyBudgetUs ? 'PASS' : 'BREACH'} |`,
    `| MAX | ${lat.maxUs} | ${formatLatencyUsReadable(lat.maxUs)} | ${lat.maxUs <= state.slo.latencyBudgetUs ? 'PASS' : 'BREACH'} |`,
    ...(replayToken ? ['', '## Signed Deterministic Replay Token (`SHA-256`)', '', `\`?replay=${replayToken}\``] : []),
  ].join('\n');
}
