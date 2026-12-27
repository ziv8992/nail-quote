"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "cn";
import { ART_LEVELS, BUILD_LENGTHS, DETECTABLE, TREATMENTS, treatmentKey, type BuildLength, type Treatment } from "@/lib/items";
import { createClient } from "@/lib/supabase/client";
import { QuoteResult } from "./quote-result";
import { detect, openManual, saveConfirmation, type DetectResult, type PriceOutcome } from "../actions";

export type Option = { key: string; name: string; perNail: boolean; notOffered: boolean };

type Row = { item_key: string; count: number; checked: boolean; lowConfidence: boolean };
type Step = "upload" | "working" | "failed" | "confirm" | "result";

const WAIT_MESSAGES = [
  "מזהה את צורת הציפורן ואת האורך",
  "מזהה טכניקות: כרום, פרנץ', אומברה",
  "מזהה עיטורים: ציורים, אבנים, צ'ארמס",
  "מכין את רשימת הרכיבים לאישור שלך",
];
const SLOW_AFTER_MS = 20_000;

/** Waiting screen: the photo with a soft scan line, and a sentence that changes every 1.5 seconds. */
function Detecting({ preview }: { preview: string | null }) {
  const [tick, setTick] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1500);
    const slowId = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearInterval(id);
      clearTimeout(slowId);
    };
  }, []);
  return (
    <div className="mt-8 space-y-5" role="status" aria-live="polite">
      {preview && (
        <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-2xl border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="תמונת ההשראה בזיהוי" className="size-full object-cover" />
          <div aria-hidden className="scan-line" />
        </div>
      )}
      <p key={tick} className="wait-message text-center font-medium">
        {WAIT_MESSAGES[tick % WAIT_MESSAGES.length]}
      </p>
      {slow && <p className="text-center text-sm text-muted-foreground">זה לוקח קצת יותר זמן מהרגיל, עוד רגע</p>}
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

export function NewQuote({ userId, options }: { userId: string; options: Option[] }) {
  const byKey = useMemo(() => new Map(options.map((o) => [o.key, o])), [options]);
  const offered = (key: string) => byKey.has(key) && !byKey.get(key)!.notOffered;

  const treatments = (Object.keys(TREATMENTS) as Treatment[]).filter((t) =>
    t === "build" ? Object.keys(BUILD_LENGTHS).some(offered) : offered(t),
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

  const base = treatment ? treatmentKey(treatment, length) : null;

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("צריך לבחור קובץ תמונה.");
    if (f.size > 25 * 1024 * 1024) return setError("התמונה גדולה מדי (עד 25MB).");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function showResult(result: DetectResult) {
    if (!result.ok) {
      setError(result.error);
      setStep(result.aiFailed ? "failed" : "upload");
      return;
    }
    setQuoteId(result.quoteId);
    setRows(
      result.items
        .filter((i) => offered(i.item_key))
        .map((i) => ({ item_key: i.item_key, count: i.count, checked: true, lowConfidence: i.confidence === "low" })),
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
        setError("לא הצלחנו להעלות את התמונה. נסי שוב.");
        setStep("upload");
        return;
      }
    }
    try {
      showResult(await detect(uploaded));
    } catch {
      setError("החיבור לשרת נכשל.");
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
      setError("החיבור לשרת נכשל.");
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
      setError(result.error);
      return;
    }
    setOutcome(result);
    setStep("result");
  }

  const hasArt = rows.some((r) => isArt(r.item_key));
  const addable = Object.keys(DETECTABLE).filter(
    (k) => offered(k) && !rows.some((r) => r.item_key === k) && !(hasArt && isArt(k)),
  );
  const artLevels = ART_LEVELS.filter(offered);
  const treatmentText = treatment
    ? treatment === "build" && length
      ? `${TREATMENTS.build} – ${BUILD_LENGTHS[length]}`
      : TREATMENTS[treatment]
    : "";

  if (step === "result" && quoteId && outcome) {
    return <QuoteResult quoteId={quoteId} initial={outcome} onNew={reset} />;
  }

  if (step === "working") return <Detecting preview={preview} />;

  if (step === "failed") {
    return (
      <div className="mt-8 space-y-5">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="תמונת ההשראה" className="mx-auto aspect-square w-full max-w-xs rounded-2xl border object-cover" />
        )}
        <div role="alert" className="rounded-xl bg-warning-background p-4 text-warning">
          <p className="font-medium">{error}</p>
          <p className="mt-1 text-sm">אפשר לנסות שוב, או להוסיף את הרכיבים ידנית.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button className="h-11" onClick={runDetection} disabled={saving}>
            לנסות שוב
          </Button>
          <Button variant="outline" className="h-11" onClick={addManually} disabled={saving}>
            להוסיף רכיבים ידנית
          </Button>
        </div>
      </div>
    );
  }

  if (step === "confirm") {
    return (
      <div className="mt-8 space-y-5">
        <div className="flex gap-4 items-start">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="תמונת ההשראה" className="w-24 h-24 rounded-lg object-cover border" />
          )}
          <div>
            <h2 className="font-heading text-xl">מה זוהה בעיצוב</h2>
            <p className="text-sm text-muted-foreground">סוג טיפול: {treatmentText}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              בדקי שהרשימה נכונה: הורידי וי ממה שלא מופיע, עדכני כמויות, והוסיפי מה שחסר.
            </p>
          </div>
        </div>


        {rows.length === 0 ? (
          <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            לא זוהו רכיבי עיצוב. אם יש, הוסיפי אותם למטה.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {rows.map((r, idx) => {
              const opt = byKey.get(r.item_key)!;
              const art = isArt(r.item_key);
              return (
                <li key={art ? "art" : r.item_key} className="flex flex-wrap items-center gap-3 p-4">
                  <input
                    id={`row_${r.item_key}`}
                    type="checkbox"
                    checked={r.checked}
                    onChange={(e) => setRows((all) => all.map((x, i) => (i === idx ? { ...x, checked: e.target.checked } : x)))}
                    className="size-5 accent-primary"
                  />
                  <label htmlFor={`row_${r.item_key}`} className={`flex-1 ${r.checked ? "" : "text-muted-foreground line-through"}`}>
                    {art ? "ציור" : opt.name}
                    {r.lowConfidence && (
                      <span className="ms-2 rounded-full bg-warning-background px-2 py-0.5 text-xs font-medium text-warning">
                        כדאי לבדוק
                      </span>
                    )}
                  </label>
                  {art && (
                    <div role="radiogroup" aria-label="רמת הציור" className="flex overflow-hidden rounded-lg border">
                      {artLevels.map((level) => (
                        <label
                          key={level}
                          className="flex h-9 min-w-16 cursor-pointer items-center justify-center border-s px-3 text-sm first:border-s-0 has-checked:bg-primary has-checked:text-primary-foreground has-checked:font-medium has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-2 has-focus-visible:ring-ring"
                        >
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
                          {ART_LABEL[level]}
                        </label>
                      ))}
                    </div>
                  )}
                  {opt.perNail && (
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`count_${r.item_key}`} className="text-xs text-muted-foreground">
                        ציפורניים
                      </Label>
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
                        className="h-9 w-16 rounded-lg border border-input bg-background px-2 text-center"
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {addable.length > 0 && (
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1">
              <Label htmlFor="add_item" className="text-sm">הוספת רכיב</Label>
              <select
                id="add_item"
                value={adding}
                onChange={(e) => setAdding(e.target.value)}
                className="h-10 w-full rounded-lg border border-input bg-background px-3"
              >
                <option value="">בחרי רכיב…</option>
                {addable.map((k) => (
                  <option key={k} value={k}>{byKey.get(k)!.name}</option>
                ))}
              </select>
            </div>
            <Button type="button" variant="outline" className="h-10" onClick={addRow} disabled={!adding}>
              הוספה
            </Button>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="h-11 w-full" onClick={save} disabled={saving}>
          {saving ? "שומרת…" : "אישור ושמירה"}
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <section className="space-y-3">
        <h2 className="font-medium">תמונת ההשראה</h2>
        {preview ? (
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="התמונה שנבחרה" className="w-28 h-28 rounded-xl object-cover border" />
            <button type="button" className="text-sm text-primary underline underline-offset-4" onClick={() => { setFile(null); setPreview(null); setPath(null); }}>
              החלפת תמונה
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <label className={cn(buttonVariants({ variant: "outline" }), "h-20 w-full cursor-pointer text-base")}>
              העלאת תמונה
              <input
                type="file"
                accept="image/*"
                aria-describedby="upload_hint"
                className="sr-only"
                onChange={(e) => pick(e.target.files?.[0])}
              />
            </label>
            <p id="upload_hint" className="text-sm text-muted-foreground">
              התמונה שהלקוחה שלחה, מוואטסאפ, מאינסטגרם או מהגלריה
            </p>
          </div>
        )}
      </section>

      <fieldset className="space-y-3">
        <legend className="font-medium">סוג טיפול</legend>
        {treatments.length === 0 && (
          <p className="text-sm text-warning">כל סוגי הטיפול מסומנים אצלך &quot;לא עושה&quot; במחירון.</p>
        )}
        <div className="grid grid-cols-3 gap-2">
          {treatments.map((t) => (
            <label
              key={t}
              className={`flex h-12 cursor-pointer items-center justify-center rounded-lg border text-sm has-checked:border-primary has-checked:bg-secondary has-checked:font-medium`}
            >
              <input
                type="radio"
                name="treatment"
                value={t}
                checked={treatment === t}
                onChange={() => { setTreatment(t); if (t !== "build") setLength(null); }}
                className="sr-only"
              />
              {TREATMENTS[t]}
            </label>
          ))}
        </div>
        {treatment === "build" && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">אורך</p>
            <div className="grid grid-cols-4 gap-2">
              {lengths.map((l) => (
                <label
                  key={l}
                  className="flex h-10 cursor-pointer items-center justify-center rounded-lg border text-sm has-checked:border-primary has-checked:bg-secondary has-checked:font-medium"
                >
                  <input type="radio" name="length" value={l} checked={length === l} onChange={() => setLength(l)} className="sr-only" />
                  {BUILD_LENGTHS[l]}
                </label>
              ))}
            </div>
          </div>
        )}
      </fieldset>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="h-11 w-full" onClick={runDetection} disabled={!file || !base}>
        זיהוי הרכיבים
      </Button>
    </div>
  );
}
