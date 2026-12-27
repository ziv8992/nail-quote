// The closed list of components. Keys match default_times / price_list item_key.

/** Treatment the tech picks herself (never detected by the AI). */
export const TREATMENTS = {
  gel_polish: "לק ג'ל",
  gel_fill: "מילוי",
  build: "בנייה",
} as const;
export type Treatment = keyof typeof TREATMENTS;

export const BUILD_LENGTHS = {
  build_short: "קצר",
  build_medium: "בינוני",
  build_long: "ארוך",
  build_extra_long: "ארוך מאוד",
} as const;
export type BuildLength = keyof typeof BUILD_LENGTHS;

/**
 * Design components the AI may report, with an English description for the model.
 * Base services (gel polish, builds, fill, removal, cuticle care, repair) are not visible
 * in an inspiration photo and are never detected.
 */
export const DETECTABLE: Record<string, { perNail: boolean; describe: string }> = {
  shape_change: { perNail: false, describe: "" }, // manual only: the shape in a photo says little about the work needed
  nail_art_simple: { perNail: false, describe: "Simple hand-painted art: dots, thin lines, single accent color, basic shapes" },
  nail_art_medium: { perNail: false, describe: "Moderate hand-painted art: multiple colors, basic designs like small flowers or hearts" },
  nail_art_complex: { perNail: false, describe: "Complex hand-painted art: intricate, detailed illustrations, multiple techniques per nail" },
  chrome: { perNail: false, describe: "Chrome / metallic / mirror / glazed-donut powder finish" },
  french: { perNail: false, describe: "French tips: an even tip line in ONE solid color across the free edge. A painted design, pattern or drawing at the tip is NOT french." },
  ombre: { perNail: false, describe: "Ombre / baby boomer gradient from one color to another" },
  cat_eye: { perNail: false, describe: "Cat eye / magnetic gel with a shifting light band" },
  glitter: { perNail: false, describe: "Glitter on the surface of the nail" },
  matte_top: { perNail: false, describe: "Matte (non-glossy) top coat" },
  foil: { perNail: false, describe: "Metal foil flakes or foil transfer" },
  stickers: { perNail: false, describe: "Stickers or decals" },
  stamping: { perNail: false, describe: "Stamped pattern (very regular, printed-looking design)" },
  marble: { perNail: false, describe: "Marble or blooming gel effect" },
  negative_space: { perNail: false, describe: "Negative space: shapes deliberately left clear/bare inside a design (e.g. a clear window or cut-out outline). A nude or sheer pink base color is NOT negative space." },
  aura: { perNail: false, describe: "Aura / airbrush: soft glowing blurred color in the center" },
  stone: { perNail: true, describe: "Small decorations glued on the nail: rhinestones, crystals, gems, pearls, small studs or beads. Count the NAILS that have them." },
  charms_3d: { perNail: true, describe: "Large 3D elements only: a sculpted 3D shape (e.g. a raised acrylic or gel flower) or a big glued charm. Small stones or pearls are NOT charms. Count the NAILS that have them." },
  nail_repair: { perNail: true, describe: "" }, // manual only
};

/** Keys the model is allowed to return (items with an empty describe can only be added by hand). */
export const MODEL_KEYS = Object.entries(DETECTABLE)
  .filter(([, v]) => v.describe)
  .map(([k]) => k);

export const CONFIDENCE = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCE)[number];

export type DetectedItem = { item_key: string; count: number; confidence: Confidence };

/** Base service key for the chosen treatment. */
export function treatmentKey(t: Treatment, length: BuildLength | null): string | null {
  if (t === "build") return length;
  return t;
}
