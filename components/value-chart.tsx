"use client";

import { useEffect, useRef, useState } from "react";
import { eur, eur0, eurSigned, formatDay, formatMonth } from "@/lib/format";
import type { HistoryPoint } from "@/lib/types";

const H = 260;
const M = { top: 12, right: 12, bottom: 26, left: 62 };

function niceTicks(min: number, max: number) {
  const raw = (max - min || 1) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let i = Math.floor(min / step); i <= Math.ceil(max / step); i++) ticks.push(i * step);
  return ticks;
}

const gain = (p: HistoryPoint) => p.value - p.deposits;

export function ValueChart({ points }: { points: HistoryPoint[] }) {
  const [mode, setMode] = useState<"gain" | "value">("gain");
  const [width, setWidth] = useState(720);
  const [active, setActive] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (points.length < 2)
    return <p className="text-muted">La courbe apparaîtra après ton premier versement et deux jours de bourse.</p>;

  const main = mode === "gain" ? gain : (p: HistoryPoint) => p.value;
  const values = mode === "gain" ? [0, ...points.map(gain)] : [0, ...points.flatMap((p) => [p.value, p.deposits])];
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
  const x = (i: number) => M.left + (i / (points.length - 1)) * (width - M.left - M.right);
  const y = (v: number) => M.top + (1 - (v - lo) / (hi - lo)) * (H - M.top - M.bottom);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(main(p)).toFixed(1)}`).join("");
  const steps = points
    .map((p, i) => (i ? `H${x(i).toFixed(1)}V${y(p.deposits).toFixed(1)}` : `M${x(0)},${y(p.deposits)}`))
    .join("");

  const months = points.flatMap((p, i) => (i && p.date.slice(0, 7) !== points[i - 1].date.slice(0, 7) ? [i] : []));
  const every = Math.ceil(months.length / Math.max(2, Math.floor((width - M.left) / 64)));
  const monthEnds = points.filter((p, i) => p.date.slice(0, 7) !== points[i + 1]?.date.slice(0, 7)).reverse();

  const last = points.length - 1;
  const shownIndex = active === null ? null : Math.min(active, last);
  const shown = shownIndex === null ? null : points[shownIndex];
  const shownX = x(shownIndex ?? last);
  const pick = (clientX: number) => {
    const left = box.current!.getBoundingClientRect().left;
    const t = (clientX - left - M.left) / (width - M.left - M.right);
    setActive(Math.round(Math.min(1, Math.max(0, t)) * last));
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Données affichées" className="inline-flex rounded-lg border border-line p-0.5 text-sm">
          {(["gain", "value"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className="rounded-md px-3 py-1.5 text-muted aria-pressed:bg-accent-soft aria-pressed:font-medium aria-pressed:text-accent"
            >
              {m === "gain" ? "Gain ou perte" : "Valeur du PEA"}
            </button>
          ))}
        </div>
        {mode === "value" && (
          <div className="flex gap-4 text-sm text-muted">
            <span className="flex items-center gap-2"><i className="h-0.5 w-4 bg-(--s1)" />Valeur</span>
            <span className="flex items-center gap-2"><i className="h-0.5 w-4 bg-(--s2)" />Versé</span>
          </div>
        )}
      </div>

      <div ref={box} className="relative">
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          className="block max-w-full touch-pan-y"
          role="img"
          tabIndex={0}
          aria-label={`${mode === "gain" ? "Gain ou perte" : "Valeur du PEA et versements"} depuis l'ouverture. Dernier point : ${eur(main(points[last]))}. Flèches gauche et droite pour parcourir.`}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (!d) return;
            e.preventDefault();
            setActive((a) => Math.min(last, Math.max(0, (a ?? last) + d)));
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--line)"} />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="12" fill="var(--muted)" className="tabular-nums">
                {eur0(t)}
              </text>
            </g>
          ))}
          {months.filter((_, i) => i % every === 0).map((i) => (
            <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="12" fill="var(--muted)">
              {formatMonth(points[i].date)}
            </text>
          ))}
          <path d={`${line}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`} fill="var(--s1)" opacity="0.1" />
          {mode === "value" && <path d={steps} fill="none" stroke="var(--s2)" strokeWidth="2" strokeLinejoin="round" />}
          <path d={line} fill="none" stroke="var(--s1)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {shown && <line x1={shownX} x2={shownX} y1={M.top} y2={H - M.bottom} stroke="var(--axis)" />}
          <circle cx={shownX} cy={y(main(shown ?? points[last]))} r="4.5" fill="var(--s1)" stroke="var(--surface)" strokeWidth="2" />
        </svg>
        {shown && (
          <div
            className="pointer-events-none absolute top-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-sm"
            style={shownX > width / 2 ? { right: width - shownX + 12 } : { left: shownX + 12 }}
          >
            <p className="text-muted">{formatDay(shown.date)}</p>
            <p><b className="font-semibold">{eurSigned(gain(shown))}</b> <span className="text-muted">gain ou perte</span></p>
            <p><b className="font-semibold">{eur(shown.value)}</b> <span className="text-muted">valeur</span></p>
            <p><b className="font-semibold">{eur(shown.deposits)}</b> <span className="text-muted">versé</span></p>
          </div>
        )}
      </div>

      <details className="mt-3 text-sm">
        <summary className="text-muted hover:text-ink">Voir les valeurs mois par mois</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="table">
            <thead>
              <tr><th>Fin de mois</th><th className="n">Versé</th><th className="n">Valeur</th><th className="n">Gain ou perte</th></tr>
            </thead>
            <tbody>
              {monthEnds.map((p) => (
                <tr key={p.date}>
                  <td>{formatDay(p.date)}</td>
                  <td className="n">{eur(p.deposits)}</td>
                  <td className="n">{eur(p.value)}</td>
                  <td className="n">{eurSigned(gain(p))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
