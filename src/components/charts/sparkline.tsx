import { useId } from "react";
import { cn } from "@/lib/utils";
import { sparkPath } from "./sparkline-path";

/**
 * A tiny trend line with a soft fill, drawn on the server as plain SVG (no chart library, no client code). Decorative:
 * the number next to it is the information, so it is hidden from assistive technology.
 */
export function Sparkline({
  data,
  color = "var(--primary)",
  className,
  fill = true,
  width = 120,
  height = 40,
  endDot = false,
}: {
  data: number[];
  color?: string;
  className?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  /** A glowing dot on the last point (the newest value). */
  endDot?: boolean;
}) {
  const id = useId();
  const path = sparkPath(data, width, height);
  if (!path) return null;
  const svg = (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn("spark-reveal block w-full overflow-visible", className)} aria-hidden="true" focusable="false">
      {fill && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={path.area} fill={`url(#${id})`} />
        </>
      )}
      <path d={path.line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
  if (!endDot) return svg;
  return (
    <div className="relative">
      {svg}
      <span
        className="absolute end-0 size-2.5 translate-x-1/2 -translate-y-1/2 rounded-full ring-4"
        style={{ top: `${(path.last.y / height) * 100}%`, background: color, ["--tw-ring-color" as string]: `color-mix(in oklch, ${color} 30%, transparent)` }}
        aria-hidden="true"
      />
    </div>
  );
}
