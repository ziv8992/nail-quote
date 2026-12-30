"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { setLocale } from "@/app/locale-actions";
import { useLocale, useT } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n";

const LABELS: Record<Locale, string> = { he: "עברית", en: "English" };

/** The only icons on the site: a small flag per language (Israel for עברית, the UK for English). */
function Flag({ locale, className = "" }: { locale: Locale; className?: string }) {
  const id = useId();
  const box = `inline-block h-3.5 w-5 shrink-0 outline outline-1 outline-border ${className}`;
  if (locale === "he") {
    return (
      <svg aria-hidden viewBox="0 0 220 160" preserveAspectRatio="xMidYMid slice" className={box}>
        <rect width="220" height="160" fill="#fff" />
        <rect y="15" width="220" height="25" fill="#0038b8" />
        <rect y="120" width="220" height="25" fill="#0038b8" />
        <path d="M110 51 135.1 94.5H84.9ZM110 109 84.9 65.5H135.1Z" fill="none" stroke="#0038b8" strokeWidth="5.5" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" className={box}>
      <clipPath id={`${id}t`}>
        <path d="M30 15h30v15zv15H0zH0V0zV0h30z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0 0l60 30M60 0L0 30" stroke="#fff" strokeWidth="6" />
      <path d="M0 0l60 30M60 0L0 30" clipPath={`url(#${id}t)`} stroke="#C8102E" strokeWidth="4" />
      <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10" />
      <path d="M30 0v30M0 15h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}

/**
 * A small flag in the top corner of every page. It opens a panel, "שפה / Language", with the two languages and
 * "שמירה". The choice is kept in a cookie for a year; the page reloads so everything, including pages kept alive
 * in the background, comes back in the new language.
 */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Locale>(locale);
  const [pending, startTransition] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Close on Escape or a click outside.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  function save() {
    if (choice === locale) return setOpen(false);
    startTransition(async () => {
      await setLocale(choice);
      window.location.reload();
    });
  }

  return (
    <div ref={root} className={`z-30 ${className}`}>
      <button
        type="button"
        aria-label={`${t("בחירת שפה")}: ${LABELS[locale]}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setChoice(locale);
          setOpen((o) => !o);
        }}
        className="flex items-center p-1.5 opacity-90 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Flag locale={locale} />
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={`${panelId}-title`}
          className="absolute end-0 top-full mt-1 w-52 border border-gold bg-background p-4 text-start"
        >
          <p id={`${panelId}-title`} className="eyebrow text-center">
            שפה / Language
          </p>
          <div role="radiogroup" aria-labelledby={`${panelId}-title`} className="mt-3 space-y-1">
            {(["he", "en"] as const).map((l) => (
              <label
                key={l}
                lang={l}
                className={`flex cursor-pointer items-center gap-3 py-1.5 text-sm has-focus-visible:outline-2 has-focus-visible:outline-ring ${
                  choice === l ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <input type="radio" name="language" value={l} checked={choice === l} onChange={() => setChoice(l)} className="sr-only" />
                <span aria-hidden className={`size-2.5 shrink-0 rounded-full border ${choice === l ? "border-primary bg-primary" : "border-input"}`} />
                <Flag locale={l} />
                {LABELS[l]}
              </label>
            ))}
          </div>
          <Button className="mt-4 h-9 w-full" onClick={save} disabled={pending}>
            {t("שמירה")}
          </Button>
        </div>
      )}
    </div>
  );
}
