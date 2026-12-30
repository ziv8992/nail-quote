"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Steps, StickyAction } from "@/components/flow";
import { useLocale, useT } from "@/components/locale-provider";
import { NEW_QUOTE_EVENT } from "@/components/new-quote-link";
import { describe } from "@/lib/i18n";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  ART_LEVELS,
  BUILD_LENGTHS,
  DETECTABLE,
  FILL_TO_FULL_SET,
  FULL_SET_NAILS,
  INCLUDED_IN_BASE,
  STANDALONE,
  TREATMENTS,
  fillToFullSet,
  treatmentKey,
  type BuildLength,
  type Treatment,
} from "@/lib/items";
import { createClient } from "@/lib/supabase/client";
import { QuoteResult } from "./quote-result";
import { detect, openManual, saveConfirmation, type DetectResult, type PriceOutcome } from "../actions";

export type Option = { key: string; name: string; perNail: boolean; notOffered: boolean };

/** photoCount: the per-nail count the AI saw, kept so "כמו בתמונה" / "להשלים ל-10" can switch back and forth. */
type Row = { item_key: string; count: number; checked: boolean; lowConfidence: boolean; photoCount?: number };
type Step = "upload" | "working" | "failed" | "confirm" | "result";

const WAIT_MESSAGES = [
  "מזהה את צורת הציפורן ואת האורך",
  "מזהה טכניקות: כרום, פרנץ', אומברה",
  "מזהה עיטורים: ציורים, אבנים, צ'ארמס",
  "מכין את רשימת הרכיבים לאישור שלך",
];
const SLOW_AFTER_MS = 20_000;

/**
 * The 4:5 portrait frame with a gold line inside: beige and empty for the upload, filled by the photo after it
 * (and while it is analyzed). Children sit inside the frame, under the gold line.
 */
function PortraitFrame({ preview, alt, children }: { preview?: string | null; alt?: string; children?: React.ReactNode }) {
  return (
    <span className="relative mx-auto block aspect-[4/5] w-full max-w-[15rem] overflow-hidden bg-beige md:max-w-[16rem]">
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt={alt ?? ""} className="absolute inset-0 size-full object-cover" />
      )}
      {children}
      <span aria-hidden className="pointer-events-none absolute inset-3 border border-gold" />
    </span>
  );
}

/** Waiting screen: the photo with a thin gold line scanning it, and a sentence that changes every 1.5 seconds. */
function Detecting({ preview }: { preview: string | null }) {
  const t = useT();
  const [tick, setTick] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 1500);
    const slowId = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearInterval(id);
      clearTimeout(slowId);
    };
  }, []);
  return (
    <div className="space-y-6 md:space-y-8" role="status" aria-live="polite">
      <Steps current={1} />
      {preview && (
        <PortraitFrame preview={preview} alt={t("תמונת ההשראה בזיהוי")}>
          <span aria-hidden className="scan-line" />
        </PortraitFrame>
      )}
      <p key={tick} className="wait-message text-center font-heading text-xl">
        {t(WAIT_MESSAGES[tick % WAIT_MESSAGES.length])}
      </p>
      {slow && <p className="text-center text-sm text-muted-foreground">{t("זה לוקח קצת יותר זמן מהרגיל, עוד רגע")}</p>}
    </div>
  );
}

const ART_LABEL: Record<(typeof ART_LEVELS)[number], string> = {
  nail_art_simple: "פשוט",
  nail_art_medium: "בינוני",
  nail_art_complex: "מורכב",
};
const isArt = (key: string) => (ART_LEVELS as readonly string[]).includes(key);

const MAX_SIDE = 2048;
const MAX_UPLOAD = 5 * 1024 * 1024; // the Storage bucket limit
const ORIGINAL_OK: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * The photo to send. A JPG/PNG/WebP under 5MB goes as is: re-encoding it changed what Gemini saw.
 * Anything else (HEIC, a bigger file) becomes a JPEG of at most MAX_SIDE px at quality 0.92.
 */
