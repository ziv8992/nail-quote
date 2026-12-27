# nail-quote

אתר בעברית לבונות ציפורניים: מתמונת השראה להצעת מחיר. הכללים ומפת השלבים נמצאים ב-[CLAUDE.md](CLAUDE.md).

## הרצה מקומית

1. `npm install`
2. קובץ `.env.local` עם `NEXT_PUBLIC_SUPABASE_URL` ו-`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (פרויקט Supabase `nail-quote`), ו-`GEMINI_API_KEY` (מפתח חינמי מ-Google AI Studio, בצד השרת בלבד).
3. `npm run dev`

## מסד נתונים

ה-migrations נמצאים ב-`supabase/migrations/`.

## בדיקת RLS

בודקת שבונה אחת לא רואה ולא משנה את הנתונים של בונה אחרת. דורשת קובץ `.env.test.local` (לא נכנס ל-git) עם `TEST_A_EMAIL`, `TEST_A_PASSWORD`, `TEST_B_EMAIL`, `TEST_B_PASSWORD`, כשמשתמשת A כבר רשומה.

```
node --env-file=.env.local --env-file=.env.test.local scripts/rls-check.mjs
```
