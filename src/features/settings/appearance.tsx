"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useT } from "next-i18next/client";
import { toast } from "sonner";
import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Skin } from "@/lib/skin";
import { applySkin } from "@/lib/skin-client";

const MODES = [
  { value: "light", icon: SunIcon },
  { value: "dark", icon: MoonIcon },
  { value: "system", icon: MonitorIcon },
] as const;

// Fixed colours on purpose: a preview must look the same whichever skin is on right now.
const PREVIEW: Record<Skin, { page: string; card: string; bar: string[]; ink: string }> = {
  lite: { page: "linear-gradient(160deg,#fbfaf7,#f1efe8)", card: "#ffffff", bar: ["#2f9e78", "#e6b84a", "#2b3750"], ink: "#2b3750" },
  bazaar: { page: "linear-gradient(160deg,#ffefd2,#fff6e6)", card: "#fffcf6", bar: ["#ffb627", "#c81f67", "#0b5d5b"], ink: "#17292b" },
};

const SKIN_LIST: Skin[] = ["lite", "bazaar"];

/** Settings > Appearance: light/dark mode (next-themes) and the visual style (a cookie read by the root layout). */
export function AppearanceSettings({ initialSkin }: { initialSkin: Skin }) {
  const { t } = useT("settings");
  const { t: tc } = useT("common");
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [skin, setSkin] = useState<Skin>(initialSkin);
  // next-themes only knows the stored choice after mount; render nothing selected until then so server and client agree.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const pickSkin = (next: Skin) => {
    if (next === skin) return;
    applySkin(next);
    router.refresh(); // server-rendered parts (the dashboard hero artwork) read the cookie
    setSkin(next);
    toast.success(t("appearance.applied", { name: t(`appearance.${next}.name`) }));
  };

  return (
    <div className="space-y-7">
      <section aria-labelledby="mode-title" className="space-y-3">
        <div>
          <h3 id="mode-title" className="text-sm font-semibold">
            {t("appearance.modeTitle")}
          </h3>
          <p className="text-sm text-muted-foreground">{t("appearance.modeHint")}</p>
        </div>
        <div role="radiogroup" aria-labelledby="mode-title" className="inline-flex flex-wrap gap-2">
          {MODES.map(({ value, icon: Icon }) => {
            const on = mounted && theme === value;
            return (
              <label
                key={value}
                className={cn(
                  "relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                  on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted",
                )}
              >
                <input type="radio" name="mode" value={value} checked={on} onChange={() => setTheme(value)} className="sr-only" />
                <Icon className="size-4" aria-hidden="true" />
                {tc(`theme.${value}`)}
              </label>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="style-title" className="space-y-3">
        <div>
          <h3 id="style-title" className="text-sm font-semibold">
            {t("appearance.styleTitle")}
          </h3>
          <p className="text-sm text-muted-foreground">{t("appearance.styleHint")}</p>
        </div>
        <div role="radiogroup" aria-labelledby="style-title" className="grid gap-3 @2xl/main:grid-cols-2">
          {SKIN_LIST.map((value) => {
            const p = PREVIEW[value];
            const on = skin === value;
            return (
              <label
                key={value}
                className={cn(
                  "relative flex cursor-pointer flex-col gap-3 rounded-2xl border-2 p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                  on ? "border-primary bg-primary/5" : "border-border hover:border-foreground/30",
                )}
              >
                <input type="radio" name="skin" value={value} checked={on} onChange={() => pickSkin(value)} className="sr-only" />
                <div aria-hidden="true" className="flex h-28 items-end gap-2 overflow-hidden rounded-xl p-3" style={{ background: p.page }}>
                  <div className="flex h-full flex-1 flex-col justify-between rounded-lg p-2.5 shadow-sm" style={{ background: p.card }}>
                    <div className="h-2 w-1/2 rounded-full" style={{ background: p.ink, opacity: 0.8 }} />
                    <div className="flex h-12 items-end gap-1.5">
                      {p.bar.map((c, i) => (
                        <div key={c} className="w-4 rounded-t-sm" style={{ background: c, height: `${[55, 100, 38][i]}%` }} />
                      ))}
                    </div>
                  </div>
                  <div className="flex h-3/4 w-1/3 flex-col justify-end gap-1.5">
                    <div className="h-2 rounded-full" style={{ background: p.bar[0] }} />
                    <div className="h-2 w-2/3 rounded-full" style={{ background: p.bar[1] }} />
                  </div>
                </div>
                <div className="flex items-start justify-between gap-3 px-1">
                  <div>
                    <p className="font-semibold">{t(`appearance.${value}.name`)}</p>
                    <p className="text-sm text-muted-foreground">{t(`appearance.${value}.desc`)}</p>
                  </div>
                  {on && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
                      <CheckIcon className="size-3.5" aria-hidden="true" />
                      {t("appearance.current")}
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}
