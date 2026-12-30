import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-32" />}>
        <SiteHeader />
      </Suspense>
      {/* One centered column (560px) for the flow; the price list menu marks itself .page-wide, its edit table .page-list. */}
      <main className="flex-1 w-full max-w-[35rem] mx-auto px-5 pt-8 pb-12 has-[.page-list]:max-w-2xl has-[.page-wide]:max-w-5xl">{children}</main>
    </>
  );
}
