import Link from "next/link";
import { requireOnboardedUser } from "@/lib/auth";
import { CompatRing } from "@/components/CompatRing";
import { FeedbackBar } from "@/components/FeedbackBar";
import { Backdrop } from "@/components/Poster";
import { Rail } from "@/components/Rail";
import { SeedRunner } from "@/components/SeedRunner";
import { SEED_STEPS } from "@/lib/radar/seed";
import { formatDate, formatDateShort, rating, relativeDay } from "@/lib/format";
import { buildDashboard } from "@/lib/reco/sections";
import { toCard } from "@/lib/view";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ calibrage?: string }> }) {
  const user = await requireOnboardedUser();
  const d = await buildDashboard(user.id);
  const autoSeed = (await searchParams).calibrage === "1" || d.forYou.length < 6;
  const r = user.region;
  const hero = d.hero ? toCard(d.hero, r) : null;
  const heroShow = d.hero?.show;
  const hour = new Date().getHours();
  const hello = hour < 6 ? "Bonne nuit" : hour < 18 ? "Bonjour" : "Bonsoir";

  return (
    <div>
      {autoSeed && <SeedRunner steps={SEED_STEPS} auto />}
      {hero && heroShow ? (
        <section className="relative isolate overflow-hidden">
          <Backdrop path={heroShow.backdropPath} className="absolute inset-0 -z-10 h-full w-full opacity-60" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/75 to-ink/10 lg:bg-gradient-to-r lg:from-ink lg:via-ink/85 lg:to-ink/20" />
          <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-ink to-transparent" />
          <div className="flex flex-col gap-6 px-4 pb-8 pt-14 sm:px-8 sm:pt-28 lg:flex-row lg:items-end lg:gap-8 lg:px-12 lg:pb-14 lg:pt-20">
            <div className="max-w-2xl flex-1">
              <p className="text-[13px] text-muted sm:text-sm">
                {hello}
                {user.name ? ` ${user.name}` : ""}. Ta meilleure correspondance :
              </p>
              <div className="mt-2 flex items-end justify-between gap-4 lg:block">
                <h1 className="font-display text-[2.75rem] leading-[0.95] [text-wrap:balance] sm:text-7xl">
                  <Link href={`/series/${hero.id}`} className="hover:text-white">
                    {hero.name}
                  </Link>
                </h1>
                <CompatRing score={hero.score} size={64} sweep className="mb-1 lg:hidden" />
              </div>
              <p className="mt-3 text-[13px] text-muted sm:text-sm">
                {[hero.year, hero.genres.slice(0, 2).map((g) => g.label).join(" et "), hero.platforms[0], hero.voteAverage ? `${rating(hero.voteAverage)}/10` : null].filter(Boolean).join(", ")}
              </p>
              {heroShow.overview && <p className="mt-4 line-clamp-3 hidden max-w-[62ch] text-[15px] leading-relaxed text-fg/85 sm:block">{heroShow.overview}</p>}
              <ul className="mt-4 space-y-1.5">
                {hero.reasons.slice(0, 3).map((reason, i) => (
                  <li key={reason} className={`gap-2.5 text-[14px] leading-snug text-fg/90 sm:text-sm ${i === 2 ? "hidden sm:flex" : "flex"}`}>
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-violet" aria-hidden />
                    {reason}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex items-center gap-3">
                <Link href={`/series/${hero.id}`} className="flex h-11 items-center rounded-full bg-fg px-5 text-[15px] font-semibold text-ink active:bg-white sm:h-auto sm:py-2.5 sm:text-sm">
                  Voir la fiche
                </Link>
                <div className="flex-1 sm:flex-none">
                  <FeedbackBar showId={hero.id} showName={hero.name} genres={hero.genres} inWatchlist={hero.inWatchlist} />
                </div>
              </div>
            </div>
            <div className="hidden items-center gap-4 lg:flex lg:flex-col lg:items-end">
              <CompatRing score={hero.score} size={112} sweep />
              <p className="max-w-[14ch] text-sm text-muted lg:text-right">compatibles avec tes goûts</p>
            </div>
          </div>
        </section>
      ) : (
        <section className="px-4 pt-10 sm:px-8 lg:px-12">
          <h1 className="font-display text-[2.6rem] leading-none sm:text-5xl">Ton radar se calibre</h1>
          <p className="mt-3 max-w-[60ch] text-muted">Aucune série ne correspond encore assez à ton profil. Ajoute quelques séries que tu as aimées, ou lance une recherche de candidats.</p>
          <div className="mt-5 flex gap-3">
            <Link href="/library" className="rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-ink">
              Ajouter des séries
            </Link>
            <SeedRunner steps={SEED_STEPS} auto={false} />
          </div>
        </section>
      )}

      <Rail
        id="radar"
        title="Le radar du jour"
        intro="Sorties de ces trois dernières semaines qui correspondent à tes goûts."
        cards={d.radar.map((s) => toCard(s, r, { note: `Sortie ${relativeDay(s.show.firstAirDate).toLowerCase()}`, noteTone: "live" }))}
        empty="Rien de récent ne dépasse ton seuil de compatibilité. Le radar continue de surveiller les sorties."
      />
      <Rail
        id="soon"
        title="Bientôt disponibles"
        intro="Séries annoncées. Une date affichée est une date confirmée par la source."
        cards={d.upcoming.map((s) => toCard(s, r, { note: s.show.firstAirDate ? formatDate(s.show.firstAirDate) : "Date non confirmée", noteTone: s.show.firstAirDate ? "neutral" : "unconfirmed" }))}
        empty="Aucune série annoncée ne ressort pour l'instant."
      />
      <Rail
        id="seasons"
        title="Nouvelles saisons"
        intro="Le retour des séries que tu suis ou que tu as aimées."
        cards={d.seasons.map((s) =>
          toCard(s, r, {
            note: s.isOut ? `${s.seasonLabel} disponible depuis le ${formatDateShort(s.dateLabel)}` : `${s.seasonLabel} : ${s.confirmed ? formatDate(s.dateLabel) : "date non confirmée"}`,
            noteTone: s.isOut ? "live" : s.confirmed ? "neutral" : "unconfirmed",
            headline: s.isOut ? "Une série de ta liste revient." : "Saison annoncée pour une série de ta liste.",
          }),
        )}
        empty={
          <>
            Aucune nouvelle saison pour les séries de ta liste. <Link href="/library" className="text-violet">Ajoute les séries que tu suis</Link> pour être prévenu de leur retour.
          </>
        }
      />
      <Rail id="foryou" title="Vous pourriez aimer" intro="Déjà disponibles, choisies pour toi, avec quelques pas de côté pour sortir de tes habitudes." cards={d.forYou.map((s) => toCard(s, r))} empty="Ajoute des séries à ton profil pour affiner cette sélection." />
      <Rail id="gems" title="Les pépites cachées" intro="Peu de votes, peu de bruit, mais une forte compatibilité avec toi." cards={d.gems.map((s) => toCard(s, r))} empty="Pas encore de pépite repérée. Le vivier s'enrichit à chaque passage du radar." />

      <p className="mt-6 px-4 text-xs text-dim sm:px-8 lg:px-12">
        {d.corpusSize} séries analysées. Données {heroShow?.source === "demo" ? "fictives (mode démo)" : "TMDB, disponibilités JustWatch"}. <SeedRunner steps={SEED_STEPS} auto={false} />
      </p>
    </div>
  );
}
