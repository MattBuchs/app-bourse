import type { Asset } from "./types";

export type TargetRow = Pick<Asset, "id" | "short" | "ticker" | "kind" | "zone" | "target"> & { held: boolean };
export type Remark = { ok: boolean; title: string; text: string };

type Zone = "us" | "europe" | "emerging" | "world" | "other";

function zoneOf(r: TargetRow): Zone {
  if (r.zone === "États-Unis") return "us";
  if (r.zone === "Émergents") return "emerging";
  if (r.zone === "Monde") return "world";
  if (r.zone === "Europe" || r.zone === "France") return "europe";
  return r.kind === "action" && /\.(PA|AS|BR)$/.test(r.ticker) ? "europe" : "other";
}

const fr = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const total = (rows: TargetRow[]) => rows.reduce((t, r) => t + r.target, 0);

/** Avis en langage simple sur une répartition qui totalise 100 %. */
export function review(rows: TargetRow[]): Remark[] {
  const zone = (z: Zone) => total(rows.filter((r) => zoneOf(r) === z));
  // Un ETF Monde contient environ 70 % d'États-Unis et 15 % d'Europe.
  const us = zone("us") + zone("world") * 0.7;
  const europe = zone("europe") + zone("world") * 0.15;
  const emerging = zone("emerging");
  const stocks = rows.filter((r) => r.kind === "action" && r.target > 0);
  const stockShare = total(stocks);
  const biggest = [...stocks].sort((a, b) => b.target - a.target)[0];

  return [
    us > 65
      ? {
          ok: false,
          title: "Beaucoup d'États-Unis",
          text: `Sur 100 €, ${fr(us)} € dépendent d'un seul pays et du dollar. Les États-Unis pèsent environ 60 à 65 % de la bourse mondiale : vise plutôt 55 à 60 %.`,
        }
      : us < 35
        ? { ok: false, title: "Peu d'États-Unis", text: `Avec ${fr(us)} %, tu passes à côté d'une grande partie des plus grosses entreprises du monde.` }
        : { ok: true, title: "États-Unis : bon dosage", text: `${fr(us)} % dans le premier marché mondial, sans tout miser dessus.` },
    europe > 40
      ? { ok: false, title: "Beaucoup d'Europe", text: `${fr(europe)} % en comptant tes actions. Ton salaire et ton logement dépendent déjà de la France : diversifie ailleurs.` }
      : europe < 12
        ? { ok: false, title: "Peu d'Europe", text: `${fr(europe)} % seulement. Monter vers 20 % équilibrerait mieux les États-Unis.` }
        : { ok: true, title: "Europe : bon dosage", text: `${fr(europe)} % en comptant tes actions françaises.` },
    emerging > 15
      ? { ok: false, title: "Beaucoup d'émergents", text: `${fr(emerging)} % : ces marchés (Chine, Inde, Taïwan…) bougent fort. 8 à 12 % suffisent.` }
      : emerging > 0 && emerging < 5
        ? {
            ok: false,
            title: "Trop peu d'émergents pour que ça compte",
            text: `Avec ${fr(emerging)} %, même une hausse de 50 % n'ajouterait que ${fr(emerging / 2)} % à ton PEA. Vise 8 à 12 %, ou retire la ligne.`,
          }
        : emerging === 0
          ? { ok: true, title: "Pas d'émergents", text: "C'est un choix simple et acceptable. En ajouter 8 à 12 % diversifierait un peu plus." }
          : { ok: true, title: "Émergents : bon dosage", text: `${fr(emerging)} % : assez pour compter, sans trop secouer.` },
    stockShare > 15 || (biggest && biggest.target > 8)
      ? {
          ok: false,
          title: "Un peu trop d'actions individuelles",
          text: `${fr(stockShare)} % sur ${stocks.length} entreprise${stocks.length > 1 ? "s" : ""}. Un ETF en contient des centaines : si l'une s'effondre, tu le sens à peine. Pour débuter, vise 10 % au total.`,
        }
      : stockShare === 0
        ? { ok: true, title: "Tout en ETF", text: "Le choix le plus simple : rien à surveiller, et des centaines d'entreprises à la fois." }
        : { ok: true, title: "Actions : dose raisonnable", text: `${fr(stockShare)} % : tu peux te faire plaisir sans mettre le reste en danger.` },
  ];
}

export type Answers = { horizon: "court" | "moyen" | "long"; drop: "vendre" | "attendre" | "racheter"; time: "non" | "peu" | "oui" };

/** Répartition conseillée et mises en garde, à partir des trois réponses. */
export function suggest(rows: TargetRow[], a: Answers): { targets: Record<string, number>; notes: string[] } {
  const held = rows.filter((r) => r.kind === "action" && r.held);
  const wish = a.horizon === "court" || a.drop === "vendre" ? 0 : { non: 0, peu: 10, oui: 15 }[a.time];
  const each = held.length ? Math.min(7.5, wish / held.length) : 0;
  const targets: Record<string, number> = Object.fromEntries(rows.map((r) => [r.id, 0]));
  held.forEach((r) => (targets[r.id] = Math.floor(each * 2) / 2));
  const left = 100 - Object.values(targets).reduce((t, n) => t + n, 0);

  const etf = (z: Zone) =>
    rows.filter((r) => r.kind === "etf" && zoneOf(r) === z).sort((x, y) => Number(y.held) - Number(x.held))[0];
  const us = etf("us");
  const core = us ?? etf("world");
  const weights: [TargetRow | undefined, number][] = [
    [core, us ? 0.65 : 0.88],
    [us || !core ? etf("europe") : undefined, 0.23],
    [etf("emerging"), 0.12],
  ];
  const kept = weights.filter((w): w is [TargetRow, number] => !!w[0]);
  const sum = kept.reduce((t, [, w]) => t + w, 0);
  let rest = left;
  kept.slice(1).forEach(([r, w]) => {
    targets[r.id] = Math.round((left * w) / sum);
    rest -= targets[r.id];
  });
  if (kept[0]) targets[kept[0][0].id] = rest;

  const notes: string[] = [];
  if (a.horizon === "court")
    notes.push("Argent nécessaire d'ici cinq ans : la bourse n'est pas faite pour ça. Garde-le plutôt sur un livret et n'investis que le reste.");
  if (a.drop === "vendre")
    notes.push("Si une baisse de 30 % te ferait vendre, verse moins sur le PEA et garde davantage sur un livret. Vendre au plus bas est l'erreur qui coûte le plus cher.");
  if (wish === 0 && held.length)
    notes.push(`${held.map((r) => r.short).join(" et ")} à 0 % ne veut pas dire vendre : tu gardes tes titres, tu n'en rachètes simplement plus.`);
  return { targets, notes };
}

/** Valeur finale avec un versement chaque mois et un rendement annuel constant. */
export function project(start: number, monthly: number, years: number, rate: number) {
  const m = (1 + rate) ** (1 / 12) - 1;
  const n = years * 12;
  const growth = (1 + m) ** n;
  return start * growth + (m === 0 ? monthly * n : (monthly * (growth - 1)) / m);
}
