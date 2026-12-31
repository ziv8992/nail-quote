"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PinnedRoom, Steps, StickyAction } from "@/components/flow";
import { QuoteView } from "@/components/quote-view";
import { useLocale, useT } from "@/components/locale-provider";
import { useCurrency } from "@/components/currency-provider";
import { currencySymbol } from "@/lib/pricing";
import { completeQuote, type Entry, type MissingValue, type PriceOutcome, type Priced } from "../actions";

export function QuoteResult({
  quoteId,
  initial,
  imageUrl,
  onNew,
}: {
  quoteId: number;
  initial: PriceOutcome;
  imageUrl: string | null;
  onNew: () => void;
}) {
  const [outcome, setOutcome] = useState(initial);
  const t = useT();
  if (outcome.ok) return <Breakdown quote={outcome.quote} imageUrl={imageUrl} onNew={onNew} />;
  if ("missing" in outcome) return <MissingForm quoteId={quoteId} missing={outcome.missing} onDone={setOutcome} />;
  return <p role="alert" className="mt-8 text-sm text-destructive">{t(outcome.error)}</p>;
}

type Draft = { price: string; minutes: string; save: boolean };

function MissingForm({ quoteId, missing, onDone }: { quoteId: number; missing: MissingValue[]; onDone: (o: PriceOutcome) => void }) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(missing.map((m) => [m.item_key, { price: "", minutes: "", save: true }])),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const t = useT();
  const symbol = currencySymbol(useCurrency(), useLocale());
  const set = (key: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [key]: { ...d[key], ...patch } }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const entries: Entry[] = [];
    for (const m of missing) {
      const d = drafts[m.item_key];
      const entry: Entry = { item_key: m.item_key, saveToPriceList: d.save };
      if (m.needPrice) {
        if (d.price.trim() === "") return setError(t("חסר מחיר ל{name}.", { name: t(m.name) }));
        entry.price = Number(d.price);
      }
      if (m.needMinutes) {
        if (d.minutes.trim() === "") return setError(t("חסר זמן ל{name}.", { name: t(m.name) }));
        entry.minutes = Number(d.minutes);
      }
      entries.push(entry);
    }
    setPending(true);
    const result = await completeQuote(quoteId, entries);
    setPending(false);
    if (!result.ok && "error" in result) return setError(t(result.error));
    onDone(result);
  }

  return (
    <form onSubmit={submit} className="space-y-6 md:space-y-8">
      <Steps current={3} />
      <div className="text-center">
        <h1 className="font-heading text-3xl">{t("עוד פרט קטן")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("חסר במחירון שלך")}</p>
      </div>
      <ul className="divide-y divide-border border-y border-gold">
        {missing.map((m) => {
          const d = drafts[m.item_key];
          return (
            <li key={m.item_key} className="space-y-4 py-5">
              <p>{t(m.name)}</p>
              <div className="flex flex-wrap gap-4">
                {m.needPrice && (
                  <div className="space-y-1">
                    <Label htmlFor={`price_${m.item_key}`} className="eyebrow">{t(m.perNail ? "מחיר לציפורן ({symbol})" : "מחיר ({symbol})", { symbol })}</Label>
                    <input
                      id={`price_${m.item_key}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={d.price}
                      onChange={(e) => set(m.item_key, { price: e.target.value })}
                      className="w-28 border-0 border-b border-input bg-transparent py-1.5 tabular-nums outline-none focus:border-primary"
                    />
                  </div>
                )}
                {m.needMinutes && (
                  <div className="space-y-1">
                    <Label htmlFor={`minutes_${m.item_key}`} className="eyebrow">{t(m.perNail ? "זמן לציפורן (דקות)" : "זמן (דקות)")}</Label>
                    <input
                      id={`minutes_${m.item_key}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={d.minutes}
                      onChange={(e) => set(m.item_key, { minutes: e.target.value })}
                      className="w-28 border-0 border-b border-input bg-transparent py-1.5 tabular-nums outline-none focus:border-primary"
                    />
                  </div>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={d.save}
                  onChange={(e) => set(m.item_key, { save: e.target.checked })}
                  className="check"
                />
                {t("לשמור גם במחירון")}
              </label>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <StickyAction>
        <Button type="submit" className="h-12 w-full" disabled={pending}>
          {pending ? t("מחשבת…") : t("המשך")}
        </Button>
      </StickyAction>
    </form>
  );
}

function Breakdown({ quote, imageUrl, onNew }: { quote: Priced; imageUrl: string | null; onNew: () => void }) {
  const t = useT();
  return (
    <div className="space-y-6 md:space-y-8">
      <Steps current={3} />
      <QuoteView quote={quote} imageUrl={imageUrl} pinAction />
      <div className="text-center">
        <Button variant="ghost" onClick={onNew}>
          {t("הצעה חדשה")}
        </Button>
      </div>
      <PinnedRoom />
    </div>
  );
}
