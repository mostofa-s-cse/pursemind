"use client";

import type { ComponentProps } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { AppSelect } from "./app-select";
import { DatePicker } from "./date-picker";

// TOut is the resolver's output type (useForm<Input, unknown, Values>), so forms with zod transforms fit too.
type Bound<T extends FieldValues, TOut extends FieldValues> = { control: Control<T, unknown, TOut>; name: FieldPath<T> };

/**
 * Form controls bound to react-hook-form in one line: `<FormSelect control={control} name="accountId">` instead of a
 * Controller with a render prop at every call site. Put them inside `<Field>` for the label and error, like an Input.
 */
export function FormSelect<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  ...props
}: Bound<T, TOut> & Omit<ComponentProps<typeof AppSelect>, "value" | "defaultValue" | "onValueChange" | "onBlur">) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => <AppSelect {...props} value={String(field.value ?? "")} onValueChange={field.onChange} onBlur={field.onBlur} />}
    />
  );
}

export function FormDate<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  ...props
}: Bound<T, TOut> & Omit<ComponentProps<typeof DatePicker>, "value" | "onChange" | "onBlur">) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => <DatePicker {...props} value={(field.value as string | null | undefined) ?? ""} onChange={field.onChange} onBlur={field.onBlur} />}
    />
  );
}
