import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOnboardedUser } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { formatDate, rating, year } from "@/lib/format";
import { platformSearchUrl } from "@/lib/platforms";
import { buildEngine, todayISO } from "@/lib/reco/sections";
import { ensureShows, getShow } from "@/lib/shows";
import { tmdbImage, tmdbReviews, type Review } from "@/lib/sources/tmdb";
import type { Provider, RegionProviders } from "@/lib/sources/types";
import { countryLabel, langLabel, REGIONS } from "@/lib/taxonomy";
import { toCard } from "@/lib/view";
import { CompatRing } from "@/components/CompatRing";
import { BackButton } from "@/components/BackButton";
import { FeedbackBar } from "@/components/FeedbackBar";
import { MyShowControl } from "@/components/MyShowControl";
import { Backdrop, Poster } from "@/components/Poster";
import { ShowCard } from "@/components/ShowCard";
import { IconExternal, IconPlay } from "@/components/icons";

export const dynamic = "force-dynamic";

const STATUS_FR: Record<string, string> = {
  "Returning Series": "En cours de diffusion",
  Ended: "Terminée",
  Canceled: "Annulée",
  "In Production": "En production",
  Planned: "Annoncée",
  Pilot: "Pilote",
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const row = await db.select({ name: t.shows.name }).from(t.shows).where(eq(t.shows.id, Number((await params).id))).get();
  return { title: row?.name ?? "Série" };
}