async function prepareImage(file: File): Promise<{ blob: Blob; ext: string; type: string }> {
  const ext = ORIGINAL_OK[file.type];
  if (ext && file.size <= MAX_UPLOAD) return { blob: file, ext, type: file.type };

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", 0.92),
  );
  if (blob.size > MAX_UPLOAD) throw new Error("too big");
  return { blob, ext: "jpg", type: "image/jpeg" };
}

/**
 * Starts a clean quote (a fresh QuoteFlow) when she clicks "הצעה חדשה" in the menu, from any step, as the
 * link under the result does. With Cache Components the page is kept alive (<Activity>): a click while
 * already here is not a new navigation, so the menu link sends NEW_QUOTE_EVENT; arriving from another page
 * is a fresh navigation (new bfcacheId). Back/forward still restores where she was.
 */
export function NewQuote(props: { userId: string; options: Option[] }) {
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);
  useEffect(() => {
    const restart = () => setRound((r) => r + 1);
    window.addEventListener(NEW_QUOTE_EVENT, restart);
    return () => window.removeEventListener(NEW_QUOTE_EVENT, restart);
  }, []);
  return <QuoteFlow key={`${bfcacheId}:${round}`} {...props} />;
}

function QuoteFlow({ userId, options }: { userId: string; options: Option[] }) {
  const t = useT();
  const locale = useLocale();
  const byKey = useMemo(() => new Map(options.map((o) => [o.key, o])), [options]);
  const offered = (key: string) => byKey.has(key) && !byKey.get(key)!.notOffered;

  const treatments = (Object.keys(TREATMENTS) as Treatment[]).filter((tr) =>
    tr === "build" ? Object.keys(BUILD_LENGTHS).some(offered) : offered(tr),
  );
  const lengths = (Object.keys(BUILD_LENGTHS) as BuildLength[]).filter(offered);

  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [treatment, setTreatment] = useState<Treatment | null>(null);
  const [length, setLength] = useState<BuildLength | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quoteId, setQuoteId] = useState<number | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [adding, setAdding] = useState("");
  const [path, setPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<PriceOutcome | null>(null);
  // Nails the AI described; under 10 she can scale per-nail components to a full set (default) or keep the photo.
  const [nailsSeen, setNailsSeen] = useState<number | null>(null);
  const [fullSet, setFullSet] = useState(true);

  const base = treatment ? treatmentKey(treatment, length) : null;

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError(t("זה לא קובץ תמונה."));
    if (f.size > 25 * 1024 * 1024) return setError(t("התמונה גדולה מדי."));
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function showResult(result: DetectResult) {
    if (!result.ok) {
      setError(t(result.error));
      setStep(result.aiFailed ? "failed" : "upload");
      return;
    }
    setQuoteId(result.quoteId);
    const seen = result.nailsSeen != null && result.nailsSeen < FULL_SET_NAILS ? result.nailsSeen : null;
    setNailsSeen(seen);
    setFullSet(true);
    setRows(
      result.items
        .filter((i) => offered(i.item_key))
        .map((i) => {
          const fill = seen != null && FILL_TO_FULL_SET.includes(i.item_key);
          return {
            item_key: i.item_key,
            count: fill ? fillToFullSet(i.count, seen) : i.count,
            checked: true,
            lowConfidence: i.confidence === "low",
            photoCount: fill ? i.count : undefined,
          };
        }),
    );
    setStep("confirm");
  }

  async function runDetection() {
    if (!file || !base) return;
    setError(null);
    setStep("working");
    // The photo is uploaded once; "try again" reuses it.
    let uploaded = path;
    if (!uploaded) {
      try {
        const image = await prepareImage(file);
        uploaded = `${userId}/${crypto.randomUUID()}.${image.ext}`;
        const { error: uploadError } = await createClient()
          .storage.from("inspiration")
          .upload(uploaded, image.blob, { contentType: image.type });
        if (uploadError) throw uploadError;
        setPath(uploaded);
      } catch {
        setError(t("ההעלאה לא הצליחה. נסי שוב."));
        setStep("upload");
        return;
      }
    }
    try {
      showResult(await detect(uploaded));
    } catch {
      setError(t("החיבור לשרת נכשל."));
      setStep("failed");
    }
  }

  async function addManually() {
    if (!path) return;
    setSaving(true);
    try {
      const result = await openManual(path);
      if (result.ok) setError(null);
      showResult(result.ok ? result : { ...result, aiFailed: true });
    } catch {
      setError(t("החיבור לשרת נכשל."));
    }
    setSaving(false);
  }

  function reset() {
    setStep("upload");
    setFile(null);
    setPreview(null);
    setTreatment(null);
    setLength(null);
    setError(null);
    setQuoteId(null);
    setRows([]);
    setPath(null);
    setOutcome(null);
    setNailsSeen(null);
    setFullSet(true);
  }

  function addRow() {
    if (!adding) return;
    setRows((r) => [...r, { item_key: adding, count: 1, checked: true, lowConfidence: false }]);
    setAdding("");
  }

  async function save() {
    if (!quoteId || !base) return;
    setError(null);
    setSaving(true);
    const items = rows.filter((r) => r.checked).map((r) => ({ item_key: r.item_key, count: r.count }));
    const result = await saveConfirmation(quoteId, base, items);
    setSaving(false);
    if (!result.ok && "error" in result) {
      setError(t(result.error));
      return;
    }
    setOutcome(result);
    setStep("result");
  }

  const hasArt = rows.some((r) => isArt(r.item_key));
  const addable = Object.keys(DETECTABLE).filter(
    (k) =>
      offered(k) &&
      !STANDALONE.includes(k) &&
      !INCLUDED_IN_BASE.includes(k) &&
      !rows.some((r) => r.item_key === k) &&
      !(hasArt && isArt(k)),
  );
  // The full-set choice only shows when it changes something: fewer than 10 nails and a scalable component.
  const canFill = nailsSeen != null && rows.some((r) => r.photoCount != null);
  function chooseFullSet(full: boolean) {
    setFullSet(full);
    setRows((all) =>
      all.map((r) => (r.photoCount == null ? r : { ...r, count: full ? fillToFullSet(r.photoCount, nailsSeen!) : r.photoCount })),
    );
  }
  const artLevels = ART_LEVELS.filter(offered);
  const addingDescription = adding ? describe(locale, adding) : undefined;
  const treatmentText = treatment
    ? treatment === "build" && length
      ? `${t(TREATMENTS.build)} – ${t(BUILD_LENGTHS[length])}`
      : t(TREATMENTS[treatment])
    : "";

  if (step === "result" && quoteId && outcome) {
    return <QuoteResult quoteId={quoteId} initial={outcome} imageUrl={preview} onNew={reset} />;
  }

  if (step === "working") return <Detecting preview={preview} />;

  if (step === "failed") {
    return (
      <div className="space-y-6 text-center md:space-y-8">
        <Steps current={1} />
        {preview && <PortraitFrame preview={preview} alt={t("תמונת ההשראה")} />}
        <p role="alert" className="font-heading text-2xl">{error}</p>
        <Button variant="outline" onClick={addManually} disabled={saving}>
          {t("להוסיף רכיבים ידנית")}
        </Button>
        <StickyAction>
          <Button className="h-12 w-full" onClick={runDetection} disabled={saving}>
            {t("לנסות שוב")}
          </Button>
        </StickyAction>
      </div>
    );
  }

  if (step === "confirm") {
    return (
      // Desktop: the photo on one side (sticky), the components on the other, so the screen fits without scrolling.
      <div className="page-flow space-y-6 md:space-y-8">
        <Steps current={2} />
        <div className="md:grid md:grid-cols-[16rem_minmax(0,1fr)] md:items-start md:gap-12">
          <div className="flex flex-col items-center text-center md:sticky md:top-6">
            {preview && (
              <span className="photo-frame photo-frame-sm size-24 md:aspect-[4/5] md:size-auto md:w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt={t("תמונת ההשראה")} className="size-full object-cover" />
              </span>
            )}
            <h1 className="mt-4 font-heading text-3xl">{t("זה מה שראינו")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("אפשר לתקן לפני שממשיכים")}</p>
            <p className="eyebrow mt-3">{treatmentText}</p>
          </div>

          <div className="mt-6 space-y-6 md:mt-0">
            {rows.length === 0 ? (
              <p className="border-y border-gold py-4 text-center text-sm text-muted-foreground">{t("לא זוהו רכיבים")}</p>
            ) : (
              <ul className="divide-y divide-border border-y border-gold">
                {rows.map((r, idx) => {
                  const opt = byKey.get(r.item_key)!;
                  const art = isArt(r.item_key);
                  // What "להשלים ל-10" added to the count the photo showed, marked next to the count.
                  const added = fullSet && r.photoCount != null ? r.count - r.photoCount : 0;
                  return (
                    <li key={art ? "art" : r.item_key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                      <input
                        id={`row_${r.item_key}`}
                        type="checkbox"
                        checked={r.checked}
                        onChange={(e) => setRows((all) => all.map((x, i) => (i === idx ? { ...x, checked: e.target.checked } : x)))}
                        className="check"
                      />
                      <label htmlFor={`row_${r.item_key}`} className={`min-w-0 flex-1 ${r.checked ? "" : "text-muted-foreground line-through"}`}>
                        {art ? t("ציור") : t(opt.name)}
                        {r.lowConfidence && <span className="eyebrow ms-2">{t("כדאי לבדוק")}</span>}
                      </label>
                      {art && (
                        <div role="radiogroup" aria-label={t("רמת הציור")} className="flex gap-4 text-sm">
                          {artLevels.map((level) => (
                            <label key={level} className="choice">
                              <input
                                type="radio"
                                name="art_level"
                                value={level}
                                checked={r.item_key === level}
                                disabled={!r.checked}
                                onChange={() =>
                                  setRows((all) => all.map((x, i) => (i === idx ? { ...x, item_key: level, lowConfidence: false } : x)))
                                }
                                className="sr-only"
                              />
                              {t(ART_LABEL[level])}
                            </label>
                          ))}
                        </div>
                      )}
                      {opt.perNail && (
                        <div className="flex items-baseline gap-1.5">
                          <input
                            id={`count_${r.item_key}`}
                            type="number"
                            min={1}
                            max={10}
                            value={r.count}
                            disabled={!r.checked}
                            onChange={(e) => {
                              const n = Math.min(10, Math.max(1, Math.round(Number(e.target.value) || 1)));
                              setRows((all) => all.map((x, i) => (i === idx ? { ...x, count: n } : x)));
                            }}
                            className="w-10 border-0 border-b border-input bg-transparent py-0.5 text-center tabular-nums outline-none focus:border-primary"
                          />
                          <Label htmlFor={`count_${r.item_key}`} className="text-xs text-muted-foreground">
                            {t("ציפורניים").toLowerCase()}
                          </Label>
                          {added > 0 && <bdi dir="ltr" className="text-xs text-gold-text tabular-nums">(+{added})</bdi>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {canFill && (
              <div role="radiogroup" aria-labelledby="full_set_q" className="space-y-2.5 text-center">
                <p id="full_set_q" className="text-sm">
                  {nailsSeen === 1
                    ? t("בתמונה נראתה ציפורן אחת. להשלים לסט מלא של {full}?", { full: FULL_SET_NAILS })
                    : t("בתמונה נראו {count} ציפורניים. להשלים לסט מלא של {full}?", { count: nailsSeen!, full: FULL_SET_NAILS })}
                </p>
                <div className="flex justify-center gap-6 text-sm">
                  <label className="choice">
                    <input type="radio" name="full_set" checked={fullSet} onChange={() => chooseFullSet(true)} className="sr-only" />
                    {t("להשלים ל-{full}", { full: FULL_SET_NAILS })}
                  </label>
                  <label className="choice">
                    <input type="radio" name="full_set" checked={!fullSet} onChange={() => chooseFullSet(false)} className="sr-only" />
                    {t("כמו בתמונה")}
                  </label>
                </div>
                {fullSet && (
                  <p aria-live="polite" className="font-heading text-lg">
                    {t("סט מלא: {full} ציפורניים", { full: FULL_SET_NAILS })}
                  </p>
                )}
              </div>
            )}

            {addable.length > 0 && (
              <div>
                <div className="flex items-end gap-4">
                  <div className="flex-1 space-y-1">
                    <Label htmlFor="add_item" className="eyebrow">{t("הוספת רכיב")}</Label>
                    <select
                      id="add_item"
                      aria-describedby={addingDescription ? "add_item_desc" : undefined}
                      value={adding}
                      onChange={(e) => setAdding(e.target.value)}
                      className="w-full border-0 border-b border-input bg-transparent py-1.5 outline-none focus:border-primary"
                    >
                      <option value="">{t("בחירה…")}</option>
                      {addable.map((k) => (
                        <option key={k} value={k}>{t(byKey.get(k)!.name)}</option>
                      ))}
                    </select>
                  </div>
                  <Button type="button" variant="outline" onClick={addRow} disabled={!adding}>
                    {t("הוספה")}
                  </Button>
                </div>
                {/* A native list can't show a second line per option: the chosen component's explanation shows here. */}
                {addingDescription && <p id="add_item_desc" className="mt-1.5 text-xs text-muted-foreground">{addingDescription}</p>}
              </div>
            )}

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <StickyAction>
              <Button className="h-12 w-full" onClick={save} disabled={saving}>
                {saving ? t("שומרת…") : t("אישור ושמירה")}
              </Button>
            </StickyAction>
          </div>
        </div>
      </div>
    );
  }

  // Nothing to quote from until a base treatment is offered in her price list.
  if (treatments.length === 0) {
    return (
      <div className="space-y-4 pt-6 text-center">
        <h1 className="font-heading text-3xl">{t("אין טיפולים פעילים")}</h1>
        <p className="text-muted-foreground">{t("אפשר להפעיל אותם במחירון.")}</p>
        <Link href="/price-list" className={cn(buttonVariants(), "mt-4 h-12 w-full")}>
          {t("המחירון שלי")}
        </Link>
      </div>
    );
  }

  return (
    // Desktop: the photo frame on one side (sticky), the base and the button on the other.
    <div className="page-flow space-y-6 md:space-y-8">
      <h1 className="sr-only">{t("הצעה חדשה")}</h1>
      <Steps current={1} />

      <div className="space-y-6 md:grid md:grid-cols-[16rem_minmax(0,1fr)] md:items-center md:gap-12 md:space-y-0">
      <section aria-label={t("התמונה מהלקוחה")} className="flex flex-col items-center gap-3 md:sticky md:top-6">
        {preview ? (
          <>
            <PortraitFrame preview={preview} alt={t("התמונה שנבחרה")} />
            <button type="button" className="link-gold text-sm" onClick={() => { setFile(null); setPreview(null); setPath(null); }}>
              {t("החלפת תמונה")}
            </button>
          </>
        ) : (
          <label className="block w-full cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
            <PortraitFrame>
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-8 text-center">
                <span className="font-heading text-2xl">{t("העלאת תמונה")}</span>
                <span className="text-sm text-muted-foreground">{t("מוואטסאפ, מהגלריה או מהמצלמה")}</span>
              </span>
            </PortraitFrame>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}
      </section>

      <div className="space-y-6">
      <hr className="rule-gold md:hidden" />

      <fieldset className="space-y-4 text-center">
        <legend className="eyebrow mx-auto mb-4">{t("הבסיס")}</legend>
        <div className="flex flex-wrap justify-center gap-x-8 gap-y-4">
          {treatments.map((tr) => (
            <label key={tr} className="choice text-lg">
              <input
                type="radio"
                name="treatment"
                value={tr}
                checked={treatment === tr}
                onChange={() => { setTreatment(tr); if (tr !== "build") setLength(null); }}
                className="sr-only"
              />
              {t(TREATMENTS[tr])}
            </label>
          ))}
        </div>
        {treatment === "build" && (
          <div role="radiogroup" aria-label={t("אורך")} className="flex flex-wrap justify-center gap-x-6 gap-y-3 pt-2 text-sm">
            {lengths.map((l) => (
              <label key={l} className="choice">
                <input type="radio" name="length" value={l} checked={length === l} onChange={() => setLength(l)} className="sr-only" />
                {t(BUILD_LENGTHS[l])}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      <StickyAction>
        <Button className="h-12 w-full" onClick={runDetection} disabled={!file || !base}>
          {t("ניתוח העיצוב")}
        </Button>
      </StickyAction>
      </div>
      </div>
    </div>
  );
}
