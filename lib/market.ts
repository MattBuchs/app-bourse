import "server-only";
import { cacheLife } from "next/cache";
import { isoDay } from "./format";
import type { Quote, Quotes } from "./types";

/** Cours et historique sur 5 ans via Yahoo Finance (différé d'environ 15 minutes). */
export async function getQuote(ticker: string): Promise<Quote | null> {
  "use cache";
  const quote = await fetchQuote(ticker);
  // Un échec ne doit pas rester en cache : on retente presque aussitôt.
  if (quote) cacheLife("minutes");
  else cacheLife("seconds");
  return quote;
}

async function fetchQuote(ticker: string): Promise<Quote | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=5y&interval=1d`,
      { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const result = (await res.json())?.chart?.result?.[0];
    const price = result?.meta?.regularMarketPrice;
    if (typeof price !== "number" || result.meta.currency !== "EUR") return null;
    const closes: (number | null)[] = result.indicators?.quote?.[0]?.close ?? [];
    const history = new Map<string, number>();
    (result.timestamp ?? []).forEach((t: number, i: number) => {
      const c = closes[i];
      if (c != null) history.set(isoDay(new Date(t * 1000)), c);
    });
    const time = result.meta.regularMarketTime * 1000;
    const today = isoDay(new Date(time));
    const previous = [...history].filter(([d]) => d < today).at(-1)?.[1];
    history.set(today, price);
    return {
      price,
      dayChangePct: previous ? price / previous - 1 : null,
      time,
      history: [...history].sort(([a], [b]) => a.localeCompare(b)),
    };
  } catch {
    return null;
  }
}

export async function getQuotes(tickers: string[]): Promise<Quotes> {
  return Object.fromEntries(await Promise.all(tickers.map(async (t) => [t, await getQuote(t)])));
}
