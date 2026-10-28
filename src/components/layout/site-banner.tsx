import { InfoIcon, WrenchIcon } from "lucide-react";
import { getSettings, bannerFor } from "@/lib/settings";
import { cn } from "@/lib/utils";

/** Site-wide notice set by an admin (announcement or maintenance). Renders nothing when there is none. */
export async function SiteBanner({ locale }: { locale: string }) {
  const banner = bannerFor(await getSettings(), locale);
  if (!banner) return null;
  const Icon = banner.kind === "maintenance" ? WrenchIcon : InfoIcon;
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-center gap-2 px-4 py-2 text-center text-sm font-medium",
        banner.level === "warning" ? "bg-[var(--hue-gold)] text-[oklch(0.25_0.05_70)]" : "bg-primary text-primary-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span>{banner.text}</span>
    </div>
  );
}
