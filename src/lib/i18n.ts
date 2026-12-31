// The site's two languages. Hebrew is the source and the default; English is one map, keyed by the Hebrew text.
// Component names stay in Hebrew in the database and are translated here by their Hebrew name, so old saved
// quotes (whose breakdown keeps the names) translate too. English never says "verified", "accurate", "final"
// or "guaranteed": time is "estimated" and price is "suggested".

import { BASE_INCLUDES, DESCRIPTIONS } from "@/lib/items";

export type Locale = "he" | "en";
export const LOCALES: readonly Locale[] = ["he", "en"];
export const LOCALE_COOKIE = "lang";
export const toLocale = (v: string | undefined | null): Locale => (v === "en" ? "en" : "he");
export const dirOf = (locale: Locale) => (locale === "en" ? "ltr" : "rtl");

const EN: Record<string, string> = {
  // Site
  "תזמון ותמחור לכל סט. מעלים תמונת השראה, מקבלים זמן משוער ומחיר מומלץ לפי המחירון שלך.":
    "Timing and pricing for every set. Upload an inspiration photo and get an estimated time and a suggested price from your own price list.",
  "תזמון ותמחור לכל סט.": "Timing and pricing for every set.",
  "מעלים תמונת השראה. מקבלים זמן ומחיר.": "Upload an inspiration photo. Get a time and a price.",
  "SETTER, דף הבית": "SETTER, home page",
  "הרשמה": "Sign up",
  "כניסה": "Log in",
  "יציאה": "Log out",
  "הצעה חדשה": "New quote",
  "ההצעות שלי": "My quotes",
  "המחירון שלי": "My price list",
  "הצעה": "Quote",
  "טוען…": "Loading…",
  "בחירת שפה": "Language",
  "שלבים": "Steps",
  "אין טיפולים פעילים": "No active treatments",
  "אפשר להפעיל אותם במחירון.": "You can turn them on in your price list.",

  // Sign up / log in
  "שם": "Name",
  "מייל": "Email",
  "סיסמה": "Password",
  "רגע…": "One moment…",
  "התמונות נשמרות בחשבון שלך ונשלחות לניתוח ב-Google Gemini.": "Photos are kept in your account and sent to Google Gemini for analysis.",
  "כבר יש לך חשבון?": "Already have an account?",
  "עוד אין לך חשבון?": "Don't have an account yet?",
  "צריך למלא שם.": "Please enter your name.",
  "צריך למלא מייל.": "Please enter your email.",
  "הסיסמה צריכה להיות באורך 6 תווים לפחות.": "The password must be at least 6 characters long.",
  "כבר יש חשבון עם המייל הזה. אפשר להתחבר.": "There's already an account with this email. You can log in.",
  "ההרשמה לא הצליחה: {message}": "Sign-up didn't go through: {message}",
  "ההרשמה נקלטה. אפשר להתחבר.": "You're signed up. You can log in now.",
  "המייל או הסיסמה לא נכונים.": "The email or password is incorrect.",

  // Shared errors
  "צריך להתחבר מחדש.": "Please log in again.",
  "המחירון לא נטען. נסי לרענן.": "The price list didn't load. Try refreshing.",
  "המחירון לא נטען. נסי שוב.": "The price list didn't load. Try again.",
  "השמירה לא הצליחה. נסי שוב.": "Saving didn't work. Try again.",
  "זמן צריך להיות מספר שלם של דקות, בין 1 ל-600.": "Time must be a whole number of minutes, from 1 to 600.",

  // Price list
  "בואי נכיר את הקצב שלך": "Let's get to know your pace",
  "פעם אחת, וזהו": "Just once, and you're set",
  "הזמנים והמחירים שלך": "Your times and prices",
  "עריכה": "Edit",
  "חסר": "Missing",
  "נשמר": "Saved",
  "כ-{time} · ממוצע": "about {time} · average",
  "לציפורן": "per nail",
  "חסר זמן או מחיר": "Missing a time or a price",
  "רכיב": "Item",
  "דקות": "Minutes",
  "מחיר ({symbol})": "Price ({symbol})",
  "מטבע": "Currency",
  "רק הסימן משתנה. המחירים לא מומרים.": "Only the symbol changes. Prices are not converted.",
  "המטבע לא נשמר. נסי שוב.": "The currency wasn't saved. Try again.",
  "לא עושה": "Not offered",
  "לא עושה: {name}": "Not offered: {name}",
  "דקות: {name}": "Minutes: {name}",
  "מחיר: {name}": "Price: {name}",
  "לא יודעת": "Don't know",
  "לא יודעת את הזמן: {name}": "Don't know the time: {name}",
  "חסר זמן": "Missing time",
  "חסר מחיר": "Missing price",
  "נשלים לפי זמן ממוצע ממחירוני סלונים": "We'll use an average time from salon price lists",
  "שומרת…": "Saving…",
  "שמירה והמשך": "Save and continue",
  "שמירה": "Save",
  "אמלא אחר כך": "I'll fill it in later",
  "ביטול": "Cancel",
  "יש מחיר שאינו מספר חיובי.": "A price isn't a positive number.",
  "הזמן צריך להיות מספר שלם של דקות, גדול מאפס.": "Time must be a whole number of minutes, above zero.",
  "המחירון לא נשמר. נסי לרענן את הדף ולשמור שוב.": "The price list wasn't saved. Refresh the page and save again.",
  "המחירון לא נשמר במלואו. נסי לרענן את הדף ולשמור שוב.": "The price list wasn't fully saved. Refresh the page and save again.",
  "טיפולי בסיס": "Base treatments",
  "טכניקות": "Techniques",
  "ציורים": "Hand-painted art",
  "עיטורים": "Decorations",
  "תוספות": "Extras",

  // New quote
  "מתמונה למחיר, בכמה שניות": "From photo to price in seconds",
  "התמונה": "The photo",
  "האישור": "The review",
  "ההצעה": "The quote",
  "התמונה מהלקוחה": "The client's photo",
  "העלאת תמונה": "Upload a photo",
  "מוואטסאפ, מהגלריה או מהמצלמה": "From WhatsApp, your gallery or your camera",
  "התמונה שנבחרה": "The selected photo",
  "החלפת תמונה": "Change photo",
  "הבסיס": "The base",
  "אורך": "Length",
  "אין טיפולים פעילים במחירון.": "No treatments are active in your price list.",
  "ניתוח העיצוב": "Analyze the design",
  "זה לא קובץ תמונה.": "This isn't an image file.",
  "התמונה גדולה מדי.": "The photo is too large.",
  "ההעלאה לא הצליחה. נסי שוב.": "The upload didn't work. Try again.",
  "החיבור לשרת נכשל.": "Couldn't reach the server.",
  "מזהה את צורת הציפורן ואת האורך": "Reading the nail shape and length",
  "מזהה טכניקות: כרום, פרנץ', אומברה": "Looking for techniques: chrome, French, ombre",
  "מזהה עיטורים: ציורים, אבנים, צ'ארמס": "Looking for decorations: art, stones, charms",
  "מכין את רשימת הרכיבים לאישור שלך": "Preparing the list for you to check",
  "זה לוקח קצת יותר זמן מהרגיל, עוד רגע": "This is taking a little longer than usual. Almost there.",
  "תמונת ההשראה בזיהוי": "The inspiration photo being analyzed",
  "תמונת ההשראה": "The inspiration photo",
  "לנסות שוב": "Try again",
  "להוסיף רכיבים ידנית": "Add items by hand",
  "זה מה שראינו": "Here's what we saw",
  "אפשר לתקן לפני שממשיכים": "You can correct it before you continue",
  "לא זוהו רכיבים": "No items found",
  "ציור": "Hand-painted art",
  "כדאי לבדוק": "Worth checking",
  "רמת הציור": "Art level",
  "ציפורניים": "Nails",
  "פשוט": "Simple",
  "מורכב": "Complex",
  "בתמונה נראתה ציפורן אחת. להשלים לסט מלא של {full}?": "The photo shows 1 nail. Complete it to a full set of {full}?",
  "בתמונה נראו {count} ציפורניים. להשלים לסט מלא של {full}?": "The photo shows {count} nails. Complete it to a full set of {full}?",
  "להשלים ל-{full}": "Complete to {full}",
  "כמו בתמונה": "As in the photo",
  "סט מלא: {full} ציפורניים": "Full set: {full} nails",
  "הוספת רכיב": "Add an item",
  "בחירה…": "Choose…",
  "הוספה": "Add",
  "אישור ושמירה": "Confirm and save",
  "הניתוח לקח יותר מדי זמן": "The analysis took too long",
  "השירות עמוס כרגע": "The service is busy right now",
  "הניתוח לא הצליח הפעם": "The analysis didn't work this time",
  "קובץ התמונה לא תקין.": "The image file isn't valid.",
  "התמונה לא נקראה. נסי להעלות שוב.": "The photo couldn't be read. Try uploading it again.",
  "לא הצלחנו לשמור את ההצעה. נסי שוב.": "We couldn't save the quote. Try again.",
  "צריך לבחור סוג טיפול.": "Please choose a treatment.",
  "יש רכיב לא מוכר ברשימה.": "The list has an unknown item.",
  "אפשר לבחור רמת ציור אחת בלבד.": "Only one art level can be chosen.",
  "הכמות צריכה להיות בין 1 ל-10.": "The count must be between 1 and 10.",
  "מחיר צריך להיות מספר בין 0 ל-100,000.": "A price must be a number from 0 to 100,000.",
  "ההצעה לא נמצאה. נסי שוב.": "The quote wasn't found. Try again.",
  "השמירה במחירון לא הצליחה. נסי שוב.": "Saving to the price list didn't work. Try again.",
  "חלק מהרכיבים לא נמצאו במחירון.": "Some items weren't found in your price list.",

  // Missing values, result
  "חסר מחיר ל{name}.": "Missing a price for {name}.",
  "חסר זמן ל{name}.": "Missing a time for {name}.",
  "עוד פרט קטן": "One more detail",
  "חסר במחירון שלך": "Missing from your price list",
  "מחיר לציפורן ({symbol})": "Price per nail ({symbol})",
  "זמן לציפורן (דקות)": "Time per nail (minutes)",
  "זמן (דקות)": "Time (minutes)",
  "לשמור גם במחירון": "Also save to my price list",
  "מחשבת…": "Calculating…",
  "המשך": "Continue",
  "ההצעה שלך": "Your quote",
  "זמן משוער": "Estimated time",
  "מחיר מומלץ": "Suggested price",
  "{name} ({count} ציפורניים)": "{name} ({count} nails)",
  "אומדן ממוצע, לא הזמן שלך": "Average estimate, not your time",
  "הודעה ללקוחה": "Message to the client",
  "שליחה בוואטסאפ": "Send on WhatsApp",
  "הוספה ליומן": "Add to calendar",
  "העתקה": "Copy",
  "ההודעה הועתקה": "Message copied",
  "תור ציפורניים": "Nail appointment",

  // History
  "עוד אין הצעות": "No quotes yet",
  "הצעה ראשונה, מתמונה אחת": "Your first quote starts with one photo",
  "כל מה ששלחת ללקוחות": "Everything you've sent to clients",
  "ההצעות לא נטענו. נסי לרענן.": "The quotes didn't load. Try refreshing.",
  "כמה זמן זה לקח בפועל?": "How long did it actually take?",
  "מספר שלם של דקות, בין 1 ל-600.": "A whole number of minutes, from 1 to 600.",
  "מחיקת ההצעה": "Delete quote",
  "למחוק את ההצעה והתמונה?": "Delete the quote and the photo?",
  "מוחקת…": "Deleting…",
  "כן, למחוק": "Yes, delete",
  "המחיקה לא הצליחה. נסי שוב.": "Deleting didn't work. Try again.",
  "לקח כמו הזמן המשוער": "Took the estimated time",
  "לקח {time} יותר מהמשוער": "Took {time} more than estimated",
  "לקח {time} פחות מהמשוער": "Took {time} less than estimated",
  "בממוצע את מסיימת בזמן המשוער": "On average you finish on the estimated time",
  "בממוצע את מסיימת {time} אחרי ההערכה": "On average you finish {time} after the estimate",
  "בממוצע את מסיימת {time} לפני ההערכה": "On average you finish {time} before the estimate",
  "המלצה": "Suggestion",
  "לפי {count} התורים האחרונים את עובדת בערך {percent}% לאט יותר מהמחירון": "Over your last {count} appointments you work about {percent}% slower than your price list",
  "לפי {count} התורים האחרונים את עובדת בערך {percent}% מהר יותר מהמחירון": "Over your last {count} appointments you work about {percent}% faster than your price list",
  "מוצע:": "suggested:",
  "החישוב לפי הזמן הכולל של התורים – אותה תוספת יחסית לכל רכיב": "Based on the total time of your appointments – the same relative change for every component",
  "לעדכן את המחירון": "Update my price list",
  "לא עכשיו": "Not now",
  "המחירון עודכן": "Price list updated",
  "ההמלצה השתנתה. רענני את הדף.": "The suggestion changed. Refresh the page.",
  "המחירון לא עודכן. נסי שוב.": "The price list wasn't updated. Try again.",

  // Treatments, build lengths, art levels
  "לק ג'ל": "Gel polish",
  "מילוי": "Fill",
  "בנייה": "Build",
  "חיזוק (BIAB / רבר בייס)": "Strengthening (BIAB / rubber base)",
  "פדיקור ג'ל": "Gel pedicure",
  "קצר": "Short",
  "בינוני": "Medium",
  "ארוך": "Long",
  "ארוך מאוד": "Extra long",

  // Component names, as in the database (price_list.name_he, default_times.name_he, saved breakdowns)
  "בנייה – קצר": "Build – short",
  "בנייה – בינוני": "Build – medium",
  "בנייה – ארוך": "Build – long",
  "בנייה – ארוך מאוד": "Build – extra long",
  "הסרה בלבד": "Removal only",
  "הסרה": "Removal",
  "טיפול בציפורניים וקוטיקולות (מניקור רוסי)": "Nail and cuticle care (Russian manicure)",
  "הסרת עבודה ממקום אחר": "Removing another tech's work",
  "שינוי צורה (אלמונד/סטילטו/קופין)": "Shape change (almond/stiletto/coffin)",
  "ציור פשוט (נקודות/קווים)": "Simple art (dots/lines)",
  "ציור בינוני": "Medium art",
  "ציור מורכב": "Complex art",
  "כרום": "Chrome",
  "פרנץ'": "French",
  "אומברה / בייבי בומר": "Ombre / baby boomer",
  "קאט-איי": "Cat eye",
  "גליטר": "Glitter",
  "טופ מט": "Matte top",
  "פויל": "Foil",
  "מדבקות": "Stickers",
  "סטמפינג": "Stamping",
  "שיש / בלומינג": "Marble / blooming",
  "נגטיב ספייס": "Negative space",
  "אאורה / איירבראש": "Aura / airbrush",
  "אבן לציפורן": "Nail stone",
  "תלת-ממד / צ'ארמס": "3D / charms",
  "אינקפסולציה": "Encapsulation",
  "תיקון ציפורן שבורה": "Broken nail repair",
};

