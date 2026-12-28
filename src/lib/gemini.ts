import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { ART_LEVELS, CONFIDENCE, CURRENT_DETECTABLE, CURRENT_KEYS, DETECTABLE, MODEL_KEYS, type DetectedItem } from "@/lib/items";

// Free-tier Gemini model with image input. gemini-helium was tried first: under load it took
// 2.5 minutes or returned 503; 3.5 Flash-Lite answers the same task in about a second.
export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_TIMEOUT_MS = 45_000;

/** Why detection failed, for a clear message to the tech. */
export class DetectionError extends Error {
  kind: "timeout" | "busy" | "error";
  constructor(kind: DetectionError["kind"], cause?: unknown) {
    super(kind, { cause });
    this.kind = kind;
  }
}

// Two steps in one call: first every visible nail on its own, then the components drawn from those
// descriptions. "nails" comes first so the model writes it before the list. It is kept in ai_detected
// (inside raw) and never shown to the tech.
const SCHEMA = {
  type: "object",
  properties: {
    nails: {
      type: "array",
      description: "Step 1: one entry per visible nail, including partly visible nails.",
      items: {
        type: "object",
        properties: {
          description: { type: "string", description: "Short description of what is on this nail." },
          components: { type: "array", items: { type: "string", enum: MODEL_KEYS } },
        },
        required: ["description", "components"],
      },
    },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item_key: { type: "string", enum: MODEL_KEYS },
          count: { type: "integer", description: "For per-nail components: number of nails (1-10). Otherwise 1." },
          confidence: { type: "string", enum: [...CONFIDENCE] },
        },
        required: ["item_key", "count", "confidence"],
      },
    },
  },
  required: ["nails", "items"],
};

// With a second photo (the client's nails today): the same schema plus "current_items", from that photo only.
const SCHEMA_WITH_CURRENT = {
  ...SCHEMA,
  properties: {
    ...SCHEMA.properties,
    current_items: {
      type: "array",
      description: "Only from IMAGE 2 (the current nails). Empty when none applies.",
      items: {
        type: "object",
        properties: {
          item_key: { type: "string", enum: CURRENT_KEYS },
          count: { type: "integer", description: "For nail_repair: number of broken or cracked nails (1-10). Otherwise 1." },
          confidence: { type: "string", enum: [...CONFIDENCE] },
        },
        required: ["item_key", "count", "confidence"],
      },
    },
  },
  required: ["nails", "items", "current_items"],
};

/** Put before the usual prompt when there are two photos, so "nails" and "items" stay on IMAGE 1. */
const TWO_PHOTOS_INTRO = `There are two photos.
IMAGE 1 is the inspiration photo: the design the client wants.
IMAGE 2 shows the client's nails as they are today. It is NOT the inspiration.
The instructions below about "the photo", "nails" and "items" apply to IMAGE 1 only. Do not describe, count or list anything from IMAGE 2 there: not its nails, colors, french tips, art or decorations.

`;

/** Added to the prompt only when the current-nails photo was sent. The inspiration instructions stay as they are. */
function currentPrompt() {
  const list = CURRENT_KEYS.map((k) => `- ${k}${CURRENT_DETECTABLE[k].perNail ? " (per nail)" : ""}: ${CURRENT_DETECTABLE[k].describe}`).join("\n");
  return `

Reminder: "nails" and "items" are about IMAGE 1 only.

"current_items": from IMAGE 2 only, report which of these apply (closed list):
${list}

- Report one only if it is clearly visible in IMAGE 2. If you are not sure, leave it out.
- For shape_change, compare the shape in IMAGE 2 with the shape in IMAGE 1.
- count: for nail_repair, the number of broken or cracked nails (1-10). For the others, 1.
- If IMAGE 2 does not show nails, return an empty current_items list.`;
}

function prompt() {
  const list = MODEL_KEYS.map((k) => `- ${k}${DETECTABLE[k].perNail ? " (per nail)" : ""}: ${DETECTABLE[k].describe}`).join("\n");
  return `You look at an inspiration photo of a manicure and identify which design components are visible.
Only use components from this closed list. Never invent components, prices or times.

${list}

Rules:
Work in two steps.
Step 1, "nails": go over the photo nail by nail. Add one entry for every visible nail (also a nail that is only partly visible). For each nail write a short description of what is on it, and list the components from the closed list that are on that nail.
Step 2, "items": based only on your nail descriptions, report the components and their counts.

- Report a component only if it is clearly visible on the nails. If you are not sure it is there, leave it out.
- Report each component at most once.
- Stones and pearls are "stone", never "charms_3d". Use "charms_3d" only for a large sculpted or glued 3D element.
- Use "french" only for an even tip line in one solid color. A drawing or pattern at the tip is not french.
- count: for "(per nail)" components, the number of nails in step 1 that have it (1-10). For all others, 1.
- confidence: "high" when clearly visible and the type is clear; "medium" or "low" when it is clearly there but the exact type is less certain (e.g. medium vs complex art).
- If the photo does not show nails, return empty nails and items lists.`;
}

export type Detection = { raw: unknown; items: DetectedItem[] };

/** The optional photo of the client's current nails. Sent with the inspiration photo and never stored. */
export type CurrentPhoto = { data: Buffer; mimeType: string };

/** Waits after a 503 before trying again; two retries at most. */
const BUSY_RETRY_DELAYS_MS = [1500, 3000];

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const id = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(id); reject(signal.reason); }, { once: true });
  });

