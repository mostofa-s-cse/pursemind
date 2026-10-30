import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * PurseMind mark: a wallet with a card in it (the money you keep) and a sparkle (the AI that helps you understand it).
 * Same drawing as src/app/icon.svg and src/app/apple-icon.png. The gradient id is per instance so several logos on one page do not clash.
 */
export function LogoIcon({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9 shrink-0 drop-shadow-sm", className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id})`} />
      <rect x="17" y="12.5" width="28" height="14" rx="3.5" fill="#a7f3d0" transform="rotate(-8 31 19)" />
      <rect x="10" y="20" width="44" height="32" rx="8" fill="#fff" />
      <path d="M38 29h16v14H38a7 7 0 0 1 0-14z" fill="#059669" />
      <circle cx="40.5" cy="36" r="2.6" fill="#fff" />
      <path d="M23 29c0.84 3.92 3.08 6.16 7 7-3.92 0.84-6.16 3.08-7 7-0.84-3.92-3.08-6.16-7-7 3.92-0.84 6.16-3.08 7-7z" fill="#059669" />
    </svg>
  );
}

/** `onDark` keeps "Mind" bright on dark surfaces (sidebar, dark panels); over the landing header it follows the tone. */
export function LogoMark({ className, showName = true, onDark = false }: { className?: string; showName?: boolean; onDark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      <LogoIcon />
      {showName && (
        <span className="text-lg font-bold">
          Purse<span className={cn(onDark ? "text-[#34d399]" : "text-[#059669] dark:text-[#34d399] group-data-[tone=dark]/header:text-[#34d399]")}>Mind</span>
        </span>
      )}
    </span>
  );
}
