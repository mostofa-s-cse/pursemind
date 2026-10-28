import {
  BanknoteIcon, BriefcaseIcon, BusIcon, Building2Icon, CirclePlusIcon, ClapperboardIcon,
  EllipsisIcon, GiftIcon, GraduationCapIcon, HeartPulseIcon, HouseIcon, LandmarkIcon,
  LaptopIcon, PiggyBankIcon, PlaneIcon, ReceiptIcon, ShieldCheckIcon, ShoppingBagIcon,
  ShoppingBasketIcon, SmartphoneIcon, TagIcon, TargetIcon, TrendingUpIcon, UserIcon,
  UsersIcon, UtensilsIcon, WalletIcon, WifiIcon, ZapIcon, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "shopping-basket": ShoppingBasketIcon,
  utensils: UtensilsIcon,
  bus: BusIcon,
  home: HouseIcon,
  zap: ZapIcon,
  wifi: WifiIcon,
  "shopping-bag": ShoppingBagIcon,
  "heart-pulse": HeartPulseIcon,
  "graduation-cap": GraduationCapIcon,
  clapperboard: ClapperboardIcon,
  users: UsersIcon,
  user: UserIcon,
  plane: PlaneIcon,
  receipt: ReceiptIcon,
  ellipsis: EllipsisIcon,
  banknote: BanknoteIcon,
  briefcase: BriefcaseIcon,
  laptop: LaptopIcon,
  "trending-up": TrendingUpIcon,
  building: Building2Icon,
  gift: GiftIcon,
  "plus-circle": CirclePlusIcon,
  tag: TagIcon,
  wallet: WalletIcon,
  landmark: LandmarkIcon,
  smartphone: SmartphoneIcon,
  "piggy-bank": PiggyBankIcon,
  target: TargetIcon,
  shield: ShieldCheckIcon,
};

export const ICON_NAMES = Object.keys(ICONS);

export function Icon({ name, className }: { name?: string | null; className?: string }) {
  const Cmp = (name && ICONS[name]) || TagIcon;
  return <Cmp className={className} aria-hidden="true" />;
}

/** Round colored chip carrying an icon; color comes from the row (category/account). */
export function IconChip({
  name,
  color,
  className = "size-10",
}: {
  name?: string | null;
  color?: string | null;
  className?: string;
}) {
  const c = color ?? "#64748b";
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-xl ${className}`}
      style={{ backgroundColor: `color-mix(in oklab, ${c} 16%, transparent)`, color: c }}
    >
      <Icon name={name} className="size-[45%]" />
    </span>
  );
}
