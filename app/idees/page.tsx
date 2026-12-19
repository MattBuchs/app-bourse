import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Help } from "@/components/help";
import { Tip } from "@/components/tip";
import { Loading, PageTitle, SheetSync } from "@/components/ui";
import { eur, eurPrice, pct, pctSigned } from "@/lib/format";
import { CRITERIA, getIdeas, type Idea } from "@/lib/ideas";
import { loadDashboard } from "@/lib/store";

export const metadata: Metadata = { title: "Idées d'actions" };

/** Part maximale du PEA pour une première ligne en action. */
const MAX_LINE = 0.05;

export default function Page() {
  return (
    <>
      <PageTitle title="Idées d'actions">
        Le site passe une soixantaine de grandes sociétés européennes au crible de six critères fixes, puis vérifie si ton
        PEA a la place pour en acheter une.
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Ideas />
      </Suspense>
    </>
  );
}

const score = (i: Idea) => i.checks.filter(Boolean).length;
const missed = (i: Idea) => CRITERIA.filter((_, n) => !i.checks[n]).map(([label]) => label.toLowerCase()).join(", ");

async function Ideas() {
  const [{ portfolio, summary: s, sync }, ideas] = await Promise.all([loadDashboard(), getIdeas()]);
  if (!ideas)
    return (
      <>
        <SheetSync sync={sync} />
        <p role="status" className="card">
          Les données financières sont indisponibles. Recharge la page dans une minute ; sans elles, le site ne propose rien.
        </p>
      </>
    );

  const target = portfolio.assets.reduce((t, a) => t + (a.kind === "action" ? a.target : 0), 0) / 100;
  const stocks = s.positions.reduce((t, p) => t + (p.asset.kind === "action" ? p.value : 0), 0);
  const room = target * s.total - stocks;
  const maxLine = MAX_LINE * s.total;
  const tickers = new Set(s.positions.filter((p) => p.qty > 0).map((p) => p.asset.ticker));
  const owned = ideas.filter((i) => tickers.has(i.ticker));
  const ownedSectors = new Set(owned.map((i) => i.sector));
  const ranked = ideas
    .filter((i) => !tickers.has(i.ticker))
    .sort((a, b) => score(b) - score(a) || (b.upside ?? 0) - (a.upside ?? 0));
  const passing = ranked.filter((i) => score(i) === CRITERIA.length);

  // Une seule idée par secteur, dans un secteur absent du PEA et à un prix adapté à sa taille.
  const sectors = new Set(ownedSectors);
  const picks = passing
    .filter((i) => {
      if (i.price > maxLine || sectors.has(i.sector)) return false;
      sectors.add(i.sector);
      return true;
    })
    .slice(0, 3);
  const open = picks.some((i) => i.price <= room);

  return (
    <>
      <SheetSync sync={sync} />
      <section className="card">
        <h2 className="text-xl font-semibold">
          {open ? "Tu as la place pour une nouvelle action" : "Pas de nouvelle action pour l'instant"}
        </h2>
        <p className="mt-2 max-w-[70ch]">
          Tes actions pèsent {eur(stocks)}, soit {pct(s.total ? stocks / s.total : 0)} du PEA, pour une cible de {pct(target)}.{" "}
          {open
            ? `Il reste ${eur(room)} pour cette poche, une fois les ETF du plan achetés.`
            : room > 0
              ? `Il reste ${eur(room)} : trop peu pour une part des sociétés retenues.`
              : `Elle est déjà dépassée de ${eur(-room)}. Les ETF du plan passent d'abord, même si une société paraît intéressante.`}
        </p>
        <Link href="/plan" className="btn btn-quiet mt-4">Voir le plan du mois</Link>
      </section>
      <Tip title="Tu débutes ? Tu peux te passer de cette page" className="mt-5">
        Avec tes ETF, tu possèdes déjà un morceau de la plupart de ces sociétés. Choisir soi-même ses actions demande du temps,
        et même les professionnels font rarement mieux qu&apos;un simple ETF sur la durée.
      </Tip>

      <section className="mt-8">
        <h2 className="h2">{open ? "À étudier en priorité" : "À étudier quand tu auras la place"}</h2>
        <p className="mt-1 max-w-[70ch] text-muted">
          Six critères sur six, un secteur que tu n&apos;as pas encore, et une part à moins de {eur(maxLine)} ({pct(MAX_LINE)} de
          ton PEA).
        </p>
        {picks.length ? (
          <ul className="mt-4 grid gap-5 md:grid-cols-3">
            {picks.map((i) => (
              <li key={i.ticker} className="card">
                <h3 className="font-semibold">{i.name}</h3>
                <p className="text-sm text-muted">{i.sector} · {i.ticker}</p>
                <p className="mt-3 text-2xl font-semibold">{eurPrice(i.price)}</p>
                <dl className="mt-3 text-[0.9375rem]">
                  {[
                    ["Prix / bénéfice attendu", i.per === null ? "–" : times(i.per)],
                    ["Croissance attendue", i.growth === null ? "–" : pctSigned(i.growth)],
                    ["Objectif des analystes", i.upside === null ? "–" : pctSigned(i.upside)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3 border-t border-line py-2">
                      <dt className="text-muted">{label}</dt>
                      <dd className="tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3">Aucune société ne remplit toutes ces conditions aujourd&apos;hui. Ne rien acheter est la bonne réponse.</p>
        )}
        <p className="mt-4 max-w-[70ch] text-muted">
          Ce filtre ne lit pas l&apos;actualité, et les analystes sont souvent trop optimistes. Avant d&apos;acheter, lis les
          derniers résultats de la société et vérifie qu&apos;elle est bien éligible au PEA sur Fortuneo. Ajoute-la ensuite
          dans <Link href="/strategie" className="text-accent underline underline-offset-2">Stratégie</Link> avec une cible.
        </p>
      </section>

      {owned.length > 0 && (
        <section className="card mt-8">
          <h2 className="h2 mb-2">Tes actions face aux mêmes critères</h2>
          <IdeaTable rows={owned} />
          <p className="mt-3 max-w-[70ch] text-muted">
            Un critère manqué n&apos;est pas un signal de vente : il indique seulement que le site ne la proposerait pas à
            l&apos;achat aujourd&apos;hui.
          </p>
        </section>
      )}

      <section className="card mt-5">
        <h2 className="h2 mb-2">
          {passing.length} société{passing.length > 1 ? "s" : ""} sur {ranked.length} {passing.length > 1 ? "remplissent" : "remplit"} les six critères
        </h2>
        <IdeaTable rows={passing} />
        <details className="mt-4">
          <summary className="text-muted hover:text-ink">Voir les {ranked.length - passing.length} autres et ce qui leur manque</summary>
          <div className="mt-2"><IdeaTable rows={ranked.slice(passing.length)} /></div>
        </details>
      </section>

      <section className="mt-8">
        <h2 className="h2 mb-2">Les six critères</h2>
        <dl className="grid gap-x-8 md:grid-cols-2">
          {CRITERIA.map(([label, detail]) => (
            <div key={label} className="border-t border-line py-3">
              <dt className="font-medium">{label}</dt>
              <dd className="text-muted">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

const times = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} fois`;

function IdeaTable({ rows }: { rows: Idea[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            <th>Société</th>
            <th className="n">Cours</th>
            <th className="n"><Help term="per">Prix / bénéfice attendu</Help></th>
            <th className="n"><Help term="croissance" /></th>
            <th className="n"><Help term="objectif" /></th>
            <th className="n">Critères</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.ticker}>
              <td className="min-w-52">
                <span className="font-medium">{i.name}</span>
                <span className="block text-sm text-muted">{i.sector}</span>
                {score(i) < CRITERIA.length && <span className="block text-sm">Manque : {missed(i)}</span>}
              </td>
              <td className="n">{eurPrice(i.price)}</td>
              <td className="n">{i.per === null ? "–" : times(i.per)}</td>
              <td className="n">{i.growth === null ? "–" : pctSigned(i.growth)}</td>
              <td className="n">{i.upside === null ? "–" : pctSigned(i.upside)}</td>
              <td className="n">{score(i)} / {CRITERIA.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
