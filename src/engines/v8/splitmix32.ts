/**
 * TVT Wave 12 — Deterministic 32-Bit Cross-Runtime PRNG Kernel (SplitMix32)
 *
 * Guarantees 100% BIT-EXACT sequence equality across:
 *   - TypeScript / JavaScript (V8 / Node / Browser using Math.imul & >>> 0, ZERO BigInt!)
 *   - Python 3 (using & 0xFFFFFFFF 32-bit masking)
 *   - C# / .NET 10 (using unchecked uint arithmetic)
 *
 * Canonical Mulberry32 / SplitMix32 step:
 *   state = (state + 0x9E3779B9) >>> 0
 *   z = state
 *   z = Math.imul(z ^ (z >>> 16), 0x85EBCA6B) >>> 0
 *   z = Math.imul(z ^ (z >>> 13), 0xC2B2AE35) >>> 0
 *   out = (z ^ (z >>> 16)) >>> 0
 *   float64 = out / 4294967296  (exact 2^-32 dyadic float in [0, 1))
 */

export const SPLITMIX32_INCREMENT = 0x9e3779b9 >>> 0;
export const SPLITMIX32_MIX1 = 0x85ebca6b >>> 0;
export const SPLITMIX32_MIX2 = 0xc2b2ae35 >>> 0;
export const UINT32_INV_SCALE = 1 / 4294967296; // Exact IEEE-754 power of two: 2^-32

export interface ParityBatchResult {
  seed: number;
  count: number;
  first5Uint32: number[];
  last5Uint32: number[];
  first5Float64: number[];
  checksumXor: number;
  bytePayload: Uint8Array;
}

export class SplitMix32 {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Returns current internal 32-bit unsigned state. */
  getState(): number {
    return this.state >>> 0;
  }

  /** Advances state and emits an exact 32-bit unsigned integer in [0, 2^32 - 1]. */
  nextUint32(): number {
    this.state = (this.state + SPLITMIX32_INCREMENT) >>> 0;
    let z = this.state;
    z = Math.imul(z ^ (z >>> 16), SPLITMIX32_MIX1) >>> 0;
    z = Math.imul(z ^ (z >>> 13), SPLITMIX32_MIX2) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  }

  /** Emits an exact IEEE-754 float64 in [0, 1) via exact power-of-two scaling (u32 / 2^32). */
  nextFloat64(): number {
    return this.nextUint32() * UINT32_INV_SCALE;
  }

  /** Emits a deterministic float64 in [min, max). */
  nextRangeFloat(min: number, max: number): number {
    return min + (max - min) * this.nextFloat64();
  }

  /** Emits a deterministic integer in [minInclusive, maxInclusive]. */
  nextRangeInt(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive <= minInclusive) return minInclusive;
    const span = (maxInclusive - minInclusive + 1) >>> 0;
    if (span <= 1) return minInclusive;
    // Exact 32-bit Lemire-style high-32-bit product using float64 safe integer space (< 2^53)
    const u = this.nextUint32();
    return minInclusive + Math.floor(u * span * UINT32_INV_SCALE);
  }

  /**
   * Generates N sequential uint32 draws serialized as little-endian uint32 bytes
   * plus summary metrics for cross-runtime SHA-256 verification.
   */
  static generateParityBatch(seed: number, count = 1000): ParityBatchResult {
    const safeCount = Math.max(0, Math.min(100_000, Math.floor(count)));
    const rng = new SplitMix32(seed);
    const bytes = new Uint8Array(safeCount * 4);
    const view = new DataView(bytes.buffer);
    const first5Uint32: number[] = [];
    const last5Uint32: number[] = [];
    const first5Float64: number[] = [];
    let checksumXor = 0;

    for (let i = 0; i < safeCount; i++) {
      const u = rng.nextUint32();
      view.setUint32(i * 4, u, true);
      checksumXor = (checksumXor ^ u) >>> 0;
      if (i < 5) {
        first5Uint32.push(u);
        first5Float64.push(u * UINT32_INV_SCALE);
      }
      if (i >= safeCount - 5) {
        last5Uint32.push(u);
      }
    }

    return {
      seed: seed >>> 0,
      count: safeCount,
      first5Uint32,
      last5Uint32,
      first5Float64,
      checksumXor,
      bytePayload: bytes,
    };
  }
}
