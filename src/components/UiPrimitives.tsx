import { useMemo, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { IconCheck, IconCopy } from './Icons';

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  downloadBlob(filename, blob);
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  className = '',
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
        copied
          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
      } ${className}`}
    >
      {copied ? <IconCheck className="w-3.5 h-3.5" /> : <IconCopy className="w-3.5 h-3.5" />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

export function buildQrPathData(value: string, margin = 2): { viewBoxSize: number; pathData: string } {
  try {
    const qr = QRCode.create(value || 'TVT-TOOLS', { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const viewBoxSize = count + margin * 2;
    const parts: string[] = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.modules.get(r, c)) {
          parts.push(`M${c + margin},${r + margin}h1v1h-1z`);
        }
      }
    }
    return { viewBoxSize, pathData: parts.join('') };
  } catch {
    return { viewBoxSize: 25, pathData: '' };
  }
}

export function buildQrStandaloneSvg(value: string, size = 360): string {
  const { viewBoxSize, pathData } = buildQrPathData(value, 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" shape-rendering="crispEdges"><rect width="${viewBoxSize}" height="${viewBoxSize}" fill="#ffffff"/><path d="${pathData}" fill="#090b10"/></svg>`;
}

export function QrCodeSvg({
  value,
  size = 200,
  className = '',
}: {
  value: string;
  size?: number;
  className?: string;
}) {
  const { viewBoxSize, pathData } = useMemo(() => buildQrPathData(value, 2), [value]);

  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-lg bg-white p-1.5 border border-slate-200 ${className}`}
      aria-label="EMVCo QR Matrix"
    >
      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className="w-full h-full block"
        shapeRendering="crispEdges"
        role="img"
        aria-label="QR Code"
      >
        <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
        <path d={pathData} fill="#090b10" />
      </svg>
    </div>
  );
}

export function ToolHeader({
  code,
  title,
  subtitle,
  accent = 'amber',
  actions,
}: {
  code: string;
  title: string;
  subtitle: string;
  accent?: 'amber' | 'cyan';
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 mb-5 hairline-b no-print">
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span
            className={`font-mono-num text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${
              accent === 'amber'
                ? 'text-amber-500 border-amber-500/30 bg-amber-500/10'
                : 'text-cyan-500 border-cyan-500/30 bg-cyan-500/10'
            }`}
          >
            ENGINE {code}
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            100% LOCAL CLIENT-SIDE
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-3xl">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  right,
  children,
  className = '',
}: {
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`surface-panel rounded-xl overflow-hidden ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-2 px-4 py-3 hairline-b bg-[var(--bg-elevated)]/60">
          {title && (
            <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {title}
            </h2>
          )}
          {right && <div className="flex items-center gap-2">{right}</div>}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function StatTile({
  label,
  value,
  sub,
  tone = 'default',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'amber' | 'cyan' | 'emerald' | 'rose';
}) {
  const toneClass =
    tone === 'amber'
      ? 'text-amber-500'
      : tone === 'cyan'
        ? 'text-cyan-500'
        : tone === 'emerald'
          ? 'text-emerald-500'
          : tone === 'rose'
            ? 'text-rose-500'
            : 'text-[var(--text-primary)]';

  return (
    <div className="surface-elevated rounded-lg px-3.5 py-3 min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] truncate">
        {label}
      </div>
      <div className={`font-mono-num text-lg sm:text-xl font-bold mt-1 truncate ${toneClass}`}>
        {value}
      </div>
      {sub && <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">{sub}</div>}
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap rounded-lg p-0.5 bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
              active
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-hairline)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
