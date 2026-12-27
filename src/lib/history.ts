// Shared by the quote history pages.

/** Signed photo links last an hour: long enough to browse, short enough not to linger. */
export const SIGNED_URL_SECONDS = 60 * 60;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jerusalem" });
