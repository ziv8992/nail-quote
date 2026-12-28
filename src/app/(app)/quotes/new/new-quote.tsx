"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
    <div className="space-y-6" role="status" aria-live="polite">
      {preview && (
        <div className="photo-frame relative mx-auto aspect-square w-full max-w-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="תמונת ההשראה בזיהוי" className="size-full object-cover" />
          <div aria-hidden className="scan-line" />
        </div>
      )}
      <p key={tick} className="wait-message text-center font-heading text-xl">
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
/** The current-nails photo goes in the request to the server (never to Storage), so it is kept smaller. */
const MAX_CURRENT = 3.5 * 1024 * 1024;
const ORIGINAL_OK: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * The photo to send. A JPG/PNG/WebP under 5MB goes as is: re-encoding it changed what Gemini saw.
 * Anything else (HEIC, a bigger file) becomes a JPEG of at most MAX_SIDE px at quality 0.92.
 */
async function prepareImage(file: File, limit = MAX_UPLOAD): Promise<{ blob: Blob; ext: string; type: string }> {
  const ext = ORIGINAL_OK[file.type];
  if (ext && file.size <= limit) return { blob: file, ext, type: file.type };

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", 0.92),
  );
  if (blob.size > limit) throw new Error("too big");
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
  // Optional photo of the client's nails today: kept only in the browser until it is sent for detection.
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [currentPreview, setCurrentPreview] = useState<string | null>(null);
  const [currentBlob, setCurrentBlob] = useState<Blob | null>(null);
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

  function checkImage(f: File) {
    if (!f.type.startsWith("image/")) return "זה לא קובץ תמונה.";
    if (f.size > 25 * 1024 * 1024) return "התמונה גדולה מדי.";
    return null;
  }

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    const problem = checkImage(f);
    if (problem) return setError(problem);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function pickCurrent(f: File | undefined) {
    setError(null);
    if (!f) return;
    const problem = checkImage(f);
    if (problem) return setError(problem);
    setCurrentFile(f);
    setCurrentPreview(URL.createObjectURL(f));
    setCurrentBlob(null);
  }

  function clearCurrent() {
    setCurrentFile(null);
    setCurrentPreview(null);
    setCurrentBlob(null);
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
        setError("ההעלאה לא הצליחה. נסי שוב.");
        setStep("upload");
        return;
      }
    }
    // The current-nails photo is prepared once and sent with the request; it is never uploaded to Storage.
    let current: FormData | null = null;
    if (currentFile) {
      let blob = currentBlob;
      if (!blob) {
        try {
          blob = (await prepareImage(currentFile, MAX_CURRENT)).blob;
          setCurrentBlob(blob);
        } catch {
          setError("התמונה של הציפורניים היום לא נקראה. נסי להחליף אותה.");
          setStep("upload");
          return;
        }
      }
      current = new FormData();
      current.append("photo", blob, "current");
    }
    try {
      showResult(await detect(uploaded, current));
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
    clearCurrent();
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
    return <QuoteResult quoteId={quoteId} initial={outcome} imageUrl={preview} onNew={reset} />;
  }

  if (step === "working") return <Detecting preview={preview} />;

  if (step === "failed") {
    return (
      <div className="space-y-8 text-center">
        {preview && (
          <span className="photo-frame mx-auto aspect-square w-full max-w-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="תמונת ההשראה" className="size-full object-cover" />
          </span>
        )}
        <p role="alert" className="font-heading text-2xl">{error}</p>
        <div className="space-y-4">
          <Button className="h-12 w-full" onClick={runDetection} disabled={saving}>
            לנסות שוב
          </Button>
          <Button variant="outline" onClick={addManually} disabled={saving}>
            להוסיף רכיבים ידנית
          </Button>
        </div>
      </div>
    );
  }

  if (step === "confirm") {
    return (
      <div className="space-y-8">
        <div className="flex flex-col items-center text-center">
          {preview && (
            <span className="photo-frame photo-frame-sm size-28">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="תמונת ההשראה" className="size-full object-cover" />
            </span>
          )}
          <h2 className="mt-6 font-heading text-3xl">זה מה שראינו</h2>
          <p className="mt-1 text-sm text-muted-foreground">אפשר לתקן לפני שממשיכים</p>
          <p className="eyebrow mt-4">{treatmentText}</p>
        </div>

        <hr className="rule-gold" />

        {rows.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">לא זוהו רכיבים</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r, idx) => {
              const opt = byKey.get(r.item_key)!;
              const art = isArt(r.item_key);
              return (
                <li key={art ? "art" : r.item_key} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                  <input
                    id={`row_${r.item_key}`}
                    type="checkbox"
                    checked={r.checked}
                    onChange={(e) => setRows((all) => all.map((x, i) => (i === idx ? { ...x, checked: e.target.checked } : x)))}
                    className="check"
                  />
                  <label htmlFor={`row_${r.item_key}`} className={`flex-1 ${r.checked ? "" : "text-muted-foreground line-through"}`}>
                    {art ? "ציור" : opt.name}
                    {r.lowConfidence && <span className="eyebrow ms-2">כדאי לבדוק</span>}
                  </label>
                  {art && (
                    <div role="radiogroup" aria-label="רמת הציור" className="flex gap-5 text-sm">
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
                        className="w-12 border-0 border-b border-input bg-transparent py-1 text-center tabular-nums outline-none focus:border-primary"
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {addable.length > 0 && (
          <div className="flex items-end gap-4">
            <div className="flex-1 space-y-1">
              <Label htmlFor="add_item" className="eyebrow">הוספת רכיב</Label>
              <select
                id="add_item"
                value={adding}
                onChange={(e) => setAdding(e.target.value)}
                className="w-full border-0 border-b border-input bg-transparent py-2 outline-none focus:border-primary"
              >
                <option value="">בחירה…</option>
                {addable.map((k) => (
                  <option key={k} value={k}>{byKey.get(k)!.name}</option>
                ))}
              </select>
            </div>
            <Button type="button" variant="outline" onClick={addRow} disabled={!adding}>
              הוספה
            </Button>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="h-12 w-full" onClick={save} disabled={saving}>
          {saving ? "שומרת…" : "אישור ושמירה"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="text-center">
        <h1 className="font-heading text-4xl">הצעה חדשה</h1>
        <p className="mt-2 text-muted-foreground">מתמונה למחיר, בכמה שניות</p>
      </div>

      <section aria-labelledby="photo_title" className="space-y-3">
        <h2 id="photo_title" className="eyebrow text-center">התמונה מהלקוחה</h2>
        {preview ? (
          <div className="flex flex-col items-center gap-4">
            <span className="photo-frame aspect-square w-full max-w-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="התמונה שנבחרה" className="size-full object-cover" />
            </span>
            <button type="button" className="link-gold text-sm" onClick={() => { setFile(null); setPreview(null); setPath(null); }}>
              החלפת תמונה
            </button>
          </div>
        ) : (
          <label className="relative flex h-44 cursor-pointer items-center justify-center bg-beige text-lg has-focus-visible:outline-2 has-focus-visible:outline-ring">
            <span aria-hidden className="pointer-events-none absolute inset-3 border border-gold" />
            העלאת תמונה
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
        )}
      </section>

      <section aria-labelledby="current_title" className="space-y-3">
        <h2 id="current_title" className="eyebrow text-center">הציפורניים היום (לא חובה)</h2>
        {currentPreview ? (
          <div className="flex flex-col items-center gap-3">
            <span className="photo-frame photo-frame-sm size-28">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={currentPreview} alt="הציפורניים היום" className="size-full object-cover" />
            </span>
            <button type="button" className="link-gold text-sm" onClick={clearCurrent}>
              הסרת התמונה
            </button>
          </div>
        ) : (
          <label className="relative flex h-24 cursor-pointer items-center justify-center bg-beige has-focus-visible:outline-2 has-focus-visible:outline-ring">
            <span aria-hidden className="pointer-events-none absolute inset-2 border border-gold/60" />
            העלאת תמונה
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="העלאת תמונה של הציפורניים היום"
              onChange={(e) => pickCurrent(e.target.files?.[0])}
            />
          </label>
        )}
      </section>

      <fieldset className="space-y-5 text-center">
        <legend className="eyebrow mx-auto mb-4">הבסיס</legend>
        {treatments.length === 0 && (
          <p className="text-sm text-muted-foreground">אין טיפולים פעילים במחירון.</p>
        )}
        <div className="flex justify-center gap-8">
          {treatments.map((t) => (
            <label key={t} className="choice text-lg">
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
          <div role="radiogroup" aria-label="אורך" className="flex flex-wrap justify-center gap-x-6 gap-y-3 pt-2 text-sm">
            {lengths.map((l) => (
              <label key={l} className="choice">
                <input type="radio" name="length" value={l} checked={length === l} onChange={() => setLength(l)} className="sr-only" />
                {BUILD_LENGTHS[l]}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      <Button className="h-12 w-full" onClick={runDetection} disabled={!file || !base}>
        ניתוח העיצוב
      </Button>
    </div>
  );
}
