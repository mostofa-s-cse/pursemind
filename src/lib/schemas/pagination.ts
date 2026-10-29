import { z } from "zod";

/** Server-side paging shared by the data tables: `?page=` (1-based) and `?size=` from the allowed sizes. */
export const PAGE_SIZES = [10, 25, 50, 100] as const;

export const pageParams = {
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
  size: z.coerce
    .number()
    .refine((n) => (PAGE_SIZES as readonly number[]).includes(n))
    .catch(PAGE_SIZES[1]),
};

/** Inclusive row range for Supabase `.range(from, to)`. */
export const pageRange = (page: number, size: number) => ({ from: (page - 1) * size, to: page * size - 1 });

/** A page past the end (rows deleted, bookmark) is clamped to the last page that exists. */
export const clampPage = (page: number, size: number, total: number) => Math.min(page, Math.max(1, Math.ceil(total / size)));
