"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/types";

const OFFLINE: ActionResult = { ok: false, message: "Le site ne répond pas. Vérifie qu'il tourne, puis réessaie." };

type FormProps = {
  action: (f: FormData) => Promise<ActionResult>;
  submit: string;
  children: React.ReactNode;
  className?: string;
  /** Garde les valeurs affichées après un enregistrement réussi. */
  keep?: boolean;
  quiet?: boolean;
};

/** Garde la saisie en cas d'erreur et la vide après un enregistrement, sauf avec `keep`. */
export function ActionForm({ action, submit, children, className = "", keep = false, quiet = false }: FormProps) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        start(async () => {
          const r = await action(data).catch(() => OFFLINE);
          setResult(r);
          if (r.ok && !keep) form.reset();
        });
      }}
    >
      <div className={className}>{children}</div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button className={quiet ? "btn btn-quiet" : "btn"} disabled={pending}>{pending ? "Enregistrement…" : submit}</button>
        <p role="status" className={result?.ok ? "text-up" : "text-down"}>{!pending && result?.message}</p>
      </div>
    </form>
  );
}

export function DeleteButton({ action, label }: { action: () => Promise<ActionResult>; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Supprimer : ${label}`}
      title="Supprimer"
      className="-my-1 inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-plane hover:text-down disabled:opacity-50"
      onClick={() => {
        if (!window.confirm(`Supprimer « ${label} » ?`)) return;
        start(async () => {
          const r = await action().catch(() => OFFLINE);
          if (!r.ok) window.alert(r.message);
        });
      }}
    >
      <svg aria-hidden viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="m2 2 8 8M10 2l-8 8" />
      </svg>
    </button>
  );
}
