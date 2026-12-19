import type { Metadata } from "next";
import { Suspense } from "react";
import { addCash, addOrder, connectSheet, deleteCash, deleteOrder, disconnectSheet } from "@/app/actions";
import { ActionForm, DeleteButton } from "@/components/forms";
import { AssetName, Loading, PageTitle, SheetSync } from "@/components/ui";
import { eur, eurPrice, formatDay } from "@/lib/format";
import { cashBalance } from "@/lib/portfolio";
import { loadPortfolio } from "@/lib/store";

export const metadata: Metadata = { title: "Ordres et versements" };

export default function Page({ searchParams }: PageProps<"/ordres">) {
  return (
    <>
      <PageTitle title="Ordres et versements">
        Chaque mois, note ton versement puis les ordres exécutés. Tout le reste se recalcule.
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Ledger searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Ledger({ searchParams }: Pick<PageProps<"/ordres">, "searchParams">) {
  const query = await searchParams;
  const { portfolio: p, sync, today } = await loadPortfolio();
  const assets = new Map(p.assets.map((a) => [a.id, a]));
  const orders = [...p.orders].sort((a, b) => b.date.localeCompare(a.date));
  const cash = [...p.cash].sort((a, b) => b.date.localeCompare(a.date));
  const [assetId, qty, price] = [one(query.actif), one(query.nombre), one(query.cours)];

  return (
    <>
      <SheetSync sync={sync} />
      <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
        {sync ? (
        <section className="card">
          <h2 className="h2">Relié à ton Google Sheet</h2>
          <p className="mt-1 mb-4 max-w-[60ch] text-muted">
            Les ordres et les dépôts viennent de ta feuille. Le site la relit à chaque ouverture de page et quand tu reviens
            sur cet onglet. Pour noter une vente, mets un nombre négatif.
          </p>
          <a href={sync.url} target="_blank" rel="noreferrer" className="btn mb-4">Ouvrir mon Google Sheet</a>
          <ActionForm action={disconnectSheet} submit="Détacher" quiet>{null}</ActionForm>
        </section>
        ) : (
        <section className="card">
          <h2 className="h2 mb-4">Ajouter un ordre</h2>
          <ActionForm key={`${assetId}-${qty}-${price}`} action={addOrder} submit="Enregistrer l'ordre" className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <label className="field col-span-2">
              Actif
              <select name="assetId" className="input" defaultValue={assets.has(assetId) ? assetId : ""} required>
                <option value="" disabled>Choisir</option>
                {p.assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label className="field">
              Sens
              <select name="side" className="input">
                <option value="achat">Achat</option>
                <option value="vente">Vente</option>
              </select>
            </label>
            <label className="field">
              Date
              <input type="date" name="date" className="input" defaultValue={today} max={today} required />
            </label>
            <label className="field">
              Cours (€)
              <input name="price" inputMode="decimal" className="input" defaultValue={price.replace(".", ",")} required />
            </label>
            <label className="field">
              Nombre
              <input name="qty" inputMode="numeric" className="input" defaultValue={qty} required />
            </label>
            <label className="field col-span-2 sm:col-span-3">
              Frais (€), laisse vide pour une estimation
              <input name="fee" inputMode="decimal" className="input sm:max-w-40" />
            </label>
          </ActionForm>
        </section>
        )}

        <section className="card">
          <h2 className="h2">{sync ? "Ajouter un dividende" : "Ajouter un versement"}</h2>
          <p className="mt-1 mb-4 text-muted">
            Espèces disponibles : <b className="font-semibold text-ink">{eur(cashBalance(p.orders, p.cash))}</b>
          </p>
          <ActionForm action={addCash} submit="Enregistrer" className="grid grid-cols-2 gap-4">
            {sync ? (
              <input type="hidden" name="kind" value="dividende" />
            ) : (
              <label className="field">
                Type
                <select name="kind" className="input">
                  <option value="versement">Versement</option>
                  <option value="dividende">Dividende reçu</option>
                </select>
              </label>
            )}
            <label className="field">
              Montant (€)
              <input name="amount" inputMode="decimal" className="input" required />
            </label>
            <label className="field">
              Date
              <input type="date" name="date" className="input" defaultValue={today} max={today} required />
            </label>
          </ActionForm>
        </section>
      </div>

      {!sync && (
        <section className="card mt-5">
          <h2 className="h2">Relier mon Google Sheet</h2>
          <p className="mt-1 mb-4 max-w-[75ch] text-muted">
            Dans Google Sheets, clique sur Partager, puis choisis « Tous les utilisateurs disposant du lien » en Lecteur.
            Toute personne qui a ce lien pourra lire la feuille. Ses ordres et ses dépôts remplaceront ceux du site ; une
            copie de sécurité est gardée dans le dossier data.
          </p>
          <ActionForm action={connectSheet} submit="Relier">
            <label className="field">
              Lien de la feuille
              <input name="url" type="url" className="input" placeholder="https://docs.google.com/spreadsheets/d/…" required />
            </label>
          </ActionForm>
        </section>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
        <section className="card">
          <h2 className="h2 mb-2">Historique des ordres</h2>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Actif</th>
                  <th className="n">Cours</th>
                  <th className="n">Nombre</th>
                  <th className="n">Frais</th>
                  <th className="n">Total</th>
                  <th><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const a = assets.get(o.assetId)!;
                  return (
                    <tr key={o.id}>
                      <td className="whitespace-nowrap">{formatDay(o.date)}</td>
                      <td>
                        <AssetName asset={a} />
                        {o.side === "vente" && <span className="text-sm text-muted">Vente</span>}
                      </td>
                      <td className="n">{eurPrice(o.price)}</td>
                      <td className="n">{o.qty}</td>
                      <td className="n">{o.fee ? eur(o.fee) : "–"}</td>
                      <td className="n font-medium">{eur(o.price * o.qty + (o.side === "achat" ? o.fee : -o.fee))}</td>
                      <td className="n">
                        {!sync && <DeleteButton action={deleteOrder.bind(null, o.id)} label={`${o.qty} ${a.short}, ${formatDay(o.date)}`} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Versements et dividendes</h2>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th className="n">Montant</th>
                  <th><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {cash.map((m) => (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap">{formatDay(m.date)}</td>
                    <td>{m.kind === "versement" ? "Versement" : "Dividende"}</td>
                    <td className="n font-medium">{eur(m.amount)}</td>
                    <td className="n">
                      {(!sync || m.kind === "dividende") && (
                        <DeleteButton action={deleteCash.bind(null, m.id)} label={`${eur(m.amount)}, ${formatDay(m.date)}`} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
