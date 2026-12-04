export type GpuId = 'rtx-4090' | 'a100-80gb' | 'h100-80gb' | 'h200-141gb' | 'b200-192gb';
export type LlmModelId = 'qwen3-32b' | 'llama33-70b' | 'deepseek-r1-671b';
export type QuantPrecisionId = 'FP16' | 'FP8' | 'INT4' | 'NVFP4';
export type KvCacheDtype = 'fp16' | 'fp8';

export interface GpuSpec {
  id: GpuId;
  name: string;
  arch: string;
  vramGb: number;
  bandwidthGbs: number;
  fp16Tflops: number;
  fp8Tflops: number;
  nvfp4Tflops: number;
  supportsFp8: boolean;
  supportsNvfp4: boolean;
  defaultHourlyUsd: number;
  tdpWatts: number;
  interconnect: string;
}

export interface LlmModelSpec {
  id: LlmModelId;
  name: string;
  hfRepo: string;
  totalParamsB: number;
  activeParamsB: number;
  isMoe: boolean;
  numLayers: number;
  numQueryHeads: number;
  numKvHeads: number;
  headDim: number;
  kvArchitecture: 'GQA' | 'MLA';
  mlaLatentDim: number; // kv_lora_rank + qk_rope_head_dim for DeepSeek MLA
  maxContextTokens: number;
  hostedApiPricePer1MOutputUsd: number;
}

export interface QuantSpec {
  id: QuantPrecisionId;
  label: string;
  bytesPerParam: number;
  vllmQuantization: string | null;
  vllmDtype: string;
  noteEn: string;
  noteVi: string;
}

export interface GpuFinopsInput {
  modelId: LlmModelId;
  gpuId: GpuId;
  precision: QuantPrecisionId;
  kvCacheDtype: KvCacheDtype;
  contextLength: number;
  concurrentUsers: number;
  gpuCountOverride: number | null; // null = auto minimum TP power of 2
  gpuMemoryUtilization: number; // 0.70 .. 0.95
  hourlyRateOverrideUsd: number | null;
  hoursPerDay: number; // 1 .. 24
  trafficUtilizationPct: number; // 10 .. 100 (average production load vs peak capacity)
}

export interface GpuFinopsWarning {
  code: string;
  severity: 'WARN' | 'ERROR';
  messageEn: string;
  messageVi: string;
}

export interface GpuFinopsResult {
  gpu: GpuSpec;
  model: LlmModelSpec;
  quant: QuantSpec;
  recommendedGpuCount: number;
  gpuCount: number;
  totalClusterVramGb: number;
  usableClusterVramGb: number;
  weightsVramGb: number;
  kvCacheRawGb: number;
  pagedAttentionOverheadGb: number;
  kvCacheTotalGb: number;
  cudaOverheadGb: number;
  totalRequiredVramGb: number;
  vramUtilizationPct: number;
  freeHeadroomGb: number;
  fitStatus: 'FITS' | 'TIGHT' | 'OOM';
  perUserDecodeTokPerSec: number;
  aggregateDecodeTokPerSec: number;
  estimatedTtftMs: number;
  hourlyClusterUsd: number;
  monthlyClusterUsd: number;
  clusterPowerKw: number;
  monthlyOutputTokensM: number;
  costPer1MOutputTokensUsd: number;
  hostedApiPricePer1MUsd: number;
  breakEvenMonthlyOutputM: number;
  monthlySavingsVsApiUsd: number;
  vllmServeCommand: string;
  warnings: GpuFinopsWarning[];
}

export interface GpuComparisonRow {
  gpu: GpuSpec;
  minGpuCount: number;
  fitStatus: 'FITS' | 'TIGHT' | 'OOM';
  vramUtilizationPct: number;
  hourlyClusterUsd: number;
  monthlyClusterUsd: number;
  aggregateDecodeTokPerSec: number;
  perUserDecodeTokPerSec: number;
  costPer1MOutputTokensUsd: number;
  nativePrecisionMatch: boolean;
}

