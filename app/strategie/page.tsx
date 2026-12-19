import type { Metadata } from "next";
import { Suspense } from "react";
import { addAsset } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { Help } from "@/components/help";
import { Simulator } from "@/components/simulator";
import { StrategyEditor } from "@/components/strategy-editor";
import { Tip } from "@/components/tip";
import { Loading, MissingQuotes, PageTitle, SheetSync } from "@/components/ui";
import { eur, eur0, formatDay, pct } from "@/lib/format";
import { loadDashboard } from "@/lib/store";

export const metadata: Metadata = { title: "Stratégie" };

const RULES = [
  ["Acheter ce qui manque", "Ton argent va d'abord à la ligne la plus en retard sur sa cible."],
  ["Laisser une marge de 10 %", "Une ligne proche de sa cible reste en « Conserver ». Au-delà, le site dit de ne plus en racheter."],
  ["Ne pas vendre pour rééquilibrer", "Tes versements corrigent les écarts, sans frais de vente."],
  ["Limiter chaque action", "Une entreprise seule peut chuter sans se relever. 5 à 8 % par action, c'est un bon maximum."],
];

export default function Page() {
  return (
    <>
      <PageTitle title="Stratégie">
        Ici, tu décides comment répartir ton argent. Le plan du mois s&apos;occupe du reste.
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Strategy />
      </Suspense>
    </>
  );
}

async function Strategy() {
  const { portfolio: p, summary: s, sync, today } = await loadDashboard();
  const { fees, account } = p;
  const fiveYears = `${Number(account.openedOn.slice(0, 4)) + 5}${account.openedOn.slice(4)}`;
  const brokerage = fees.brokerRate.toLocaleString("fr-FR", { style: "percent", maximumFractionDigits: 2 });
  const details = [
    ["Banque", account.bank],
    ["Ouvert le", formatDay(account.openedOn)],
    ["Code parrainage", account.referral],
    ["Courtage", `1er ordre du mois offert jusqu'à ${eur(fees.freeOrderMax)}, puis ${brokerage}`],
    ["Taxe sur les actions françaises", `${pct(fees.fttRate)} à l'achat`],
    ["Cap des 5 ans", formatDay(fiveYears)],
  ];
  const held = new Set(s.positions.filter((x) => x.qty > 0).map((x) => x.asset.id));
  const rows = p.assets.map(({ id, short, ticker, kind, zone, target }) => ({ id, short, ticker, kind, zone, target, held: held.has(id) }));
  const months = Math.max(1, (Date.parse(today) - Date.parse(account.openedOn)) / (30.44 * 86_400_000));
  return (
    <>
      <SheetSync sync={sync} />
      <MissingQuotes names={s.positions.filter((x) => !x.live).map((x) => x.asset.short)} />
      <StrategyEditor rows={rows} />
      <Tip title="Es-tu à l'aise avec une grosse baisse ?" className="mt-5">
        Une fois tout investi, si la bourse perd 30 %, tes {eur0(s.total)} deviennent {eur0(s.total * 0.7)} sur l&apos;écran.
        C&apos;est déjà arrivé plusieurs fois, et ça arrivera encore. Si ce chiffre t&apos;empêche de dormir, verse moins sur le PEA
        et garde plus sur un livret.
      </Tip>
      <div className="mt-5">
        <Simulator start={s.total} deposited={s.deposits} monthly={Math.max(10, Math.round(s.deposits / months / 10) * 10)} />
      </div>
      <div className="mt-8 grid items-start gap-x-5 gap-y-8 lg:grid-cols-2">

        <section className="card">
          <h2 className="h2">Ajouter un actif</h2>
          <p className="mt-1 mb-4 text-muted">
            Tu n&apos;en as pas besoin pour commencer : tes trois <Help term="etf">ETF</Help> couvrent déjà l&apos;essentiel. Si tu en
            ajoutes un, vérifie d&apos;abord sur Fortuneo qu&apos;il est éligible au PEA.
          </p>
          <ActionForm action={addAsset} submit="Ajouter l'actif" className="grid grid-cols-2 gap-4">
            <label className="field">
              Nom
              <input name="name" className="input" required />
            </label>
            <label className="field">
              Code Yahoo (ex. AI.PA)
              <input name="ticker" className="input" required />
            </label>
            <label className="field">
              Type
              <select name="kind" className="input">
                <option value="etf">ETF</option>
                <option value="action">Action</option>
              </select>
            </label>
            <label className="field">
              Zone
              <select name="zone" className="input">
                {["États-Unis", "Europe", "Émergents", "Monde", "Autre"].map((z) => <option key={z}>{z}</option>)}
              </select>
            </label>
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="ftt" className="size-4" />
              Grande action française, soumise à la taxe de {pct(fees.fttRate)}
            </label>
          </ActionForm>
        </section>

        <section>
          <h2 className="h2 mb-2">Les règles du plan</h2>
          <dl>
            {RULES.map(([t, d]) => (
              <div key={t} className="border-t border-line py-3">
                <dt className="font-medium">{t}</dt>
                <dd className="text-muted">{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className="h2 mb-2">Mon compte</h2>
          <dl>
            {details.map(([t, d]) => (
              <div key={t} className="flex flex-wrap justify-between gap-x-6 border-t border-line py-3">
                <dt className="text-muted">{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted">
            Avant le {formatDay(fiveYears)}, un retrait entraîne en principe la clôture du PEA et l&apos;impôt sur les gains.
            Après, les gains sont exonérés d&apos;impôt sur le revenu ; les prélèvements sociaux restent dus.
          </p>
        </section>
      </div>
    </>
  );
}
