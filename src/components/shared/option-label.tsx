import { BrandLogo, isBrand } from "@/components/brand-logo";
import { IconChip } from "@/components/icon";

/** A category in a dropdown: its icon in its own colour, then the name. */
export function CategoryOption({ name, icon, color }: { name: string; icon?: string | null; color?: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <IconChip name={icon} color={color} className="size-6 rounded-lg [&_svg]:size-3.5" />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** An account in a dropdown: the wallet's logo for bKash, Nagad and the like, otherwise its icon in its own colour. */
export function AccountOption({ name, icon, color, provider }: { name: string; icon?: string | null; color?: string | null; provider?: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {isBrand(provider) ? <BrandLogo brand={provider} alt="" className="size-6" /> : <IconChip name={icon ?? "wallet"} color={color} className="size-6 rounded-lg [&_svg]:size-3.5" />}
      <span className="truncate">{name}</span>
    </span>
  );
}