export interface GpuFinopsPreset {
  id: string;
  labelEn: string;
  labelVi: string;
  input: GpuFinopsInput;
}

export const GPU_SPECS: readonly GpuSpec[] = [
  {
    id: 'rtx-4090',
    name: 'RTX 4090 24GB',
    arch: 'Ada Lovelace',
    vramGb: 24,
    bandwidthGbs: 1008,
    fp16Tflops: 330,
    fp8Tflops: 660,
    nvfp4Tflops: 0,
    supportsFp8: true,
    supportsNvfp4: false,
    defaultHourlyUsd: 0.42,
    tdpWatts: 450,
    interconnect: 'PCIe Gen4 x16',
  },
  {
    id: 'a100-80gb',
    name: 'A100 80GB SXM',
    arch: 'Ampere',
    vramGb: 80,
    bandwidthGbs: 2039,
    fp16Tflops: 312,
    fp8Tflops: 0,
    nvfp4Tflops: 0,
    supportsFp8: false,
    supportsNvfp4: false,
    defaultHourlyUsd: 1.69,
    tdpWatts: 400,
    interconnect: 'NVLink 600 GB/s',
  },
  {
    id: 'h100-80gb',
    name: 'H100 80GB SXM',
    arch: 'Hopper',
    vramGb: 80,
    bandwidthGbs: 3350,
    fp16Tflops: 989,
    fp8Tflops: 1979,
    nvfp4Tflops: 0,
    supportsFp8: true,
    supportsNvfp4: false,
    defaultHourlyUsd: 2.79,
    tdpWatts: 700,
    interconnect: 'NVLink 900 GB/s',
  },
  {
    id: 'h200-141gb',
    name: 'H200 141GB SXM',
    arch: 'Hopper HBM3e',
    vramGb: 141,
    bandwidthGbs: 4800,
    fp16Tflops: 989,
    fp8Tflops: 1979,
    nvfp4Tflops: 0,
    supportsFp8: true,
    supportsNvfp4: false,
    defaultHourlyUsd: 3.69,
    tdpWatts: 700,
    interconnect: 'NVLink 900 GB/s',
  },
  {
    id: 'b200-192gb',
    name: 'B200 192GB SXM',
    arch: 'Blackwell',
    vramGb: 192,
    bandwidthGbs: 8000,
    fp16Tflops: 2250,
    fp8Tflops: 4500,
    nvfp4Tflops: 9000,
    supportsFp8: true,
    supportsNvfp4: true,
    defaultHourlyUsd: 5.95,
    tdpWatts: 1000,
    interconnect: 'NVLink 1800 GB/s',
  },
];

export const LLM_MODEL_SPECS: readonly LlmModelSpec[] = [
  {
    id: 'qwen3-32b',
    name: 'Qwen-3 32B',
    hfRepo: 'Qwen/Qwen3-32B',
    totalParamsB: 32.8,
    activeParamsB: 32.8,
    isMoe: false,
    numLayers: 64,
    numQueryHeads: 64,
    numKvHeads: 8,
    headDim: 128,
    kvArchitecture: 'GQA',
    mlaLatentDim: 0,
    maxContextTokens: 131072,
    hostedApiPricePer1MOutputUsd: 1.2,
  },
  {
    id: 'llama33-70b',
    name: 'Llama-3.3 70B',
    hfRepo: 'meta-llama/Llama-3.3-70B-Instruct',
    totalParamsB: 70.6,
    activeParamsB: 70.6,
    isMoe: false,
    numLayers: 80,
    numQueryHeads: 64,
    numKvHeads: 8,
    headDim: 128,
    kvArchitecture: 'GQA',
    mlaLatentDim: 0,
    maxContextTokens: 131072,
    hostedApiPricePer1MOutputUsd: 1.8,
  },
  {
    id: 'deepseek-r1-671b',
    name: 'DeepSeek-R1 671B MoE',
    hfRepo: 'deepseek-ai/DeepSeek-R1',
    totalParamsB: 671.0,
    activeParamsB: 37.0,
    isMoe: true,
    numLayers: 61,
    numQueryHeads: 128,
    numKvHeads: 128,
    headDim: 128,
    kvArchitecture: 'MLA',
    mlaLatentDim: 576, // 512 latent KV + 64 decoupled RoPE
    maxContextTokens: 131072,
    hostedApiPricePer1MOutputUsd: 2.19,
  },
];

