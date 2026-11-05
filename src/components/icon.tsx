import {
  ArrowLeftRightIcon, BabyIcon, BanknoteIcon, BikeIcon, BookOpenIcon, BriefcaseIcon, BusIcon, Building2Icon, CakeIcon,
  CarIcon, CirclePlusIcon, ClapperboardIcon, CoffeeIcon, DogIcon, DropletIcon, DumbbellIcon, EllipsisIcon, FlameIcon,
  FuelIcon, Gamepad2Icon, GiftIcon, GraduationCapIcon, HandCoinsIcon, HandHeartIcon, HeartPulseIcon, HouseIcon,
  LandmarkIcon, LaptopIcon, MoonStarIcon, MusicIcon, PercentIcon, PhoneIcon, PiggyBankIcon, PillIcon, PlaneIcon,
  ReceiptIcon, ScissorsIcon, ShieldCheckIcon, ShieldPlusIcon, ShirtIcon, ShoppingBagIcon, ShoppingBasketIcon,
  ShoppingCartIcon, SmartphoneIcon, SparklesIcon, StethoscopeIcon, StoreIcon, TagIcon, TargetIcon, TrainFrontIcon,
  TrendingUpIcon, TruckIcon, TvIcon, UserIcon, UsersIcon, UtensilsIcon, VaultIcon, WalletIcon, WifiIcon, WrenchIcon, ZapIcon,
  type LucideIcon,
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
  vault: VaultIcon,
  target: TargetIcon,
  shield: ShieldCheckIcon,
  // More choices for custom categories (names are stored on the category row).
  car: CarIcon,
  fuel: FuelIcon,
  bike: BikeIcon,
  train: TrainFrontIcon,
  truck: TruckIcon,
  phone: PhoneIcon,
  tv: TvIcon,
  droplet: DropletIcon,
  flame: FlameIcon,
  wrench: WrenchIcon,
  "shopping-cart": ShoppingCartIcon,
  store: StoreIcon,
  shirt: ShirtIcon,
  scissors: ScissorsIcon,
  sparkles: SparklesIcon,
  coffee: CoffeeIcon,
  cake: CakeIcon,
  pill: PillIcon,
  stethoscope: StethoscopeIcon,
  "shield-plus": ShieldPlusIcon,
  "book-open": BookOpenIcon,
  baby: BabyIcon,
  dog: DogIcon,
  dumbbell: DumbbellIcon,
  gamepad: Gamepad2Icon,
  music: MusicIcon,
  "moon-star": MoonStarIcon,
  "hand-heart": HandHeartIcon,
  "hand-coins": HandCoinsIcon,
  percent: PercentIcon,
  transfer: ArrowLeftRightIcon,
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
