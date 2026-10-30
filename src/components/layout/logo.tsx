import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * PurseMind mark: a purse (money you keep) with a sparkle inside (the AI that helps you understand it). Same drawing
 * as src/app/icon.svg. The gradient id is per instance so several logos on one page do not clash.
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
      <path d="M22.5 25.5c0-6.4 4.3-10.5 9.5-10.5s9.5 4.1 9.5 10.5" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M16.6 24h30.8a4 4 0 0 1 3.96 3.44l2.6 18.2A6 6 0 0 1 48 52.5H16a6 6 0 0 1-5.94-6.86l2.6-18.2A4 4 0 0 1 16.6 24z" fill="#fff" />
      <path d="M32 29.5c.95 4.5 3.5 7.05 8 8-4.5.95-7.05 3.5-8 8-.95-4.5-3.5-7.05-8-8 4.5-.95 7.05-3.5 8-8z" fill="#059669" />
      <path d="M42 28.6c.3 1.4 1.1 2.2 2.5 2.5-1.4.3-2.2 1.1-2.5 2.5-.3-1.4-1.1-2.2-2.5-2.5 1.4-.3 2.2-1.1 2.5-2.5z" fill="#34d399" />
    </svg>
  );
}

export function LogoMark({ className, showName = true }: { className?: string; showName?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      <LogoIcon />
      {showName && (
        <span className="text-lg font-bold">
          Purse<span className="text-[#059669] dark:text-[#34d399]">Mind</span>
        </span>
      )}
    </span>
  );
}
