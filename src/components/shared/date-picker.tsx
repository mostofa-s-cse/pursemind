"use client";

import * as React from "react";
import { useT } from "next-i18next/client";
import type { DropdownProps } from "react-day-picker";
import { bn as bnLocale } from "react-day-picker/locale";
import { CalendarIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** "YYYY-MM-DD" <-> local Date (never via UTC, so the day cannot shift by a time zone). */
const parse = (s?: string | null) => {
  const m = s && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Month / year picker inside the calendar: shadcn Select instead of the browser's native list, so it matches the app.
 * react-day-picker hands us its options and an onChange that expects a select change event.
 */
function CalendarDropdown({ options = [], value, onChange, "aria-label": ariaLabel }: DropdownProps) {
  const items = options.map((o) => ({ value: String(o.value), label: o.label }));
  return (
    <Select
      items={items}
      value={value === undefined ? undefined : String(value)}
      onValueChange={(v) => onChange?.({ target: { value: String(v) } } as React.ChangeEvent<HTMLSelectElement>)}
    >
      <SelectTrigger aria-label={ariaLabel} size="sm" className="h-8 gap-1 border-0 bg-transparent px-2 font-medium shadow-none hover:bg-muted dark:bg-transparent">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-64 min-w-24 rounded-xl p-1">
        {options.map((o) => (
          <SelectItem key={o.value} value={String(o.value)} disabled={o.disabled} className="rounded-lg px-2.5 py-1.5">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * shadcn date picker (Popover + Calendar) with a plain "YYYY-MM-DD" string value, so it drops in where a native date
 * input was. `clearable` adds a reset button for optional dates. Month and year can be picked from dropdowns.
 */
export function DatePicker({
  id,
  value,
  onChange,
  onBlur,
  min,
  max,
  disabled,
  placeholder,
  clearable,
  className,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}: {
  id?: string;
  value?: string | null;
  onChange: (value: string) => void;
  onBlur?: () => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  placeholder?: string;
  clearable?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
}) {
  const { t, i18n } = useT("common");
  const lng = i18n.language;
  const [open, setOpen] = React.useState(false);
  const selected = parse(value);
  const from = parse(min);
  const to = parse(max);
  const thisYear = new Date().getFullYear();

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) onBlur?.();
      }}
    >
      {/* In narrow filter cells the date can be cut off; the full date shows in a tooltip on hover. */}
      <Tooltip disabled={!selected}>
        <TooltipTrigger render={<div className={cn("relative", className)} />}>
          <PopoverTrigger
            render={
              <Button
                id={id}
                type="button"
                variant="outline"
                disabled={disabled}
                aria-invalid={ariaInvalid}
                aria-label={ariaLabel}
                className={cn(
                  "h-10 w-full justify-start gap-2 bg-background px-3 text-start font-normal hover:bg-background dark:bg-input/30",
                  !selected && "text-muted-foreground",
                  clearable && selected && "pe-9",
                )}
              />
            }
          >
            <CalendarIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="truncate">{selected ? formatDate(value!, lng) : (placeholder ?? t("period.pickDate"))}</span>
          </PopoverTrigger>
          {clearable && selected && !disabled && (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label={t("actions.clear")}
              className="absolute end-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </TooltipTrigger>
        {selected && <TooltipContent side="top">{formatDate(value!, lng, "long")}</TooltipContent>}
      </Tooltip>
      <PopoverContent align="start" className="w-auto rounded-xl p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected ?? to ?? undefined}
          onSelect={(d) => {
            if (!d) return;
            onChange(iso(d));
            setOpen(false);
          }}
          disabled={[...(from ? [{ before: from }] : []), ...(to ? [{ after: to }] : [])]}
          captionLayout="dropdown"
          startMonth={new Date(thisYear - 15, 0)}
          endMonth={new Date(thisYear + 15, 11)}
          locale={lng === "bn" ? bnLocale : undefined}
          components={{ Dropdown: CalendarDropdown }}
          className="rounded-xl [--cell-size:--spacing(9)] [&_.rdp-dropdowns]:relative [&_.rdp-dropdowns]:z-10 [&_.rdp-nav]:pointer-events-none [&_.rdp-nav_button]:pointer-events-auto"
        />
      </PopoverContent>
    </Popover>
  );
}
