import Link from "next/link";
import { signOut } from "@/app/auth-actions";
import { getUserId } from "@/lib/supabase/server";

export async function SiteHeader() {
  const userId = await getUserId();

  return (
    <header className="border-b bg-card">
      <div className="max-w-2xl mx-auto px-4 min-h-14 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Link href="/" className="font-heading text-lg whitespace-nowrap">
          הצעת מחיר לציפורניים
        </Link>
        <nav className="flex items-center gap-4 text-sm whitespace-nowrap">
          {userId ? (
            <>
              <Link href="/quotes/new" className="text-primary font-medium">הצעה חדשה</Link>
              <Link href="/quotes" className="hover:text-primary">ההצעות שלי</Link>
              <Link href="/price-list" className="hover:text-primary">המחירון שלי</Link>
              <form action={signOut}>
                <button type="submit" className="text-muted-foreground hover:text-foreground">
                  יציאה
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-primary">התחברות</Link>
              <Link href="/signup" className="text-primary font-medium">הרשמה</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
