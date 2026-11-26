import {
  BellIcon, BrainCircuitIcon, CalendarDaysIcon, ChartNoAxesCombinedIcon, ChartPieIcon, HandCoinsIcon,
  LayoutDashboardIcon, ListChecksIcon, NotebookPenIcon, TargetIcon, RepeatIcon, ArrowLeftRightIcon, ReceiptTextIcon,
  SettingsIcon, WalletIcon, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; key: string; icon: LucideIcon };

export const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", key: "dashboard", icon: LayoutDashboardIcon },
  { href: "/transactions", key: "transactions", icon: ReceiptTextIcon },
  { href: "/accounts", key: "accounts", icon: WalletIcon },
  { href: "/transfers", key: "transfers", icon: ArrowLeftRightIcon },
  { href: "/budgets", key: "budgets", icon: ChartPieIcon },
  { href: "/goals", key: "goals", icon: TargetIcon },
  { href: "/debts", key: "debts", icon: HandCoinsIcon },
  { href: "/recurring", key: "recurring", icon: RepeatIcon },
  { href: "/calendar", key: "calendar", icon: CalendarDaysIcon },
  { href: "/notes", key: "notes", icon: NotebookPenIcon },
  { href: "/todos", key: "todos", icon: ListChecksIcon },
  { href: "/reports", key: "reports", icon: ChartNoAxesCombinedIcon },
  { href: "/ai", key: "ai", icon: BrainCircuitIcon },
];

export const SECONDARY_NAV: NavItem[] = [
  { href: "/notifications", key: "notifications", icon: BellIcon },
  { href: "/settings", key: "settings", icon: SettingsIcon },
];

/** Shown in the mobile bottom bar; everything else lives under "More". */
export const MOBILE_TABS = ["/dashboard", "/transactions", "/accounts"] as const;
