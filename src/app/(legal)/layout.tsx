import { PublicFooter, PublicHeader } from "@/features/landing/public-chrome";

/** Terms and Privacy share the landing page's header and footer so the public site reads as one. */
export default async function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader sections={false} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:py-16">
        <article className="rounded-2xl border bg-card p-6 shadow-sm sm:p-10">{children}</article>
      </main>
      <PublicFooter />
    </div>
  );
}
