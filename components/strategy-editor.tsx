"use client";

import { useState } from "react";
import { saveTargets } from "@/app/actions";
import { review, suggest, type Answers, type TargetRow } from "@/lib/strategy";
import { ActionForm } from "./forms";

const QUESTIONS = [
  ["horizon", "Quand auras-tu besoin de cet argent ?", [["court", "Avant 5 ans"], ["moyen", "Dans 5 à 10 ans"], ["long", "Plus tard"]]],
  ["drop", "Ton PEA perd 30 % en quelques mois. Que fais-tu ?", [["vendre", "Je vends"], ["attendre", "J'attends"], ["racheter", "J'en rachète"]]],
  ["time", "As-tu envie de suivre des entreprises ?", [["non", "Non"], ["peu", "Un peu"], ["oui", "Oui, souvent"]]],
] as const;

const show = (n: number) => String(n).replace(".", ",");
const read = (s: string) => Number(s.replace(/\s/g, "").replace(",", ".")) || 0;

export function StrategyEditor({ rows }: { rows: TargetRow[] }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const current = rows.map((r) => ({ ...r, target: values[r.id] === undefined ? r.target : read(values[r.id]) }));
  const total = current.reduce((t, r) => t + r.target, 0);
  const full = Math.abs(total - 100) < 0.01;
  const remarks = review(current);
  const issues = remarks.filter((r) => !r.ok).length;
  const advice =
    answers.horizon && answers.drop && answers.time ? suggest(rows, answers as Answers) : null;
  const applied = advice !== null && current.every((r) => r.target === advice.targets[r.id]);

  return (
    <>
      <section className="card">
        <h2 className="h2">Trouver ma répartition en trois questions</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-3">
          {QUESTIONS.map(([name, label, options]) => (
            <fieldset key={name}>
              <legend className="mb-2 font-medium md:min-h-12">{label}</legend>
              {options.map(([value, text]) => (
                <label key={value} className="flex min-h-10 items-center gap-2.5">
                  <input
                    type="radio"
                    name={name}
                    className="size-4 accent-(--accent)"
                    checked={answers[name] === value}
                    onChange={() => setAnswers({ ...answers, [name]: value })}
                  />
                  {text}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        {advice ? (
          <div role="status" className="mt-5 border-t border-line pt-4">
            <p className="font-medium">Répartition conseillée</p>
            <p className="mt-1">{rows.map((r) => `${r.short} ${show(advice.targets[r.id])} %`).join(" · ")}</p>
            {advice.notes.map((n) => <p key={n} className="mt-2 max-w-[75ch] text-muted">{n}</p>)}
            <button
              type="button"
              className="btn mt-4"
              disabled={applied}
              onClick={() => setValues(Object.fromEntries(rows.map((r) => [r.id, show(advice.targets[r.id])])))}
            >
              {applied ? "Cases remplies, enregistre plus bas" : "Remplir les cases avec ces chiffres"}
            </button>
          </div>
        ) : (
          <p className="mt-4 border-t border-line pt-4 text-muted">Réponds aux trois questions pour voir une proposition.</p>
        )}
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="h2">Mes cibles</h2>
          <p className="mt-1 mb-3 text-muted">Sur 100 € investis, combien veux-tu mettre dans chaque ligne ?</p>
          <ActionForm action={saveTargets} submit="Enregistrer les cibles" keep>
            {current.map((r) => (
              <label key={r.id} className="flex items-center justify-between gap-4 border-b border-line py-2">
                {r.short}
                <span className="flex items-center gap-2">
                  <input
                    name={`target-${r.id}`}
                    inputMode="decimal"
                    className="input w-20 text-right tabular-nums"
                    value={values[r.id] ?? show(r.target)}
                    onChange={(e) => setValues({ ...values, [r.id]: e.target.value })}
                  />
                  %
                </span>
              </label>
            ))}
            <p className="flex justify-between pt-3 font-medium">
              Total
              <span className={full ? "" : "text-down"}>
                {total.toLocaleString("fr-FR")} %{!full && ", il faut 100 %"}
              </span>
            </p>
          </ActionForm>
        </section>

        <section className="card" aria-live="polite">
          <h2 className="h2">
            {!full
              ? "Mon avis sur ces chiffres"
              : issues === 0
                ? "Cette répartition est solide"
                : `Bonne base, ${issues} point${issues > 1 ? "s" : ""} à améliorer`}
          </h2>
          {full ? (
            <ul className="mt-2">
              {[...remarks].sort((a, b) => Number(a.ok) - Number(b.ok)).map((r) => (
                <li key={r.title} className="flex gap-3 border-b border-line py-3 last:border-0">
                  <svg aria-hidden viewBox="0 0 16 16" className={`mt-1 size-4 shrink-0 ${r.ok ? "text-up" : "text-accent"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={r.ok ? "m3 8.5 3.5 3.5L13 4.5" : "M8 3v6M8 12.5v.01"} />
                  </svg>
                  <div>
                    <p className="font-medium">{r.title}</p>
                    <p className="text-muted">{r.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">Arrive d&apos;abord à un total de 100 %, et l&apos;avis s&apos;affichera ici.</p>
          )}
        </section>
      </div>
    </>
  );
}
