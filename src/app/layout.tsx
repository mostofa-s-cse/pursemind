import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Anek_Bangla, Baloo_Da_2, Geist_Mono, Hind_Siliguri, IBM_Plex_Sans, Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";
import { I18nProvider } from "next-i18next/client";
import { ThemeProvider } from "next-themes";
import { AppToaster } from "@/components/app-toaster";
import { ConnectionStatus } from "@/components/connection-status";
import { SiteBanner } from "@/components/layout/site-banner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getResources, getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import "./globals.css";
import "./skin-bazaar.css";
import { parseSkin, SKIN_COOKIE } from "@/lib/skin";
import { APP_NAME } from "@/lib/brand";

// Fewer weights and subsets mean fewer font files on every first visit; the browser uses the nearest weight for a missing one.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

// The main text face for both languages. Anek Bangla is a modern, even-weight face made for screens (it replaced Hind
// Siliguri for Bangla and IBM Plex for English, so the two languages look like one design). IBM Plex stays as a fallback.
const bengali = Anek_Bangla({
  variable: "--font-bengali",
  subsets: ["bengali", "latin"], // its Latin letters match its Bangla, so English and Bangla read as one family
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Bangla digits in many faces are small and slanted ("১" above all) and hard to read in money. Noto Sans Bengali has
// upright ones, so this face is limited by `unicode-range` to the ten digits (U+09E6-09EF) and everything else stays Anek.
const bengaliDigits = localFont({
  src: "./fonts/noto-sans-bengali-digits-var.woff2", // the full face was 105 KB; this one holds just the ten digits (4 KB)
  variable: "--font-bengali-digits",
  weight: "400 700",
  display: "swap",
  adjustFontFallback: false, // its generated fallback face has no unicode-range and would catch every character
  declarations: [{ prop: "unicode-range", value: "U+09E6-09EF" }],
});

// Display face for marketing headlines; Bangla text falls through to Anek Bangla.
const display = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  preload: false, // marketing headlines only; the app does not use it
});

// Latin faces of the "Sunrise Bazaar" skin (Settings > Appearance); Bangla stays Anek Bangla in every skin. Not preloaded: the browser only downloads
// them when the skin is on, because the default "lite" skin never references them.
const baloo = Baloo_Da_2({
  variable: "--font-baloo",
  subsets: ["latin"], // Latin only: Bangla text falls through to Anek Bangla in the font stack
  weight: ["500", "600", "700", "800"],
  display: "swap",
  preload: false,
});
const hind = Hind_Siliguri({
  variable: "--font-hind",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const CLIENT_NAMESPACES = ["common", "finance", "settings", "auth", "reports", "ai"];

const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false, display: "swap" });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: `${APP_NAME}: manage your money with intelligence. Personal finance and wallet management for Bangladesh.`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1324" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { i18n, lng } = await getT();
  // Only the namespaces client components use, and only this language: the server keeps every namespace it ever loaded
  // (legal pages, landing) and would otherwise send all of them, in both languages, with every page.
  const resources = getResources(i18n, CLIENT_NAMESPACES, [lng]);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const { defaults } = await getSettings();
  const skin = parseSkin((await cookies()).get(SKIN_COOKIE)?.value);

  // Extensions (Grammarly, ColorZilla, password managers) add attributes to <body> before React loads; that is not our bug.
  return (
    <I18nProvider language={lng} resources={resources}>
      <html lang={lng} data-skin={skin} data-scroll-behavior="smooth" suppressHydrationWarning className={`${plex.variable} ${bengali.variable} ${bengaliDigits.variable} ${display.variable} ${mono.variable} ${baloo.variable} ${hind.variable}`}>
        <body suppressHydrationWarning>
          <ThemeProvider attribute="class" defaultTheme={defaults.theme} enableSystem disableTransitionOnChange nonce={nonce}>
            <TooltipProvider delay={150}>
              <SiteBanner locale={lng} />
              {children}
            </TooltipProvider>
            <AppToaster />
            <ConnectionStatus />
          </ThemeProvider>
        </body>
      </html>
    </I18nProvider>
  );
}
