import { useMemo, useState } from 'react';
import {
  autoFixContrast,
  buildElevationShadowCss,
  buildGlassmorphismCss,
  contrastRatio,
  evaluateWcag,
  generateCssVariables,
  generateOklchScale,
  generateTailwindV4Theme,
  hexToOklch,
  normalizeHex,
} from '../engines/designTokens';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

type ExportTab = 'tailwind4' | 'cssvars' | 'effects';

const BRAND_SEEDS = [
  { name: 'amber', hex: '#f59e0b' },
  { name: 'cyan', hex: '#06b6d4' },
  { name: 'emerald', hex: '#10b981' },
  { name: 'indigo', hex: '#6366f1' },
  { name: 'rose', hex: '#f43f5e' },
  { name: 'slate', hex: '#475569' },
] as const;

export function DesignTokensTool({ lang }: { lang: Lang }) {
  const [brandHex, setBrandHex] = useState('#f59e0b');
  const [tokenName, setTokenName] = useState('brand');
  const [exportTab, setExportTab] = useState<ExportTab>('tailwind4');

  // WCAG Contrast Lab state
  const [fgHex, setFgHex] = useState('#f59e0b');
  const [bgHex, setBgHex] = useState('#090b10');

  // Glass & Elevation state
  const [blurPx, setBlurPx] = useState(14);
  const [bgOpacity, setBgOpacity] = useState(0.16);
  const [borderOpacity, setBorderOpacity] = useState(0.22);
  const [shadowBlur, setShadowBlur] = useState(28);
  const [shadowY, setShadowY] = useState(14);
  const [shadowLayers, setShadowLayers] = useState(3);

  const normalizedBrand = useMemo(() => normalizeHex(brandHex), [brandHex]);
  const brandOklch = useMemo(() => hexToOklch(normalizedBrand), [normalizedBrand]);
  const scale = useMemo(() => generateOklchScale(normalizedBrand), [normalizedBrand]);

  const currentRatio = useMemo(() => contrastRatio(fgHex, bgHex), [fgHex, bgHex]);
  const currentGrade = useMemo(() => evaluateWcag(currentRatio), [currentRatio]);

  const tailwindCode = useMemo(
    () => generateTailwindV4Theme(tokenName, scale),
    [tokenName, scale],
  );
  const cssVarsCode = useMemo(
    () => generateCssVariables(tokenName, scale),
    [tokenName, scale],
  );
  const glassCss = useMemo(
    () =>
      buildGlassmorphismCss({
        blurPx,
        bgOpacity,
        borderOpacity,
        saturationPct: 160,
        tintHex: normalizedBrand,
      }),
    [blurPx, bgOpacity, borderOpacity, normalizedBrand],
  );
  const shadowCss = useMemo(
    () =>
      buildElevationShadowCss({
        offsetY: shadowY,
        blur: shadowBlur,
        spread: -4,
        opacity: 0.28,
        layers: shadowLayers,
      }),
    [shadowY, shadowBlur, shadowLayers],
  );

  const activeExportCode =
    exportTab === 'tailwind4'
      ? tailwindCode
      : exportTab === 'cssvars'
        ? cssVarsCode
        : `/* Glassmorphism Surface */\n.glass-card {\n  ${glassCss.replace(/\n/g, '\n  ')}\n}\n\n/* Layered Elevation */\n.elevated-card {\n  ${shadowCss.replace(/\n/g, '\n  ')}\n}\n`;

  const handleAutoFix = (target: number) => {
    const fixed = autoFixContrast(fgHex, bgHex, target);
    setFgHex(fixed.hex);
  };

  const handleDownloadCss = () => {
    downloadTextFile(`${tokenName || 'brand'}-tokens.css`, activeExportCode, 'text/css;charset=utf-8');
  };

  const gradeTone =
    currentGrade === 'AAA' || currentGrade === 'AA'
      ? 'emerald'
      : currentGrade === 'AA Large'
        ? 'amber'
        : 'rose';

  return (
    <div>
      <ToolHeader
        code="10"
        accent="cyan"
        title={t(lang, 'Bảng Màu OKLCH 11 Sắc Độ, WCAG AAA & Tailwind v4', 'OKLCH Palette, WCAG AAA & Tailwind v4 Tokens')}
        subtitle={t(
          lang,
          'Sinh dải màu 50–950 đồng nhất quang học theo không gian OKLCH, kiểm định ma trận tương phản WCAG 2.1 có nút tự sửa bảo toàn sắc độ và xuất @theme Tailwind v4.',
          'Perceptually uniform 11-shade OKLCH color scale generator with WCAG 2.1 AA/AAA contrast matrix, hue-preserving 1-click auto-fix, glass/shadow studio, and Tailwind v4 @theme export.',
        )}
        actions={
          <button
            type="button"
            onClick={handleDownloadCss}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold px-3.5 py-1.5 text-xs cursor-pointer"
          >
            <IconDownload className="w-3.5 h-3.5" />
            {t(lang, 'Tải file .CSS', 'Download .CSS')}
          </button>
        }
      />

      {/* Brand Seed Controls + 11-Shade OKLCH Strip */}
      <Panel
        title={t(lang, '1. Màu gốc & Dải 11 sắc độ OKLCH (50 – 950)', '1. Seed Color & 11-Shade OKLCH Scale (50–950)')}
        className="mb-5"
        right={
          <span className="font-mono-num text-[11px] text-cyan-500">
            oklch({(brandOklch.l * 100).toFixed(1)}% {brandOklch.c.toFixed(3)} {brandOklch.h.toFixed(1)})
          </span>
        }
      >
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={normalizedBrand}
              onChange={(e) => {
                setBrandHex(e.target.value);
                setFgHex(e.target.value);
              }}
              aria-label="Pick brand hex color"
              className="w-10 h-10 rounded-lg border border-[var(--border-hairline)] bg-transparent cursor-pointer"
            />
            <input
              type="text"
              value={brandHex}
              onChange={(e) => setBrandHex(e.target.value)}
              className="input-pro rounded-lg px-2.5 py-2 font-mono-num text-xs w-28"
            />
          </div>

          <input
            type="text"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder="token name"
            className="input-pro rounded-lg px-2.5 py-2 font-mono-num text-xs w-32"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {BRAND_SEEDS.map((seed) => (
              <button
                key={seed.name}
                type="button"
                onClick={() => {
                  setBrandHex(seed.hex);
                  setTokenName(seed.name);
                  setFgHex(seed.hex);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: seed.hex }} />
                <span className="font-mono-num">{seed.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11 gap-2">
          {scale.map((shade) => (
            <button
              key={shade.step}
              type="button"
              onClick={() => setFgHex(shade.hex)}
              className="group rounded-lg overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
              title={`Click to test ${shade.hex} in WCAG Lab`}
            >
              <div
                className="h-14 w-full flex items-end justify-between p-1.5"
                style={{ backgroundColor: shade.hex }}
              >
                <span
                  className="font-mono-num text-[10px] font-bold"
                  style={{ color: shade.contrastOnBlack >= shade.contrastOnWhite ? '#090b10' : '#ffffff' }}
                >
                  {shade.step}
                </span>
              </div>
              <div className="p-1.5 space-y-0.5">
                <div className="font-mono-num text-[11px] font-semibold text-[var(--text-primary)]">
                  {shade.hex}
                </div>
                <div className="font-mono-num text-[9px] text-[var(--text-muted)]">
                  W:{shade.contrastOnWhite} · B:{shade.contrastOnBlack}
                </div>
              </div>
            </button>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: WCAG 2.1 AA/AAA Matrix + Auto-Fix */}
        <div className="lg:col-span-6 space-y-4">
          <Panel
            title={t(lang, '2. Kiểm định WCAG 2.1 AA / AAA & Auto-Fix', '2. WCAG 2.1 Contrast Matrix & Hue-Preserving Auto-Fix')}
          >
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {t(lang, 'Màu chữ (Foreground)', 'Foreground Color')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={normalizeHex(fgHex)}
                    onChange={(e) => setFgHex(e.target.value)}
                    className="w-9 h-9 rounded border border-[var(--border-hairline)] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={fgHex}
                    onChange={(e) => setFgHex(e.target.value)}
                    className="input-pro flex-1 rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {t(lang, 'Màu nền (Background)', 'Background Color')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={normalizeHex(bgHex)}
                    onChange={(e) => setBgHex(e.target.value)}
                    className="w-9 h-9 rounded border border-[var(--border-hairline)] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={bgHex}
                    onChange={(e) => setBgHex(e.target.value)}
                    className="input-pro flex-1 rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <StatTile
                label="Contrast Ratio"
                value={`${currentRatio}:1`}
                sub={`Target AA >= 4.5 · AAA >= 7.0`}
                tone={gradeTone}
              />
              <StatTile
                label="WCAG 2.1 Grade"
                value={currentGrade}
                sub={currentGrade === 'FAIL' ? t(lang, 'Không đạt chuẩn đọc', 'Needs adjustment') : t(lang, 'Đạt chuẩn hiển thị', 'Accessible')}
                tone={gradeTone}
              />
            </div>

            {/* Live Typography Preview Card */}
            <div
              className="rounded-xl p-5 border border-[var(--border-strong)] mb-4 transition-colors"
              style={{ backgroundColor: normalizeHex(bgHex), color: normalizeHex(fgHex) }}
            >
              <div className="font-mono-num text-[11px] uppercase tracking-widest opacity-80">
                WCAG 2.1 LIVE SPECIMEN
              </div>
              <div className="font-display text-xl font-bold mt-1">
                TVT Precision Design System 2026
              </div>
              <p className="text-xs mt-1.5 leading-relaxed">
                {t(
                  lang,
                  'Kiểm tra độ rõ nét của chữ thường 14px và chữ lớn 20px ngay trên cặp màu bạn chọn.',
                  'Verify body copy readability (14px) and display heading legibility (20px) directly on your active pair.',
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleAutoFix(4.5)}
                className="rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
              >
                Auto-Fix WCAG AA (4.5:1)
              </button>
              <button
                type="button"
                onClick={() => handleAutoFix(7.0)}
                className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3 py-1.5 text-xs cursor-pointer"
              >
                Auto-Fix WCAG AAA (7.0:1)
              </button>
              <button
                type="button"
                onClick={() => {
                  const prevFg = fgHex;
                  setFgHex(bgHex);
                  setBgHex(prevFg);
                }}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs cursor-pointer"
              >
                {t(lang, 'Đảo màu', 'Swap Fg / Bg')}
              </button>
            </div>
          </Panel>

          <Panel title={t(lang, '3. Glassmorphism & Layered Elevation Tuner', '3. Glassmorphism & Layered Shadow Lab')}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[var(--text-secondary)]">Backdrop Blur</span>
                    <span className="font-mono-num">{blurPx}px</span>
                  </div>
                  <input type="range" min={0} max={32} value={blurPx} onChange={(e) => setBlurPx(Number(e.target.value))} className="w-full accent-cyan-500" />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[var(--text-secondary)]">Glass Opacity</span>
                    <span className="font-mono-num">{bgOpacity.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0.04} max={0.5} step={0.02} value={bgOpacity} onChange={(e) => setBgOpacity(Number(e.target.value))} className="w-full accent-cyan-500" />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[var(--text-secondary)]">Border Alpha</span>
                    <span className="font-mono-num">{borderOpacity.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0.05} max={0.6} step={0.02} value={borderOpacity} onChange={(e) => setBorderOpacity(Number(e.target.value))} className="w-full accent-cyan-500" />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[var(--text-secondary)]">Shadow Blur / Y / Layers</span>
                    <span className="font-mono-num">{shadowBlur}px · {shadowLayers}L</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input type="range" min={4} max={60} value={shadowBlur} onChange={(e) => setShadowBlur(Number(e.target.value))} className="accent-cyan-500" />
                    <input type="range" min={2} max={36} value={shadowY} onChange={(e) => setShadowY(Number(e.target.value))} className="accent-cyan-500" />
                    <input type="range" min={1} max={5} value={shadowLayers} onChange={(e) => setShadowLayers(Number(e.target.value))} className="accent-cyan-500" />
                  </div>
                </div>
              </div>

              <div
                className="relative rounded-xl h-44 p-4 flex items-center justify-center overflow-hidden"
                style={{
                  background: `radial-gradient(circle at 20% 20%, ${normalizedBrand}, transparent 55%), radial-gradient(circle at 80% 80%, #06b6d4, #090b10 70%)`,
                }}
              >
                <div
                  className="w-full rounded-xl p-4 text-white"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${normalizedBrand} ${Math.round(bgOpacity * 100)}%, transparent)`,
                    backdropFilter: `blur(${blurPx}px) saturate(160%)`,
                    border: `1px solid rgba(255,255,255,${borderOpacity})`,
                  }}
                >
                  <div className="font-mono-num text-[10px] uppercase tracking-widest opacity-80">
                    SURFACE TOKEN
                  </div>
                  <div className="font-display text-sm font-bold mt-0.5">Glass & Elevation</div>
                  <div className="text-[11px] opacity-80 mt-1">
                    blur({blurPx}px) · {shadowLayers} shadow layers
                  </div>
                </div>
              </div>
            </div>
          </Panel>
        </div>

        {/* Right: Code Export */}
        <div className="lg:col-span-6">
          <Panel
            title={t(lang, 'Xuất mã Design Tokens', 'Production CSS / Tailwind v4 Export')}
            right={
              <div className="flex items-center gap-2">
                <SegmentedTabs<ExportTab>
                  value={exportTab}
                  onChange={setExportTab}
                  options={[
                    { value: 'tailwind4', label: 'Tailwind v4 @theme' },
                    { value: 'cssvars', label: ':root Vars' },
                    { value: 'effects', label: 'Glass/Shadow' },
                  ]}
                />
                <CopyButton text={activeExportCode} label="Copy" copiedLabel="Copied" />
              </div>
            }
          >
            <pre className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-4 font-mono-num text-xs leading-relaxed overflow-x-auto max-h-[540px] text-[var(--text-primary)]">
              <code>{activeExportCode}</code>
            </pre>
          </Panel>
        </div>
      </div>
    </div>
  );
}
