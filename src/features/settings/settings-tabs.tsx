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
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <TabsList variant="line" className="h-10 w-max min-w-full justify-start gap-1 border-b p-0 pb-0">
          {SETTINGS_TABS.map((k) => (
            <TabsTrigger key={k} value={k} className="h-10 flex-none px-3.5 text-sm data-active:text-primary! group-data-[variant=line]/tabs-list:data-active:after:bg-primary group-data-horizontal/tabs:after:bottom-0 data-[value=danger]:text-destructive/80">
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
