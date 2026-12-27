import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { CONFIDENCE, DETECTABLE, MODEL_KEYS, type DetectedItem } from "@/lib/items";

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

const SCHEMA = {
  type: "object",
  properties: {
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
  required: ["items"],
};

function prompt() {
  const list = MODEL_KEYS.map((k) => `- ${k}${DETECTABLE[k].perNail ? " (per nail)" : ""}: ${DETECTABLE[k].describe}`).join("\n");
  return `You look at an inspiration photo of a manicure and identify which design components are visible.
Only use components from this closed list. Never invent components, prices or times.

${list}

Rules:
- Report a component only if it is clearly visible on the nails. If you are not sure it is there, leave it out.
- Report each component at most once.
- Stones and pearls are "stone", never "charms_3d". Use "charms_3d" only for a large sculpted or glued 3D element.
- Use "french" only for an even tip line in one solid color. A drawing or pattern at the tip is not french.
- count: for "(per nail)" components, the number of nails in the photo that have it (1-10). For all others, 1.
- confidence: "high" when clearly visible and the type is clear; "medium" or "low" when it is clearly there but the exact type is less certain (e.g. medium vs complex art).
- If the photo does not show nails, return an empty items list.`;
}

export type Detection = { raw: unknown; items: DetectedItem[] };

/** Sends the image to Gemini and returns its answer, validated against the closed list. */
export async function detectComponents(image: Buffer, mimeType: string): Promise<Detection> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType, data: image.toString("base64") } }, { text: prompt() }],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: SCHEMA,
      // temperature 0 alone still varied between runs (4 different answers in 5); a fixed seed
      // makes the same photo give the same answer (best effort on Google's side).
      temperature: 0,
      seed: 7,
      // High thinking: on the 3 test photos it fixed most mix-ups (stones vs charms, art vs french),
      // at 3-9 seconds instead of 1-2.
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    },
  }).catch((e: unknown) => {
    const text = String((e as Error)?.message ?? e);
    if ((e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError" || /aborted|timed? ?out/i.test(text)) {
      throw new DetectionError("timeout", e);
    }
    if (/\b(503|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(text)) throw new DetectionError("busy", e);
    throw new DetectionError("error", e);
  });

  let raw: unknown;
  try {
    raw = JSON.parse(response.text ?? "{}");
  } catch (e) {
    throw new DetectionError("error", e);
  }
  return { raw, items: validate(raw) };
}

/** Keeps only known keys, one entry per key, sane counts. Anything else is dropped. */
export function validate(raw: unknown): DetectedItem[] {
  const list = (raw as { items?: unknown })?.items;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: DetectedItem[] = [];
  for (const entry of list) {
    const { item_key, count, confidence } = (entry ?? {}) as Record<string, unknown>;
    if (typeof item_key !== "string" || !MODEL_KEYS.includes(item_key) || seen.has(item_key)) continue;
    seen.add(item_key);
    const perNail = DETECTABLE[item_key].perNail;
    const n = typeof count === "number" && Number.isFinite(count) ? Math.round(count) : 1;
    out.push({
      item_key,
      count: perNail ? Math.min(10, Math.max(1, n)) : 1,
      confidence: CONFIDENCE.includes(confidence as never) ? (confidence as DetectedItem["confidence"]) : "low",
    });
  }
  return out;
}
