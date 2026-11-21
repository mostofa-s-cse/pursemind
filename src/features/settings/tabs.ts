export const SETTINGS_TABS = ["profile", "appearance", "security", "categories", "backup", "danger"] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const parseSettingsTab = (v: string | undefined): SettingsTab => SETTINGS_TABS.find((t) => t === v) ?? "profile";
