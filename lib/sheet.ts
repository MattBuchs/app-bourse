import type { Asset, CashMove, Order } from "./types";

export type SheetRef = { id: string; gid: string };
export type SheetOrder = Omit<Order, "assetId"> & { assetName: string };
export type SheetData = { orders: SheetOrder[]; deposits: CashMove[]; warnings: string[] };

export function parseSheetUrl(url: string): SheetRef | null {
  const id = url.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/)?.[1];
  return id ? { id, gid: url.match(/[?#&]gid=(\d+)/)?.[1] ?? "0" } : null;
}

export const sheetUrl = (s: SheetRef) => `https://docs.google.com/spreadsheets/d/${s.id}/edit?gid=${s.gid}#gid=${s.gid}`;

/** Compare les noms sans tenir compte des accents, de la casse ni de la ponctuation. */
const key = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

export const findAsset = (assets: Asset[], name: string) =>
  assets.find((a) => key(a.name) === key(name)) ?? assets.find((a) => key(a.short) === key(name));

function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\n") {
      rows[rows.length - 1].push(cell.trim());
      cell = "";
      if (c === "\n") rows.push([]);
    } else if (c !== "\r") cell += c;
  }
  rows[rows.length - 1].push(cell.trim());
  return rows;
}

/** « 1 000,00 € » devient 1000 ; une cellule vide ou « - € » devient null. */
function amount(cell = ""): number | null {
  const s = cell.replace(/[^\d,.-]/g, "").replace(",", ".");
  return /\d/.test(s) && Number.isFinite(Number(s)) ? Number(s) : null;
}

function day(cell = ""): string | null {
  const m = cell.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(iso);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : null;
}

/** Lit la mise en page « Suivi PEA » grâce à sa ligne d'en-têtes. Null si elle est introuvable. */
export function parseSheet(csv: string, today: string): SheetData | null {
  const rows = parseCsv(csv);
  const top = rows.findIndex((r) => ["Date", "Montant", "Actifs", "Cours", "Nombre", "Frais"].every((h) => r.includes(h)));
  if (top < 0) return null;
  const head = rows[top];
  const col = {
    amount: head.indexOf("Montant"),
    asset: head.indexOf("Actifs"),
    price: head.indexOf("Cours"),
    qty: head.indexOf("Nombre"),
    fee: head.indexOf("Frais"),
    total: head.indexOf("Total"),
  };
  const depositDate = head.lastIndexOf("Date", col.amount);
  const orderDate = head.lastIndexOf("Date", col.asset);
  if (depositDate < 0 || orderDate < 0 || depositDate === orderDate) return null;

  const data: SheetData = { orders: [], deposits: [], warnings: [] };
  rows.slice(top + 1).forEach((r, i) => {
    const line = top + 2 + i;

    if (r[depositDate] || r[col.amount]) {
      const date = day(r[depositDate]);
      const value = amount(r[col.amount]);
      if (date && date <= today && value && value > 0)
        data.deposits.push({ id: `sheet-c${line}`, date, kind: "versement", amount: value });
      else data.warnings.push(`Dépôt de la ligne ${line} ignoré : date ou montant incomplet, ou date future.`);
    }

    const name = r[col.asset];
    if (r[orderDate] || name || r[col.price] || r[col.qty]) {
      const date = day(r[orderDate]);
      const shown = amount(r[col.price]);
      const count = amount(r[col.qty]);
      if (!date || date > today || !name || shown === null || shown < 0 || !count || !Number.isInteger(count)) {
        data.warnings.push(`Ordre de la ligne ${line} ignoré : une case est vide ou incorrecte, ou la date est future.`);
        return;
      }
      const side = count < 0 ? "vente" : "achat";
      const qty = Math.abs(count);
      const fee = Math.abs(amount(r[col.fee]) ?? 0);
      // Le cours affiché est arrondi : le total donne un prix plus précis.
      const total = amount(r[col.total]);
      const exact = total === null ? shown : (Math.abs(total) + (side === "achat" ? -fee : fee)) / qty;
      const price = Math.abs(exact - shown) <= shown * 0.005 ? Number(exact.toFixed(6)) : shown;
      data.orders.push({ id: `sheet-o${line}`, date, assetName: name, side, price, qty, fee });
    }
  });
  return data;
}
