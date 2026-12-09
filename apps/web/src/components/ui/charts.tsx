import { useId } from 'react';
import type { GoalRingProps, SparklineProps } from './ui.types';

// A small line of the last weeks under a number; the area under it fades out.
export const Sparkline = ({
  values,
  color,
  className,
  width = 72,
  height = 30,
}: SparklineProps) => {
  const id = useId();

  if (values.length < 2) {
    return null;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const points = values.map(
    (value, index) => [index * step, height - 3 - ((value - min) / span) * (height - 6)] as const,
  );
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const last = points.at(-1);

  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      className={className}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* On load the line draws itself from the left, then the area and the last point fade in. */}
      <polygon
        points={`0,${String(height)} ${line} ${String(width)},${String(height)}`}
        fill={`url(#${id})`}
        className="animate-fade [animation-delay:500ms]"
      />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray="1"
        className="animate-draw"
      />
      {last && (
        <circle
          cx={last[0]}
          cy={last[1]}
          r="3"
          fill={color}
          className="animate-fade [animation-delay:800ms]"
        />
      )}
    </svg>
  );
};

// The weekly goal as a gold ring with the share in the middle.
export const GoalRing = ({ share, label, size = 56 }: GoalRingProps) => {
  const id = useId();
  const radius = size / 2 - 6;
  const length = 2 * Math.PI * radius;
  const filled = Math.max(0, Math.min(1, share)) * length;

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      className="shrink-0"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd27a" />
          <stop offset="1" stopColor="#f08c00" />
        </linearGradient>
      </defs>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgb(255 255 255 / 0.1)"
        strokeWidth="6"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${filled.toFixed(1)} ${length.toFixed(1)}`}
        transform={`rotate(-90 ${String(size / 2)} ${String(size / 2)})`}
      />
      <text
        x={size / 2}
        y={size / 2 + 4.5}
        textAnchor="middle"
        fontSize="13"
        fontWeight="800"
        fill="#ffffff"
        fontFamily="Manrope, sans-serif"
      >
        {label}
      </text>
    </svg>
  );
};
