"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const field = "h-11 rounded-none border-0 border-b border-input bg-transparent px-0 text-base shadow-none focus-visible:border-primary focus-visible:ring-0";

export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const action = mode === "signup" ? signUp : signIn;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(action, undefined);
  const isSignup = mode === "signup";
  // Controlled so a failed attempt keeps what was typed (form actions reset uncontrolled fields).
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  return (
    <div className="max-w-sm mx-auto">
      <h1 className="font-heading text-4xl text-center mb-10">{isSignup ? "הרשמה" : "כניסה"}</h1>
      <form action={formAction} className="space-y-6">
        {isSignup && (
          <div className="space-y-1">
            <Label htmlFor="full_name" className="eyebrow">שם</Label>
            <Input className={field} id="full_name" name="full_name" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
        )}
        <div className="space-y-1">
          <Label htmlFor="email" className="eyebrow">מייל</Label>
          <Input className={field} id="email" name="email" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="password" className="eyebrow">סיסמה</Label>
          <Input
            className={field}
            id="password"
            name="password"
            type="password"
            dir="ltr"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={6}
            required
          />
        </div>
        {state?.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
        <Button type="submit" className="w-full h-12" disabled={pending}>
          {pending ? "רגע…" : isSignup ? "הרשמה" : "כניסה"}
        </Button>
        {isSignup && (
          <p className="text-center text-xs text-muted-foreground">
            התמונות נשמרות בחשבון שלך ונשלחות לניתוח ב-Google Gemini.
          </p>
        )}
      </form>
      <p className="mt-10 text-center text-sm text-muted-foreground">
        {isSignup ? (
          <>
            כבר יש לך חשבון? <Link href="/login" className="link-gold text-foreground">כניסה</Link>
          </>
        ) : (
          <>
            עוד אין לך חשבון? <Link href="/signup" className="link-gold text-foreground">הרשמה</Link>
          </>
        )}
      </p>
    </div>
  );
}
