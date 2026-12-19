"use client";

import Link from "next/link";
import { useState } from "react";
import { buildPlan } from "@/lib/advice";
import { eur, eurPrice } from "@/lib/format";
import type { Fees, Summary } from "@/lib/types";
import { Allocation } from "./allocation";
import { Help } from "./help";
import { AssetName } from "./ui";

type Props = { summary: Summary; fees: Fees; freeAvailable: boolean; nextMonth: string; sheetUrl?: string };

const toInput = (n: number) => (Math.floor(n * 100 + 1e-6) / 100).toFixed(2).replace(".", ",");

export function Planner({ summary: s, fees, freeAvailable, nextMonth, sheetUrl }: Props) {
  const full = Math.max(0, s.cash);
  const [text, setText] = useState(toInput(full));
  const parsed = Number(text.replace(/\s/g, "").replace(",", "."));
  const valid = text.trim() !== "" && Number.isFinite(parsed) && parsed >= 0;
  const budget = valid ? parsed : 0;
  const plan = buildPlan(s, fees, budget, freeAvailable);
  const saving = freeAvailable ? 0 : plan.fees - buildPlan(s, fees, budget, true).fees;
  const bought = new Map(plan.lines.map((l) => [l.asset.id, l.amount]));
  const presets = [["Tout", full], ["La moitié", full / 2], ["Un tiers", full / 3]] as const;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
      <section className="card">
        <h2 className="h2">Mes ordres à passer</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="field w-40">
            Budget du mois (€)
            <input className="input" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!valid} />
          </label>
          <div className="flex gap-2">
            {presets.map(([label, n]) => (
              <button key={label} type="button" className="btn btn-quiet px-3" onClick={() => setText(toInput(n))}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {!valid && <p role="alert" className="mt-2 text-down">Indique un montant, par exemple 250.</p>}
        {valid && parsed > s.cash + 0.005 && (
          <p className="mt-2 text-muted">
            Tu as {eur(s.cash)} disponibles : le plan s&apos;arrête là. Ajoute ton versement pour aller plus loin.
          </p>
        )}

        {plan.lines.length ? (
          <>
            <ol className="mt-4">
              {plan.lines.map((l) => (
                <li key={l.asset.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-4">
                  <div className="min-w-0">
                    <p className="flex items-baseline gap-2 text-lg">
                      <AssetName asset={l.asset} />
                      <span className="text-muted">×</span>
                      <b className="font-semibold">{l.qty}</b>
                    </p>
                    <p className="text-sm text-muted">
                      {l.asset.ticker.replace(".PA", "")} à environ {eurPrice(l.price)} ·{" "}
                      {!l.free
                        ? `frais ${eur(l.fee)}`
                        : l.fee
                          ? `courtage offert, taxe ${eur(l.fee)}, à passer en premier`
                          : "courtage offert, à passer en premier"}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-lg font-medium tabular-nums">{eur(l.amount)}</span>
                    {!sheetUrl && (
                      <Link className="btn btn-quiet px-3 text-sm" href={`/ordres?actif=${l.asset.id}&nombre=${l.qty}&cours=${l.price}`}>
                        Enregistrer
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <p className="border-t border-line pt-4">
              Total <b className="font-semibold">{eur(plan.spent)}</b>, dont {eur(plan.fees)} de <Help term="courtage">frais</Help>. Il restera {eur(plan.left)}.
            </p>
            {saving >= 0.01 && (
              <p className="mt-2 text-muted">
                Ton ordre offert du mois est déjà utilisé. En attendant le {nextMonth}, tu économiserais {eur(saving)}.
              </p>
            )}
            <p className="mt-2 text-muted">
              Passe ces ordres chez Fortuneo, à cours limité près du prix affiché, puis note-les{" "}
              {sheetUrl ? "dans ton Google Sheet" : "ici"} avec le prix réel.
            </p>
            {sheetUrl && (
              <a href={sheetUrl} target="_blank" rel="noreferrer" className="btn btn-quiet mt-3">Ouvrir mon Google Sheet</a>
            )}
          </>
        ) : (
          valid && <p className="mt-4 border-t border-line pt-4 text-muted">Ce budget ne suffit pas pour acheter une part utile.</p>
        )}
      </section>

      <section className="card">
        <h2 className="h2">Après ces achats</h2>
        <p className="mt-1 mb-5 text-muted">Barre pleine : aujourd&apos;hui. Barre claire : après le plan. Trait : ta cible.</p>
        <Allocation
          rows={s.positions.map((p) => ({
            asset: p.asset,
            weight: p.weight,
            after: bought.has(p.asset.id) ? (p.value + bought.get(p.asset.id)!) / s.total : undefined,
          }))}
        />
      </section>
    </div>
  );
}
