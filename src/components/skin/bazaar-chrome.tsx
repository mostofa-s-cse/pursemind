"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { useChangeLanguage, useT } from "next-i18next/client";
import { LOCALES } from "@/i18n/config";
import { useTransactionForm } from "@/features/transactions/transaction-form";
import { useIsActive } from "@/components/layout/nav-links";

/** Sprite icon of the Bazaar skin (symbols live in BazaarSprite). */
export const Ico = ({ id, className = "ic", style }: { id: string; className?: string; style?: React.CSSProperties }) =>
  id === "i-laptop" ? (
    // Not in the design's sprite: drawn in the same duotone style (the "System" theme choice).
    <svg className={className} style={style} viewBox="0 0 24 24" aria-hidden="true">
      <rect className="d" x="4.5" y="5" width="15" height="10.5" rx="2" />
      <path d="M2.5 19h19M9.5 19h5" />
    </svg>
  ) : (
    <svg className={className} style={style} aria-hidden="true">
      <use href={`#${id}`} />
    </svg>
  );

/** The five pages in the top bar (as in the design); everything else is behind "More". */
const TOP = [
  { href: "/dashboard", key: "dashboard", icon: "i-home" },
  { href: "/transactions", key: "transactions", icon: "i-list" },
  { href: "/budgets", key: "budgets", icon: "i-wallet" },
  { href: "/goals", key: "goals", icon: "i-target" },
  { href: "/reports", key: "reports", icon: "i-chart" },
] as const;

const MORE = [
  { href: "/accounts", key: "accounts", icon: "i-bank" },
  { href: "/transfers", key: "transfers", icon: "i-swap" },
  { href: "/debts", key: "debts", icon: "i-note" },
  { href: "/recurring", key: "recurring", icon: "i-auto" },
  { href: "/calendar", key: "calendar", icon: "i-cal" },
  { href: "/ai", key: "ai", icon: "i-spark" },
  { href: "/notifications", key: "notifications", icon: "i-bell" },
  { href: "/settings", key: "settings", icon: "i-info" },
] as const;

