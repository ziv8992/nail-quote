"use client";

import { useT } from "@/components/locale-provider";

const STEPS = [
  { numeral: "I", name: "התמונה" },
  { numeral: "II", name: "האישור" },
  { numeral: "III", name: "ההצעה" },
] as const;

/** "I · התמונה  II · האישור  III · ההצעה" in the heading font, the current step dark, then a gold rule. */
export function Steps({ current }: { current: 1 | 2 | 3 }) {
  const t = useT();
  return (
    <div>
      <ol className="flex justify-center gap-x-6 pb-4 font-heading text-base sm:gap-x-10 sm:text-lg">
        {STEPS.map((s, i) => {
          const here = i + 1 === current;
          return (
            <li key={s.numeral} aria-current={here ? "step" : undefined} className={here ? "text-foreground" : "text-muted-foreground/60"}>
              <span lang="en">{s.numeral}</span> · {t(s.name)}
            </li>
          );
        })}
      </ol>
      <hr className="rule-gold" />
    </div>
  );
}

/** Room at the end of a page with a pinned button, so its last lines are not hidden behind it on phones. */
export function PinnedRoom() {
  return <div aria-hidden className="h-12 sm:hidden" />;
}

/**
 * The step's main button. On phones it is pinned to the bottom of the screen (with room left under the page so
 * nothing hides behind it); on wider screens it stays in place.
 */
export function StickyAction({ children, room = true }: { children: React.ReactNode; room?: boolean }) {
  return (
    <>
      <div className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-10 max-sm:m-0 max-sm:border-t max-sm:border-border max-sm:bg-background/95 max-sm:px-5 max-sm:py-3 max-sm:backdrop-blur">
        <div className="mx-auto max-w-[35rem]">{children}</div>
      </div>
      {/* Room under the page for the pinned button (inside space-y parents its margin adds to this). */}
      {room && <PinnedRoom />}
    </>
  );
}
