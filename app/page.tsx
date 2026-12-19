import Link from "next/link";
import { Suspense } from "react";
import { Allocation } from "@/components/allocation";
import { Help } from "@/components/help";
import { Tip } from "@/components/tip";
import { AssetName, Loading, MissingQuotes, SheetSync, Signed, VerdictBadge } from "@/components/ui";
import { ValueChart } from "@/components/value-chart";
import { adviseAll, buildPlan, freeOrderAvailable } from "@/lib/advice";
import { eur, eurPrice, eurSigned, formatDay, formatStamp, pct, pctSigned } from "@/lib/format";
import { loadDashboard } from "@/lib/store";
import type { Summary } from "@/lib/types";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const { portfolio, sync, quotes, summary: s, history, today } = await loadDashboard();
  const advice = adviseAll(s);
  const plan = buildPlan(s, portfolio.fees, s.cash, freeOrderAvailable(portfolio.orders, today));
  const times = Object.values(quotes).flatMap((q) => (q ? [q.time] : []));
  const missing = s.positions.filter((p) => !p.live).map((p) => p.asset.short);

  return (
    <>
      <SheetSync sync={sync} />
      <MissingQuotes names={missing} />
      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <section>
          <h1 className="text-muted">Valeur de mon PEA</h1>
          <p className="mt-1 text-5xl font-semibold tracking-tight sm:text-6xl">{eur(s.total)}</p>
          <p className="mt-2 text-lg">
            <Signed value={s.gain}>
              {eurSigned(s.gain)} ({pctSigned(s.deposits ? s.gain / s.deposits : 0)})
            </Signed>{" "}
            <span className="text-muted">depuis l&apos;ouverture, frais déduits</span>
          </p>
          {times.length > 0 && <p className="mt-1 text-sm text-muted">Cours du {formatStamp(Math.max(...times))}</p>}
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-4">
            {(
              [
                ["Versé", eur(s.deposits)],
                ["Investi en titres", eur(s.securities)],
                [<Help key="cash" term="especes">À investir</Help>, eur(s.cash)],
                ["Frais payés", eur(s.fees)],
              ] as const
            ).map(([label, value], i) => (
              <div key={i}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-0.5 text-xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card flex flex-col">
          <h2 className="h2">À acheter maintenant</h2>
          {plan.lines.length ? (
            <>
              <p className="mt-1 text-muted">
                {pct(s.total ? s.cash / s.total : 0)} de ton PEA attend sur le compte espèces.
              </p>
              <ul className="my-4 grid gap-2.5">
                {plan.lines.map((l) => (
                  <li key={l.asset.id} className="flex items-baseline justify-between gap-3">
                    <span className="flex items-baseline gap-2">
                      <b className="w-8 text-right font-semibold tabular-nums">{l.qty}</b>
                      <AssetName asset={l.asset} />
                    </span>
                    <span className="tabular-nums">{eur(l.amount)}</span>
                  </li>
                ))}
              </ul>
              <Link href="/plan" className="btn mt-auto">Voir le plan du mois</Link>
            </>
          ) : (
            <p className="mt-1 text-muted">
              Rien à acheter avec {eur(s.cash)}. Ajoute ton prochain versement pour obtenir un nouveau plan.
            </p>
          )}
        </section>
      </div>

      <DashboardTip summary={s} month={Number(today.slice(5, 7))} />

      <section className="card mt-5">
        <h2 className="h2 mb-3">Évolution depuis l&apos;ouverture</h2>
        <ValueChart points={history} />
      </section>

      <section className="card mt-5">
        <h2 className="h2 mb-2">Mes lignes</h2>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Actif</th>
                <th className="n">Titres</th>
                <th className="n"><Help term="moyen" /></th>
                <th className="n"><Help term="cours" /></th>
                <th className="n">Valeur</th>
                <th className="n">Gain ou perte</th>
                <th>Conseil</th>
              </tr>
            </thead>
            <tbody>
              {advice.map(({ position: p, verdict }) => {
                const day = quotes[p.asset.ticker]?.dayChangePct;
                return (
                  <tr key={p.asset.id}>
                    <td className="min-w-44"><AssetName asset={p.asset} full /></td>
                    <td className="n">{p.qty}</td>
                    <td className="n">{p.qty ? eurPrice(p.cost / p.qty) : "–"}</td>
                    <td className="n">
                      {eurPrice(p.price)}
                      {day != null && <span className="block text-sm text-muted">{pctSigned(day)} sur la séance</span>}
                    </td>
                    <td className="n font-medium">{eur(p.value)}</td>
                    <td className="n">
                      <Signed value={p.gain}>
                        {eurSigned(p.gain)}
                        {p.gainPct !== null && <span className="block text-sm">{pctSigned(p.gainPct)}</span>}
                      </Signed>
                    </td>
                    <td><VerdictBadge verdict={verdict} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="h2">Répartition et cibles</h2>
          <p className="mt-1 mb-5 text-muted">
            Part de chaque ligne dans le PEA, espèces comprises. Le trait vertical marque ta <Help term="cible">cible</Help>.
          </p>
          <Allocation rows={s.positions.map(({ asset, weight }) => ({ asset, weight }))} />
          <p className="mt-5 border-t border-line pt-3 text-muted">
            Espèces : <span className="text-ink">{pct(s.total ? s.cash / s.total : 0)}</span>
          </p>
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Derniers ordres</h2>
          <ul>
            {[...portfolio.orders]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 6)
              .map((o) => (
                <li key={o.id} className="flex justify-between gap-3 border-b border-line py-2.5 last:border-0">
                  <span>
                    {o.side === "achat" ? "Achat" : "Vente"} de {o.qty} {portfolio.assets.find((a) => a.id === o.assetId)?.short}
                    <span className="block text-sm text-muted">{formatDay(o.date)}</span>
                  </span>
                  <span className="tabular-nums">{eur(o.price * o.qty)}</span>
                </li>
              ))}
          </ul>
          <Link href="/ordres" className="btn btn-quiet mt-3">{sync ? "Voir tous les ordres" : "Ajouter un ordre"}</Link>
        </section>
      </div>
    </>
  );
}

const HABITS: [string, string][] = [
  ["Choisis un jour fixe dans le mois", "Achète toujours à la même date, sans chercher le bon moment. Personne ne sait le prévoir."],
  ["Une visite par mois suffit", "Regarder ton PEA tous les jours donne surtout envie de faire une bêtise."],
  ["Pense à ton ordre offert", "Le premier ordre du mois est offert jusqu'à 500 €. Commence par ton plus gros achat, sans dépasser ce montant."],
];

/** Un seul conseil à la fois : le plus utile selon l'état du PEA. */
function DashboardTip({ summary: s, month }: { summary: Summary; month: number }) {
  if (s.total > 0 && s.cash / s.total > 0.1)
    return (
      <Tip title="Ton prochain pas : faire travailler ton argent" className="mt-8">
        {eur(s.cash)} attendent sans rien rapporter. Suis le plan du mois, ou étale sur deux ou trois mois si tout investir
        d&apos;un coup te stresse.
      </Tip>
    );
  if (s.gain < 0)
    return (
      <Tip title="Tu es en perte, et c'est normal" className="mt-8">
        Ça arrive à tout le monde. Ne vends pas dans la panique : continue tes achats du mois, tu paies simplement moins cher.
      </Tip>
    );
  const [title, text] = HABITS[month % HABITS.length];
  return <Tip title={title} className="mt-8">{text}</Tip>;
}
