import { getT } from "@/i18n/server";
import { BusyOverlay } from "@/components/shared/busy-overlay";

/**
 * Shown while a page that sits outside the signed-in shell is still loading, and for the first moments after signing
 * in: the shell itself (layout) needs the user and a few queries, and the per-page skeletons only start below it, so
 * without this the screen stays on the old page and looks stuck.
 */
export default async function Loading() {
  const { t } = await getT("common");
  return <BusyOverlay label={t("state.loading")} />;
}
