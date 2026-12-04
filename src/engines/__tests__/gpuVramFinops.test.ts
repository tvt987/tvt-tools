import { describe, expect, it } from 'vitest';
import {
  GPU_FINOPS_PRESETS,
  GPU_SPECS,
  LLM_MODEL_SPECS,
  QUANT_SPECS,
  buildVllmServeCommand,
  calculateGpuVramFinops,
  compareAllGpusForConfig,
  computeKvBytesPerToken,
  getModelSpec,
  type GpuFinopsInput,
} from '../gpuVramFinopsEngine';

const BASE_INPUT: GpuFinopsInput = {
  modelId: 'llama33-70b',
  gpuId: 'h100-80gb',
  precision: 'FP8',
  kvCacheDtype: 'fp8',
  contextLength: 16384,
  concurrentUsers: 16,
  gpuCountOverride: null,
  gpuMemoryUtilization: 0.9,
  hourlyRateOverrideUsd: null,
  hoursPerDay: 24,
  trafficUtilizationPct: 35,
};

describe('Engine 14: LLM GPU VRAM & Serving Cost FinOps Quick-Calc', () => {
  it('exposes all 5 target GPUs, 3 frontier LLM models, and 4 quantization formats', () => {
    expect(GPU_SPECS.map((g) => g.id)).toEqual([
      'rtx-4090',
      'a100-80gb',
      'h100-80gb',
      'h200-141gb',
      'b200-192gb',
    ]);
    expect(LLM_MODEL_SPECS.map((m) => m.id)).toEqual([
      'qwen3-32b',
      'llama33-70b',
      'deepseek-r1-671b',
    ]);
    expect(QUANT_SPECS.map((q) => q.id)).toEqual(['FP16', 'FP8', 'INT4', 'NVFP4']);
  });

  it('reduces weight VRAM monotonically from FP16 > FP8 > INT4 > NVFP4', () => {
    const fp16 = calculateGpuVramFinops({ ...BASE_INPUT, precision: 'FP16' }).weightsVramGb;
    const fp8 = calculateGpuVramFinops({ ...BASE_INPUT, precision: 'FP8' }).weightsVramGb;
    const int4 = calculateGpuVramFinops({ ...BASE_INPUT, precision: 'INT4' }).weightsVramGb;
    const nvfp4 = calculateGpuVramFinops({ ...BASE_INPUT, precision: 'NVFP4' }).weightsVramGb;
    expect(fp16).toBeGreaterThan(fp8);
    expect(fp8).toBeGreaterThan(int4);
    expect(int4).toBeGreaterThan(nvfp4);
  });

  it('computes exact DeepSeek-R1 MLA KV-cache compression vs Llama-3.3 70B GQA', () => {
    const ds = getModelSpec('deepseek-r1-671b');
    const llama = getModelSpec('llama33-70b');
    // DeepSeek MLA: 61 layers * 576 latent * 2 bytes = 70,272 bytes/token in FP16
    expect(computeKvBytesPerToken(ds, 'fp16')).toBe(61 * 576 * 2);
    // Llama-3.3 70B GQA: 2 * 80 * 8 * 128 * 2 = 327,680 bytes/token in FP16
    expect(computeKvBytesPerToken(llama, 'fp16')).toBe(2 * 80 * 8 * 128 * 2);
    expect(computeKvBytesPerToken(ds, 'fp16')).toBeLessThan(computeKvBytesPerToken(llama, 'fp16') / 4);
  });

  it('halves KV-cache VRAM with FP8 KV dtype and scales linearly with context & concurrency', () => {
    const kvFp16 = calculateGpuVramFinops({ ...BASE_INPUT, kvCacheDtype: 'fp16' }).kvCacheRawGb;
    const kvFp8 = calculateGpuVramFinops({ ...BASE_INPUT, kvCacheDtype: 'fp8' }).kvCacheRawGb;
    expect(kvFp8).toBeCloseTo(kvFp16 / 2, 5);

    const doubledCtx = calculateGpuVramFinops({
      ...BASE_INPUT,
      kvCacheDtype: 'fp8',
      contextLength: BASE_INPUT.contextLength * 2,
    }).kvCacheRawGb;
    expect(doubledCtx).toBeCloseTo(kvFp8 * 2, 5);
  });

  it('adds 4% PagedAttention internal block fragmentation overhead cleanly', () => {
    const res = calculateGpuVramFinops(BASE_INPUT);
    expect(res.pagedAttentionOverheadGb).toBeCloseTo(res.kvCacheRawGb * 0.04, 6);
    expect(res.kvCacheTotalGb).toBeCloseTo(res.kvCacheRawGb * 1.04, 6);
  });

  it('fits Qwen-3 32B INT4 on a single RTX 4090 24GB GPU', () => {
    const res = calculateGpuVramFinops({
      ...BASE_INPUT,
      modelId: 'qwen3-32b',
      gpuId: 'rtx-4090',
      precision: 'INT4',
      kvCacheDtype: 'fp8',
      contextLength: 4096,
      concurrentUsers: 2,
      gpuMemoryUtilization: 0.92,
    });
    expect(res.recommendedGpuCount).toBe(1);
    expect(res.fitStatus).not.toBe('OOM');
  });

  it('auto-sizes Llama-3.3 70B FP8 to 2x H100 80GB SXM', () => {
    const res = calculateGpuVramFinops(BASE_INPUT);
    expect(res.recommendedGpuCount).toBe(2);
    expect(res.gpuCount).toBe(2);
    expect(res.totalClusterVramGb).toBe(160);
    expect(res.fitStatus).toBe('FITS');
  });

  it('auto-sizes DeepSeek-R1 671B MoE to 8x H200 FP8 and 4x B200 NVFP4', () => {
    const h200 = calculateGpuVramFinops({
      ...BASE_INPUT,
      modelId: 'deepseek-r1-671b',
      gpuId: 'h200-141gb',
      precision: 'FP8',
      contextLength: 32768,
      concurrentUsers: 32,
    });
    expect(h200.recommendedGpuCount).toBe(8);
    expect(h200.fitStatus).toBe('FITS');

    const b200 = calculateGpuVramFinops({
      ...BASE_INPUT,
      modelId: 'deepseek-r1-671b',
      gpuId: 'b200-192gb',
      precision: 'NVFP4',
      contextLength: 65536,
      concurrentUsers: 64,
    });
    expect(b200.recommendedGpuCount).toBe(4);
    expect(b200.fitStatus).toBe('FITS');
  });

  it('detects OOM when manual gpuCountOverride is undersized and emits VRAM_OOM error', () => {
    const res = calculateGpuVramFinops({
      ...BASE_INPUT,
      modelId: 'llama33-70b',
      gpuId: 'h100-80gb',
      precision: 'FP16',
      gpuCountOverride: 1,
    });
    expect(res.fitStatus).toBe('OOM');
    expect(res.freeHeadroomGb).toBeLessThan(0);
    expect(res.warnings.some((w) => w.code === 'VRAM_OOM' && w.severity === 'ERROR')).toBe(true);
  });

  it('warns when NVFP4 is selected on non-Blackwell GPUs but not on B200', () => {
    const onH100 = calculateGpuVramFinops({ ...BASE_INPUT, gpuId: 'h100-80gb', precision: 'NVFP4' });
    const onB200 = calculateGpuVramFinops({ ...BASE_INPUT, gpuId: 'b200-192gb', precision: 'NVFP4' });
    expect(onH100.warnings.some((w) => w.code === 'NO_NATIVE_NVFP4')).toBe(true);
    expect(onB200.warnings.some((w) => w.code === 'NO_NATIVE_NVFP4')).toBe(false);
  });

  it('warns when FP8 is selected on Ampere A100 but not on Hopper H100', () => {
    const onA100 = calculateGpuVramFinops({ ...BASE_INPUT, gpuId: 'a100-80gb', precision: 'FP8' });
    const onH100 = calculateGpuVramFinops({ ...BASE_INPUT, gpuId: 'h100-80gb', precision: 'FP8' });
    expect(onA100.warnings.some((w) => w.code === 'NO_NATIVE_FP8')).toBe(true);
    expect(onH100.warnings.some((w) => w.code === 'NO_NATIVE_FP8')).toBe(false);
  });

  it('emits PCIe Tensor Parallelism warning for >=4x RTX 4090 clusters', () => {
    const res = calculateGpuVramFinops({
      ...BASE_INPUT,
      modelId: 'llama33-70b',
      gpuId: 'rtx-4090',
      precision: 'FP8',
    });
    expect(res.gpuCount).toBeGreaterThanOrEqual(4);
    expect(res.warnings.some((w) => w.code === 'PCIE_TP_BOTTLENECK')).toBe(true);
  });

  it('models DeepSeek-R1 671B MoE decode speed via 37B active parameters on B200 NVFP4', () => {
    const res = calculateGpuVramFinops({
      ...BASE_INPUT,
      modelId: 'deepseek-r1-671b',
      gpuId: 'b200-192gb',
      precision: 'NVFP4',
      concurrentUsers: 1,
    });
    expect(res.perUserDecodeTokPerSec).toBeGreaterThan(150);
    expect(res.estimatedTtftMs).toBeGreaterThanOrEqual(18);
  });

  it('computes accurate hourly/monthly cluster FinOps cost, $/1M output tokens & custom rate override', () => {
    const res = calculateGpuVramFinops({
      ...BASE_INPUT,
      hourlyRateOverrideUsd: 3.5,
      hoursPerDay: 20,
    });
    expect(res.hourlyClusterUsd).toBeCloseTo(res.gpuCount * 3.5, 4);
    expect(res.monthlyClusterUsd).toBeCloseTo(res.gpuCount * 3.5 * 20 * 30, 4);
    expect(res.costPer1MOutputTokensUsd).toBeGreaterThan(0);
    expect(res.breakEvenMonthlyOutputM).toBeCloseTo(
      res.monthlyClusterUsd / res.hostedApiPricePer1MUsd,
      4,
    );
  });

  it('compares all 5 GPUs side-by-side cleanly in compareAllGpusForConfig', () => {
    const rows = compareAllGpusForConfig(BASE_INPUT);
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(row.minGpuCount).toBeGreaterThanOrEqual(1);
      expect(row.hourlyClusterUsd).toBeGreaterThan(0);
      expect(row.aggregateDecodeTokPerSec).toBeGreaterThan(0);
    }
  });

  it('generates valid vllm serve CLI commands and validates all 4 built-in presets', () => {
    const cmd = buildVllmServeCommand(
      getModelSpec('llama33-70b'),
      QUANT_SPECS[1],
      2,
      16384,
      24,
      'fp8',
      0.9,
    );
    expect(cmd).toContain('vllm serve meta-llama/Llama-3.3-70B-Instruct');
    expect(cmd).toContain('--tensor-parallel-size 2');
    expect(cmd).toContain('--quantization fp8');
    expect(cmd).toContain('--kv-cache-dtype fp8');
    expect(cmd).toContain('--max-model-len 16384');
    expect(cmd).toContain('--max-num-seqs 24');
    expect(cmd).toContain('--gpu-memory-utilization 0.90');

    expect(GPU_FINOPS_PRESETS).toHaveLength(4);
    for (const preset of GPU_FINOPS_PRESETS) {
      const r = calculateGpuVramFinops(preset.input);
      expect(r.fitStatus).not.toBe('OOM');
      expect(r.vllmServeCommand).toContain('vllm serve ');
    }
  });
});
