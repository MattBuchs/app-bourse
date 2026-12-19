"use client";

import { useState } from "react";
import { eur0 } from "@/lib/format";
import { project } from "@/lib/strategy";

const SCENARIOS = [["Années difficiles", 0.02], ["Années moyennes", 0.05], ["Bonnes années", 0.08]] as const;

export function Simulator({ start, deposited, monthly }: { start: number; deposited: number; monthly: number }) {
  const [amount, setAmount] = useState(String(monthly));
  const [years, setYears] = useState(10);
  const m = Math.min(100_000, Math.max(0, Number(amount.replace(/\s/g, "").replace(",", ".")) || 0));
  return (
    <section className="card">
      <h2 className="h2">Et si je continue chaque mois ?</h2>
      <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
        <label className="field w-40">
          Versement par mois (€)
          <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="field w-full max-w-72">
          Pendant {years} an{years > 1 ? "s" : ""}
          <input type="range" min={1} max={30} value={years} onChange={(e) => setYears(Number(e.target.value))} className="h-10 w-full accent-(--accent)" />
        </label>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 md:grid-cols-4">
        <div>
          <dt className="text-sm text-muted">Tu auras versé</dt>
          <dd className="mt-0.5 text-xl font-semibold">{eur0(deposited + m * 12 * years)}</dd>
        </div>
        {SCENARIOS.map(([label, rate]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label} (+{rate * 100} % par an)</dt>
            <dd className="mt-0.5 text-xl font-semibold">{eur0(project(start, m, years, rate))}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 max-w-[75ch] text-muted">
        Ce sont des hypothèses, pas des promesses : en vrai, certaines années finissent en forte baisse. L&apos;inflation
        n&apos;est pas déduite.
      </p>
    </section>
  );
}
