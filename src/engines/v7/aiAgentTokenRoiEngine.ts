export interface ApiTierPricing {
  id: 'flagship' | 'balanced' | 'mini' | 'custom';
  labelVi: string;
  labelEn: string;
  inputPer1MUsd: number;
  outputPer1MUsd: number;
  cacheReadDiscountPct: number;
  cacheWriteSurchargePct: number;
}

export interface VllmGpuClusterProfile {
  id: string;
  label: string;
  vramGib: number;
  hourlyUsd: number;
  sustainedTokensPerSec: number;
}

export const VLLM_GPU_CLUSTERS: readonly VllmGpuClusterProfile[] = [
  { id: 'l40s-2x', label: '2x NVIDIA L40S (96 GB VRAM · 32B FP8)', vramGib: 96, hourlyUsd: 2.3, sustainedTokensPerSec: 1650 },
  { id: 'h100-1x', label: '1x NVIDIA H100 SXM (80 GB VRAM · 70B INT4/FP8)', vramGib: 80, hourlyUsd: 2.95, sustainedTokensPerSec: 2200 },
  { id: 'h100-2x', label: '2x NVIDIA H100 SXM (160 GB VRAM · 70B FP8)', vramGib: 160, hourlyUsd: 5.8, sustainedTokensPerSec: 4400 },
  { id: 'h200-1x', label: '1x NVIDIA H200 SXM (141 GB VRAM · 70B FP8)', vramGib: 141, hourlyUsd: 3.85, sustainedTokensPerSec: 3400 },
  { id: 'b200-1x', label: '1x NVIDIA B200 (192 GB VRAM · MoE FP4/FP8)', vramGib: 192, hourlyUsd: 6.9, sustainedTokensPerSec: 6800 },
];

export interface AiAgentTokenRoiInput {
  monthlyRequests: number;
  systemPromptTokens: number;
  userPromptTokens: number;
  ragChunksCount: number;
  tokensPerRagChunk: number;
  outputTokensPerStep: number;
  toolObservationTokensPerStep: number;
  agentLoopSteps: number;
  promptCacheHitRatePct: number;
  // Frontier API tiers (editable custom)
  customApiInputPer1MUsd: number;
  customApiOutputPer1MUsd: number;
  customApiCacheDiscountPct: number;
  // Self-hosted vLLM GPU Cluster
  vllmClusterId: string;
  vllmHoursPerDay: number;
  vllmMonthlyOpsOverheadUsd: number;
  peakToAvgTrafficRatio: number;
}

export interface ApiTierCostReport {
  id: ApiTierPricing['id'];
  labelVi: string;
  labelEn: string;
  monthlyCostNoCacheUsd: number;
  monthlyCostWithCacheUsd: number;
  monthlyCacheSavingsUsd: number;
  cacheSavingsPct: number;
  costPer1kRunsUsd: number;
  annualCostWithCacheUsd: number;
  breakEvenMonthlyRequestsVsVllm: number | null;
}

export interface BreakEvenCurvePoint {
  monthlyRequests: number;
  flagshipUsd: number;
  balancedUsd: number;
  miniUsd: number;
  vllmUsd: number;
}

export interface AiAgentTokenRoiResult {
  tokensPerRunBaseInput: number;
  tokensPerRunRag: number;
  tokensPerRunTotalInput: number;
  tokensPerRunTotalOutput: number;
  tokensPerRunCacheableInput: number;
  monthlyTotalInputTokens: number;
  monthlyTotalOutputTokens: number;
  monthlyTotalTokensBillions: number;
  apiTiers: ApiTierCostReport[];
  vllmCluster: VllmGpuClusterProfile;
  vllmReplicasNeeded: number;
  vllmRequiredPeakTokensPerSec: number;
  vllmMonthlyGpuUsd: number;
  vllmMonthlyTotalUsd: number;
  vllmCostPer1kRunsUsd: number;
  vllmAnnualTotalUsd: number;
  cheapestOptionId: string;
  cheapestOptionLabelEn: string;
  cheapestOptionLabelVi: string;
  curve: BreakEvenCurvePoint[];
  executiveSummaryMd: string;
}

export interface AiAgentTokenPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  input: AiAgentTokenRoiInput;
}

