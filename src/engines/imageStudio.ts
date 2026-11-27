export type ImageOutputFormat = 'image/webp' | 'image/jpeg' | 'image/png';

export interface SocialCropPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  category: string;
}

export const SOCIAL_PRESETS: readonly SocialCropPreset[] = [
  { id: 'original', label: 'Original Size', width: 0, height: 0, category: 'Native' },
  { id: 'fb-cover', label: 'Facebook Cover', width: 1640, height: 624, category: 'Social' },
  { id: 'square', label: 'Square Post', width: 1200, height: 1200, category: 'Social' },
  { id: 'og-card', label: 'OpenGraph / Link Card', width: 1200, height: 630, category: 'Web' },
  { id: 'yt-thumb', label: 'YouTube Thumbnail', width: 1280, height: 720, category: 'Video' },
  { id: 'story-9-16', label: 'Vertical Story 9:16', width: 1080, height: 1920, category: 'Social' },
] as const;

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * Pure aspect-ratio cover crop calculation (CSS object-fit: cover semantics).
 */
export function computeCoverCrop(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
): CropRect {
  const safeSrcW = Math.max(1, srcWidth);
  const safeSrcH = Math.max(1, srcHeight);
  const safeDstW = Math.max(1, dstWidth);
  const safeDstH = Math.max(1, dstHeight);

  const srcAspect = safeSrcW / safeSrcH;
  const dstAspect = safeDstW / safeDstH;

  let sx = 0;
  let sy = 0;
  let sw = safeSrcW;
  let sh = safeSrcH;

  if (srcAspect > dstAspect) {
    // Source is wider than destination: crop left & right
    sw = safeSrcH * dstAspect;
    sx = (safeSrcW - sw) / 2;
  } else if (srcAspect < dstAspect) {
    // Source is taller than destination: crop top & bottom
    sh = safeSrcW / dstAspect;
    sy = (safeSrcH - sh) / 2;
  }

  return {
    sx: Math.round(sx),
    sy: Math.round(sy),
    sw: Math.round(sw),
    sh: Math.round(sh),
    dx: 0,
    dy: 0,
    dw: Math.round(safeDstW),
    dh: Math.round(safeDstH),
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function calculateSavingsPercent(originalBytes: number, optimizedBytes: number): number {
  if (originalBytes <= 0) return 0;
  return Number((((originalBytes - optimizedBytes) / originalBytes) * 100).toFixed(1));
}

export function getExtensionForMime(mime: ImageOutputFormat): string {
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/jpeg') return 'jpg';
  return 'png';
}

/**
 * Generates a crisp, multi-layer geometric editorial studio image onto an HTMLCanvasElement
 * so users can benchmark WebP/JPEG/PNG compression & social crops immediately without uploading.
 */
export function renderDemoArtworkToCanvas(
  canvas: HTMLCanvasElement,
  width = 1600,
  height = 1000,
): void {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep obsidian editorial background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#090b10');
  bg.addColorStop(0.55, '#111827');
  bg.addColorStop(1, '#0c1622');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Precision blueprint grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Warm amber radial glow
  const amberGlow = ctx.createRadialGradient(width * 0.25, height * 0.3, 20, width * 0.25, height * 0.3, width * 0.45);
  amberGlow.addColorStop(0, 'rgba(245, 158, 11, 0.38)');
  amberGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = amberGlow;
  ctx.fillRect(0, 0, width, height);

  // Cyan radial glow
  const cyanGlow = ctx.createRadialGradient(width * 0.78, height * 0.72, 20, width * 0.78, height * 0.72, width * 0.42);
  cyanGlow.addColorStop(0, 'rgba(6, 182, 212, 0.34)');
  cyanGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = cyanGlow;
  ctx.fillRect(0, 0, width, height);

  // Architectural concentric rings
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 2;
  for (let r = 110; r <= 310; r += 50) {
    ctx.beginPath();
    ctx.arc(width * 0.72, height * 0.45, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Color calibration swatches (great compression benchmark test pattern)
  const swatches = ['#f59e0b', '#06b6d4', '#10b981', '#f43f5e', '#f8fafc', '#334155'];
  swatches.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(96 + idx * 78, height - 160, 62, 62);
  });

  // Crisp vector typography
  ctx.fillStyle = '#f59e0b';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText('TVT STUDIO // CLIENT-SIDE CANVAS BENCHMARK 1600x1000', 96, 170);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 84px "Space Grotesk", sans-serif';
  ctx.fillText('PRECISION', 96, 295);
  ctx.fillText('WEB MEDIA', 96, 390);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '400 32px "Inter", sans-serif';
  ctx.fillText('Lossless & Lossy WebP / JPEG / PNG Pipeline — Zero Server Upload', 96, 465);

  // Subtle fine noise bars to test real compression efficiency
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(6, 182, 212, 0.6)' : 'rgba(245, 158, 11, 0.45)';
    const barH = 30 + Math.round(Math.abs(Math.sin(i * 0.45)) * 180);
    ctx.fillRect(96 + i * 14, height - 220 - barH, 8, barH);
  }
}
