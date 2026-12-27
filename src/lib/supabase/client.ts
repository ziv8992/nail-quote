import { createBrowserClient } from "@supabase/ssr";

// Browser client: used only to upload the photo straight to Storage (RLS applies).
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
