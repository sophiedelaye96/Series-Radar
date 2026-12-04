import { tmdbImage } from "@/lib/sources/tmdb";
import clsx from "clsx";

/** Affiche officielle (TMDB) ou, en mode démo, une affiche typographique clairement fictive. */
export function Poster({ path, name, size = "w342", className }: { path?: string | null; name: string; size?: "w185" | "w342" | "w500" | "w780"; className?: string }) {
  if (path?.startsWith("demo:")) {
    const hue = Number(path.slice(5)) || 240;
    return (
      <div
        className={clsx("relative flex aspect-[2/3] flex-col justify-end overflow-hidden rounded-[10px] p-3 grain", className)}
        style={{ background: `linear-gradient(160deg, hsl(${hue} 45% 32%) 0%, hsl(${(hue + 40) % 360} 35% 14%) 70%, #101116 100%)` }}
        role="img"
        aria-label={`Affiche fictive de ${name} (démo)`}
      >
        <span className="absolute left-2.5 top-2.5 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-semibold text-white/85">Démo</span>
        <span className="pr-10 font-display text-[1.45rem] leading-[1.05] text-white/95 [text-wrap:balance]">{name}</span>
      </div>
    );
  }
  const src = tmdbImage(path, size);
  if (!src)
    return (
      <div className={clsx("flex aspect-[2/3] items-end rounded-[10px] bg-panel p-3", className)} role="img" aria-label={`Pas d'affiche pour ${name}`}>
        <span className="font-display text-xl leading-tight text-muted">{name}</span>
      </div>
    );
  return <img src={src} alt={`Affiche de ${name}`} loading="lazy" decoding="async" className={clsx("aspect-[2/3] w-full rounded-[10px] bg-panel object-cover", className)} />;
}

export function Backdrop({ path, className }: { path?: string | null; className?: string }) {
  if (!path) return <div className={clsx("bg-ink-2", className)} />;
  if (path.startsWith("demo:")) {
    const hue = Number(path.slice(5)) || 240;
    return <div className={clsx("grain", className)} style={{ background: `radial-gradient(120% 90% at 75% 20%, hsl(${hue} 40% 26%) 0%, hsl(${(hue + 40) % 360} 30% 12%) 55%, #141519 100%)` }} />;
  }
  return <img src={tmdbImage(path, "w1280")!} alt="" className={clsx("object-cover", className)} />;
}