export const QUANT_SPECS: readonly QuantSpec[] = [
  {
    id: 'FP16',
    label: 'FP16 / BF16',
    bytesPerParam: 2.0,
    vllmQuantization: null,
    vllmDtype: 'bfloat16',
    noteEn: 'Full 16-bit weights — reference quality, highest HBM footprint.',
    noteVi: 'Trọng số 16-bit chuẩn — chất lượng tối đa, tốn VRAM lớn nhất.',
  },
  {
    id: 'FP8',
    label: 'FP8 (E4M3)',
    bytesPerParam: 1.02,
    vllmQuantization: 'fp8',
    vllmDtype: 'auto',
    noteEn: 'Native Hopper/Blackwell/Ada FP8 Tensor Cores (~2x memory compression, <0.2% quality delta).',
    noteVi: 'Hỗ trợ phần cứng FP8 trên Hopper/Blackwell/Ada (giảm ~50% VRAM, gần như không hao hụt chất lượng).',
  },
  {
    id: 'INT4',
    label: 'INT4 (AWQ / Marlin)',
    bytesPerParam: 0.56,
    vllmQuantization: 'awq_marlin',
    vllmDtype: 'half',
    noteEn: '4-bit group-quantized weights (~3.6x VRAM savings with Marlin fused kernels).',
    noteVi: 'Lượng tử hóa 4-bit AWQ/Marlin (giảm ~3.6 lần VRAM, phù hợp tối ưu chi phí).',
  },
  {
    id: 'NVFP4',
    label: 'NVFP4 (Blackwell FP4)',
    bytesPerParam: 0.52,
    vllmQuantization: 'modelopt_fp4',
    vllmDtype: 'auto',
    noteEn: 'Blackwell B200 native microscaled FP4 Tensor Cores (up to 9 PFLOPS dense per GPU).',
    noteVi: 'Định dạng FP4 gốc của Blackwell B200 (tốc độ suy luận và nén VRAM đỉnh cao).',
  },
];

export function getGpuSpec(id: GpuId): GpuSpec {
  return GPU_SPECS.find((g) => g.id === id) ?? GPU_SPECS[2];
}

export function getModelSpec(id: LlmModelId): LlmModelSpec {
  return LLM_MODEL_SPECS.find((m) => m.id === id) ?? LLM_MODEL_SPECS[1];
}

export function getQuantSpec(id: QuantPrecisionId): QuantSpec {
  return QUANT_SPECS.find((q) => q.id === id) ?? QUANT_SPECS[1];
}

const VALID_TP_COUNTS = [1, 2, 4, 8, 16, 32] as const;

function tpBandwidthEfficiency(gpuCount: number): number {
  if (gpuCount <= 1) return 1.0;
  if (gpuCount === 2) return 0.94;
  if (gpuCount === 4) return 0.88;
  if (gpuCount === 8) return 0.82;
  if (gpuCount === 16) return 0.74;
  return 0.66;
}

export function computeKvBytesPerToken(model: LlmModelSpec, kvDtype: KvCacheDtype): number {
  const bytesPerElem = kvDtype === 'fp8' ? 1 : 2;
  if (model.kvArchitecture === 'MLA') {
    return model.numLayers * model.mlaLatentDim * bytesPerElem;
  }
  return 2 * model.numLayers * model.numKvHeads * model.headDim * bytesPerElem;
}

