import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  className,
  titleClassName,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
  /** For a page whose title is already said elsewhere (the phone header greets by name): sr-only on phones, say. */
  titleClassName?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0 space-y-1">
        <h1 className={cn("text-balance text-[2rem] font-bold leading-[1.1] tracking-tight sm:text-[1.7rem] sm:font-semibold", titleClassName)}>{title}</h1>
        {description && <p className="max-w-prose text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
