import "server-only";
import { copyFile, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { buildHistory, summarize } from "./portfolio";
import { getQuotes } from "./market";
import { isoDay } from "./format";
import { sheetUrl } from "./sheet";
import { readSheet } from "./sync";
import type { Portfolio, Sync } from "./types";

const FILE = path.join(process.cwd(), "data", "portfolio.json");

async function read(): Promise<Portfolio> {
  return JSON.parse(await readFile(FILE, "utf8"));
}

let queue: Promise<unknown> = Promise.resolve();

/** Modifie le fichier ; les écritures passent l'une après l'autre et sont atomiques. */
export function updatePortfolio<T>(change: (p: Portfolio) => T): Promise<T> {
  const run = queue.then(async () => {
    const p = await read();
    const result = change(p);
    await writeFile(`${FILE}.tmp`, JSON.stringify(p, null, 2) + "\n");
    await rename(`${FILE}.tmp`, FILE);
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

const content = ({ assets, orders, cash }: Pick<Portfolio, "assets" | "orders" | "cash">) =>
  JSON.stringify([assets, orders, cash]);

/** Relit le Google Sheet. En cas d'erreur, les dernières données valides restent en place. */
async function syncSheet(p: Portfolio): Promise<{ portfolio: Portfolio; sync: Sync }> {
  if (!p.sheet) return { portfolio: p, sync: null };
  const url = sheetUrl(p.sheet);
  const result = await readSheet(p.sheet, p);
  if (!result.ok) return { portfolio: p, sync: { url, error: result.message, warnings: [] } };
  const sync = { url, error: null, warnings: result.warnings };
  if (content(result.content) === content(p)) return { portfolio: p, sync };
  const before = content(p);
  const portfolio = await updatePortfolio((latest) => {
    // Une saisie sur le site pendant la lecture a priorité ; la prochaine lecture rattrapera.
    if (content(latest) === before && latest.sheet) Object.assign(latest, result.content);
    return latest;
  });
  return { portfolio, sync };
}

export async function loadPortfolio() {
  await connection();
  return { ...(await syncSheet(await read())), today: isoDay(new Date()) };
}

/** Copie de sécurité avant que le Google Sheet ne remplace les ordres du site. */
export async function backupPortfolio() {
  await copyFile(FILE, path.join(path.dirname(FILE), `avant-google-sheet-${Date.now()}.json`));
}

export const readPortfolio = read;

/** Tout ce dont les pages ont besoin : données, cours et totaux. */
export async function loadDashboard() {
  const { portfolio, sync, today } = await loadPortfolio();
  const quotes = await getQuotes(portfolio.assets.map((a) => a.ticker));
  return {
    portfolio,
    sync,
    today,
    quotes,
    summary: summarize(portfolio, quotes),
    history: buildHistory(portfolio, quotes),
  };
}
