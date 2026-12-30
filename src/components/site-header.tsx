import Link from "next/link";
import { signOut } from "@/app/auth-actions";
import { Logo } from "@/components/logo";
import { LanguageSwitch } from "@/components/language-switch";
import { NewQuoteLink } from "@/components/new-quote-link";
import { getT } from "@/lib/locale";
import { getUserId } from "@/lib/supabase/server";

export async function SiteHeader() {
  const userId = await getUserId();
  const { t } = await getT();

  return (
    <header className="border-b border-border">
      {/* Logo centered on every page, menu centered under it. */}
      <div className="relative max-w-5xl mx-auto px-5 pt-3 pb-3 flex flex-col items-center gap-2.5">
        <LanguageSwitch className="absolute top-2 end-3" />
        <Link href="/" aria-label={t("SETTER, דף הבית")}>
          <Logo />
        </Link>
        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
          {userId ? (
            <>
              <NewQuoteLink className="text-primary" />
              <Link href="/quotes" className="hover:text-primary">{t("ההצעות שלי")}</Link>
              <Link href="/price-list" className="hover:text-primary">{t("המחירון שלי")}</Link>
              <form action={signOut}>
                <button type="submit" className="text-muted-foreground hover:text-foreground">{t("יציאה")}</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-primary">{t("כניסה")}</Link>
              <Link href="/signup" className="text-primary">{t("הרשמה")}</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
