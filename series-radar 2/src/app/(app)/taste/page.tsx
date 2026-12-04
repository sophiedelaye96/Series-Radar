import { requireOnboardedUser } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { db, parseJson, t } from "@/lib/db";
import { isAiEnabled } from "@/lib/env";
import type { TasteTrait } from "@/lib/ai/claude";
import { buildEngine } from "@/lib/reco/sections";
import { TasteEditor } from "@/components/TasteEditor";
import { TasteRefresh } from "@/components/TasteRefresh";

export const metadata = { title: "Mes goûts" };
export const dynamic = "force-dynamic";

const KIND_TITLES: [string, string][] = [
  ["trait", "Ambiance, rythme, narration"],
  ["genre", "Genres"],
  ["theme", "Thèmes"],
  ["creator", "Créateurs"],
  ["cast", "Interprètes"],
  ["country", "Origines"],
];

export default async function Taste() {
  const user = await requireOnboardedUser();
  const { engine, ctx } = await buildEngine(user.id);
  const summary = engine.profileSummary(6);
  const portrait = await db.select().from(t.tasteProfiles).where(eq(t.tasteProfiles.userId, user.id)).get();
  const traits = parseJson<TasteTrait[]>(portrait?.traitsJson, []);

  return (
    <div className="px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12">
      <h1 className="font-display text-[2.6rem] leading-none sm:text-5xl">Mes goûts</h1>
      <p className="mt-2 max-w-[62ch] text-muted">Ce que le radar a compris de toi, et tout ce que tu peux ajuster à la main.</p>

      <section className="mt-10 grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-2xl border border-line bg-ink-2 p-6">
          <h2 className="font-display text-3xl">Ton portrait</h2>
          {isAiEnabled() ? (
            portrait ? (
              <>
                <p className="mt-3 max-w-[65ch] font-display text-xl leading-snug text-fg/90">{portrait.summary}</p>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  {traits.map((t) => (
                    <div key={t.label}>
                      <dt className="font-semibold">{t.label}</dt>
                      <dd className="mt-0.5 text-sm text-muted">{t.detail}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 text-xs text-dim">Établi à partir de {portrait.basedOn} séries aimées.</p>
              </>
            ) : (
              <p className="mt-3 text-muted">L&apos;IA peut analyser ce qui relie les séries que tu aimes, au-delà des genres.</p>
            )
          ) : (
            <p className="mt-3 text-sm text-muted">
              Le portrait rédigé par l&apos;IA est désactivé. Ajoute <code className="rounded bg-black/30 px-1">ANTHROPIC_API_KEY</code> dans <code className="rounded bg-black/30 px-1">.env</code> pour l&apos;activer, ainsi que l&apos;analyse fine de l&apos;ambiance et du rythme de chaque série.
            </p>
          )}
          {isAiEnabled() && <TasteRefresh hasPortrait={!!portrait} />}
        </div>

        <div className="rounded-2xl border border-line p-6">
          <h2 className="font-display text-3xl">Ce que le radar retient</h2>
          <p className="mt-1 text-sm text-muted">Dimensions les plus fortes de ton profil, calculées à partir de tes séries, notes et retours.</p>
          <div className="mt-5 space-y-4">
            {KIND_TITLES.map(([kind, title]) => {
              const items = summary[kind as keyof typeof summary];
              if (!items?.length) return null;
              const max = items[0].weight;
              return (
                <div key={kind}>
                  <h3 className="text-[13px] text-dim">{title}</h3>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {items.map((i) => (
                      <li key={i.label} className="rounded-full border border-line px-2.5 py-0.5 text-[13px]" style={{ opacity: 0.45 + 0.55 * (i.weight / max) }}>
                        {i.label}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {!Object.keys(summary).length && <p className="text-sm text-muted">Pas encore assez d&apos;informations. Ajoute et note des séries.</p>}
          </div>
        </div>
      </section>

      <TasteEditor region={user.region} prefs={ctx.prefs} />
    </div>
  );
}
