import { cn } from "@/lib/utils";

export function StatCard({
  label,
  icon,
  tone = "neutral",
  children,
  footnote,
}: {
  label: string;
  icon: React.ReactNode;
  tone?: "income" | "expense" | "gold" | "neutral";
  children: React.ReactNode;
  footnote?: React.ReactNode;
}) {
  return (
    <div className="card-lift rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span
          className={cn(
            "grid size-9 place-items-center rounded-xl [&_svg]:size-4.5",
            tone === "income" && "bg-income/12 text-income",
            tone === "expense" && "bg-expense/12 text-expense",
            tone === "gold" && "bg-gold/20 text-accent-foreground",
            tone === "neutral" && "bg-muted text-muted-foreground",
          )}
        >
          {icon}
        </span>
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight">{children}</div>
      {footnote && <div className="mt-1 text-xs text-muted-foreground">{footnote}</div>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel-surface rounded-3xl border bg-card p-4 sm:p-5", className)}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
