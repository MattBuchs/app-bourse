export type Asset = {
  id: string;
  name: string;
  short: string;
  ticker: string;
  kind: "etf" | "action";
  zone: string;
  /** Part visée dans le PEA, en %. */
  target: number;
  /** Couleur fixe de la ligne dans les graphiques (1 à 8). */
  slot: number;
  /** Soumis à la taxe sur les transactions financières (grandes actions françaises). */
  ftt: boolean;
};

export type Order = {
  id: string;
  date: string;
  assetId: string;
  side: "achat" | "vente";
  price: number;
  qty: number;
  fee: number;
};

export type CashMove = {
  id: string;
  date: string;
  kind: "versement" | "dividende";
  amount: number;
};

export type Fees = { brokerRate: number; freeOrderMax: number; fttRate: number };

export type Portfolio = {
  account: { openedOn: string; bank: string; referral: string };
  fees: Fees;
  assets: Asset[];
  orders: Order[];
  cash: CashMove[];
  /** Google Sheet relié : il fournit alors les ordres et les versements. */
  sheet?: { id: string; gid: string };
};

/** Résultat de la dernière lecture du Google Sheet. Null si aucun n'est relié. */
export type Sync = { url: string; error: string | null; warnings: string[] } | null;

export type Quote = {
  price: number;
  dayChangePct: number | null;
  /** Horodatage du cours, en ms. */
  time: number;
  /** Clôtures quotidiennes [AAAA-MM-JJ, cours], de la plus ancienne à la plus récente. */
  history: [string, number][];
};

export type Quotes = Record<string, Quote | null>;

export type Position = {
  asset: Asset;
  qty: number;
  /** Coût total des titres détenus, frais compris. */
  cost: number;
  price: number;
  live: boolean;
  value: number;
  gain: number;
  gainPct: number | null;
  /** Part du total du PEA, liquidités comprises. */
  weight: number;
};

export type Summary = {
  positions: Position[];
  securities: number;
  cash: number;
  total: number;
  deposits: number;
  dividends: number;
  purchases: number;
  fees: number;
  gain: number;
};

export type HistoryPoint = { date: string; value: number; deposits: number };

export type ActionResult = { ok: boolean; message: string };
