import Link from "next/link";
import { signOut } from "@/app/auth-actions";
import { Logo } from "@/components/logo";
import { getUserId } from "@/lib/supabase/server";

export async function SiteHeader() {
  const userId = await getUserId();

  return (
    <header className="border-b border-border">
      <div className="max-w-2xl mx-auto px-5 pt-6 pb-4 flex flex-col items-center gap-4">
        <Link href="/" aria-label="SETTER, דף הבית">
          <Logo />
        </Link>
        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
          {userId ? (
            <>
              <Link href="/quotes/new" className="text-primary">הצעה חדשה</Link>
              <Link href="/quotes" className="hover:text-primary">ההצעות שלי</Link>
              <Link href="/price-list" className="hover:text-primary">המחירון שלי</Link>
              <form action={signOut}>
                <button type="submit" className="text-muted-foreground hover:text-foreground">יציאה</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-primary">כניסה</Link>
              <Link href="/signup" className="text-primary">הרשמה</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
