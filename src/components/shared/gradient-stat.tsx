import type { LucideIcon } from "lucide-react";

export type StatPalette = "green" | "red" | "blue" | "orange" | "purple" | "gold";

const PALETTE: Record<StatPalette, [string, string]> = {
  green: ["#1fb584", "#0b6b52"],
  red: ["#f0624d", "#a62b4a"],
  blue: ["#4f6ff0", "#2c3fa8"],
  orange: ["#f0a23d", "#b3591f"],
  purple: ["#9b6bf0", "#5a35b0"],
  gold: ["#e8b84a", "#a87a1c"],
};

/** A headline number on a colourful gradient card with a white icon chip: the summary cards used across the app. */
export function GradientStat({ label, icon: Icon, palette, children, footnote }: {
  label: string;
  icon: LucideIcon;
  palette: StatPalette;
  /** The value, usually wrapped in PrivateAmount so the privacy toggle hides it. */
  children: React.ReactNode;
  footnote?: React.ReactNode;
}) {
  const [from, to] = PALETTE[palette];
  return (
    <div
      className="relative isolate overflow-hidden rounded-[1.4rem] p-4 text-white shadow-[0_12px_22px_-16px_var(--c)] sm:p-5"
      style={{ "--c": from, background: `radial-gradient(110% 90% at 100% 0%, color-mix(in oklch, ${from} 70%, white 16%) 0%, transparent 58%), linear-gradient(150deg, ${from}, ${to})` } as React.CSSProperties}
    >
      <span className="pointer-events-none absolute -end-10 -top-12 -z-10 size-32 rounded-full bg-white/12" aria-hidden="true" />
      <span className="pointer-events-none absolute -bottom-14 -start-8 -z-10 size-32 rounded-full bg-black/10" aria-hidden="true" />
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-white/85">{label}</p>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/20 ring-1 ring-white/25">
          <Icon className="size-[1.1rem]" aria-hidden="true" />
        </span>
      </div>
      <p className="num font-display mt-4 text-[1.6rem] font-extrabold leading-none tracking-tight sm:text-3xl">{children}</p>
      {footnote && <p className="mt-2 text-xs text-white/75">{footnote}</p>}
    </div>
  );
}
