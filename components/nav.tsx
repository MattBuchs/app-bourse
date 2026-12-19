"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Tableau de bord"],
  ["/plan", "Plan du mois"],
  ["/idees", "Idées d'actions"],
  ["/ordres", "Ordres et versements"],
  ["/strategie", "Stratégie"],
  ["/astuces", "Astuces"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-4 sm:px-6">
        <span className="pt-3 font-semibold sm:pt-0">Suivi PEA</span>
        <nav aria-label="Navigation principale" className="-mx-2 flex overflow-x-auto">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className="border-b-2 border-transparent px-2 py-3.5 text-[0.9375rem] whitespace-nowrap text-muted -outline-offset-2 hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink sm:px-3"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
