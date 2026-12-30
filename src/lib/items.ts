// The closed list of components. Keys match default_times / price_list item_key.

/** Treatment the tech picks herself (never detected by the AI). */
export const TREATMENTS = {
  gel_polish: "לק ג'ל",
  gel_fill: "מילוי",
  build: "בנייה",
  biab: "חיזוק (BIAB / רבר בייס)",
  gel_pedicure: "פדיקור ג'ל",
} as const;
export type Treatment = keyof typeof TREATMENTS;

export const BUILD_LENGTHS = {
  build_short: "קצר",
  build_medium: "בינוני",
  build_long: "ארוך",
  build_extra_long: "ארוך מאוד",
} as const;
export type BuildLength = keyof typeof BUILD_LENGTHS;

/** The confirmed base treatment as shown in history: "לק ג'ל", "מילוי", "בנייה – ארוך". */
export function treatmentName(key: string | undefined): string {
  if (!key) return "";
  if (key in BUILD_LENGTHS) return `${TREATMENTS.build} – ${BUILD_LENGTHS[key as BuildLength]}`;
  return TREATMENTS[key as Treatment] ?? "";
}

/**
 * Design components the AI may report, with an English description for the model.
 * Base services (gel polish, builds, fill, removal, cuticle care, repair) are not visible
 * in an inspiration photo and are never detected.
 */
export const DETECTABLE: Record<string, { perNail: boolean; describe: string }> = {
  shape_change: { perNail: false, describe: "" }, // manual only: the shape in a photo says little about the work needed
  nail_art_simple: { perNail: false, describe: "Simple hand-painted art: dots, thin lines, single accent color, basic shapes" },
  nail_art_medium: { perNail: false, describe: "Moderate hand-painted art: multiple colors, basic designs like small flowers or hearts" },
  nail_art_complex: { perNail: false, describe: "Complex hand-painted art: intricate, detailed illustrations" },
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
  encapsulation: { perNail: true, describe: "" }, // manual only (migration 0009)
  foreign_removal: { perNail: false, describe: "" }, // manual only: removing another salon's work
};

/** Keys the model is allowed to return (items with an empty describe can only be added by hand). */
/** The three hand-painted art levels: one is reported at most, and the tech can switch it on the confirm screen. */
export const ART_LEVELS = ["nail_art_simple", "nail_art_medium", "nail_art_complex"] as const;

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

/** Groups on the price list page, in display order. A key not listed falls under the last group. */
export const PRICE_GROUPS: { title: string; keys: string[] }[] = [
  { title: "טיפולי בסיס", keys: ["gel_polish", "gel_fill", "build_short", "build_medium", "build_long", "build_extra_long", "biab", "gel_pedicure", "removal"] },
  { title: "טכניקות", keys: ["french", "chrome", "ombre", "cat_eye", "glitter", "matte_top", "marble", "negative_space", "aura", "stamping"] },
  { title: "ציורים", keys: ["nail_art_simple", "nail_art_medium", "nail_art_complex"] },
  { title: "עיטורים", keys: ["stone", "charms_3d", "encapsulation", "foil", "stickers"] },
  { title: "תוספות", keys: ["shape_change", "foreign_removal", "nail_repair"] },
];

/**
 * One-line explanation under a component's name, in the price list (view and edit) and for "הוספת רכיב".
 * Kept here only, for the English translation later. Components whose name already explains itself in
 * parentheses (art levels, shape change) and the plain base treatments have none.
 */
export const DESCRIPTIONS: Record<string, string> = {
  biab: "שכבת ג'ל עבה שמחזקת את הציפורן הטבעית, בלי הארכה",
  gel_pedicure: "לק ג'ל בציפורני הרגליים",
  gel_fill: "מילוי הצמיחה בבסיס הציפורן בבנייה קיימת",
  removal: "הורדת לק ג'ל קיים, בלי טיפול חדש",
  foreign_removal: "הורדת בנייה או אקריל שנעשו אצל בונה אחרת",
  chrome: "אבקה שנותנת מראה מתכתי או מראה מראה",
  french: "קו בצבע אחד לאורך קצה הציפורן",
  ombre: "מעבר הדרגתי בין שני צבעים",
  cat_eye: "ג'ל מגנטי עם פס אור שזז",
  glitter: "נצנצים על פני הציפורן",
  matte_top: "שכבה עליונה לא מבריקה",
  stamping: "דוגמה מודפסת בחותמת",
  marble: "אפקט שיש, או צבע שמתפשט בתוך הג'ל",
  negative_space: "חלקים שקופים שנשארים בכוונה בתוך העיצוב",
  aura: "הילה רכה של צבע במרכז הציפורן",
  foil: "פתיתים או הדפס של נייר מתכתי",
  stickers: "מדבקות מוכנות על הציפורן",
  stone: "אבנים, קריסטלים, פנינים או ניטים קטנים",
  encapsulation: "עיטור (פרחים יבשים, נצנצים, פויל) שנכנס בתוך שכבת הג'ל",
  charms_3d: "פרח או צורה בולטת מג'ל, או צ'ארם גדול",
  nail_repair: "בנייה מחדש של ציפורן שנשברה",
};

/** Every base treatment (the one she picks for a quote) includes this; shown under each in the price list. */
export const BASE_INCLUDES = "כולל הסרה של לק קיים, הכנה ושיוף צורה";

/** Base treatment keys: the treatments above, with build split by length. */
export const BASE_KEYS: readonly string[] = ["gel_polish", "gel_fill", ...Object.keys(BUILD_LENGTHS), "biab", "gel_pedicure"];

/** Part of every base treatment: not shown in the price list, never "missing", never added to a quote. Rows stay in the database. */
export const INCLUDED_IN_BASE: readonly string[] = ["cuticle_care"];

/** A standalone service ("הסרה בלבד"): in the price list, but optional (never "missing") and never added to a set quote. */
export const STANDALONE: readonly string[] = ["removal"];

/** Per-nail components that "להשלים ל-10" scales up when the photo shows fewer than 10 nails. Repairs are not scaled. */
export const FILL_TO_FULL_SET: readonly string[] = ["stone", "charms_3d", "encapsulation"];
export const FULL_SET_NAILS = 10;

/** Count for a full set of 10 from what the photo showed: proportional, rounded, at least 1 and at most 10. */
export function fillToFullSet(count: number, nailsSeen: number): number {
  return Math.min(FULL_SET_NAILS, Math.max(1, Math.round((count * FULL_SET_NAILS) / nailsSeen)));
}