export function buildVllmServeCommand(
  model: LlmModelSpec,
  quant: QuantSpec,
  gpuCount: number,
  contextLength: number,
  concurrentUsers: number,
  kvCacheDtype: KvCacheDtype,
  gpuMemoryUtilization: number,
): string {
  const lines = [
    `vllm serve ${model.hfRepo} \\`,
    `  --tensor-parallel-size ${gpuCount} \\`,
    `  --dtype ${quant.vllmDtype} \\`,
  ];
  if (quant.vllmQuantization) {
    lines.push(`  --quantization ${quant.vllmQuantization} \\`);
  }
  lines.push(
    `  --kv-cache-dtype ${kvCacheDtype} \\`,
    `  --max-model-len ${contextLength} \\`,
    `  --max-num-seqs ${Math.max(1, Math.round(concurrentUsers))} \\`,
    `  --gpu-memory-utilization ${gpuMemoryUtilization.toFixed(2)} \\`,
    `  --enable-chunked-prefill \\`,
    `  --enable-prefix-caching`,
  );
  return lines.join('\n');
}

export function calculateGpuVramFinops(input: GpuFinopsInput): GpuFinopsResult {
  const gpu = getGpuSpec(input.gpuId);
  const model = getModelSpec(input.modelId);
  const quant = getQuantSpec(input.precision);

  const contextLength = Math.max(512, Math.min(model.maxContextTokens, Math.round(input.contextLength)));
  const concurrentUsers = Math.max(1, Math.min(512, Math.round(input.concurrentUsers)));
  const gpuMemUtil = Math.max(0.65, Math.min(0.96, input.gpuMemoryUtilization));
  const hoursPerDay = Math.max(1, Math.min(24, input.hoursPerDay));
  const trafficUtil = Math.max(5, Math.min(100, input.trafficUtilizationPct)) / 100;

  // 1. Model Weights VRAM (GiB)
  const weightsVramGb = (model.totalParamsB * 1e9 * quant.bytesPerParam) / 1024 ** 3;

  // 2. PagedAttention KV-Cache VRAM (GiB) — supports both GQA and DeepSeek MLA
  const kvBytesPerTok = computeKvBytesPerToken(model, input.kvCacheDtype);
  const kvCacheRawGb = (kvBytesPerTok * contextLength * concurrentUsers) / 1024 ** 3;
  // ~4% PagedAttention internal block fragmentation overhead (block_size=16)
  const pagedAttentionOverheadGb = kvCacheRawGb * 0.04;
  const kvCacheTotalGb = kvCacheRawGb + pagedAttentionOverheadGb;

  // 3. Determine Minimum Power-of-2 GPU Count
  const cudaBasePerGpu = 1.6 + contextLength * 0.000045;
  let recommendedGpuCount = 32;
  for (const count of VALID_TP_COUNTS) {
    const commOverhead = count > 1 ? 0.65 * count : 0;
    const totalReq = weightsVramGb + kvCacheTotalGb + cudaBasePerGpu * count + commOverhead;
    const usable = count * gpu.vramGb * gpuMemUtil;
    if (totalReq <= usable) {
      recommendedGpuCount = count;
      break;
    }
  }

  const gpuCount =
    input.gpuCountOverride !== null && input.gpuCountOverride >= 1
      ? Math.round(input.gpuCountOverride)
      : recommendedGpuCount;

  const commOverhead = gpuCount > 1 ? 0.65 * gpuCount : 0;
  const cudaOverheadGb = cudaBasePerGpu * gpuCount + commOverhead;
  const totalRequiredVramGb = weightsVramGb + kvCacheTotalGb + cudaOverheadGb;
  const totalClusterVramGb = gpuCount * gpu.vramGb;
  const usableClusterVramGb = totalClusterVramGb * gpuMemUtil;
  const vramUtilizationPct = (totalRequiredVramGb / totalClusterVramGb) * 100;
  const freeHeadroomGb = usableClusterVramGb - totalRequiredVramGb;

  const fitStatus: GpuFinopsResult['fitStatus'] =
    totalRequiredVramGb > usableClusterVramGb
      ? 'OOM'
      : vramUtilizationPct > 84
        ? 'TIGHT'
        : 'FITS';

  // 4. Memory-Bandwidth Roofline Decode Throughput (Active Params for MoE!)
  const activeWeightBytesGb = (model.activeParamsB * 1e9 * quant.bytesPerParam) / 1024 ** 3;
  const mbu = Math.min(0.82, 0.58 + Math.log2(concurrentUsers + 1) * 0.045);
  const effBandwidthGbs = gpu.bandwidthGbs * gpuCount * tpBandwidthEfficiency(gpuCount) * mbu;

  // Single decode step reads active weights once + full active KV cache for the batch
  const kvReadPerStepGb = Math.max(0.01, kvCacheRawGb * 0.5); // average sequence fill 50%
  const stepReadGb = activeWeightBytesGb + kvReadPerStepGb;
  // Penalize non-native precision emulation slightly
  const precisionPenalty =
    (input.precision === 'NVFP4' && !gpu.supportsNvfp4) ||
    (input.precision === 'FP8' && !gpu.supportsFp8)
      ? 0.72
      : 1.0;

  const rawBatchStepPerSec = (effBandwidthGbs / Math.max(0.5, stepReadGb)) * precisionPenalty;
  // Concurrency introduces compute saturation factor
  const computeTflops =
    input.precision === 'NVFP4' && gpu.nvfp4Tflops > 0
      ? gpu.nvfp4Tflops
      : input.precision === 'FP8' && gpu.fp8Tflops > 0
        ? gpu.fp8Tflops
        : gpu.fp16Tflops;
  const computeCapTokPerSec =
    ((computeTflops * 1e12 * gpuCount * 0.42) / (2 * model.activeParamsB * 1e9)) * precisionPenalty;

  const aggregateDecodeTokPerSec = Math.min(
    computeCapTokPerSec,
    rawBatchStepPerSec * concurrentUsers,
  );
  const perUserDecodeTokPerSec = aggregateDecodeTokPerSec / concurrentUsers;

  // Prefill TTFT estimate for a typical prompt chunk (25% of max context, capped at 4096 tokens)
  const samplePromptTokens = Math.min(4096, Math.max(512, Math.round(contextLength * 0.25)));
  const prefillFlops = 2 * model.activeParamsB * 1e9 * samplePromptTokens;
  const effectivePrefillFlopsPerSec = computeTflops * 1e12 * gpuCount * 0.48 * tpBandwidthEfficiency(gpuCount);
  const estimatedTtftMs = Math.max(18, (prefillFlops / Math.max(1e12, effectivePrefillFlopsPerSec)) * 1000);

  // 5. FinOps Cluster Economics
  const hourlyPerGpu =
    input.hourlyRateOverrideUsd !== null && input.hourlyRateOverrideUsd > 0
      ? input.hourlyRateOverrideUsd
      : gpu.defaultHourlyUsd;
  const hourlyClusterUsd = gpuCount * hourlyPerGpu;
  const monthlyHours = hoursPerDay * 30;
  const monthlyClusterUsd = hourlyClusterUsd * monthlyHours;
  const clusterPowerKw = (gpuCount * gpu.tdpWatts) / 1000;

  // Monthly output tokens generated at average traffic utilization
  const monthlyOutputTokensM =
    (aggregateDecodeTokPerSec * 3600 * monthlyHours * trafficUtil) / 1_000_000;
  const costPer1MOutputTokensUsd =
    monthlyOutputTokensM > 0 ? monthlyClusterUsd / monthlyOutputTokensM : 0;

  const hostedApiPricePer1MUsd = model.hostedApiPricePer1MOutputUsd;
  const breakEvenMonthlyOutputM =
    hostedApiPricePer1MUsd > 0 ? monthlyClusterUsd / hostedApiPricePer1MUsd : 0;
  const monthlySavingsVsApiUsd =
    monthlyOutputTokensM * hostedApiPricePer1MUsd - monthlyClusterUsd;

  // 6. Hardware & Sizing Warnings
  const warnings: GpuFinopsWarning[] = [];
  if (fitStatus === 'OOM') {
    warnings.push({
      code: 'VRAM_OOM',
      severity: 'ERROR',
      messageEn: `Exceeds usable cluster VRAM (${totalRequiredVramGb.toFixed(1)} GB required vs ${usableClusterVramGb.toFixed(1)} GB usable). Scale to ${recommendedGpuCount}x ${gpu.name} or drop precision.`,
      messageVi: `Vượt quá VRAM khả dụng (${totalRequiredVramGb.toFixed(1)} GB cần thiết / ${usableClusterVramGb.toFixed(1)} GB khả dụng). Hãy tăng lên ${recommendedGpuCount}x ${gpu.name} hoặc giảm độ chính xác.`,
    });
  }
  if (input.precision === 'FP8' && !gpu.supportsFp8) {
    warnings.push({
      code: 'NO_NATIVE_FP8',
      severity: 'WARN',
      messageEn: `${gpu.name} (${gpu.arch}) lacks native FP8 Tensor Cores — vLLM will fall back to W8A16 Marlin dequantization.`,
      messageVi: `${gpu.name} (${gpu.arch}) không có lõi FP8 gốc — vLLM sẽ chuyển sang giải nén phần mềm W8A16 Marlin.`,
    });
  }
  if (input.precision === 'NVFP4' && !gpu.supportsNvfp4) {
    warnings.push({
      code: 'NO_NATIVE_NVFP4',
      severity: 'WARN',
      messageEn: `Native NVFP4 requires Blackwell B200 hardware. On ${gpu.name}, prefer INT4 (AWQ/Marlin) or FP8.`,
      messageVi: `NVFP4 gốc chỉ chạy trên Blackwell B200. Với ${gpu.name}, nên chọn INT4 (AWQ/Marlin) hoặc FP8.`,
    });
  }
  if (gpu.id === 'rtx-4090' && gpuCount >= 4) {
    warnings.push({
      code: 'PCIE_TP_BOTTLENECK',
      severity: 'WARN',
      messageEn: 'Multi-GPU Tensor Parallelism (>=4x) over PCIe without NVLink adds all-reduce latency under heavy concurrency.',
      messageVi: 'Chạy Tensor Parallelism >=4 GPU qua PCIe không có NVLink sẽ tăng độ trễ đồng bộ all-reduce khi tải cao.',
    });
  }

  const vllmServeCommand = buildVllmServeCommand(
    model,
    quant,
    gpuCount,
    contextLength,
    concurrentUsers,
    input.kvCacheDtype,
    gpuMemUtil,
  );

  return {
    gpu,
    model,
    quant,
    recommendedGpuCount,
    gpuCount,
    totalClusterVramGb,
    usableClusterVramGb,
    weightsVramGb,
    kvCacheRawGb,
    pagedAttentionOverheadGb,
    kvCacheTotalGb,
    cudaOverheadGb,
    totalRequiredVramGb,
    vramUtilizationPct,
    freeHeadroomGb,
    fitStatus,
    perUserDecodeTokPerSec,
    aggregateDecodeTokPerSec,
    estimatedTtftMs,
    hourlyClusterUsd,
    monthlyClusterUsd,
    clusterPowerKw,
    monthlyOutputTokensM,
    costPer1MOutputTokensUsd,
    hostedApiPricePer1MUsd,
    breakEvenMonthlyOutputM,
    monthlySavingsVsApiUsd,
    vllmServeCommand,
    warnings,
  };
}

