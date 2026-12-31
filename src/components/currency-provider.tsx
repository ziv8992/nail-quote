"use client";

import { createContext, useContext } from "react";
import type { Currency } from "@/lib/pricing";

const CurrencyContext = createContext<Currency>("ILS");

/** Gives client components the tech's own currency (read on the server by the page). */
export function CurrencyProvider({ currency, children }: { currency: Currency; children: React.ReactNode }) {
  return <CurrencyContext value={currency}>{children}</CurrencyContext>;
}

export const useCurrency = () => useContext(CurrencyContext);