/** English for DESCRIPTIONS (src/lib/items.ts), by item_key. */
const DESCRIPTIONS_EN: Record<string, string> = {
  biab: "A thick gel layer that strengthens the natural nail, with no extension",
  gel_pedicure: "Gel polish on the toenails",
  gel_fill: "Filling the regrowth at the base of an existing build",
  removal: "Taking off existing gel polish, with no new treatment",
  foreign_removal: "Taking off a build or acrylic done by another tech",
  chrome: "A powder that gives a metallic or mirror look",
  french: "A one-color line along the tip of the nail",
  ombre: "A gradual blend between two colors",
  cat_eye: "Magnetic gel with a moving band of light",
  glitter: "Glitter on the surface of the nail",
  matte_top: "A top coat with no shine",
  stamping: "A pattern printed with a stamp",
  marble: "A marble effect, or color that spreads inside the gel",
  negative_space: "Clear parts left on purpose inside the design",
  aura: "A soft halo of color in the center of the nail",
  foil: "Flakes or a print of metallic foil",
  stickers: "Ready-made stickers on the nail",
  stone: "Small stones, crystals, pearls or studs",
  encapsulation: "A decoration (dried flowers, glitter, foil) set inside the gel layer",
  charms_3d: "A raised gel flower or shape, or a large charm",
  nail_repair: "Rebuilding a broken nail",
};

const BASE_INCLUDES_EN = "Includes removing existing polish, prep and shaping";

const HEBREW = /[\u0590-\u05FF]/;

/**
 * The text in the chosen language. `he` is the Hebrew source; {name} placeholders are filled from vars.
 * An English string passes through unchanged (e.g. an error the server already translated).
 */
export function tr(locale: Locale, he: string, vars?: Record<string, string | number>): string {
  let s = he;
  if (locale === "en") {
    const en = EN[he];
    if (en !== undefined) s = en;
    else if (HEBREW.test(he) && process.env.NODE_ENV !== "production") console.warn(`[i18n] no English for: ${he}`);
  }
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** A component's explanation (DESCRIPTIONS), or undefined when it has none. */
export function describe(locale: Locale, key: string): string | undefined {
  if (!DESCRIPTIONS[key]) return undefined;
  return locale === "en" ? DESCRIPTIONS_EN[key] : DESCRIPTIONS[key];
}

export const baseIncludes = (locale: Locale) => (locale === "en" ? BASE_INCLUDES_EN : BASE_INCLUDES);

/** Date of a quote in history. */
export const formatDate = (iso: string, locale: Locale = "he") =>
  new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : "he-IL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jerusalem",
  });
