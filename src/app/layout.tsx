import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist_Mono, Hind_Siliguri, IBM_Plex_Sans, Plus_Jakarta_Sans } from "next/font/google";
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
import { APP_NAME } from "@/lib/brand";

// Fewer weights and subsets mean fewer font files on every first visit; the browser uses the nearest weight for a missing one.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

// IBM Plex has no Bengali glyphs; the stack falls through to this face.
const bengali = Hind_Siliguri({
  variable: "--font-bengali",
  subsets: ["bengali"], // Latin letters come from IBM Plex; this face is only for Bangla
  weight: ["400", "500", "600"],
  display: "swap",
});

// Hind Siliguri's Bangla digits are small and slanted ("১" above all) and hard to read in money. Noto Sans Bengali has
// upright ones, so this face is limited by `unicode-range` to the ten digits (U+09E6-09EF) and everything else stays Hind.
const bengaliDigits = localFont({
  src: "./fonts/noto-sans-bengali-digits-var.woff2", // the full face was 105 KB; this one holds just the ten digits (4 KB)
  variable: "--font-bengali-digits",
  weight: "400 700",
  display: "swap",
  adjustFontFallback: false, // its generated fallback face has no unicode-range and would catch every character
  declarations: [{ prop: "unicode-range", value: "U+09E6-09EF" }],
});

// Display face for marketing headlines; Bangla text falls through to Hind Siliguri.
const display = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  preload: false, // marketing headlines only; the app does not use it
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

  // Extensions (Grammarly, ColorZilla, password managers) add attributes to <body> before React loads; that is not our bug.
  return (
    <I18nProvider language={lng} resources={resources}>
      <html lang={lng} data-scroll-behavior="smooth" suppressHydrationWarning className={`${plex.variable} ${bengali.variable} ${bengaliDigits.variable} ${display.variable} ${mono.variable}`}>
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
