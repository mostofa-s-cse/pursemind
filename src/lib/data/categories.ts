import "server-only";
import { cache } from "react";
import { requireUser } from "./session";
import type { Category } from "@/types/domain";

export const listCategories = cache(async (): Promise<Category[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
});

/** Localised category label: Bangla name when available and requested. */
export const categoryLabel = (c: Pick<Category, "name" | "name_bn"> | null | undefined, locale: string) =>
  !c ? "" : locale === "bn" && c.name_bn ? c.name_bn : c.name;