export const AI_AGENT_TOKEN_PRESETS: readonly AiAgentTokenPreset[] = [
  {
    id: 'enterprise-rag-support',
    labelVi: 'Enterprise RAG Support (500k req/tháng · 3-Step)',
    labelEn: 'Enterprise RAG Support (500k req/mo · 3-Step)',
    input: {
      monthlyRequests: 500_000,
      systemPromptTokens: 1400,
      userPromptTokens: 280,
      ragChunksCount: 6,
      tokensPerRagChunk: 420,
      outputTokensPerStep: 360,
      toolObservationTokensPerStep: 320,
      agentLoopSteps: 3,
      promptCacheHitRatePct: 75,
      customApiInputPer1MUsd: 2.0,
      customApiOutputPer1MUsd: 8.0,
      customApiCacheDiscountPct: 80,
      vllmClusterId: 'h100-1x',
      vllmHoursPerDay: 24,
      vllmMonthlyOpsOverheadUsd: 850,
      peakToAvgTrafficRatio: 3.0,
    },
  },
  {
    id: 'autonomous-coding-agent',
    labelVi: 'Autonomous Coding Agent (8-Step Loop · High Cache)',
    labelEn: 'Autonomous Coding Agent (8-Step Loop · High Cache)',
    input: {
      monthlyRequests: 120_000,
      systemPromptTokens: 3200,
      userPromptTokens: 650,
      ragChunksCount: 10,
      tokensPerRagChunk: 500,
      outputTokensPerStep: 520,
      toolObservationTokensPerStep: 680,
      agentLoopSteps: 8,
      promptCacheHitRatePct: 85,
      customApiInputPer1MUsd: 3.0,
      customApiOutputPer1MUsd: 15.0,
      customApiCacheDiscountPct: 90,
      vllmClusterId: 'h200-1x',
      vllmHoursPerDay: 24,
      vllmMonthlyOpsOverheadUsd: 1200,
      peakToAvgTrafficRatio: 3.5,
    },
  },
  {
    id: 'high-volume-vllm-win',
    labelVi: 'High-Volume Extraction (3M req/tháng -> vLLM Thắng)',
    labelEn: 'High-Volume Extraction (3M req/mo -> vLLM Wins)',
    input: {
      monthlyRequests: 3_000_000,
      systemPromptTokens: 1100,
      userPromptTokens: 900,
      ragChunksCount: 4,
      tokensPerRagChunk: 450,
      outputTokensPerStep: 420,
      toolObservationTokensPerStep: 200,
      agentLoopSteps: 2,
      promptCacheHitRatePct: 60,
      customApiInputPer1MUsd: 1.5,
      customApiOutputPer1MUsd: 6.0,
      customApiCacheDiscountPct: 75,
      vllmClusterId: 'h100-2x',
      vllmHoursPerDay: 24,
      vllmMonthlyOpsOverheadUsd: 1400,
      peakToAvgTrafficRatio: 2.5,
    },
  },
  {
    id: 'flash-low-volume',
    labelVi: 'Startup MVP Copilot (60k req/tháng · Mini/Flash)',
    labelEn: 'Startup MVP Copilot (60k req/mo · Mini/Flash)',
    input: {
      monthlyRequests: 60_000,
      systemPromptTokens: 900,
      userPromptTokens: 200,
      ragChunksCount: 4,
      tokensPerRagChunk: 350,
      outputTokensPerStep: 300,
      toolObservationTokensPerStep: 250,
      agentLoopSteps: 2,
      promptCacheHitRatePct: 70,
      customApiInputPer1MUsd: 0.3,
      customApiOutputPer1MUsd: 1.2,
      customApiCacheDiscountPct: 75,
      vllmClusterId: 'l40s-2x',
      vllmHoursPerDay: 16,
      vllmMonthlyOpsOverheadUsd: 600,
      peakToAvgTrafficRatio: 2.5,
    },
  },
];

