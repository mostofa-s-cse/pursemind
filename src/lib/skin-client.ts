import { SKIN_COOKIE, SKIN_COOKIE_MAX_AGE, type Skin } from "./skin";

/** Browser only: remember the skin in its cookie (the root layout reads it on the next request) and switch it on the page now. */
export function applySkin(skin: Skin) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${SKIN_COOKIE}=${skin}; path=/; max-age=${SKIN_COOKIE_MAX_AGE}; samesite=lax${secure}`;
  document.documentElement.dataset.skin = skin;
}
