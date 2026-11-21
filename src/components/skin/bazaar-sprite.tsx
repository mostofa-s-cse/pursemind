// The icon, logo, avatar and gradient sprite of the "Sunrise Bazaar" skin, copied from design/bazaar-v3-glass-lite.html.
// Fixed markup of our own (no user data), rendered once by the Bazaar shell; the design refers to it with <use href="#i-home"> etc.
const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="lgw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E2427F"/><stop offset="1" stop-color="#C81F67"/></linearGradient>
<linearGradient id="avg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD36B"/><stop offset="1" stop-color="#FF6B4A"/></linearGradient>
<linearGradient id="bl1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF6B4A" stop-opacity=".6"/><stop offset="1" stop-color="#FFB627" stop-opacity="0"/></linearGradient>
<linearGradient id="bl2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C81F67" stop-opacity=".38"/><stop offset="1" stop-color="#FF6B4A" stop-opacity="0"/></linearGradient>
<linearGradient id="spf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B5D5B" stop-opacity=".32"/><stop offset="1" stop-color="#0B5D5B" stop-opacity="0"/></linearGradient>
<linearGradient id="spfN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2DD4BF" stop-opacity=".4"/><stop offset="1" stop-color="#2DD4BF" stop-opacity="0"/></linearGradient>
<linearGradient id="gsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD36B"/><stop offset="1" stop-color="#FFEBC2"/></linearGradient>
<linearGradient id="gw1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1DB3A8"/><stop offset="1" stop-color="#0B5D5B"/></linearGradient>
<symbol id="logo" viewBox="0 0 48 48"><rect x="4" y="13" width="40" height="30" rx="10" fill="url(#lgw)"/><path d="M9 14L30 5l4 9z" fill="#FFB627"/><path d="M28 28h16v10H28a5 5 0 0 1 0-10z" fill="#FFF4DF"/><circle cx="33" cy="33" r="2.4" fill="#C81F67"/><path d="M12 25h13" stroke="#fff" stroke-opacity=".6" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1 5.5"/></symbol>
<symbol id="avatar" viewBox="0 0 48 48"><rect width="48" height="48" fill="url(#avg)"/><path d="M6 48c1-11 8-16 18-16s17 5 18 16z" fill="#0B5D5B"/><path d="M19 32l5 6 5-6" fill="none" stroke="#FFF4DF" stroke-width="2"/><path d="M24 39v8" stroke="#FFB627" stroke-dasharray="1.5 3" stroke-width="2"/><rect x="21" y="25" width="6" height="8" rx="3" fill="#A96E4B"/><circle cx="24" cy="20" r="8.5" fill="#B87A55"/><path d="M15.5 19c0-6 4-9 8.5-9s8.5 3 8.5 9c-2-3-5-4-8.5-4s-6.5 1-8.5 4z" fill="#17292B"/></symbol>
<symbol id="alpona" viewBox="-100 -100 200 200"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle r="96" stroke-dasharray="1 7"/><circle r="86"/><circle r="30"/><circle r="10" fill="currentColor"/><path id="pt" d="M0-84C17-66 17-50 0-34 -17-50 -17-66 0-84z"/><use href="#pt" transform="rotate(30)"/><use href="#pt" transform="rotate(60)"/><use href="#pt" transform="rotate(90)"/><use href="#pt" transform="rotate(120)"/><use href="#pt" transform="rotate(150)"/><use href="#pt" transform="rotate(180)"/><use href="#pt" transform="rotate(210)"/><use href="#pt" transform="rotate(240)"/><use href="#pt" transform="rotate(270)"/><use href="#pt" transform="rotate(300)"/><use href="#pt" transform="rotate(330)"/><path id="pt2" d="M0-30C6-24 6-18 0-12-6-18-6-24 0-30z"/><use href="#pt2" transform="rotate(45)"/><use href="#pt2" transform="rotate(90)"/><use href="#pt2" transform="rotate(135)"/><use href="#pt2" transform="rotate(180)"/><use href="#pt2" transform="rotate(225)"/><use href="#pt2" transform="rotate(270)"/><use href="#pt2" transform="rotate(315)"/></g></symbol>
<symbol id="i-home" viewBox="0 0 24 24"><path class="d" d="M5 10.5l7-6 7 6V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M3 11.5l9-7.5 9 7.5M10 20v-5h4v5"/></symbol>
<symbol id="i-list" viewBox="0 0 24 24"><path class="d" d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></symbol>
<symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
<symbol id="i-chart" viewBox="0 0 24 24"><rect class="d" x="4" y="12" width="4" height="8" rx="1"/><rect class="d" x="10" y="7" width="4" height="13" rx="1"/><rect class="d" x="16" y="3" width="4" height="17" rx="1"/></symbol>
<symbol id="i-grid" viewBox="0 0 24 24"><rect class="d" x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect class="d" x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></symbol>
<symbol id="i-target" viewBox="0 0 24 24"><circle class="d" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/></symbol>
<symbol id="i-wallet" viewBox="0 0 24 24"><rect class="d" x="3" y="6" width="18" height="14" rx="3.5"/><path d="M3 10h18M16 15h2M6 6l10-3 1 3"/></symbol>
<symbol id="i-bell" viewBox="0 0 24 24"><path class="d" d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/></symbol>
<symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle class="d" cx="12" cy="12" r="3"/></symbol>
<symbol id="i-eyeoff" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.7C3.9 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></symbol>
<symbol id="i-chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></symbol>
<symbol id="i-cal" viewBox="0 0 24 24"><rect class="d" x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></symbol>
<symbol id="i-up" viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></symbol>
<symbol id="i-down" viewBox="0 0 24 24"><path d="M7 7l10 10M17 9v8H9"/></symbol>
<symbol id="i-swap" viewBox="0 0 24 24"><path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></symbol>
<symbol id="i-sun" viewBox="0 0 24 24"><circle class="d" cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></symbol>
<symbol id="i-moon" viewBox="0 0 24 24"><path class="d" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></symbol>
<symbol id="i-auto" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path class="d" d="M12 3.5a8.5 8.5 0 0 1 0 17z"/></symbol>
<symbol id="i-spark" viewBox="0 0 24 24"><path class="d" d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></symbol>
<symbol id="i-food" viewBox="0 0 24 24"><path class="d" d="M3 12h18a9 9 0 0 1-18 0z"/><path d="M8 4c0 1.5 1.5 1.5 1.5 3M12 3c0 1.5 1.5 1.5 1.5 3M16 4c0 1.5 1.5 1.5 1.5 3"/></symbol>
<symbol id="i-bus" viewBox="0 0 24 24"><rect class="d" x="4" y="4" width="16" height="13" rx="3.5"/><path d="M4 11h16M8 20v-3M16 20v-3M8 14.5h.01M16 14.5h.01"/></symbol>
<symbol id="i-basket" viewBox="0 0 24 24"><path class="d" d="M4 10h16l-1.6 9a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z"/><path d="M8 10l3-6M16 10l-3-6M10 14v3M14 14v3"/></symbol>
<symbol id="i-building" viewBox="0 0 24 24"><path class="d" d="M4 21V8l8-5 8 5v13z"/><path d="M9 21v-6h6v6M9 10h2M13 10h2"/></symbol>
<symbol id="i-note" viewBox="0 0 24 24"><rect class="d" x="2.5" y="6" width="19" height="12" rx="3"/><circle cx="12" cy="12" r="2.8"/><path d="M6 10v4M18 10v4"/></symbol>
<symbol id="i-bag" viewBox="0 0 24 24"><path class="d" d="M5 8h14l1 12H4z"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/></symbol>
<symbol id="i-bolt" viewBox="0 0 24 24"><path class="d" d="M13 2L4 14h7l-1 8 9-12h-7z"/></symbol>
<symbol id="i-plane" viewBox="0 0 24 24"><path class="d" d="M21 3L3 10.5l6.5 2.5L12 20z"/><path d="M21 3L9.5 13"/></symbol>
<symbol id="i-bank" viewBox="0 0 24 24"><path class="d" d="M3 9l9-5 9 5z"/><path d="M5 20h14M6 11v6M10 11v6M14 11v6M18 11v6"/></symbol>
<symbol id="i-phone" viewBox="0 0 24 24"><rect class="d" x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></symbol>
<symbol id="i-jar" viewBox="0 0 24 24"><path class="d" d="M7 7h10l1 3v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9z"/><path d="M8 4h8v3H8zM9 14h6"/></symbol>
<symbol id="i-contactless" viewBox="0 0 24 24"><path d="M8 7a7 7 0 0 1 0 10M12 4.5a11 11 0 0 1 0 15M16 2a15 15 0 0 1 0 20"/></symbol>
<linearGradient id="gskN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101A4C"/><stop offset=".6" stop-color="#4B2F6E"/><stop offset="1" stop-color="#9A4A6A"/></linearGradient>
<symbol id="i-trash" viewBox="0 0 24 24"><path class="d" d="M6 8h12l-1 12H7z"/><path d="M4 8h16M9 8V5h6v3M10 12v5M14 12v5"/></symbol>
<symbol id="i-alert" viewBox="0 0 24 24"><path class="d" d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></symbol>
<symbol id="i-info" viewBox="0 0 24 24"><circle class="d" cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8h.01"/></symbol>
<symbol id="i-error" viewBox="0 0 24 24"><circle class="d" cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></symbol>
<symbol id="i-ok" viewBox="0 0 24 24"><circle class="d" cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></symbol>
<symbol id="i-logout" viewBox="0 0 24 24"><path class="d" d="M4 4h8v16H4z"/><path d="M16 8l4 4-4 4M20 12H10"/></symbol>
<symbol id="i-globe" viewBox="0 0 24 24"><circle class="d" cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></symbol>
<symbol id="i-wifioff" viewBox="0 0 24 24"><path d="M3 3l18 18M5 10a10 10 0 0 1 4-2.4M19 10a10 10 0 0 0-5-3M8.5 13.5a5 5 0 0 1 3-1.4M15.5 13.5a5 5 0 0 0-1.5-1M12 18h.01"/></symbol>
</defs>
</svg>`;

export function BazaarSprite() {
  return <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: SPRITE }} />;
}
