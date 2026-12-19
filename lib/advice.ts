import type { Asset, Fees, Order, Position, Quote, Summary } from "./types";

/** Écart toléré autour de la cible avant de changer d'avis sur une ligne. */
const BAND = 0.1;

export type Verdict = "renforcer" | "conserver" | "pause";

export type Advice = { position: Position; verdict: Verdict; targetValue: number; gap: number; reason: string };

export type PlanLine = {
  asset: Asset;
  qty: number;
  price: number;
  amount: number;
  fee: number;
  /** Courtage offert (premier ordre du mois sous le plafond). */
  free: boolean;
};

export type Plan = { lines: PlanLine[]; spent: number; fees: number; left: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

export function estimateFee(asset: Asset, side: Order["side"], amount: number, fees: Fees, free: boolean) {
  const broker = free && amount <= fees.freeOrderMax ? 0 : amount * fees.brokerRate;
  const ftt = asset.ftt && side === "achat" ? amount * fees.fttRate : 0;
  return round2(broker + ftt);
}

/** L'ordre offert est celui qui ouvre le mois civil. */
export function freeOrderAvailable(orders: Order[], date: string) {
  return !orders.some((o) => o.date.slice(0, 7) === date.slice(0, 7));
}

export function adviseAll(s: Summary): Advice[] {
  return s.positions.map((position) => {
    const { asset, value, weight } = position;
    const targetValue = (asset.target / 100) * s.total;
    const gap = targetValue - value;
    const ratio = targetValue > 0 ? value / targetValue : Infinity;
    const now = `${pct(weight)} du PEA pour une cible de ${pct(asset.target / 100)}`;
    let verdict: Verdict = "conserver";
    let reason = `${now} : la ligne est à sa place, rien à faire.`;
    if (asset.target === 0) {
      verdict = "pause";
      reason = "Aucune cible fixée : pas de nouvel achat sur cette ligne.";
    } else if (ratio < 1 - BAND) {
      verdict = "renforcer";
      reason = `${now} : il manque environ ${Math.round(gap)} €.`;
    } else if (ratio > 1 + BAND) {
      verdict = "pause";
      reason =
        `${now} : environ ${Math.round(-gap)} € de trop. ` +
        (asset.kind === "action"
          ? "Garde tes titres, mais n'en rachète pas : une seule entreprise ne doit pas peser trop lourd."
          : "Garde tes parts et dirige les prochains achats vers les autres lignes.");
    }
    return { position, verdict, targetValue, gap, reason };
  });
}

const pct = (n: number) =>
  n.toLocaleString("fr-FR", { style: "percent", maximumFractionDigits: 1 });

/**
 * Répartit un budget en titres entiers : à chaque tour, une part de la ligne la
 * plus en retard sur sa cible, sans dépasser celle-ci de plus d'une demi-part.
 */
export function buildPlan(s: Summary, fees: Fees, budget: number, freeAvailable: boolean): Plan {
  const rows = s.positions
    .filter((p) => p.price > 0 && p.asset.target > 0)
    .map((p) => ({ p, qty: 0, target: (p.asset.target / 100) * s.total }));
  // Coût prudent : courtage compté même si un ordre finit par être offert.
  const cost = (r: (typeof rows)[number], qty: number) =>
    qty ? qty * r.p.price + estimateFee(r.p.asset, "achat", qty * r.p.price, fees, false) : 0;
  const limit = Math.min(budget, s.cash);

  for (;;) {
    const spent = rows.reduce((t, r) => t + cost(r, r.qty), 0);
    const next = rows
      .map((r) => ({ r, held: r.p.value + r.qty * r.p.price }))
      .filter(
        ({ r, held }) =>
          r.target - held >= r.p.price / 2 &&
          spent - cost(r, r.qty) + cost(r, r.qty + 1) <= limit + 1e-9,
      )
      .sort((a, b) => a.held / a.r.target - b.held / b.r.target)[0];
    if (!next) break;
    next.r.qty += 1;
  }

  const bought = rows.filter((r) => r.qty > 0).sort((a, b) => b.qty * b.p.price - a.qty * a.p.price);
  // L'ordre offert sert à la plus grosse ligne sous le plafond : elle doit être passée en premier.
  const freeRow = freeAvailable
    ? bought.find((r) => r.qty * r.p.price <= fees.freeOrderMax)
    : undefined;
  const lines = bought
    .map((r) => {
      const amount = r.qty * r.p.price;
      const free = r === freeRow;
      return {
        asset: r.p.asset,
        qty: r.qty,
        price: r.p.price,
        amount,
        fee: estimateFee(r.p.asset, "achat", amount, fees, free),
        free,
      };
    })
    .sort((a, b) => Number(b.free) - Number(a.free));
  const spent = lines.reduce((t, l) => t + l.amount + l.fee, 0);
  return { lines, spent, fees: lines.reduce((t, l) => t + l.fee, 0), left: s.cash - spent };
}

export type Trend = {
  month: number | null;
  year: number | null;
  /** Écart au plus haut des clôtures sur 12 mois (≤ 0). */
  fromHigh: number;
  /** Écart à la moyenne des 200 dernières clôtures. */
  vsMa200: number | null;
  /** Volatilité annualisée sur 12 mois. */
  volatility: number | null;
};

export function trend(q: Quote): Trend {
  const since = (months: number) => {
    const d = new Date(q.time);
    d.setUTCMonth(d.getUTCMonth() - months);
    return d.toISOString().slice(0, 10);
  };
  const perf = (months: number) => {
    const ref = q.history.filter(([d]) => d <= since(months)).at(-1);
    return ref ? q.price / ref[1] - 1 : null;
  };
  const year = q.history.filter(([d]) => d >= since(12)).map(([, c]) => c);
  const ma = q.history.slice(-200).map(([, c]) => c);
  const returns = year.slice(1).map((c, i) => Math.log(c / year[i]));
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((t, r) => t + (r - mean) ** 2, 0) / (returns.length - 1);
  return {
    month: perf(1),
    year: perf(12),
    fromHigh: q.price / Math.max(q.price, ...year) - 1,
    vsMa200: ma.length === 200 ? q.price / (ma.reduce((a, b) => a + b, 0) / 200) - 1 : null,
    volatility: returns.length > 60 ? Math.sqrt(variance * 252) : null,
  };
}
