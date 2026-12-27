import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-24 sm:h-16" />}>
        <SiteHeader />
      </Suspense>
      {/* Pages with a two-column desktop layout mark themselves with .page-wide. */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-12 has-[.page-wide]:max-w-5xl">{children}</main>
    </>
  );
}
