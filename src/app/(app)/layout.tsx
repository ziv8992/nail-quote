import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-28" />}>
        <SiteHeader />
      </Suspense>
      <main className="flex-1 w-full max-w-2xl mx-auto px-5 pt-10 pb-16">{children}</main>
    </>
  );
}
