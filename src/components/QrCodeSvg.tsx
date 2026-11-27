import { useMemo } from 'react';
import QRCode from 'qrcode';

export function buildQrPathData(
  value: string,
  margin = 2,
): { viewBoxSize: number; pathData: string } {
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