export function compareAllGpusForConfig(input: GpuFinopsInput): GpuComparisonRow[] {
  return GPU_SPECS.map((gpu) => {
    const res = calculateGpuVramFinops({
      ...input,
      gpuId: gpu.id,
      gpuCountOverride: null,
      hourlyRateOverrideUsd: null,
    });
    const nativePrecisionMatch =
      input.precision === 'FP16' ||
      input.precision === 'INT4' ||
      (input.precision === 'FP8' && gpu.supportsFp8) ||
      (input.precision === 'NVFP4' && gpu.supportsNvfp4);

    return {
      gpu,
      minGpuCount: res.recommendedGpuCount,
      fitStatus: res.fitStatus,
      vramUtilizationPct: res.vramUtilizationPct,
      hourlyClusterUsd: res.hourlyClusterUsd,
      monthlyClusterUsd: res.monthlyClusterUsd,
      aggregateDecodeTokPerSec: res.aggregateDecodeTokPerSec,
      perUserDecodeTokPerSec: res.perUserDecodeTokPerSec,
      costPer1MOutputTokensUsd: res.costPer1MOutputTokensUsd,
      nativePrecisionMatch,
    };
  });
}

export const GPU_FINOPS_PRESETS: readonly GpuFinopsPreset[] = [
  {
    id: 'llama70b-h100-fp8',
    labelEn: 'Llama-3.3 70B · 2x H100 FP8 (Prod)',
    labelVi: 'Llama-3.3 70B · 2x H100 FP8 (Chuẩn Prod)',
    input: {
      modelId: 'llama33-70b',
      gpuId: 'h100-80gb',
      precision: 'FP8',
      kvCacheDtype: 'fp8',
      contextLength: 16384,
      concurrentUsers: 24,
      gpuCountOverride: null,
      gpuMemoryUtilization: 0.9,
      hourlyRateOverrideUsd: null,
      hoursPerDay: 24,
      trafficUtilizationPct: 35,
    },
  },
  {
    id: 'qwen32b-4090-int4',
    labelEn: 'Qwen-3 32B · 1x RTX 4090 INT4 (Budget)',
    labelVi: 'Qwen-3 32B · 1x RTX 4090 INT4 (Tiết kiệm)',
    input: {
      modelId: 'qwen3-32b',
      gpuId: 'rtx-4090',
      precision: 'INT4',
      kvCacheDtype: 'fp8',
      contextLength: 4096,
      concurrentUsers: 2,
      gpuCountOverride: null,
      gpuMemoryUtilization: 0.92,
      hourlyRateOverrideUsd: null,
      hoursPerDay: 16,
      trafficUtilizationPct: 40,
    },
  },
  {
    id: 'deepseek-r1-h200-fp8',
    labelEn: 'DeepSeek-R1 671B MoE · 8x H200 FP8',
    labelVi: 'DeepSeek-R1 671B MoE · 8x H200 FP8',
    input: {
      modelId: 'deepseek-r1-671b',
      gpuId: 'h200-141gb',
      precision: 'FP8',
      kvCacheDtype: 'fp8',
      contextLength: 32768,
      concurrentUsers: 48,
      gpuCountOverride: null,
      gpuMemoryUtilization: 0.9,
      hourlyRateOverrideUsd: null,
      hoursPerDay: 24,
      trafficUtilizationPct: 45,
    },
  },
  {
    id: 'deepseek-r1-b200-nvfp4',
    labelEn: 'DeepSeek-R1 671B MoE · 4x B200 NVFP4',
    labelVi: 'DeepSeek-R1 671B MoE · 4x B200 NVFP4',
    input: {
      modelId: 'deepseek-r1-671b',
      gpuId: 'b200-192gb',
      precision: 'NVFP4',
      kvCacheDtype: 'fp8',
      contextLength: 65536,
      concurrentUsers: 64,
      gpuCountOverride: null,
      gpuMemoryUtilization: 0.9,
      hourlyRateOverrideUsd: null,
      hoursPerDay: 24,
      trafficUtilizationPct: 50,
    },
  },
];
