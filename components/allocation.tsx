import { pct } from "@/lib/format";
import type { Asset } from "@/lib/types";
import { slotColor } from "./ui";

type Row = { asset: Asset; weight: number; after?: number };

/** Une barre par ligne ; le trait vertical marque la cible. */
export function Allocation({ rows }: { rows: Row[] }) {
  const max = Math.max(0.1, ...rows.flatMap((r) => [r.weight, r.after ?? 0, r.asset.target / 100]));
  const width = (n: number) => `${(n / max) * 100}%`;
  return (
    <ul className="grid gap-4">
      {rows.map(({ asset, weight, after }) => (
        <li key={asset.id}>
          <div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-[0.9375rem]">
            <span className="font-medium">{asset.short}</span>
            <span className="text-muted tabular-nums">
              <span className="text-ink">{pct(weight)}</span>
              {after !== undefined && (
                <>
                  {" "}
                  puis <span className="text-ink">{pct(after)}</span>
                </>
              )}{" "}
              · cible {pct(asset.target / 100)}
            </span>
          </div>
          <div aria-hidden className="relative h-3">
            <div className="absolute inset-y-0 left-0 w-full rounded-r bg-plane" />
            {after !== undefined && (
              <div
                className="absolute inset-y-0 left-0 rounded-r opacity-40"
                style={{ width: width(after), background: slotColor(asset) }}
              />
            )}
            <div
              className="absolute inset-y-0 left-0 rounded-r"
              style={{ width: width(weight), background: slotColor(asset) }}
            />
            <div
              className="absolute -inset-y-1 w-0.5 -translate-x-full bg-ink ring-2 ring-surface"
              style={{ left: width(asset.target / 100) }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
