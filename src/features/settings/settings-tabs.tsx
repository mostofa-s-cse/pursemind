"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { parseSettingsTab, SETTINGS_TABS, type SettingsTab } from "./tabs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Settings sections as tabs; the active one is kept in `?tab=` so a refresh or shared link lands on it. */
export function SettingsTabs({ initial, labels, panels }: { initial: SettingsTab; labels: Record<SettingsTab, string>; panels: Record<SettingsTab, ReactNode> }) {
  const [tab, setTab] = useState<SettingsTab>(initial);

  const change = (value: unknown) => {
    const next = parseSettingsTab(String(value));
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };

  return (
    <Tabs value={tab} onValueChange={change} className="gap-5">
      <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {/* Same glass chips as the period filter on the dashboard. */}
        <TabsList variant="line" className="h-auto w-max min-w-full justify-start gap-2 p-0 py-1 group-data-horizontal/tabs:h-auto">
          {SETTINGS_TABS.map((k) => (
            <TabsTrigger
              key={k}
              value={k}
              className="h-9 flex-none self-auto rounded-xl border !border-foreground/10 !bg-foreground/[0.04] px-4 text-[0.82rem] font-medium text-muted-foreground backdrop-blur-md after:hidden hover:text-foreground dark:!border-white/10 dark:!bg-white/[0.06] data-active:!border-primary data-active:!bg-primary data-active:text-primary-foreground! dark:data-active:!border-primary dark:data-active:!bg-primary data-[value=danger]:text-destructive/80"
            >
              {labels[k]}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {SETTINGS_TABS.map((k) => (
        <TabsContent key={k} value={k} className="text-base">
          {panels[k]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
