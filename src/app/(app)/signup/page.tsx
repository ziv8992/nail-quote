import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { getT } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("הרשמה") };
}

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
