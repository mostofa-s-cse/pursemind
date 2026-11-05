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
}: {
  data: number[];
  color?: string;
  className?: string;
  fill?: boolean;
  width?: number;
  height?: number;
}) {
  const id = useId();
  const path = sparkPath(data, width, height);
  if (!path) return null;
  return (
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
}
