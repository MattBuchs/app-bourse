import "server-only";
import { randomUUID } from "node:crypto";
import { isoDay } from "./format";
import { getQuote } from "./market";
import { oversells } from "./portfolio";
import { findAsset, parseSheet, type SheetRef } from "./sheet";
import type { Asset, Portfolio } from "./types";

export const MAX_ASSETS = 8;

type Content = Pick<Portfolio, "assets" | "orders" | "cash">;
export type SheetResult = { ok: true; content: Content; warnings: string[] } | { ok: false; message: string };

const fail = (message: string): SheetResult => ({ ok: false, message });

/** Lit le Google Sheet et prépare le nouveau contenu, sans rien enregistrer. */
export async function readSheet(ref: SheetRef, p: Portfolio): Promise<SheetResult> {
  let csv: string;
  try {
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${ref.id}/export?format=csv&gid=${ref.gid}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401 || res.status === 403)
      return fail("Ton Google Sheet est privé. Clique sur Partager, puis choisis « Tous les utilisateurs disposant du lien » en Lecteur.");
    if (!res.ok || !res.headers.get("content-type")?.includes("text/csv"))
      return fail("Google ne renvoie pas cette feuille. Vérifie le lien et le partage.");
    csv = await res.text();
  } catch {
    return fail("Google Sheets ne répond pas pour le moment.");
  }

  const data = parseSheet(csv, isoDay(new Date()));
  if (!data) return fail("Les colonnes sont introuvables. Il faut Date, Montant, Actifs, Cours, Nombre et Frais sur la même ligne.");
  if (!data.orders.length && !data.deposits.length) return fail("La feuille ne contient aucun ordre ni dépôt.");

  const assets = [...p.assets];
  const orders: Portfolio["orders"] = [];
  for (const { assetName, ...order } of data.orders) {
    let asset = findAsset(assets, assetName);
    if (!asset) {
      if (assets.length >= MAX_ASSETS) return fail(`« ${assetName} » serait le ${MAX_ASSETS + 1}e actif, et le site en gère ${MAX_ASSETS}.`);
      const found = await identify(assetName, order.date, order.price);
      if (!found)
        return fail(`« ${assetName} » n'a pas pu être identifié en bourse. Ajoute-le dans Stratégie avec exactement ce nom.`);
      asset = { ...found, slot: assets.length + 1 };
      assets.push(asset);
    }
    orders.push({ ...order, assetId: asset.id });
  }
  const bad = assets.find((a) => oversells(orders, a.id));
  if (bad) return fail(`La feuille vend plus de « ${bad.short} » que tu n'en détiens.`);

  // Le Google Sheet ne suit pas les dividendes : ceux saisis sur le site sont conservés.
  const cash = [...data.deposits, ...p.cash.filter((m) => m.kind === "dividende")];
  return { ok: true, content: { assets, orders, cash }, warnings: data.warnings };
}

/** Cherche l'actif par son nom, puis confirme avec le cours de clôture autour de la date d'achat. */
async function identify(name: string, date: string, paid: number): Promise<Omit<Asset, "slot"> | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(name)}&quotesCount=10&newsCount=0`,
      { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) },
    );
    const found: { symbol: string; quoteType: string }[] = (await res.json()).quotes ?? [];
    for (const q of found) {
      if (!/\.(PA|AS|BR)$/.test(q.symbol) || !["EQUITY", "ETF"].includes(q.quoteType)) continue;
      const close = (await getQuote(q.symbol))?.history.filter(([d]) => d <= date).at(-1)?.[1];
      if (!close || Math.abs(close / paid - 1) > 0.08) continue;
      const stock = q.quoteType === "EQUITY";
      return {
        id: randomUUID(),
        name,
        short: name,
        ticker: q.symbol,
        kind: stock ? "action" : "etf",
        zone: "Autre",
        target: 0,
        ftt: stock && q.symbol.endsWith(".PA"),
      };
    }
  } catch {}
  return null;
}