function computePerRunTokens(raw: AiAgentTokenRoiInput) {
  const steps = Math.max(1, Math.min(20, Math.round(raw.agentLoopSteps)));
  const sys = Math.max(0, raw.systemPromptTokens);
  const user = Math.max(0, raw.userPromptTokens);
  const rag = Math.max(0, raw.ragChunksCount) * Math.max(0, raw.tokensPerRagChunk);
  const outPerStep = Math.max(1, raw.outputTokensPerStep);
  const obsPerStep = Math.max(0, raw.toolObservationTokensPerStep);

  const step1Input = sys + user + rag;
  let totalInput = 0;
  let totalCacheableInput = 0;

  for (let s = 0; s < steps; s += 1) {
    const historySoFar = s * (outPerStep + obsPerStep);
    const stepInput = step1Input + historySoFar;
    totalInput += stepInput;

    // On step 1, system prompt + static RAG prefix are cache-eligible; on subsequent steps, all prior turns are cache-eligible prefix
    if (s === 0) {
      totalCacheableInput += sys + rag * 0.65;
    } else {
      totalCacheableInput += step1Input + (s - 1) * (outPerStep + obsPerStep) + outPerStep;
    }
  }

  return {
    tokensPerRunBaseInput: Math.round(step1Input),
    tokensPerRunRag: Math.round(rag),
    tokensPerRunTotalInput: Math.round(totalInput),
    tokensPerRunTotalOutput: Math.round(outPerStep * steps),
    tokensPerRunCacheableInput: Math.round(Math.min(totalInput, totalCacheableInput)),
  };
}

function computeApiCostForRequests(
  requests: number,
  tier: ApiTierPricing,
  tokensPerRunInput: number,
  tokensPerRunOutput: number,
  tokensPerRunCacheable: number,
  cacheHitRate: number,
): { noCacheUsd: number; withCacheUsd: number } {
  const inMillions = (requests * tokensPerRunInput) / 1_000_000;
  const outMillions = (requests * tokensPerRunOutput) / 1_000_000;
  const noCacheUsd = inMillions * tier.inputPer1MUsd + outMillions * tier.outputPer1MUsd;

  const cachedReadTokensPerRun = tokensPerRunCacheable * cacheHitRate;
  const cacheWriteTokensPerRun = tokensPerRunCacheable * (1 - cacheHitRate) * 0.25;
  const regularInputTokensPerRun = Math.max(0, tokensPerRunInput - cachedReadTokensPerRun - cacheWriteTokensPerRun);

  const cachedReadRate = tier.inputPer1MUsd * (1 - tier.cacheReadDiscountPct / 100);
  const cacheWriteRate = tier.inputPer1MUsd * (1 + tier.cacheWriteSurchargePct / 100);

  const cachedInputCost =
    ((requests * regularInputTokensPerRun) / 1_000_000) * tier.inputPer1MUsd +
    ((requests * cachedReadTokensPerRun) / 1_000_000) * cachedReadRate +
    ((requests * cacheWriteTokensPerRun) / 1_000_000) * cacheWriteRate;

  const withCacheUsd = cachedInputCost + outMillions * tier.outputPer1MUsd;
  return { noCacheUsd, withCacheUsd };
}

function computeVllmCostForRequests(
  requests: number,
  tokensPerRunTotal: number,
  cluster: VllmGpuClusterProfile,
  hoursPerDay: number,
  monthlyOpsOverheadUsd: number,
  peakRatio: number,
): { replicas: number; peakTps: number; gpuUsd: number; totalUsd: number } {
  const activeSecondsPerMonth = Math.max(1, hoursPerDay) * 30 * 3600;
  const avgTps = (requests * tokensPerRunTotal) / activeSecondsPerMonth;
  const peakTps = avgTps * Math.max(1, peakRatio);
  const replicas = Math.max(1, Math.ceil(peakTps / Math.max(100, cluster.sustainedTokensPerSec)));
  const gpuUsd = replicas * cluster.hourlyUsd * Math.max(1, hoursPerDay) * 30;
  const totalUsd = gpuUsd + Math.max(0, monthlyOpsOverheadUsd);
  return { replicas, peakTps: Math.round(peakTps), gpuUsd: Math.round(gpuUsd), totalUsd: Math.round(totalUsd) };
}

