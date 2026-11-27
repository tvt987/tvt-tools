import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SOCIAL_PRESETS,
  calculateSavingsPercent,
  computeCoverCrop,
  formatFileSize,
  getExtensionForMime,
  renderDemoArtworkToCanvas,
  type ImageOutputFormat,
} from '../engines/imageStudio';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload, IconImage, IconRefresh, IconUpload } from '../components/Icons';
import {
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadBlob,
} from '../components/UiPrimitives';

interface SourceMeta {
  name: string;
  width: number;
  height: number;
  originalBytes: number;
}

export function ImageStudioTool({ lang }: { lang: Lang }) {
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sourceMeta, setSourceMeta] = useState<SourceMeta>({
    name: 'tvt-studio-benchmark.png',
    width: 1600,
    height: 1000,
    originalBytes: 0,
  });
  const [sourceVersion, setSourceVersion] = useState(0);

  const [format, setFormat] = useState<ImageOutputFormat>('image/webp');
  const [quality, setQuality] = useState<number>(82);
  const [presetId, setPresetId] = useState<string>('og-card');
  const [customWidth, setCustomWidth] = useState<number>(1200);
  const [customHeight, setCustomHeight] = useState<number>(630);
  const [useCustomDim, setUseCustomDim] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputSize, setOutputSize] = useState<number>(0);
  const [outputDims, setOutputDims] = useState<{ w: number; h: number }>({ w: 1200, h: 630 });
  const [isDragging, setIsDragging] = useState(false);

  const loadDemoArtwork = useCallback(() => {
    const canvas = document.createElement('canvas');
    renderDemoArtworkToCanvas(canvas, 1600, 1000);
    sourceCanvasRef.current = canvas;

    canvas.toBlob(
      (blob) => {
        setSourceMeta({
          name: 'tvt-studio-benchmark.png',
          width: 1600,
          height: 1000,
          originalBytes: blob ? blob.size : 240_000,
        });
        setSourceVersion((v) => v + 1);
      },
      'image/png',
    );
  }, []);

  useEffect(() => {
    loadDemoArtwork();
  }, [loadDemoArtwork]);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1200;
      canvas.height = img.naturalHeight || 800;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
      }
      sourceCanvasRef.current = canvas;
      setSourceMeta({
        name: file.name,
        width: canvas.width,
        height: canvas.height,
        originalBytes: file.size,
      });
      setSourceVersion((v) => v + 1);
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
  }, []);

  // Re-render optimized output whenever source or encoding controls change
  useEffect(() => {
    const srcCanvas = sourceCanvasRef.current;
    if (!srcCanvas || sourceVersion === 0) return;

    const preset = SOCIAL_PRESETS.find((p) => p.id === presetId) ?? SOCIAL_PRESETS[0];
    const targetW = useCustomDim
      ? Math.max(64, Math.min(4096, customWidth || srcCanvas.width))
      : preset.width > 0
        ? preset.width
        : srcCanvas.width;
    const targetH = useCustomDim
      ? Math.max(64, Math.min(4096, customHeight || srcCanvas.height))
      : preset.height > 0
        ? preset.height
        : srcCanvas.height;

    const crop = computeCoverCrop(srcCanvas.width, srcCanvas.height, targetW, targetH);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = crop.dw;
    outCanvas.height = crop.dh;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    if (format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, crop.dw, crop.dh);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(srcCanvas, crop.sx, crop.sy, crop.sw, crop.sh, crop.dx, crop.dy, crop.dw, crop.dh);

    let cancelled = false;
    outCanvas.toBlob(
      (blob) => {
        if (cancelled || !blob) return;
        const nextUrl = URL.createObjectURL(blob);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setOutputBlob(blob);
        setOutputSize(blob.size);
        setOutputDims({ w: crop.dw, h: crop.dh });
      },
      format,
      format === 'image/png' ? undefined : quality / 100,
    );

    return () => {
      cancelled = true;
    };
  }, [sourceVersion, format, quality, presetId, customWidth, customHeight, useCustomDim]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const savingsPct = calculateSavingsPercent(sourceMeta.originalBytes, outputSize);
  const ext = getExtensionForMime(format);

  const handleDownload = () => {
    if (!outputBlob) return;
    const base = sourceMeta.name.replace(/\.[^.]+$/, '');
    downloadBlob(`${base}-${outputDims.w}x${outputDims.h}.${ext}`, outputBlob);
  };

  return (
    <div>
      <ToolHeader
        code="04"
        accent="amber"
        title={t(lang, 'Tối Ưu Ảnh Web & Bộ Social Kit', 'Web Image Optimizer & Social Kit')}
        subtitle={t(
          lang,
          'Nén ảnh WebP / JPEG / PNG và cắt tỉ lệ Social (FB Cover, OG Card, YouTube, 9:16) 100% trực tiếp bằng HTML5 Canvas — không upload lên bất kỳ server nào.',
          'Zero-upload browser Canvas WebP/JPEG/PNG encoder with smart aspect-ratio cover crops, live KB savings telemetry, and built-in studio benchmark art.',
        )}
        actions={
          <>
            <button
              type="button"
              onClick={loadDemoArtwork}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <IconRefresh className="w-3.5 h-3.5" />
              {t(lang, 'Nạp ảnh mẫu 1600×1000', 'Load Demo Canvas')}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!outputBlob}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold px-3.5 py-1.5 text-xs cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              {t(lang, `Tải .${ext.toUpperCase()}`, `Download .${ext.toUpperCase()}`)}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <StatTile
          label={t(lang, 'Dung lượng gốc', 'Source Size')}
          value={formatFileSize(sourceMeta.originalBytes)}
          sub={`${sourceMeta.width} × ${sourceMeta.height}px`}
        />
        <StatTile
          label={t(lang, 'Sau tối ưu', 'Optimized Output')}
          value={formatFileSize(outputSize)}
          sub={`${outputDims.w} × ${outputDims.h}px · ${ext.toUpperCase()}`}
          tone="amber"
        />
        <StatTile
          label={t(lang, 'Tiết kiệm băng thông', 'Bandwidth Saved')}
          value={`${savingsPct > 0 ? '-' : '+'}${Math.abs(savingsPct).toFixed(1)}%`}
          sub={savingsPct >= 0 ? t(lang, 'Nhẹ hơn gốc', 'Smaller payload') : t(lang, 'Lớn hơn gốc', 'Larger payload')}
          tone={savingsPct >= 0 ? 'emerald' : 'rose'}
        />
        <StatTile
          label={t(lang, 'Xử lý riêng tư', 'Processing Mode')}
          value="100% Local"
          sub="HTML5 Canvas 2D"
          tone="cyan"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Controls */}
        <div className="lg:col-span-5 space-y-4">
          <Panel title={t(lang, '1. Nguồn ảnh đầu vào', '1. Input Image Source')}>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFile(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-amber-500 bg-amber-500/10'
                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)]/50 hover:border-amber-500/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
              <IconUpload className="w-7 h-7 mx-auto text-amber-500 mb-2" />
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {t(lang, 'Kéo thả ảnh vào đây hoặc bấm chọn file', 'Drop any image here or click to browse')}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1 font-mono-num truncate">
                {sourceMeta.name} ({sourceMeta.width}×{sourceMeta.height})
              </div>
            </div>
          </Panel>

          <Panel title={t(lang, '2. Định dạng & Chất lượng nén', '2. Format & Compression')}>
            <div className="space-y-4">
              <SegmentedTabs<ImageOutputFormat>
                value={format}
                onChange={setFormat}
                options={[
                  { value: 'image/webp', label: 'WebP (Recommended)' },
                  { value: 'image/jpeg', label: 'JPEG' },
                  { value: 'image/png', label: 'PNG (Lossless)' },
                ]}
              />

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[var(--text-secondary)]">
                    {t(lang, 'Chất lượng nén (Quality)', 'Encoder Quality')}
                  </span>
                  <span className="font-mono-num font-bold text-amber-500">
                    {format === 'image/png' ? 'Lossless (100%)' : `${quality}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={1}
                  disabled={format === 'image/png'}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-amber-500 disabled:opacity-40"
                />
              </div>
            </div>
          </Panel>

          <Panel title={t(lang, '3. Bộ khung cắt Social (Cover Crop)', '3. Smart Social Crop Presets')}>
            <div className="grid grid-cols-2 gap-2">
              {SOCIAL_PRESETS.map((preset) => {
                const active = !useCustomDim && presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setUseCustomDim(false);
                      setPresetId(preset.id);
                      if (preset.width > 0) {
                        setCustomWidth(preset.width);
                        setCustomHeight(preset.height);
                      }
                    }}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-500 bg-amber-500/12 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{preset.label}</div>
                    <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
                      {preset.width > 0 ? `${preset.width} × ${preset.height}` : `${sourceMeta.width} × ${sourceMeta.height}`}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 pt-3 hairline-t space-y-2">
              <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
                <span>{t(lang, 'Kích thước tùy chỉnh (px)', 'Custom Dimensions (px)')}</span>
                <input
                  type="checkbox"
                  checked={useCustomDim}
                  onChange={(e) => setUseCustomDim(e.target.checked)}
                  className="accent-amber-500"
                />
              </label>
              {useCustomDim && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={64}
                    max={4096}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value) || 800)}
                    className="input-pro rounded-lg px-2.5 py-1.5 text-xs font-mono-num"
                    placeholder="Width"
                  />
                  <input
                    type="number"
                    min={64}
                    max={4096}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value) || 600)}
                    className="input-pro rounded-lg px-2.5 py-1.5 text-xs font-mono-num"
                    placeholder="Height"
                  />
                </div>
              )}
            </div>
          </Panel>
        </div>

        {/* Right Live Output Stage */}
        <div className="lg:col-span-7">
          <Panel
            title={t(lang, 'Xem trước ảnh đầu ra trực tiếp', 'Live Encoded Canvas Output')}
            right={
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {outputDims.w} × {outputDims.h} · {formatFileSize(outputSize)}
              </span>
            }
          >
            <div className="rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-elevated)] grid-backdrop p-4 flex items-center justify-center min-h-[340px]">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Optimized Canvas Preview"
                  className="max-w-full max-h-[460px] w-auto h-auto rounded-lg shadow-xl border border-white/10"
                />
              ) : (
                <div className="flex flex-col items-center text-[var(--text-muted)] gap-2">
                  <IconImage className="w-8 h-8" />
                  <span className="text-xs">{t(lang, 'Đang dựng ảnh Canvas...', 'Rendering Canvas...')}</span>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
