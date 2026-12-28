import { detailLevel, formatMinutes, formatPrice, type DetailLevel, type Priced } from "@/lib/pricing";

const LEVEL_SENTENCE: Record<DetailLevel, string> = {
  classic: "זה סט קלאסי ונקי",
  designed: "זה סט מעוצב עם כמה פרטים",
  artistic: "זה סט אומנותי עם הרבה עבודת פרטים",
};

/**
 * The message for the client, in the wording the tech asked for: no list of components, one sentence by the
 * set's detail level (detailLevel, in code). She can edit it before sending.
 */
export function clientMessage(q: Priced) {
  return [
    "היי! קיבלתי את התמונה, איזה עיצוב יפה 😍",
    `${LEVEL_SENTENCE[detailLevel(q)]}, ולכן המחיר הוא ${formatPrice(q.totalPrice)}.`,
    `זמן העבודה המשוער הוא ${formatMinutes(q.totalMinutes)}, כדי שתוכלי לתכנן את היום.`,
    "מתי נוח לך להגיע?",
  ].join("\n");
}
