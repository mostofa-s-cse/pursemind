import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Mobile wallet brands. Logos are the providers' official app icons (public/brands), used only to label the
 * user's own accounts. Colors are the brands' primary colors, used for card backgrounds.
 */
export const BRANDS = {
  bkash: { name: "bKash", color: "#e2136e", src: "/brands/bkash.png" },
  nagad: { name: "Nagad", color: "#ec1c24", src: "/brands/nagad.png" },
  rocket: { name: "Rocket", color: "#8c3494", src: "/brands/rocket.png" },
  upay: { name: "Upay", color: "#0054a6", src: "/brands/upay.png" },
} as const;

export type BrandKey = keyof typeof BRANDS;
export const isBrand = (v: string | null | undefined): v is BrandKey => !!v && v in BRANDS;

export function BrandLogo({ brand, className, alt }: { brand: BrandKey; className?: string; alt?: string }) {
  const b = BRANDS[brand];
  return (
    <span className={cn("relative inline-block shrink-0 overflow-hidden rounded-[24%] bg-white shadow-sm ring-1 ring-black/5", className ?? "size-10")}>
      <Image src={b.src} alt={alt ?? b.name} fill sizes="64px" loading="lazy" decoding="async" className="object-cover" />
    </span>
  );
}