function classify(e: unknown): DetectionError {
  if (e instanceof DetectionError) return e;
  const text = String((e as Error)?.message ?? e);
  if ((e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError" || /aborted|timed? ?out/i.test(text)) {
    return new DetectionError("timeout", e);
  }
  if (/\b(503|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(text)) return new DetectionError("busy", e);
  return new DetectionError("error", e);
}

/** A 503 / "high demand" is worth retrying; a 429 (quota) is not, retrying it only spends more quota. */
const isOverloaded = (e: DetectionError) =>
  e.kind === "busy" && /\b503\b|UNAVAILABLE|high demand|overloaded/i.test(String((e.cause as Error)?.message ?? e.cause));

/**
 * Sends the image to Gemini and returns its answer, validated against the closed list.
 * On a 503 it waits briefly and tries again (twice at most), all within one GEMINI_TIMEOUT_MS budget.
 */
export async function detectComponents(image: Buffer, mimeType: string, current?: CurrentPhoto): Promise<Detection> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const ai = new GoogleGenAI({ apiKey });
  const signal = AbortSignal.timeout(GEMINI_TIMEOUT_MS);
  const request = {
    model: GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: current
          ? [
              // IMAGE 1 with its instructions first, then IMAGE 2 with its own, so the two do not mix.
              { text: "IMAGE 1 (inspiration photo):" },
              { inlineData: { mimeType, data: image.toString("base64") } },
              { text: TWO_PHOTOS_INTRO + prompt() },
              { text: "IMAGE 2 (the client's nails today):" },
              { inlineData: { mimeType: current.mimeType, data: current.data.toString("base64") } },
              { text: currentPrompt() },
            ]
          : [{ inlineData: { mimeType, data: image.toString("base64") } }, { text: prompt() }],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: current ? SCHEMA_WITH_CURRENT : SCHEMA,
      // temperature 0 alone still varied between runs (4 different answers in 5); a fixed seed
      // makes the same photo give the same answer (best effort on Google's side).
      temperature: 0,
      seed: 7,
      // High thinking: on the 3 test photos it fixed most mix-ups (stones vs charms, art vs french),
      // at 3-9 seconds instead of 1-2.
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      abortSignal: signal,
    },
  };

  for (let attempt = 0; ; attempt++) {
    try {
      const response = await ai.models.generateContent(request);
      let raw: unknown;
      try {
        raw = JSON.parse(response.text ?? "{}");
      } catch (e) {
        throw new DetectionError("error", e);
      }
      return { raw, items: current ? [...validate(raw), ...validateCurrent(raw)] : validate(raw) };
    } catch (e) {
      const err = classify(e);
      const delay = BUSY_RETRY_DELAYS_MS[attempt];
      if (!isOverloaded(err) || delay === undefined) throw err;
      console.warn(`Gemini busy (503), retry ${attempt + 1} in ${delay}ms`);
      try {
        await sleep(delay, signal);
      } catch (abort) {
        throw new DetectionError("timeout", abort);
      }
    }
  }
}

/** From the current-nails photo: only removal, nail_repair and shape_change, one each, sane counts. */
export function validateCurrent(raw: unknown): DetectedItem[] {
  const list = (raw as { current_items?: unknown })?.current_items;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: DetectedItem[] = [];
  for (const entry of list) {
    const { item_key, count, confidence } = (entry ?? {}) as Record<string, unknown>;
    if (typeof item_key !== "string" || !CURRENT_KEYS.includes(item_key) || seen.has(item_key)) continue;
    seen.add(item_key);
    const n = typeof count === "number" && Number.isFinite(count) ? Math.round(count) : 1;
    out.push({
      item_key,
      count: CURRENT_DETECTABLE[item_key].perNail ? Math.min(10, Math.max(1, n)) : 1,
      confidence: CONFIDENCE.includes(confidence as never) ? (confidence as DetectedItem["confidence"]) : "low",
    });
  }
  return out;
}

/** Keeps only known keys, one entry per key, sane counts. Anything else is dropped. */
export function validate(raw: unknown): DetectedItem[] {
  const list = (raw as { items?: unknown })?.items;
  if (!Array.isArray(list)) return [];
  // Per-nail counts come from step 1: the number of nails whose components include it.
  const nails = (raw as { nails?: unknown })?.nails;
  const nailCount = new Map<string, number>();
  if (Array.isArray(nails)) {
    for (const nail of nails) {
      const comps = (nail as { components?: unknown })?.components;
      if (!Array.isArray(comps)) continue;
      for (const key of new Set(comps)) if (typeof key === "string") nailCount.set(key, (nailCount.get(key) ?? 0) + 1);
    }
  }
  const seen = new Set<string>();
  const out: DetectedItem[] = [];
  for (const entry of list) {
    const { item_key, count, confidence } = (entry ?? {}) as Record<string, unknown>;
    if (typeof item_key !== "string" || !MODEL_KEYS.includes(item_key) || seen.has(item_key)) continue;
    seen.add(item_key);
    const perNail = DETECTABLE[item_key].perNail;
    const fromNails = nailCount.get(item_key);
    const n = fromNails ?? (typeof count === "number" && Number.isFinite(count) ? Math.round(count) : 1);
    out.push({
      item_key,
      count: perNail ? Math.min(10, Math.max(1, n)) : 1,
      confidence: CONFIDENCE.includes(confidence as never) ? (confidence as DetectedItem["confidence"]) : "low",
    });
  }
  // One art level at most: keep the highest the model reported.
  const arts = out.filter((i) => (ART_LEVELS as readonly string[]).includes(i.item_key));
  if (arts.length > 1) {
    const top = arts.reduce((a, b) => (ART_LEVELS.indexOf(b.item_key as never) > ART_LEVELS.indexOf(a.item_key as never) ? b : a));
    return out.filter((i) => !arts.includes(i) || i === top);
  }
  return out;
}
