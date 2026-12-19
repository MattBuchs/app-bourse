import "server-only";
import { cacheLife } from "next/cache";

/** Grandes valeurs européennes cotées à Paris, Amsterdam ou Bruxelles. */
const UNIVERSE =
  "AI SU MC RMS OR AIR SAF HO LR DG VIE SAN EL DSY CAP SGO BN RI KER STMPA PUB TTE ENGI ORA BNP ACA GLE CS ML RNO STLAP BVI EN ERF TEP AF EDEN ENX AMUN GTT SPIE RXL NEX IPN DIM FGR AM ADYEN.AS ASML.AS ASM.AS BESI.AS WKL.AS INGA.AS HEIA.AS AD.AS PRX.AS UCB.BR ABI.BR KBC.BR ARGX.BR"
    .split(" ")
    .map((t) => (t.includes(".") ? t : `${t}.PA`));

const SECTORS: Record<string, string> = {
  "Basic Materials": "Matériaux",
  "Communication Services": "Communication",
  "Consumer Cyclical": "Consommation cyclique",
  "Consumer Defensive": "Consommation courante",
  Energy: "Énergie",
  "Financial Services": "Finance",
  Healthcare: "Santé",
  Industrials: "Industrie",
  Technology: "Technologie",
  Utilities: "Services publics",
};

export const CRITERIA = [
  ["Rentable", "rendement des capitaux propres d'au moins 12 %, marge d'exploitation d'au moins 10 %"],
  ["Peu endettée", "dette nette de 3 ans de résultat brut au maximum (non applicable à la finance)"],
  ["En croissance", "bénéfice attendu en hausse d'au moins 5 % l'an prochain"],
  ["Prix raisonnable", "20 fois le bénéfice de l'an prochain au maximum"],
  ["Prévisions solides", "pas de baisse de plus de 2 % des prévisions en trois mois"],
  ["Potentiel", "objectif médian d'au moins 8 analystes supérieur d'au moins 10 % au cours"],
] as const;

export type Idea = {
  ticker: string;
  name: string;
  sector: string;
  price: number;
  per: number | null;
  growth: number | null;
  upside: number | null;
  /** Un résultat par critère, dans l'ordre de CRITERIA. Une donnée absente compte comme un échec. */
  checks: boolean[];
};

const UA = { "User-Agent": "Mozilla/5.0" };

/** Null si la source est indisponible. */
export async function getIdeas(): Promise<Idea[] | null> {
  "use cache";
  const ideas = await screen();
  if (ideas) cacheLife("hours");
  else cacheLife("seconds");
  return ideas;
}

async function screen(): Promise<Idea[] | null> {
  try {
    const signal = AbortSignal.timeout(20_000);
    const home = await fetch("https://fc.yahoo.com", { headers: UA, signal });
    const headers = { ...UA, cookie: home.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
    const res = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", { headers, signal });
    if (!res.ok) return null;
    const crumb = encodeURIComponent(await res.text());
    const ideas: Idea[] = [];
    for (let i = 0; i < UNIVERSE.length; i += 6) {
      const batch = UNIVERSE.slice(i, i + 6).map((t) => evaluate(t, crumb, headers, signal).catch(() => null));
      ideas.push(...(await Promise.all(batch)).filter((x) => x !== null));
    }
    // Trop de trous : mieux vaut ne rien conclure.
    return ideas.length >= UNIVERSE.length * 0.8 ? ideas : null;
  } catch {
    return null;
  }
}

type Raw = { raw?: number };
const num = (x: Raw | undefined) => (typeof x?.raw === "number" ? x.raw : null);

async function evaluate(ticker: string, crumb: string, headers: HeadersInit, signal: AbortSignal): Promise<Idea | null> {
  const res = await fetch(
    `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${ticker}?modules=financialData,price,earningsTrend,assetProfile&crumb=${crumb}`,
    { headers, signal },
  );
  if (!res.ok) return null;
  const r = (await res.json()).quoteSummary.result[0];
  const f = r.financialData;
  const price = num(f.currentPrice);
  if (price === null || r.price.currency !== "EUR") return null;
  const next = r.earningsTrend?.trend?.find((t: { period: string }) => t.period === "+1y");
  const eps = num(next?.earningsEstimate?.avg);
  // Bénéfice parfois publié en dollars : le ratio avec un cours en euros serait faux.
  const sameCurrency = next?.earningsEstimate?.earningsCurrency === "EUR";
  const per = eps && eps > 0 && sameCurrency ? price / eps : null;
  const growth = num(next?.growth);
  const [now, before] = [num(next?.epsTrend?.current), num(next?.epsTrend?.["90daysAgo"])];
  const revision = now !== null && before ? (now - before) / Math.abs(before) : null;
  const target = num(f.targetMedianPrice);
  const upside = target === null ? null : target / price - 1;
  const [roe, margin, debt, cash, ebitda] = [f.returnOnEquity, f.operatingMargins, f.totalDebt, f.totalCash, f.ebitda].map(num);
  const finance = r.assetProfile?.sector === "Financial Services";
  return {
    ticker,
    name: r.price.longName ?? r.price.shortName ?? ticker,
    sector: SECTORS[r.assetProfile?.sector] ?? "Autre",
    price,
    per,
    growth,
    upside,
    checks: [
      roe !== null && roe >= 0.12 && (finance || (margin !== null && margin >= 0.1)),
      finance || (debt !== null && cash !== null && ebitda !== null && ebitda > 0 && (debt - cash) / ebitda <= 3),
      growth !== null && growth >= 0.05,
      per !== null && per <= 20,
      revision !== null && revision >= -0.02,
      upside !== null && upside >= 0.1 && (num(f.numberOfAnalystOpinions) ?? 0) >= 8,
    ],
  };
}
