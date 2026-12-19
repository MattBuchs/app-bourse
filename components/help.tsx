"use client";

import { useId } from "react";
import { GLOSSARY, type Term } from "@/lib/glossary";

const WIDTH = 288;

/** Mot expliqué : un clic ouvre sa définition. */
export function Help({ term, children }: { term: Term; children?: React.ReactNode }) {
  const id = useId();
  const [title, text] = GLOSSARY[term];
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        className="cursor-help underline decoration-dotted decoration-1 underline-offset-4 hover:text-accent"
        onClick={(e) => {
          const box = document.getElementById(id);
          if (!box) return;
          const r = e.currentTarget.getBoundingClientRect();
          const width = Math.min(WIDTH, window.innerWidth - 16);
          box.style.width = `${width}px`;
          box.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - width - 8))}px`;
          const below = r.bottom + 160 < window.innerHeight;
          box.style.top = below ? `${r.bottom + 8}px` : "auto";
          box.style.bottom = below ? "auto" : `${window.innerHeight - r.top + 8}px`;
        }}
      >
        {children ?? title}
      </button>
      <span
        id={id}
        popover="auto"
        className="fixed inset-auto m-0 rounded-lg border border-line bg-surface p-4 text-left text-[0.9375rem] font-normal whitespace-normal text-ink shadow-md"
      >
        <b className="block font-semibold">{title}</b>
        <span className="mt-1 block">{text}</span>
      </span>
    </>
  );
}