export default async function SeriesPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const id = Number((await params).id);
  if (!Number.isFinite(id)) notFound();
  const show = await getShow(id, { region: user.region, maxAgeHours: 12 });
  if (!show) notFound();

  // Tout en parallèle, avec un temps limité pour les séries similaires pas encore en cache
  const deadline = Date.now() + 3500;
  const [{ engine, ctx }, similarPoolAll, reviews] = await Promise.all([
    buildEngine(user.id),
    ensureShows(show.similarIds.slice(0, 12), { region: user.region, maxAgeHours: 24 * 7, concurrency: 12, deadline }),
    show.source === "tmdb" ? tmdbReviews(show.id).catch(() => [] as Review[]) : Promise.resolve([] as Review[]),
  ]);
  const scored = engine.score(show);
  const card = toCard(scored, user.region);
  const similar = engine.rank(similarPoolAll.filter((s) => s.id !== show.id), { limit: 10, includeWatchlist: true, lambda: 0.85 });
  const mine = ctx.userShows.find((u) => u.showId === show.id);

  const region = user.region;
  const regionLabel = REGIONS.find((r) => r.code === region)?.label ?? region;
  const prov: RegionProviders | undefined = show.providers[region];
  const today = todayISO();
  const next = show.nextEpisode;
  const years = show.firstAirDate ? `${year(show.firstAirDate)}${show.status === "Ended" && show.lastAirDate && year(show.lastAirDate) !== year(show.firstAirDate) ? `–${year(show.lastAirDate)}` : ""}` : null;

  let availability: string;
  if (!show.firstAirDate) availability = "Date de sortie non confirmée";
  else if (show.firstAirDate > today) availability = `Sortie prévue le ${formatDate(show.firstAirDate)}`;
  else availability = `Disponible depuis le ${formatDate(show.firstAirDate)}`;

  return (
    <article className="pb-24 sm:pb-0">
      <header className="relative isolate overflow-hidden">
        <Backdrop path={show.backdropPath} className="absolute inset-0 -z-10 h-full w-full opacity-45" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/80 to-ink/30" />
        <div className="px-4 pt-3 sm:hidden">
          <BackButton />
        </div>
        <div className="grid gap-6 px-4 pb-8 pt-4 sm:gap-8 sm:px-8 sm:pb-10 sm:pt-10 md:grid-cols-[220px_1fr] lg:grid-cols-[260px_1fr_300px] lg:px-12 lg:pt-16">
          <div className="mx-auto w-40 md:mx-0 md:w-full">
            <Poster path={show.posterPath} name={show.name} size="w500" className="shadow-2xl shadow-black/60" />
          </div>
          <div className="min-w-0">
            <h1 className="text-center font-display text-[2.6rem] leading-[0.95] [text-wrap:balance] sm:text-6xl md:text-left">{show.name}</h1>
            {show.originalName && show.originalName !== show.name && <p className="mt-2 text-center text-muted md:text-left">{show.originalName}</p>}
            <p className="mt-3 text-center text-[13px] text-muted sm:text-sm md:text-left">
              {[years, card.genres.map((g) => g.label).join(", "), show.status ? STATUS_FR[show.status] ?? show.status : null].filter(Boolean).join(" — ")}
            </p>
            <dl className="mt-5 grid max-w-xl grid-cols-4 gap-x-3 gap-y-3 rounded-2xl border border-line/70 p-3.5 text-[13px] sm:gap-x-6 sm:border-0 sm:p-0 sm:text-sm">
              <Fact label="Saisons" value={show.seasons ?? "—"} />
              <Fact label="Épisodes" value={show.episodes ?? "—"} />
              <Fact label="Note TMDB" value={show.voteAverage != null && (show.voteCount ?? 0) >= 5 ? `${rating(show.voteAverage)}/10` : "—"} hint={show.voteCount ? `${show.voteCount} votes` : undefined} />
              <Fact label="Origine" value={[show.countries.map(countryLabel)[0], show.languages.map(langLabel)[0]].filter(Boolean).join(", ") || "—"} />
            </dl>
            <p className="mt-5 text-sm">
              <span className={show.firstAirDate ? "text-fg" : "text-gold"}>{availability}</span>
              {next && next.date && next.date >= today && (
                <span className="text-muted">. Prochain épisode (S{next.season}E{next.episode}) le {formatDate(next.date)}</span>
              )}
              {next && !next.date && <span className="text-gold">. Saison {next.season} annoncée, date non confirmée</span>}
            </p>
            {show.tagline && <p className="mt-5 font-display text-2xl italic text-fg/80">{show.tagline}</p>}
            {show.overview ? <p className="mt-4 max-w-[68ch] leading-relaxed text-fg/85">{show.overview}</p> : <p className="mt-4 text-muted">Synopsis non disponible.</p>}
            <div className="mt-6">
              <div className="hidden sm:block">
                <FeedbackBar showId={show.id} showName={show.name} genres={card.genres} inWatchlist={card.inWatchlist} variant="full" />
              </div>
            </div>
          </div>

          <aside className="space-y-4 md:col-span-2 lg:col-span-1">
            <div className="rounded-2xl border border-line bg-ink-2/90 p-5 backdrop-blur">
              <div className="flex items-center gap-4">
                <CompatRing score={scored.score} size={84} />
                <p className="text-sm text-muted">de compatibilité avec ton profil</p>
              </div>
              <h2 className="mt-4 text-sm font-semibold">Pourquoi le radar te la propose</h2>
              {scored.reasons.length ? (
                <ul className="mt-2 space-y-2">
                  {scored.reasons.map((r) => (
                    <li key={r.text} className="flex gap-2.5 text-[14px] leading-snug text-fg/90">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet" aria-hidden />
                      {r.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">Peu de points communs avec tes séries pour l&apos;instant.</p>
              )}
            </div>
            <MyShowControl showId={show.id} status={mine?.status ?? null} rating={mine?.rating ?? null} />
          </aside>
        </div>
      </header>

      <div className="grid gap-10 px-4 sm:gap-12 sm:px-8 lg:grid-cols-[1fr_320px] lg:px-12">
        <div className="min-w-0 space-y-12">
          {/* Où regarder */}
          <section>
            <SectionTitle>Où regarder en {regionLabel}</SectionTitle>
            {prov && [...prov.flatrate, ...prov.ads, ...prov.free, ...prov.rent, ...prov.buy].length ? (
              <div className="space-y-4">
                <ProviderGroup label="Inclus dans l'abonnement" list={prov.flatrate} mine={ctx.prefs.platforms} title={show.name} />
                <ProviderGroup label="Gratuit" list={[...prov.free, ...prov.ads]} mine={ctx.prefs.platforms} title={show.name} />
                <ProviderGroup label="Location" list={prov.rent} mine={ctx.prefs.platforms} title={show.name} />
                <ProviderGroup label="Achat" list={prov.buy} mine={ctx.prefs.platforms} title={show.name} />
                {prov.link && (
                  <a href={prov.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-violet hover:text-fg">
                    Toutes les offres <IconExternal width={14} height={14} />
                  </a>
                )}
              </div>
            ) : (
              <p className="text-muted">Aucune disponibilité connue en {regionLabel} pour l&apos;instant. Le radar te préviendra si elle arrive sur une plateforme.</p>
            )}
            <p className="mt-3 text-xs text-dim">{show.source === "demo" ? "Disponibilités fictives (mode démo)." : "Disponibilités fournies par JustWatch via TMDB, susceptibles d'évoluer."}</p>
          </section>

          {show.trailerKey && (
            <section>
              <SectionTitle>Bande-annonce</SectionTitle>
              <div className="aspect-video max-w-3xl overflow-hidden rounded-2xl border border-line bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${show.trailerKey}`}
                  title={`Bande-annonce de ${show.name}`}
                  className="h-full w-full"
                  loading="lazy"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>
            </section>
          )}
          {!show.trailerKey && show.source === "tmdb" && (
            <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${show.name} bande annonce`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-violet">
              <IconPlay width={16} height={16} /> Chercher la bande-annonce sur YouTube
            </a>
          )}

          {show.seasonList.length > 0 && (
            <section>
              <SectionTitle>Saisons</SectionTitle>
              <ol className="divide-y divide-line rounded-2xl border border-line">
                {show.seasonList.map((s) => (
                  <li key={s.number} className="flex items-baseline justify-between gap-4 px-4 py-3 text-sm">
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-right text-muted">
                      {s.episodes ? `${s.episodes} épisodes, ` : ""}
                      {s.airDate ? (s.airDate > today ? `prévue le ${formatDate(s.airDate)}` : formatDate(s.airDate)) : <span className="text-gold">date non confirmée</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section>
            <SectionTitle>Notes et critiques</SectionTitle>
            <div className="flex flex-wrap gap-3 text-sm">
              {show.voteAverage != null && (show.voteCount ?? 0) >= 5 ? (
                <span className="rounded-xl border border-line px-4 py-3">
                  <strong className="text-lg">{rating(show.voteAverage)}</strong>
                  <span className="text-muted">/10 sur TMDB, {show.voteCount} votes</span>
                </span>
              ) : (
                <span className="text-muted">Pas encore assez de votes pour une note fiable.</span>
              )}
              {show.imdbId && (
                <a href={`https://www.imdb.com/title/${show.imdbId}/`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-3 hover:bg-panel">
                  Note et critiques IMDb <IconExternal width={14} height={14} />
                </a>
              )}
              {show.source === "tmdb" && (
                <a href={`https://www.themoviedb.org/tv/${show.id}/reviews`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-3 hover:bg-panel">
                  Critiques TMDB <IconExternal width={14} height={14} />
                </a>
              )}
            </div>
            {reviews.length > 0 && (
              <ul className="mt-5 space-y-4">
                {reviews.map((r) => (
                  <li key={r.url} className="max-w-[70ch] rounded-xl bg-ink-2 p-4 text-sm">
                    <p className="text-muted">
                      {r.author}
                      {r.rating ? `, ${r.rating}/10` : ""}
                    </p>
                    <p className="mt-1.5 line-clamp-4 text-fg/85">{r.content}</p>
                    <a href={r.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-violet">
                      Lire la critique complète
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-10">
          {show.creators.length > 0 && <People title="Création" people={show.creators} />}
          {show.cast.length > 0 && <People title="Distribution" people={show.cast.slice(0, 10)} />}
          {show.networks.length > 0 && (
            <div>
              <SectionTitle>Diffuseur d&apos;origine</SectionTitle>
              <p className="text-sm text-muted">{show.networks.map((n) => n.name).join(", ")}</p>
            </div>
          )}
          {show.source === "tmdb" && (
            <a href={`https://www.themoviedb.org/tv/${show.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-dim hover:text-fg">
              Fiche TMDB <IconExternal width={12} height={12} />
            </a>
          )}
        </aside>
      </div>

      <section className="mt-14">
        <div className="px-4 sm:px-8 lg:px-12">
          <h2 className="mb-4 font-display text-[1.75rem] leading-none sm:text-[2rem]">Séries similaires</h2>
        </div>
        {similar.length ? (
          <div className="rail flex scroll-px-4 gap-3.5 overflow-x-auto px-4 pb-6 sm:gap-5 sm:px-8 lg:px-12">
            {similar.map((s) => (
              <ShowCard key={s.show.id} card={toCard(s, region)} />
            ))}
          </div>
        ) : (
          <p className="px-4 text-sm text-muted sm:px-8 lg:px-12">Aucune série similaire connue pour l&apos;instant.</p>
        )}
      </section>
      {isDemoMode() && <p className="mt-6 px-4 text-xs text-gold sm:px-8 lg:px-12">Fiche fictive générée pour la démonstration.</p>}
      {/* Barre d'action fixe (téléphone) */}
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom)+var(--badge-space,0px))] z-30 border-t border-line/60 bg-ink/90 px-4 py-3 backdrop-blur-xl sm:hidden">
        <FeedbackBar showId={show.id} showName={show.name} genres={card.genres} inWatchlist={card.inWatchlist} variant="bar" />
      </div>
      <p className="mt-2 hidden px-5 text-xs text-dim sm:block sm:px-8 lg:px-12">
        <Link href="/" className="hover:text-fg">
          Retour au radar
        </Link>
      </p>
    </article>
  );
}

function Fact({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-dim">{label}</dt>
      <dd className="font-semibold" title={hint}>
        {value}
      </dd>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3.5 font-display text-[1.6rem] leading-none sm:mb-4 sm:text-[1.75rem]">{children}</h2>;
}

function ProviderGroup({ label, list, mine, title }: { label: string; list: Provider[]; mine: number[]; title: string }) {
  const unique = list.filter((p, i) => list.findIndex((q) => q.id === p.id) === i);
  if (!unique.length) return null;
  return (
    <div>
      <p className="mb-2 text-[13px] text-muted">{label}</p>
      <div className="flex flex-wrap gap-2">
        {unique.map((p) => {
          const url = platformSearchUrl(p.id, title);
          const logo = tmdbImage(p.logoPath, "w92");
          const inner = (
            <>
              {logo ? <img src={logo} alt="" className="h-7 w-7 rounded-md" /> : <span className="grid h-7 w-7 place-items-center rounded-md bg-panel text-[10px] font-bold">{p.name.slice(0, 2)}</span>}
              <span>{p.name}</span>
              {mine.includes(p.id) && <span className="rounded-full bg-violet/20 px-2 text-[11px] text-violet">Ton abonnement</span>}
              {url && <IconExternal width={13} height={13} className="text-dim" />}
            </>
          );
          return url ? (
            <a key={p.id} href={url} target="_blank" rel="noreferrer" title={`Chercher « ${title} » sur ${p.name}`} className="inline-flex items-center gap-2 rounded-xl border border-line py-1.5 pl-1.5 pr-3 text-sm hover:border-dim hover:bg-panel">
              {inner}
            </a>
          ) : (
            <span key={p.id} className="inline-flex items-center gap-2 rounded-xl border border-line py-1.5 pl-1.5 pr-3 text-sm">
              {inner}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function People({ title, people }: { title: string; people: { id: number; name: string; profilePath?: string | null; character?: string | null }[] }) {
  return (
    <div>
      <SectionTitle>{title}</SectionTitle>
      <ul className="space-y-2.5">
        {people.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            {p.profilePath ? <img src={tmdbImage(p.profilePath, "w92")!} alt="" className="h-10 w-10 rounded-full object-cover" loading="lazy" /> : <span className="grid h-10 w-10 place-items-center rounded-full bg-panel text-xs text-dim">{p.name.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span>}
            <span className="min-w-0">
              <span className="block truncate text-sm">{p.name}</span>
              {p.character && <span className="block truncate text-xs text-dim">{p.character}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
