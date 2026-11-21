import Link from "next/link";
import { getT } from "@/i18n/server";
import { UserMenu } from "@/components/layout/user-menu";
import { BazaarAddButton, BazaarBottomNav, BazaarLang, BazaarTheme, BazaarTopNav, Ico } from "./bazaar-chrome";
import { BazaarSprite } from "./bazaar-sprite";
import "@/app/skin-bazaar-design.css";

/**
 * The "Sunrise Bazaar" page frame, a copy of the design's: market awning, brand, top navigation, language, theme,
 * notifications, account and "Add transaction" in the top bar; the page in a centred column; a footer with the brand;
 * a floating bottom bar on phones. Used by AppShell instead of the sidebar layout when that skin is on.
 */
export async function BazaarShell({
  name,
  email,
  unread,
  avatarUrl = null,
  showAdmin = false,
  children,
}: {
  name: string;
  email: string;
  unread: number;
  avatarUrl?: string | null;
  showAdmin?: boolean;
  children: React.ReactNode;
}) {
  const { t } = await getT("common");
  const { t: tf } = await getT("finance");
  const { t: tl } = await getT("landing");

  return (
    <div className="bz bz-app">
      <BazaarSprite />
      <a href="#main" className="sr bz-skip">
        {t("nav.skip")}
      </a>
      <header>
        <div className="awning" aria-hidden="true" />
        <div className="bar">
          <Link href="/dashboard" className="brand" aria-label="PurseMind">
            <svg aria-hidden="true">
              <use href="#logo" />
            </svg>
            <span>PurseMind</span>
          </Link>
          <BazaarTopNav />
          <div className="top-act">
            <BazaarLang />
            <BazaarTheme />
            <Link href="/notifications" className="ib" aria-label={`${t("nav.notifications")}${unread ? ` (${unread})` : ""}`}>
              <Ico id="i-bell" />
              {unread > 0 && <span className="dot" />}
            </Link>
            <div className="ib av bz-user">
              <UserMenu name={name} email={email} avatarUrl={avatarUrl} showAdmin={showAdmin} />
            </div>
            <BazaarAddButton label={tf("transactions.add")} />
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="wrap @container/main">
        {children}
        <footer className="ft">
          <div className="row" aria-hidden="true" />
          <div className="brand">
            <svg aria-hidden="true">
              <use href="#logo" />
            </svg>
            <span>PurseMind</span>
          </div>
          <p>{tl("footer.tagline")}</p>
          <p className="ft-links">
            <Link href="/terms">{tl("footer.terms")}</Link>
            <Link href="/privacy">{tl("footer.privacy")}</Link>
          </p>
        </footer>
      </main>

      <BazaarBottomNav unread={unread} />
    </div>
  );
}
