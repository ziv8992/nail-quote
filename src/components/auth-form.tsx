"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const action = mode === "signup" ? signUp : signIn;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(action, undefined);
  const isSignup = mode === "signup";
  // Controlled so a failed attempt keeps what was typed (form actions reset uncontrolled fields).
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  return (
    <div className="max-w-sm mx-auto">
      <h1 className="font-heading text-3xl mb-6">{isSignup ? "הרשמה" : "התחברות"}</h1>
      <form action={formAction} className="space-y-4">
        {isSignup && (
          <div className="space-y-1.5">
            <Label htmlFor="full_name">שם</Label>
            <Input id="full_name" name="full_name" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">מייל</Label>
          <Input id="email" name="email" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">סיסמה</Label>
          <Input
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
        <Button type="submit" className="w-full h-11" disabled={pending}>
          {pending ? "רגע…" : isSignup ? "להרשמה" : "להתחברות"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        {isSignup ? (
          <>
            כבר יש לך חשבון? <Link href="/login" className="text-primary underline underline-offset-4">התחברות</Link>
          </>
        ) : (
          <>
            עוד אין לך חשבון? <Link href="/signup" className="text-primary underline underline-offset-4">הרשמה</Link>
          </>
        )}
      </p>
    </div>
  );
}
