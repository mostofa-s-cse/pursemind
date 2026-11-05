"use client";

import * as React from "react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Option = { value: string; label: React.ReactNode; disabled?: boolean };
type Group = { label?: React.ReactNode; options: Option[] };

// base-ui treats an empty string as "no value"; keep "" usable as a real choice ("All accounts", "No category").
const EMPTY = "__empty__";
const toInner = (v: string | null | undefined) => (v === "" || v == null ? EMPTY : v);
const toOuter = (v: string | null) => (v === EMPTY || v == null ? "" : v);

/** Reads `<option>` / `<optgroup>` children so call sites keep the familiar native-select markup. */
function parse(children: React.ReactNode): Group[] {
  const groups: Group[] = [{ options: [] }];
  const add = (node: React.ReactNode, into: Group) =>
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement<{ value?: string | number; children?: React.ReactNode; disabled?: boolean; label?: React.ReactNode }>(child)) return;
      if (child.type === React.Fragment) return add(child.props.children, into);
      if (child.type === "optgroup") {
        const g: Group = { label: child.props.label, options: [] };
        groups.push(g);
        return add(child.props.children, g);
      }
      if (child.type === "option") into.options.push({ value: String(child.props.value ?? ""), label: child.props.children, disabled: child.props.disabled });
    });
  add(children, groups[0]);
  return groups.filter((g) => g.options.length);
}

/**
 * shadcn Select with a native-select-shaped API: give it `<option>` children and a string value. Use `onValueChange`
 * (or wire it through react-hook-form's Controller). `name` posts the value with a plain HTML form.
 */
export function AppSelect({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  onBlur,
  disabled,
  placeholder,
  className,
  icon: Icon,
  children,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}: {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  /** A small icon shown at the start of the field, like the search box and the date pickers have. */
  icon?: LucideIcon;
  children: React.ReactNode;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
}) {
  const groups = React.useMemo(() => parse(children), [children]);
  const items = React.useMemo(() => groups.flatMap((g) => g.options).map((o) => ({ value: toInner(o.value), label: o.label })), [groups]);

  // base-ui renders a hidden <input> next to the trigger for form posts; keep it out of the layout so the select lines up
  // with buttons and inputs beside it.
  return (
    <div className="relative [&>input]:absolute [&>input]:bottom-0 [&>input]:start-0">
      {Icon && <Icon className="pointer-events-none absolute start-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />}
      <Select
        name={name}
        items={items}
        value={value === undefined ? undefined : toInner(value)}
        defaultValue={defaultValue === undefined ? undefined : toInner(defaultValue)}
        onValueChange={(v) => onValueChange?.(toOuter(v as string | null))}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          onBlur={onBlur}
          aria-invalid={ariaInvalid}
          aria-label={ariaLabel}
          className={cn("h-10 w-full bg-background px-3 data-[size=default]:h-10 dark:bg-input/30", Icon && "ps-9", className)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="max-h-72 rounded-xl p-1">
          {groups.map((g, i) => (
            <SelectGroup key={i} className="p-0">
              {g.label && <SelectLabel>{g.label}</SelectLabel>}
              {g.options.map((o) => (
                <SelectItem key={o.value} value={toInner(o.value)} disabled={o.disabled} className="min-h-9 rounded-lg px-2.5 py-1.5">
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
