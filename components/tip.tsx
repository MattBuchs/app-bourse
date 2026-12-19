export function Tip({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <aside className={`flex gap-3 rounded-xl bg-accent-soft px-4 py-3.5 ${className}`}>
      <svg aria-hidden viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7.5 14.5h5M8.5 17.5h3M10 2.5a5 5 0 0 0-3 9c.4.4.5.9.5 1.5v1.5h5V13c0-.6.1-1.1.5-1.5a5 5 0 0 0-3-9Z" />
      </svg>
      <div className="max-w-[75ch]">
        <p className="font-medium">{title}</p>
        <div className="mt-0.5">{children}</div>
      </div>
    </aside>
  );
}
