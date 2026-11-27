import { z } from "zod";
import { isoDate } from "@/lib/validation";

export const TODO_TITLE_MAX = 200;

export const todoSchema = z.object({
  title: z.string().trim().min(1, "validation.nameRequired").max(TODO_TITLE_MAX, "validation.tooLong"),
  dueDate: z
    .union([isoDate, z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
});

export type TodoFormInput = z.input<typeof todoSchema>;
