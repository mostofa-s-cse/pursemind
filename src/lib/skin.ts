/**
 * Visual style ("skin") of the app. It is separate from the light/dark mode (next-themes): every skin has both modes.
 *  - `lite`: the original calm emerald, ink and gold look.
 *  - `bazaar`: "Sunrise Bazaar", warm saffron, coral and teal with stitched cards and a market awning.
 * The choice lives in a cookie so the server can put it on <html data-skin> and the first paint is already right.
 */
export const SKINS = ["lite", "bazaar"] as const;
export type Skin = (typeof SKINS)[number];

export const DEFAULT_SKIN: Skin = "lite";
export const SKIN_COOKIE = "pm-skin";
export const SKIN_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Anything that is not a known skin (missing, edited by hand, an old value) falls back to the default. */
export function parseSkin(value: string | null | undefined): Skin {
  return SKINS.find((s) => s === value) ?? DEFAULT_SKIN;
}
