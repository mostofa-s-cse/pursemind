"use client";

import * as React from "react";
import { useT } from "next-i18next/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + inline error wired with aria-describedby. */
export function Field({
  id,
  label,
  error,
  hint,
  optional,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="flex min-h-5 items-center gap-1.5 leading-none">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">({tc("state.optional")})</span>}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {t(error)}
        </p>
      )}
    </div>
  );
}

export const MoneyInput = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<"input"> & { currency?: string }
>(({ className, currency = "৳", ...props }, ref) => (
  <div className="relative">
    <span
      aria-hidden="true"
      className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground"
    >
      {currency}
    </span>
    <Input
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      className={cn("num h-10 ps-8 text-base", className)}
      {...props}
    />
  </div>
));
MoneyInput.displayName = "MoneyInput";

/** Accessible radio-group styled as a segmented control. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("grid auto-cols-fr grid-flow-col gap-2", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-10 rounded-xl border px-3 text-sm font-medium backdrop-blur-md transition-all active:scale-95",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm dark:border-primary"
                : "border-foreground/10 bg-foreground/[0.04] text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-white/[0.06]",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
