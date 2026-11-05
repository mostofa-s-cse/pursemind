import { UserRoundIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The picture shown until someone uploads their own: a white person icon (from the icon set) on the brand's green gradient. */
export function DefaultAvatarArt({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("relative grid size-full place-items-center overflow-hidden bg-[linear-gradient(150deg,#34d399,#0f766e)] text-white", className)}
    >
      <span className="absolute inset-0 bg-[radial-gradient(75%_65%_at_28%_12%,rgb(255_255_255/0.4),transparent_70%)]" />
      <UserRoundIcon className="relative size-[60%] drop-shadow-sm" strokeWidth={2} fill="currentColor" fillOpacity={0.9} />
    </span>
  );
}
