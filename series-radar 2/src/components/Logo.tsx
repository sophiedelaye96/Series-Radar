export function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-line)" strokeWidth="4" />
        <circle cx="32" cy="32" r="13" fill="none" stroke="var(--color-line)" strokeWidth="4" />
        <path d="M32 6a26 26 0 0 1 25 33" fill="none" stroke="url(#lg)" strokeWidth="5" strokeLinecap="round" />
        <circle cx="32" cy="32" r="4.5" fill="var(--color-fg)" />
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-violet)" />
            <stop offset="1" stopColor="var(--color-volt)" />
          </linearGradient>
        </defs>
      </svg>
      <span className={`font-display leading-none tracking-[0.01em] ${compact ? "text-[1.45rem]" : "text-[1.6rem]"}`}>Series Radar</span>
    </span>
  );
}
