export type SparkPath = { line: string; area: string; points: { x: number; y: number }[]; last: { x: number; y: number } };

const r = (n: number) => Math.round(n * 100) / 100;

/**
 * SVG path for a tiny trend line: the series scaled into `width` x `height` (smallest value at the bottom, `pad` px of
 * headroom), joined by a smooth curve, plus a closed area under it for a gradient fill. Null when there is no trend to draw.
 */
export function sparkPath(values: number[], width: number, height: number, pad = 3): SparkPath | null {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const step = width / (values.length - 1);
  const points = values.map((v, i) => ({
    x: r(i * step),
    y: r(span === 0 ? height / 2 : height - pad - ((v - min) / span) * (height - pad * 2)),
  }));

  // Catmull-Rom to cubic Bezier, so the line is smooth without overshooting wildly.
  let line = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: r(p1.x + (p2.x - p0.x) / 6), y: r(p1.y + (p2.y - p0.y) / 6) };
    const c2 = { x: r(p2.x - (p3.x - p1.x) / 6), y: r(p2.y - (p3.y - p1.y) / 6) };
    line += ` C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`;
  }
  return { line, area: `${line} L${width},${height} L0,${height} Z`, points, last: points[points.length - 1] };
}
