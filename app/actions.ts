"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { estimateFee, freeOrderAvailable } from "@/lib/advice";
import { eur, isoDay } from "@/lib/format";
import { getQuote } from "@/lib/market";
import { cashBalance, oversells } from "@/lib/portfolio";
import { parseSheetUrl } from "@/lib/sheet";
import { backupPortfolio, readPortfolio, updatePortfolio } from "@/lib/store";
import { MAX_ASSETS, readSheet } from "@/lib/sync";
import type { ActionResult, Asset, CashMove, Order, Portfolio } from "@/lib/types";

class InputError extends Error {}

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Accepte « 1 234,56 » comme « 1234.56 ». */
function num(f: FormData, k: string, label: string) {
  const raw = text(f, k).replace(/\s/g, "").replace(",", ".");
  const n = Number(raw);
  if (!raw || !Number.isFinite(n) || n < 0) throw new InputError(`${label} : indique un nombre positif.`);
  return n;
}

function pastDate(f: FormData) {
  const d = text(f, "date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) throw new InputError("La date n'est pas valide.");
  if (d > isoDay(new Date())) throw new InputError("La date est dans le futur.");
  return d;
}

function siteOnly(p: Portfolio) {
  if (p.sheet) throw new InputError("Tes ordres et versements viennent du Google Sheet : modifie-les là-bas.");
}

async function mutate(change: (p: Portfolio) => string): Promise<ActionResult> {
  return guard(async () => {
    const message = await updatePortfolio(change);
    refresh();
    return message;
  });
}

async function guard(run: () => Promise<string>): Promise<ActionResult> {
  try {
    return { ok: true, message: await run() };
  } catch (e) {
    if (e instanceof InputError) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "L'enregistrement a échoué. Vérifie que data/portfolio.json est accessible." };
  }
}

export async function addOrder(f: FormData): Promise<ActionResult> {
  return mutate((p) => {
    siteOnly(p);
    const asset = p.assets.find((a) => a.id === text(f, "assetId"));
    if (!asset) throw new InputError("Choisis un actif.");
    const side: Order["side"] = text(f, "side") === "vente" ? "vente" : "achat";
    const date = pastDate(f);
    const price = num(f, "price", "Cours");
    const qty = num(f, "qty", "Nombre");
    if (!Number.isInteger(qty) || qty < 1) throw new InputError("Nombre : indique un nombre entier de titres.");
    const fee = text(f, "fee")
      ? num(f, "fee", "Frais")
      : estimateFee(asset, side, price * qty, p.fees, freeOrderAvailable(p.orders, date));
    const order: Order = { id: randomUUID(), date, assetId: asset.id, side, price, qty, fee };
    const cash = cashBalance(p.orders, p.cash);
    if (side === "achat" && price * qty + fee > cash + 0.005)
      throw new InputError(
        `Cet achat coûte ${eur(price * qty + fee)} et il te reste ${eur(cash)}. Ajoute d'abord ton versement.`,
      );
    const orders = [...p.orders, order];
    if (oversells(orders, asset.id)) throw new InputError("Tu vends plus de titres que tu n'en détiens à cette date.");
    p.orders = orders;
    return `${side === "achat" ? "Achat" : "Vente"} enregistré${side === "vente" ? "e" : ""} : ${qty} × ${asset.short}, frais ${eur(fee)}.`;
  });
}

export async function deleteOrder(id: string): Promise<ActionResult> {
  return mutate((p) => {
    siteOnly(p);
    const order = p.orders.find((o) => o.id === id);
    if (!order) throw new InputError("Cet ordre n'existe plus.");
    const orders = p.orders.filter((o) => o.id !== id);
    if (oversells(orders, order.assetId)) throw new InputError("Supprime d'abord la vente qui dépend de cet achat.");
    p.orders = orders;
    return "Ordre supprimé.";
  });
}

export async function addCash(f: FormData): Promise<ActionResult> {
  return mutate((p) => {
    const kind: CashMove["kind"] = text(f, "kind") === "dividende" ? "dividende" : "versement";
    if (kind === "versement") siteOnly(p);
    const amount = num(f, "amount", "Montant");
    if (amount === 0) throw new InputError("Montant : indique un nombre supérieur à zéro.");
    p.cash.push({ id: randomUUID(), date: pastDate(f), kind, amount });
    return `${kind === "versement" ? "Versement" : "Dividende"} de ${eur(amount)} enregistré.`;
  });
}

export async function deleteCash(id: string): Promise<ActionResult> {
  return mutate((p) => {
    if (p.cash.find((m) => m.id === id)?.kind === "versement") siteOnly(p);
    p.cash = p.cash.filter((m) => m.id !== id);
    return "Mouvement supprimé.";
  });
}

export async function saveTargets(f: FormData): Promise<ActionResult> {
  return mutate((p) => {
    const targets = p.assets.map((a) => num(f, `target-${a.id}`, a.short));
    const total = targets.reduce((a, b) => a + b, 0);
    if (Math.abs(total - 100) > 0.01)
      throw new InputError(`Le total fait ${total.toLocaleString("fr-FR")} %, il doit faire 100 %.`);
    p.assets.forEach((a, i) => (a.target = targets[i]));
    return "Cibles enregistrées. Le plan du mois est à jour.";
  });
}

export async function addAsset(f: FormData): Promise<ActionResult> {
  const ticker = text(f, "ticker").toUpperCase();
  const name = text(f, "name");
  if (!name) return { ok: false, message: "Donne un nom à l'actif." };
  if (!/^[A-Z0-9.\-]{1,15}$/.test(ticker)) return { ok: false, message: "Le code Yahoo n'est pas valide (exemple : AI.PA)." };
  if (!(await getQuote(ticker)))
    return { ok: false, message: `Aucun cours en euros trouvé pour ${ticker}. Vérifie le code sur Yahoo Finance.` };
  return mutate((p) => {
    if (p.assets.some((a) => a.ticker === ticker)) throw new InputError("Cet actif est déjà dans ta liste.");
    if (p.assets.length >= MAX_ASSETS) throw new InputError("8 actifs maximum : au-delà, un PEA de cette taille devient illisible.");
    const kind: Asset["kind"] = text(f, "kind") === "action" ? "action" : "etf";
    p.assets.push({
      id: randomUUID(),
      name,
      short: name,
      ticker,
      kind,
      zone: text(f, "zone") || "Autre",
      target: 0,
      slot: p.assets.length + 1,
      ftt: kind === "action" && f.get("ftt") === "on",
    });
    return `${name} ajouté avec une cible de 0 %. Répartis maintenant les cibles.`;
  });
}

export async function connectSheet(f: FormData): Promise<ActionResult> {
  const ref = parseSheetUrl(text(f, "url"));
  if (!ref) return { ok: false, message: "Colle le lien complet, qui commence par https://docs.google.com/spreadsheets/d/." };
  return guard(async () => {
    const result = await readSheet(ref, await readPortfolio());
    if (!result.ok) throw new InputError(result.message);
    await backupPortfolio();
    await updatePortfolio((p) => Object.assign(p, result.content, { sheet: ref }));
    refresh();
    return `Relié : ${result.content.orders.length} ordres lus.`;
  });
}

export async function disconnectSheet(): Promise<ActionResult> {
  return mutate((p) => {
    delete p.sheet;
    return "Google Sheet détaché. Tes données restent sur le site.";
  });
}