export function calculateAiAgentTokenRoi(raw: AiAgentTokenRoiInput): AiAgentTokenRoiResult {
  const requests = Math.max(1000, Math.round(raw.monthlyRequests));
  const cacheHitRate = Math.max(0, Math.min(0.95, raw.promptCacheHitRatePct / 100));
  const perRun = computePerRunTokens(raw);
  const totalPerRunTokens = perRun.tokensPerRunTotalInput + perRun.tokensPerRunTotalOutput;

  const tiers: ApiTierPricing[] = [
    {
      id: 'flagship',
      labelVi: 'Frontier Flagship ($3 / $15)',
      labelEn: 'Frontier Flagship ($3 / $15)',
      inputPer1MUsd: 3.0,
      outputPer1MUsd: 15.0,
      cacheReadDiscountPct: 90,
      cacheWriteSurchargePct: 25,
    },
    {
      id: 'balanced',
      labelVi: 'Balanced Reasoning ($1.25 / $10)',
      labelEn: 'Balanced Reasoning ($1.25 / $10)',
      inputPer1MUsd: 1.25,
      outputPer1MUsd: 10.0,
      cacheReadDiscountPct: 75,
      cacheWriteSurchargePct: 10,
    },
    {
      id: 'mini',
      labelVi: 'High-Speed Flash / Mini ($0.15 / $0.60)',
      labelEn: 'High-Speed Flash / Mini ($0.15 / $0.60)',
      inputPer1MUsd: 0.15,
      outputPer1MUsd: 0.6,
      cacheReadDiscountPct: 75,
      cacheWriteSurchargePct: 0,
    },
    {
      id: 'custom',
      labelVi: 'API Tùy Chỉnh (Custom Tier)',
      labelEn: 'Custom API Tier',
      inputPer1MUsd: Math.max(0.01, raw.customApiInputPer1MUsd),
      outputPer1MUsd: Math.max(0.01, raw.customApiOutputPer1MUsd),
      cacheReadDiscountPct: Math.max(0, Math.min(95, raw.customApiCacheDiscountPct)),
      cacheWriteSurchargePct: 10,
    },
  ];

  const vllmCluster = VLLM_GPU_CLUSTERS.find((c) => c.id === raw.vllmClusterId) ?? VLLM_GPU_CLUSTERS[1];
  const vllmAtCurrent = computeVllmCostForRequests(
    requests,
    totalPerRunTokens,
    vllmCluster,
    raw.vllmHoursPerDay,
    raw.vllmMonthlyOpsOverheadUsd,
    raw.peakToAvgTrafficRatio,
  );
  const singleReplicaFixedCost =
    vllmCluster.hourlyUsd * Math.max(1, raw.vllmHoursPerDay) * 30 + Math.max(0, raw.vllmMonthlyOpsOverheadUsd);

  const apiTiers: ApiTierCostReport[] = tiers.map((tier) => {
    const cost = computeApiCostForRequests(
      requests,
      tier,
      perRun.tokensPerRunTotalInput,
      perRun.tokensPerRunTotalOutput,
      perRun.tokensPerRunCacheableInput,
      cacheHitRate,
    );
    const savingsUsd = Math.max(0, cost.noCacheUsd - cost.withCacheUsd);
    const savingsPct = cost.noCacheUsd > 0 ? Number(((savingsUsd / cost.noCacheUsd) * 100).toFixed(1)) : 0;
    const costPerReq = cost.withCacheUsd / requests;
    const breakEvenReq = costPerReq > 0 ? Math.ceil(singleReplicaFixedCost / costPerReq) : null;

    return {
      id: tier.id,
      labelVi: tier.labelVi,
      labelEn: tier.labelEn,
      monthlyCostNoCacheUsd: Math.round(cost.noCacheUsd),
      monthlyCostWithCacheUsd: Math.round(cost.withCacheUsd),
      monthlyCacheSavingsUsd: Math.round(savingsUsd),
      cacheSavingsPct: savingsPct,
      costPer1kRunsUsd: Number(((cost.withCacheUsd / requests) * 1000).toFixed(2)),
      annualCostWithCacheUsd: Math.round(cost.withCacheUsd * 12),
      breakEvenMonthlyRequestsVsVllm: breakEvenReq,
    };
  });

  // Determine cheapest option across all API tiers + self-hosted vLLM
  const candidates = [
    ...apiTiers.map((a) => ({
      id: a.id,
      labelVi: a.labelVi,
      labelEn: a.labelEn,
      cost: a.monthlyCostWithCacheUsd,
    })),
    {
      id: 'vllm',
      labelVi: `Self-Hosted vLLM (${vllmAtCurrent.replicas}x ${vllmCluster.id.toUpperCase()})`,
      labelEn: `Self-Hosted vLLM (${vllmAtCurrent.replicas}x ${vllmCluster.id.toUpperCase()})`,
      cost: vllmAtCurrent.totalUsd,
    },
  ];
  const cheapest = candidates.sort((a, b) => a.cost - b.cost)[0];

  // Build 10-point Break-Even Curve from 10% to 300% of current volume
  const maxCurveReq = Math.max(requests * 2.5, (apiTiers[1].breakEvenMonthlyRequestsVsVllm ?? requests) * 1.4, 250_000);
  const curve: BreakEvenCurvePoint[] = [];
  for (let i = 1; i <= 10; i += 1) {
    const vol = Math.round((maxCurveReq * i) / 10);
    const flag = computeApiCostForRequests(
      vol,
      tiers[0],
      perRun.tokensPerRunTotalInput,
      perRun.tokensPerRunTotalOutput,
      perRun.tokensPerRunCacheableInput,
      cacheHitRate,
    ).withCacheUsd;
    const bal = computeApiCostForRequests(
      vol,
      tiers[1],
      perRun.tokensPerRunTotalInput,
      perRun.tokensPerRunTotalOutput,
      perRun.tokensPerRunCacheableInput,
      cacheHitRate,
    ).withCacheUsd;
    const mini = computeApiCostForRequests(
      vol,
      tiers[2],
      perRun.tokensPerRunTotalInput,
      perRun.tokensPerRunTotalOutput,
      perRun.tokensPerRunCacheableInput,
      cacheHitRate,
    ).withCacheUsd;
    const vllm = computeVllmCostForRequests(
      vol,
      totalPerRunTokens,
      vllmCluster,
      raw.vllmHoursPerDay,
      raw.vllmMonthlyOpsOverheadUsd,
      raw.peakToAvgTrafficRatio,
    ).totalUsd;

    curve.push({
      monthlyRequests: vol,
      flagshipUsd: Math.round(flag),
      balancedUsd: Math.round(bal),
      miniUsd: Math.round(mini),
      vllmUsd: vllm,
    });
  }

  const monthlyTotalInputTokens = requests * perRun.tokensPerRunTotalInput;
  const monthlyTotalOutputTokens = requests * perRun.tokensPerRunTotalOutput;
  const monthlyTotalTokensBillions = Number(((monthlyTotalInputTokens + monthlyTotalOutputTokens) / 1_000_000_000).toFixed(2));
  const vllmCostPer1kRunsUsd = Number(((vllmAtCurrent.totalUsd / requests) * 1000).toFixed(2));

  const executiveSummaryMd = [
    `# Enterprise AI Agent Token Economics & vLLM ROI Report`,
    `- Volume: ${requests.toLocaleString('en-US')} agent runs/month (${monthlyTotalTokensBillions}B total tokens/mo)`,
    `- Agent Loop: ${raw.agentLoopSteps} steps | RAG Context: ${perRun.tokensPerRunRag} tok/run | Prompt Cache Hit: ${raw.promptCacheHitRatePct}%`,
    `- Lowest-Cost Architecture: ${cheapest.labelEn} ($${cheapest.cost.toLocaleString('en-US')}/mo)`,
    `- Self-Hosted vLLM (${vllmAtCurrent.replicas}x ${vllmCluster.label}): $${vllmAtCurrent.totalUsd.toLocaleString('en-US')}/mo ($${vllmCostPer1kRunsUsd}/1k runs)`,
    ``,
    `| Tier | No Cache / mo | With Cache / mo | Cache Savings | vLLM Break-Even Vol |`,
    `|---|---:|---:|---:|---:|`,
    ...apiTiers.map(
      (t) =>
        `| ${t.labelEn} | $${t.monthlyCostNoCacheUsd.toLocaleString('en-US')} | $${t.monthlyCostWithCacheUsd.toLocaleString('en-US')} | -$${t.monthlyCacheSavingsUsd.toLocaleString('en-US')} (${t.cacheSavingsPct}%) | ${t.breakEvenMonthlyRequestsVsVllm?.toLocaleString('en-US') ?? 'N/A'} req/mo |`,
    ),
  ].join('\n');

  return {
    ...perRun,
    monthlyTotalInputTokens,
    monthlyTotalOutputTokens,
    monthlyTotalTokensBillions,
    apiTiers,
    vllmCluster,
    vllmReplicasNeeded: vllmAtCurrent.replicas,
    vllmRequiredPeakTokensPerSec: vllmAtCurrent.peakTps,
    vllmMonthlyGpuUsd: vllmAtCurrent.gpuUsd,
    vllmMonthlyTotalUsd: vllmAtCurrent.totalUsd,
    vllmCostPer1kRunsUsd,
    vllmAnnualTotalUsd: vllmAtCurrent.totalUsd * 12,
    cheapestOptionId: cheapest.id,
    cheapestOptionLabelEn: cheapest.labelEn,
    cheapestOptionLabelVi: cheapest.labelVi,
    curve,
    executiveSummaryMd,
  };
}
