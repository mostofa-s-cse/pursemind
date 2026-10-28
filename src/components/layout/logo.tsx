import { cn } from "@/lib/utils";

export function LogoMark({ className, showName = true }: { className?: string; showName?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[oklch(0.78_0.15_163)] to-[oklch(0.5_0.11_165)] text-lg font-bold text-[oklch(0.15_0.03_258)] shadow-sm">
        ৳
      </span>
      {showName && <span className="text-lg">Hisabai</span>}
    </span>
  );
}
