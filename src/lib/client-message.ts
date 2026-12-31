import type { Locale } from "@/lib/i18n";
import { detailLevel, formatMinutes, formatPrice, type Currency, type DetailLevel, type Priced } from "@/lib/pricing";

const LEVEL_SENTENCE: Record<Locale, Record<DetailLevel, string>> = {
  he: {
    classic: "זה סט קלאסי ונקי",
    designed: "זה סט מעוצב עם כמה פרטים",
    artistic: "זה סט אומנותי עם הרבה עבודת פרטים",
  },
  en: {
    classic: "It's a classic, clean set",
    designed: "It's a designed set with a few details",
    artistic: "It's an artistic set with lots of detail work",
  },
};

/**
 * The message for the client, in the wording the tech asked for: no list of components, one sentence by the
 * set's detail level (detailLevel, in code). She can edit it before sending.
 */
export function clientMessage(q: Priced, locale: Locale = "he", currency: Currency = "ILS") {
  const level = LEVEL_SENTENCE[locale][detailLevel(q)];
  const price = formatPrice(q.totalPrice, locale, currency);
  const time = formatMinutes(q.totalMinutes, locale);
  if (locale === "en") {
    return [
      "Hi! I got your photo, what a lovely design 😍",
      `${level}, so the price is ${price}.`,
      `The estimated working time is ${time}, so you can plan your day.`,
      "When would suit you to come in?",
    ].join("\n");
  }
  return [
    "היי! קיבלתי את התמונה, איזה עיצוב יפה 😍",
    `${level}, ולכן המחיר הוא ${price}.`,
    `זמן העבודה המשוער הוא ${time}, כדי שתוכלי לתכנן את היום.`,
    "מתי נוח לך להגיע?",
  ].join("\n");
}
