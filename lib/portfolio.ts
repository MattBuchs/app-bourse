import type { CashMove, HistoryPoint, Order, Portfolio, Quotes, Summary } from "./types";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const gross = (o: Order) => o.price * o.qty;
/** Effet d'un ordre sur les liquidités. */
const cashEffect = (o: Order) => (o.side === "achat" ? -gross(o) - o.fee : gross(o) - o.fee);

// À date égale, un achat passe avant une vente.
export const byDate = (a: Order, b: Order) =>
  a.date.localeCompare(b.date) || a.side.localeCompare(b.side);

export function cashBalance(orders: Order[], moves: CashMove[]) {
  return sum(moves.map((m) => m.amount)) + sum(orders.map(cashEffect));
}

/** Quantité détenue et prix de revient au coût moyen. */
export function holding(orders: Order[], assetId: string) {
  let qty = 0;
  let cost = 0;
  for (const o of orders.filter((x) => x.assetId === assetId).sort(byDate)) {
    if (o.side === "achat") {
      qty += o.qty;
      cost += gross(o) + o.fee;
    } else {
      cost -= qty > 0 ? (cost * o.qty) / qty : 0;
      qty -= o.qty;
    }
  }
  return { qty, cost: qty > 0 ? cost : 0 };
}

/** Vrai si, à une date quelconque, on aurait vendu plus de titres que détenus. */
export function oversells(orders: Order[], assetId: string) {
  let qty = 0;
  for (const o of orders.filter((x) => x.assetId === assetId).sort(byDate)) {
    qty += o.side === "achat" ? o.qty : -o.qty;
    if (qty < 0) return true;
  }
  return false;
}

function lastPaid(orders: Order[], assetId: string) {
  return orders.filter((o) => o.assetId === assetId).sort(byDate).at(-1)?.price ?? 0;
}

export function summarize(p: Portfolio, quotes: Quotes): Summary {
  const cash = cashBalance(p.orders, p.cash);
  const rows = p.assets.map((asset) => {
    const { qty, cost } = holding(p.orders, asset.id);
    const quote = quotes[asset.ticker];
    const price = quote?.price ?? lastPaid(p.orders, asset.id);
    return { asset, qty, cost, price, live: !!quote, value: qty * price };
  });
  const securities = sum(rows.map((r) => r.value));
  const total = securities + cash;
  const deposits = sum(p.cash.filter((m) => m.kind === "versement").map((m) => m.amount));
  return {
    positions: rows.map((r) => ({
      ...r,
      gain: r.value - r.cost,
      gainPct: r.cost > 0 ? (r.value - r.cost) / r.cost : null,
      weight: total > 0 ? r.value / total : 0,
    })),
    securities,
    cash,
    total,
    deposits,
    dividends: sum(p.cash.filter((m) => m.kind === "dividende").map((m) => m.amount)),
    purchases: -sum(p.orders.filter((o) => o.side === "achat").map(cashEffect)),
    fees: sum(p.orders.map((o) => o.fee)),
    gain: total - deposits,
  };
}

/** Valeur du PEA et total versé, jour de bourse par jour de bourse. */
export function buildHistory(p: Portfolio, quotes: Quotes): HistoryPoint[] {
  const start = [...p.orders, ...p.cash].map((x) => x.date).sort()[0];
  if (!start) return [];
  const closes = new Map(p.assets.map((a) => [a.id, new Map(quotes[a.ticker]?.history ?? [])]));
  const dates = [...new Set([...closes.values()].flatMap((m) => [...m.keys()]))].sort();
  const last = new Map<string, number>();
  const points: HistoryPoint[] = [];
  for (const date of dates) {
    for (const [id, m] of closes) {
      const c = m.get(date);
      if (c !== undefined) last.set(id, c);
    }
    if (date < start) continue;
    const orders = p.orders.filter((o) => o.date <= date);
    const moves = p.cash.filter((m) => m.date <= date);
    const securities = sum(
      p.assets.map((a) => {
        const own = orders.filter((o) => o.assetId === a.id);
        const qty = sum(own.map((o) => (o.side === "achat" ? o.qty : -o.qty)));
        return qty ? qty * (last.get(a.id) ?? lastPaid(own, a.id)) : 0;
      }),
    );
    points.push({
      date,
      value: securities + cashBalance(orders, moves),
      deposits: sum(moves.filter((m) => m.kind === "versement").map((m) => m.amount)),
    });
  }
  return points;
}
