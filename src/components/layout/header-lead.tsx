"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { ChevronLeftIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";
import { HeaderGreeting } from "./header-greeting";
import { PRIMARY_NAV, SECONDARY_NAV } from "./nav";

/**
 * The left and middle of the app header. Home greets by name with the avatar; every other page on a phone gets a back
 * button and its title in the middle (the avatar steps aside). On desktop the avatar always sits at the far end.
 */
export function HeaderLead({ name, avatar }: { name: string; avatar: React.ReactNode }) {
  const { t } = useT("common");
  const pathname = usePathname();
  const router = useRouter();
  const home = pathname === "/dashboard";
  const page = [...PRIMARY_NAV, ...SECONDARY_NAV].find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));

  const back = () => {
    if (window.history.length > 1) router.back();
    else router.push("/dashboard");
  };

  return (
    <>
      <div className={cn("shrink-0 md:order-last md:ms-1", home ? "order-first" : "max-md:hidden")}>{avatar}</div>
      {home ? (
        <Link href="/dashboard" className="min-w-0 flex-1 md:hidden" aria-label={APP_NAME}>
          <HeaderGreeting name={name} />
        </Link>
      ) : (
        <>
          <button
            type="button"
            onClick={back}
            aria-label={t("actions.back")}
            className="press order-first grid size-10 shrink-0 place-items-center rounded-[0.8rem] border border-foreground/14 bg-foreground/[0.09] backdrop-blur-md md:hidden"
          >
            <ChevronLeftIcon className="size-[1.15rem] rtl:rotate-180" aria-hidden="true" />
          </button>
          <p className="min-w-0 flex-1 truncate text-center text-base font-semibold md:hidden">{page ? t(`nav.${page.key}`) : APP_NAME}</p>
        </>
      )}
    </>
  );
}
