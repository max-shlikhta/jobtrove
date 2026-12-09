import { useMemo } from 'react';
import { qrMatrix } from '@/lib/qr';
import type { QrCodeProps } from './profile.types';

// A QR code drawn as one SVG path, dark on white whatever the theme, with the quiet zone around it.
export const QrCode = ({ text, label, className }: QrCodeProps) => {
  const { size, path } = useMemo(() => {
    const modules = qrMatrix(text);
    const parts: string[] = [];
    modules.forEach((row, y) => {
      row.forEach((dark, x) => {
        if (dark) {
          parts.push(`M${String(x + 4)} ${String(y + 4)}h1v1h-1z`);
        }
      });
    });
    return { size: modules.length + 8, path: parts.join('') };
  }, [text]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
};
