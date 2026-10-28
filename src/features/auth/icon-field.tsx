import type { LucideIcon } from "lucide-react";

/** Positions a leading icon inside an input. The input itself needs `ps-10`. */
export function IconField({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      {children}
    </div>
  );
}
