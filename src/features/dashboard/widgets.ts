import { z } from "zod";

/**
 * The dashboard's optional widgets. The balance card is not on the list: a dashboard without it would be empty.
 * Order here is the order of the customise dialog.
 */
export const WIDGET_IDS = [
  "health",
  "setup",
  "quick",
  "kpis",
  "insights",
  "summary",
  "cashflow",
  "upcoming",
  "budget",
  "categories",
  "pace",
  "recent",
  "goals",
  "debts",
  "heatmap",
  "weekday",
] as const;
export type WidgetId = (typeof WIDGET_IDS)[number];

/** The hidden widgets from the saved preferences (`profiles.dashboard_widgets`); anything unexpected is ignored. */
export function parseHidden(raw: unknown): WidgetId[] {
  const list = raw && typeof raw === "object" && "hidden" in raw ? (raw as { hidden: unknown }).hidden : null;
  if (!Array.isArray(list)) return [];
  const wanted = new Set(list.filter((x): x is string => typeof x === "string"));
  return WIDGET_IDS.filter((id) => wanted.has(id));
}

/** What to store: nothing at all for the default layout. */
export const toPrefs = (hidden: WidgetId[]): { hidden: WidgetId[] } | null => (hidden.length === 0 ? null : { hidden });

/** Validates what the customise dialog sends. */
export const widgetsInput = z.object({ hidden: z.array(z.enum(WIDGET_IDS)).max(WIDGET_IDS.length) });
