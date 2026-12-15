export function Isotipo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-primary" />
      <g
        fill="none"
        className="stroke-primary-foreground"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 46a20 20 0 0 1 40 0z" />
        <path d="M32 26 22 46M32 26l10 20M16 36l16-10 16 10" />
      </g>
      <circle cx="46" cy="18" r="4" className="fill-terracota" />
    </svg>
  );
}

export function Marca() {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Isotipo className="size-9 shrink-0" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-display text-lg font-semibold text-foreground">
          Big Bang
        </span>
        <span className="block truncate text-[0.65rem] font-medium uppercase tracking-[0.22em] text-terracota-profundo">
          Nature Stays
        </span>
      </span>
    </span>
  );
}
