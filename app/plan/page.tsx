import type { Metadata } from "next";
import { Suspense } from "react";
import { Help } from "@/components/help";
import { Tip } from "@/components/tip";
import { Planner } from "@/components/planner";
import { AssetName, Loading, MissingQuotes, PageTitle, SheetSync, VerdictBadge } from "@/components/ui";
import { adviseAll, freeOrderAvailable, trend } from "@/lib/advice";
import { eur, formatDay, pct, pctSigned } from "@/lib/format";
import { loadDashboard } from "@/lib/store";

export const metadata: Metadata = { title: "Plan du mois" };

export default function Page() {
  return (
    <>
      <PageTitle title="Plan du mois">
        Tu indiques combien tu veux investir, le site te dit quoi acheter. Il ne reste qu&apos;à recopier les ordres sur Fortuneo.
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Plan />
      </Suspense>
    </>
  );
}

async function Plan() {
  const { portfolio, sync, quotes, summary: s, today } = await loadDashboard();
  const advice = adviseAll(s);
  const [y, m] = today.split("-").map(Number);
  const nextMonth = formatDay(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10));

  const stocks = s.positions.filter((p) => p.asset.kind === "action" && p.value > 0);
  const stockValue = stocks.reduce((t, p) => t + p.value, 0);
  const stockShare = s.securities ? stockValue / s.securities : 0;
  const stockTarget = s.positions.reduce((t, p) => t + (p.asset.kind === "action" ? p.asset.target : 0), 0) / 100;
  const taxed = new Set(portfolio.assets.filter((a) => a.ftt).map((a) => a.id));
  const taxedFees = portfolio.orders.filter((o) => taxed.has(o.assetId)).reduce((t, o) => t + o.fee, 0);
  const cashShare = s.total ? s.cash / s.total : 0;

  const points: [string, string][] = [];
  if (s.cash < -0.005)
    points.push(["Ton solde espèces est négatif", `Il manque ${eur(-s.cash)} : un versement ou une vente n'a pas été enregistré.`]);
  if (cashShare > 0.1)
    points.push([
      `${pct(cashShare)} du PEA n'est pas investi`,
      `Ces ${eur(s.cash)} ne rapportent rien sur le compte espèces du PEA. Historiquement, investir en une fois a battu l'étalement environ deux fois sur trois. Si une baisse juste après ton achat te ferait vendre, étale sur deux ou trois mois.`,
    ]);
  if (stockShare > stockTarget + 0.05)
    points.push([
      `${pct(stockShare)} de tes titres tiennent sur ${stocks.length} entreprise${stocks.length > 1 ? "s" : ""}`,
      `${stocks.map((p) => p.asset.short).join(" et ")} : ${eur(stockValue)}. Un mauvais résultat chez une seule entreprise pèse sur tout le PEA. Les achats d'ETF du plan ramènent cette part vers ${pct(stockTarget)}.`,
    ]);
  if (s.fees > 0 && taxedFees / s.fees > 0.5)
    points.push([
      `Les actions françaises font ${pct(taxedFees / s.fees)} de tes frais`,
      `Chaque achat supporte une taxe de ${pct(portfolio.fees.fttRate)}, même quand le courtage est offert. Les ETF n'y sont pas soumis.`,
    ]);

  return (
    <>
      <SheetSync sync={sync} />
      <MissingQuotes names={s.positions.filter((p) => !p.live).map((p) => p.asset.short)} />
      <Planner
        key={s.cash}
        summary={s}
        fees={portfolio.fees}
        freeAvailable={freeOrderAvailable(portfolio.orders, today)}
        nextMonth={nextMonth}
        sheetUrl={sync?.url}
      />

      <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
        <section>
          <h2 className="h2">Avant d&apos;acheter, trois questions</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
            <li>As-tu de côté trois à six mois de dépenses, ailleurs que sur le PEA ?</li>
            <li>Peux-tu te passer de cet argent pendant au moins cinq ans ?</li>
            <li>Peux-tu voir le total baisser de 30 % sans vendre ?</li>
          </ul>
          <p className="mt-2">Si une réponse est non, investis moins ce mois-ci.</p>
        </section>
        <section>
          <h2 className="h2">Passer un ordre sur Fortuneo</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted">
            <li>Ouvre ton PEA et cherche le code de l&apos;ETF, par exemple ESE.</li>
            <li>Choisis Achat et le nombre de parts indiqué plus haut.</li>
            <li>Prends un <Help term="limite">ordre à cours limité</Help>, au prix affiché à ce moment-là.</li>
            <li>Vérifie les frais et le nom de l&apos;ETF, puis valide.</li>
          </ol>
        </section>
      </div>
      <Tip title="Le meilleur moment pour acheter" className="mt-6">
        Un jour de semaine entre 15 h 30 et 17 h : la bourse américaine est ouverte, et le prix de ton S&amp;P 500 est en général plus
        juste. Le jour du mois, lui, n&apos;a pas d&apos;importance.
      </Tip>

      <section className="card mt-8">
        <h2 className="h2 mb-2">Conseil ligne par ligne</h2>
        <ul>
          {advice.map((a) => (
            <li key={a.position.asset.id} className="grid gap-x-6 gap-y-1.5 border-b border-line py-4 last:border-0 sm:grid-cols-[11rem_10rem_1fr]">
              <AssetName asset={a.position.asset} />
              <span><VerdictBadge verdict={a.verdict} /></span>
              <p className="max-w-[65ch]">{a.reason}</p>
            </li>
          ))}
        </ul>
      </section>

      {points.length > 0 && (
        <section className="mt-8">
          <h2 className="h2 mb-3">Points à surveiller</h2>
          <dl className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            {points.map(([title, body]) => (
              <div key={title} className="border-t border-axis pt-3">
                <dt className="font-medium">{title}</dt>
                <dd className="mt-1 max-w-[60ch] text-muted">{body}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <details className="card mt-8">
        <summary className="font-semibold">Pour les curieux : les chiffres du marché</summary>
        <p className="mt-2 mb-2 max-w-[70ch] text-muted">
          Tu peux les ignorer, ils ne changent rien au plan. Une ligne en forte baisse n&apos;est pas une bonne affaire
          pour autant.
        </p>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Actif</th>
                <th className="n">Sur 1 mois</th>
                <th className="n">Sur 1 an</th>
                <th className="n">Écart au plus haut d&apos;un an</th>
                <th className="n"><Help term="moyenne200">Écart à la moyenne 200 jours</Help></th>
                <th className="n"><Help term="volatilite">Volatilité annuelle</Help></th>
              </tr>
            </thead>
            <tbody>
              {portfolio.assets.map((a) => {
                const q = quotes[a.ticker];
                const t = q && trend(q);
                const cell = (n: number | null | undefined, f = pctSigned) => <td className="n">{n == null ? "–" : f(n)}</td>;
                return (
                  <tr key={a.id}>
                    <td className="min-w-36"><AssetName asset={a} /></td>
                    {cell(t?.month)}
                    {cell(t?.year)}
                    {cell(t?.fromHigh)}
                    {cell(t?.vsMa200)}
                    {cell(t?.volatility, pct)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>

    </>
  );
}