/** Close an open popover on Escape and on a click or focus outside of it. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", key);
    };
  }, [open, close, ref]);
}

export function BazaarTopNav() {
  const { t } = useT("common");
  const isActive = useIsActive();
  const moreActive = MORE.some((m) => isActive(m.href));
  const moreRef = useRef<HTMLDetailsElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = () => {
    if (moreRef.current) moreRef.current.open = false;
    setMoreOpen(false);
  };
  useDismiss(moreOpen, closeMore, moreRef);
  return (
    <nav className="tn" aria-label={t("nav.main")}>
      {TOP.map((n) => (
        <Link key={n.href} href={n.href} className="nv" aria-current={isActive(n.href) ? "page" : undefined}>
          <Ico id={n.icon} />
          {t(`nav.${n.key}`).split(" ")[0]}
        </Link>
      ))}
      {/* On narrower windows the top bar scrolls sideways, so the extra pages sit in the row instead of a drop-down. */}
      {MORE.map((n) => (
        <Link key={n.href} href={n.href} className="nv nv-x" aria-current={isActive(n.href) ? "page" : undefined}>
          <Ico id={n.icon} />
          {t(`nav.${n.key}`).split(" ")[0]}
        </Link>
      ))}
      <details className="nv-more" ref={moreRef} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
        <summary className="nv" aria-current={moreActive ? "page" : undefined}>
          <Ico id="i-grid" />
          {t("nav.more")}
          <Ico id="i-chev" className="ic chev" />
        </summary>
        <ul className="nv-menu">
          {MORE.map((n) => (
            <li key={n.href}>
              <Link href={n.href} className="nv-item" aria-current={isActive(n.href) ? "page" : undefined} onClick={closeMore}>
                <Ico id={n.icon} />
                {t(`nav.${n.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}

export function BazaarLang() {
  const { t, i18n } = useT("common");
  const changeLanguage = useChangeLanguage();
  const current = i18n.resolvedLanguage ?? "en";
  const next = LOCALES.find((l) => l !== current) ?? "en";
  return (
    <button className="lang" type="button" lang={next} onClick={() => changeLanguage(next)} aria-label={`${t("language.label")}: ${t(`language.${next}`)}`}>
      <span className="lg-t">{t(`language.${next}`)}</span>
      <Ico id="i-globe" className="ic lg-i" />
    </button>
  );
}

const MODES = [
  { value: "system", icon: "i-laptop" },
  { value: "light", icon: "i-sun" },
  { value: "dark", icon: "i-moon" },
] as const;

export function BazaarTheme() {
  const { t } = useT("common");
  const { theme = "system", setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // The stored choice is only known in the browser; until then show "system" so the server HTML and the first client render agree.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const current = MODES.find((m) => m.value === (mounted ? theme : "system")) ?? MODES[0];
  useDismiss(open, () => setOpen(false), box);

  // Arrow keys move between the three choices and select the one reached, like a native radio group.
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const i = MODES.findIndex((m) => m.value === current.value);
    const next = MODES[(i + dir + MODES.length) % MODES.length];
    setTheme(next.value);
    requestAnimationFrame(() => e.currentTarget.querySelector<HTMLElement>(`[data-mode="${next.value}"]`)?.focus());
  };

  return (
    <div className={`thm${open ? " open" : ""}`} ref={box}>
      <button className="ib thm-t" type="button" aria-expanded={open} aria-controls="bz-thm-g" aria-label={`${t("theme.toggle")}: ${t(`theme.${current.value}`)}`} onClick={() => setOpen((o) => !o)}>
        <Ico id={current.icon} />
      </button>
      <div className="thm-g" id="bz-thm-g" role="radiogroup" aria-label={t("theme.toggle")} onKeyDown={onKey}>
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            data-mode={m.value}
            aria-checked={current.value === m.value}
            tabIndex={current.value === m.value ? 0 : -1}
            title={t(`theme.${m.value}`)}
            onClick={() => {
              setTheme(m.value);
              setOpen(false);
            }}
          >
            <Ico id={m.icon} />
            <span>{t(`theme.${m.value}`)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function BazaarAddButton({ label }: { label: string }) {
  const { openCreate } = useTransactionForm();
  return (
    <button className="btn-add top" type="button" title={label} onClick={() => openCreate()}>
      <Ico id="i-plus" style={{ strokeWidth: 2.4 }} />
      <span className="bl">{label}</span>
    </button>
  );
}

/** Phone bottom bar: four pages, the round Add button in the middle, and More. */
export function BazaarBottomNav({ unread }: { unread: number }) {
  const { t } = useT("common");
  const { t: tf } = useT("finance");
  const isActive = useIsActive();
  const { openCreate } = useTransactionForm();
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // Opening moves focus to the first page link; Escape closes and puts focus back on the More button.
  useEffect(() => {
    if (open) sheet.current?.querySelector<HTMLElement>("a")?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);

  const bn = (href: string, icon: string, key: string) => (
    <Link href={href} className="bn" aria-current={isActive(href) ? "page" : undefined} onClick={() => setOpen(false)}>
      <Ico id={icon} />
      {t(`nav.${key}`).split(" ")[0]}
    </Link>
  );
  return (
    <>
      <nav className="bnav" aria-label={t("nav.main")}>
        {bn("/dashboard", "i-home", "dashboard")}
        {bn("/transactions", "i-list", "transactions")}
        <button className="bn add" type="button" aria-label={tf("transactions.add")} onClick={() => openCreate()}>
          <span className="pl">
            <Ico id="i-plus" />
          </span>
          {t("actions.add")}
        </button>
        {bn("/reports", "i-chart", "reports")}
        <button ref={trigger} className="bn" type="button" aria-expanded={open} aria-controls="bz-more-sheet" onClick={() => setOpen((o) => !o)}>
          <span style={{ position: "relative", display: "inline-grid" }}>
            <Ico id="i-grid" />
            {unread > 0 && <span className="bn-dot" />}
          </span>
          {t("nav.more")}
        </button>
      </nav>
      {open && (
        <div className="bn-sheet" id="bz-more-sheet" ref={sheet} role="region" aria-label={t("nav.more")}>
          <ul>
            {[...MORE, { href: "/budgets", key: "budgets", icon: "i-wallet" }, { href: "/goals", key: "goals", icon: "i-target" }].map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="nv-item" aria-current={isActive(n.href) ? "page" : undefined} onClick={() => setOpen(false)}>
                  <Ico id={n.icon} />
                  {t(`nav.${n.key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
