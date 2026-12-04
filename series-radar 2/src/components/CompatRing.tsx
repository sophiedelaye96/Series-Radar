import clsx from "clsx";

/**
 * Score de compatibilité : un arc de radar. L'arc se remplit en proportion du score ;
 * la grande version (hero) fait un unique balayage à l'ouverture.
 */
export function CompatRing({ score, size = 44, sweep = false, className }: { score: number; size?: number; sweep?: boolean; className?: string }) {
  const stroke = size >= 80 ? 5 : 3.5;
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const len = (Math.max(0, Math.min(99, score)) / 100) * c;
  const id = `g${size}`;
  const tone = score >= 85 ? "text-fg" : score >= 65 ? "text-fg/90" : "text-muted";
  return (
    <div className={clsx("grid shrink-0 place-items-center rounded-full bg-ink/85 backdrop-blur", className)} style={{ width: size, height: size }} title={`Compatibilité : ${score} %`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="col-start-1 row-start-1" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-violet)" />
            <stop offset="1" stopColor="var(--color-volt)" />
          </linearGradient>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-volt)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--color-volt)" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        {size >= 80 && <circle cx={size / 2} cy={size / 2} r={r * 0.55} fill="none" stroke="var(--color-line)" strokeWidth={1} />}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${len} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className={sweep ? "arc-in" : undefined}
          style={{ ["--arc-len" as string]: len } as React.CSSProperties}
        />
        {sweep && (
          <g className="radar-sweep">
            <path d={`M${size / 2} ${size / 2} L${size - stroke} ${size / 2} A${r} ${r} 0 0 0 ${size / 2 + r * Math.cos(-0.5)} ${size / 2 + r * Math.sin(-0.5)} Z`} fill={`url(#${id}s)`} />
          </g>
        )}
      </svg>
      <span className={clsx("col-start-1 row-start-1 font-semibold tabular-nums", tone, size >= 80 ? "text-2xl" : "text-[13px]")}>
        {score}
        <span className={clsx("font-medium text-dim", size >= 80 ? "text-sm" : "text-[9px]")}>%</span>
      </span>
    </div>
  );
}
