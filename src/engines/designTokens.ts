export interface OklchColor {
  l: number; // 0..1
  c: number; // 0..0.4
  h: number; // 0..360
}

export interface PaletteShade {
  step: number; // 50..950
  hex: string;
  oklch: OklchColor;
  oklchCss: string;
  luminance: number;
  contrastOnWhite: number;
  contrastOnBlack: number;
}

export type WcagGrade = 'AAA' | 'AA' | 'AA Large' | 'FAIL';

export interface GlassConfig {
  blurPx: number;
  bgOpacity: number;
  borderOpacity: number;
  saturationPct: number;
  tintHex: string;
}

export interface ElevationConfig {
  offsetY: number;
  blur: number;
  spread: number;
  opacity: number;
  layers: number;
}

export function normalizeHex(hex: string): string {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toLowerCase()}`;
  }
  return '#f59e0b';
}

export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex);
  const r = Number.parseInt(norm.slice(1, 3), 16);
  const g = Number.parseInt(norm.slice(3, 5), 16);
  const b = Number.parseInt(norm.slice(5, 7), 16);
  return [r, g, b];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function srgbToLinear(c255: number): number {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(lin: number): number {
  const clamped = Math.max(0, Math.min(1, lin));
  const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(v * 255);
}

/**
 * Exact Björn Ottosson sRGB -> OKLab -> OKLCH conversion.
 */
export function hexToOklch(hex: string): OklchColor {
  const [r8, g8, b8] = hexToRgb(hex);
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(A * A + B * B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    l: Number(Math.max(0, Math.min(1, L)).toFixed(4)),
    c: Number(Math.max(0, C).toFixed(4)),
    h: Number((C < 0.0001 ? 0 : H).toFixed(2)),
  };
}

function oklchToLinearRgb(l: number, c: number, h: number): [number, number, number] {
  const hRad = (h * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const r = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
  return [r, g, bl];
}

function inSrgbGamut(rgb: [number, number, number]): boolean {
  return rgb[0] >= -0.0005 && rgb[0] <= 1.0005 && rgb[1] >= -0.0005 && rgb[1] <= 1.0005 && rgb[2] >= -0.0005 && rgb[2] <= 1.0005;
}

/**
 * Gamut-mapped OKLCH -> sRGB Hex conversion (reduces chroma smoothly until strictly inside sRGB gamut).
 */
export function oklchToHex(color: OklchColor): string {
  const L = Math.max(0, Math.min(1, color.l));
  let C = Math.max(0, color.c);
  const H = ((color.h % 360) + 360) % 360;

  let lin = oklchToLinearRgb(L, C, H);
  if (!inSrgbGamut(lin)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      const test = oklchToLinearRgb(L, mid, H);
      if (inSrgbGamut(test)) lo = mid;
      else hi = mid;
    }
    C = lo;
    lin = oklchToLinearRgb(L, C, H);
  }

  return rgbToHex(linearToSrgb(lin[0]), linearToSrgb(lin[1]), linearToSrgb(lin[2]));
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function evaluateWcag(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'FAIL';
}

const SCALE_TARGETS: readonly { step: number; l: number; chromaFactor: number }[] = [
  { step: 50, l: 0.975, chromaFactor: 0.16 },
  { step: 100, l: 0.94, chromaFactor: 0.30 },
  { step: 200, l: 0.875, chromaFactor: 0.52 },
  { step: 300, l: 0.795, chromaFactor: 0.76 },
  { step: 400, l: 0.71, chromaFactor: 0.94 },
  { step: 500, l: 0.63, chromaFactor: 1.0 },
  { step: 600, l: 0.545, chromaFactor: 0.96 },
  { step: 700, l: 0.455, chromaFactor: 0.86 },
  { step: 800, l: 0.365, chromaFactor: 0.72 },
  { step: 900, l: 0.275, chromaFactor: 0.56 },
  { step: 950, l: 0.185, chromaFactor: 0.40 },
];

export function generateOklchScale(brandHex: string): PaletteShade[] {
  const base = hexToOklch(brandHex);

  return SCALE_TARGETS.map((target) => {
    const rawColor: OklchColor = {
      l: target.l,
      c: Number((base.c * target.chromaFactor).toFixed(4)),
      h: base.h,
    };
    const hex = oklchToHex(rawColor);
    const actualOklch = hexToOklch(hex);
    return {
      step: target.step,
      hex,
      oklch: actualOklch,
      oklchCss: `oklch(${(actualOklch.l * 100).toFixed(1)}% ${actualOklch.c.toFixed(4)} ${actualOklch.h.toFixed(1)})`,
      luminance: Number(relativeLuminance(hex).toFixed(4)),
      contrastOnWhite: contrastRatio(hex, '#ffffff'),
      contrastOnBlack: contrastRatio(hex, '#090b10'),
    };
  });
}

/**
 * Adjusts foreground OKLCH lightness (preserving exact brand hue) until WCAG target ratio is met.
 */
export function autoFixContrast(
  fgHex: string,
  bgHex: string,
  targetRatio = 4.5,
): { hex: string; ratio: number; changed: boolean } {
  const current = contrastRatio(fgHex, bgHex);
  if (current >= targetRatio) {
    return { hex: normalizeHex(fgHex), ratio: current, changed: false };
  }

  const bgLum = relativeLuminance(bgHex);
  const fgOklch = hexToOklch(fgHex);
  // Move lighter if background is dark, darker if background is light
  const shouldGoLighter = bgLum < 0.22;

  let bestHex = shouldGoLighter ? '#ffffff' : '#000000';
  let bestRatio = contrastRatio(bestHex, bgHex);

  let lo = shouldGoLighter ? fgOklch.l : 0;
  let hi = shouldGoLighter ? 1 : fgOklch.l;

  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const candidateHex = oklchToHex({ l: mid, c: fgOklch.c, h: fgOklch.h });
    const r = contrastRatio(candidateHex, bgHex);
    if (r >= targetRatio) {
      bestHex = candidateHex;
      bestRatio = r;
      if (shouldGoLighter) hi = mid;
      else lo = mid;
    } else {
      if (shouldGoLighter) lo = mid;
      else hi = mid;
    }
  }

  return { hex: bestHex, ratio: bestRatio, changed: true };
}

export function generateTailwindV4Theme(tokenName: string, scale: PaletteShade[]): string {
  const safeName = tokenName.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'brand';
  const lines = scale.map((s) => `  --color-${safeName}-${s.step}: ${s.oklchCss}; /* ${s.hex} */`);
  return `@theme {\n${lines.join('\n')}\n}\n`;
}

export function generateCssVariables(tokenName: string, scale: PaletteShade[]): string {
  const safeName = tokenName.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'brand';
  const lines = scale.map((s) => `  --${safeName}-${s.step}: ${s.hex}; /* ${s.oklchCss} */`);
  return `:root {\n${lines.join('\n')}\n}\n`;
}

export function buildGlassmorphismCss(cfg: GlassConfig): string {
  const [r, g, b] = hexToRgb(cfg.tintHex);
  return [
    `background: rgba(${r}, ${g}, ${b}, ${cfg.bgOpacity.toFixed(2)});`,
    `backdrop-filter: blur(${cfg.blurPx}px) saturate(${cfg.saturationPct}%);`,
    `-webkit-backdrop-filter: blur(${cfg.blurPx}px) saturate(${cfg.saturationPct}%);`,
    `border: 1px solid rgba(255, 255, 255, ${cfg.borderOpacity.toFixed(2)});`,
  ].join('\n');
}

export function buildElevationShadowCss(cfg: ElevationConfig): string {
  const count = Math.max(1, Math.min(5, Math.round(cfg.layers)));
  const parts: string[] = [];
  for (let i = 1; i <= count; i++) {
    const ratio = i / count;
    const y = Math.round(cfg.offsetY * ratio * ratio);
    const blur = Math.round(cfg.blur * ratio * ratio);
    const spread = Math.round(cfg.spread * ratio);
    const alpha = (cfg.opacity * (0.4 + 0.6 * (1 - ratio * 0.5))).toFixed(3);
    parts.push(`0 ${y}px ${blur}px ${spread}px rgba(0, 0, 0, ${alpha})`);
  }
  return `box-shadow:\n  ${parts.join(',\n  ')};`;
}
