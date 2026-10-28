import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { AuthShowcase } from "@/features/auth/auth-showcase";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="mesh-dark relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <Link href="/" aria-label="Hisabai">
          <LogoMark className="text-white" />
        </Link>
        <AuthShowcase />
        <p className="relative text-xs text-white/50">৳ BDT · হিসাবাই</p>
      </aside>

      <main className="mesh relative isolate flex flex-col px-5 py-6 sm:px-10">
        <div className="grid-dots absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Hisabai">
            <LogoMark className="lg:invisible" />
          </Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div className="rise glass rounded-3xl p-6 sm:p-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
