import type { Verdict } from "@/lib/advice";
import type { Asset, Sync } from "@/lib/types";
import { RefreshOnFocus } from "./refresh-on-focus";

export const slotColor = (a: Asset) => `var(--s${a.slot})`;

export function AssetName({ asset, full = false }: { asset: Asset; full?: boolean }) {
  return (
    <span className="flex items-baseline gap-2">
      <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: slotColor(asset) }} />
      <span className="min-w-0">
        <span className="font-medium">{asset.short}</span>
        {full && asset.name !== asset.short && <span className="block text-sm text-muted">{asset.name}</span>}
      </span>
    </span>
  );
}

const VERDICTS: Record<Verdict, [icon: string, label: string, style: string]> = {
  renforcer: ["M6 10V2M2.5 5.5 6 2l3.5 3.5", "Renforcer", "bg-accent-soft text-accent"],
  conserver: ["M2 4.5h8M2 7.5h8", "Conserver", "border border-line text-muted"],
  pause: ["M4 2.5v7M8 2.5v7", "Ne pas racheter", "bg-warn-soft text-ink"],
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const [icon, label, style] = VERDICTS[verdict];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap ${style}`}>
      <svg aria-hidden viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d={icon} />
      </svg>
      {label}
    </span>
  );
}

/** Valeur signée : le signe porte le sens, la couleur le renforce. */
export function Signed({ value, children }: { value: number; children: React.ReactNode }) {
  return <span className={value > 0 ? "text-up" : value < 0 ? "text-down" : undefined}>{children}</span>;
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <p className="mt-1 max-w-[65ch] text-muted">{children}</p>}
    </div>
  );
}

export function Loading() {
  return (
    <p role="status" className="py-16 text-center text-muted">
      Chargement des cours…
    </p>
  );
}

export function MissingQuotes({ names }: { names: string[] }) {
  if (!names.length) return null;
  return (
    <p role="status" className="mb-4 rounded-lg bg-warn-soft px-4 py-3">
      Cours indisponible pour {names.join(", ")}. Le calcul utilise ton dernier prix d&apos;achat en attendant :
      recharge la page dans une minute avant de passer un ordre.
    </p>
  );
}

/** Suit le Google Sheet et ne s'affiche que s'il y a quelque chose à corriger. */
export function SheetSync({ sync }: { sync: Sync }) {
  if (!sync) return null;
  return (
    <>
      <RefreshOnFocus />
      {(sync.error || sync.warnings.length > 0) && (
        <div role="status" className="mb-4 rounded-lg bg-warn-soft px-4 py-3">
          {sync.error ? (
            <p>Google Sheet non lu, le site affiche les dernières données connues. {sync.error}</p>
          ) : (
            sync.warnings.map((w) => <p key={w}>{w}</p>)
          )}
          <a href={sync.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">Ouvrir le Google Sheet</a>
        </div>
      )}
    </>
  );
}
