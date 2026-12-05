export function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden>
        <path d="M25 13l7 6 7-6" fill="none" stroke="var(--color-fg)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="9" y="19" width="46" height="34" rx="9" fill="var(--color-ink-2)" stroke="var(--color-fg)" strokeWidth="3" />
        <path d="M32 37h15a15 15 0 0 0-4.4-10.6z" fill="var(--color-violet)" fillOpacity=".55" />
        <line x1="32" y1="37" x2="47" y2="37" stroke="var(--color-volt)" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="40" cy="30.5" r="2.2" fill="var(--color-volt)" />
        <circle cx="32" cy="37" r="1.8" fill="var(--color-fg)" />
      </svg>
      <span className={`font-display leading-none tracking-[0.01em] ${compact ? "text-[1.45rem]" : "text-[1.6rem]"}`}>Series Radar</span>
    </span>
  );
}
