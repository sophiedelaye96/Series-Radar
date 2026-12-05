import { requireOnboardedUser } from "@/lib/auth";
import { buildEngine } from "@/lib/reco/sections";
import { ensureShows } from "@/lib/shows";
import { getSource } from "@/lib/sources";
import { toCard } from "@/lib/view";
import { ShowCard } from "@/components/ShowCard";
import { IconSearch } from "@/components/icons";

export const metadata = { title: "Rechercher" };
export const dynamic = "force-dynamic";

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireOnboardedUser();
  const q = ((await searchParams).q ?? "").trim();
  let cards: ReturnType<typeof toCard>[] = [];
  let error: string | null = null;
  if (q) {
    try {
      const results = (await getSource().searchShows(q)).slice(0, 12);
      const [fetched, { engine }] = await Promise.all([
        ensureShows(results.map((r) => r.id), { region: user.region, concurrency: 12, deadline: Date.now() + 4000 }),
        buildEngine(user.id),
      ]);
      cards = results
        .map((r) => fetched.find((s) => s.id === r.id))
        .filter((s): s is NonNullable<typeof s> => !!s)
        .map((s) => toCard(engine.score(s), user.region));
    } catch (e) {
      error = "La recherche a échoué. Vérifie la connexion à la source de données.";
      console.error(e);
    }
  }
  return (
    <div className="px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12">
      <h1 className="font-display text-[2.6rem] leading-none sm:text-5xl">Rechercher</h1>
      <p className="mt-2 text-[14px] text-muted sm:text-base">Une série en tête ? Le radar te dit tout de suite si elle est faite pour toi.</p>
      <form className="mt-5 max-w-xl sm:mt-6" action="/search">
        <label className="flex items-center gap-2.5 rounded-xl border border-line bg-ink-2 px-3.5 focus-within:border-violet">
          <IconSearch className="text-dim" />
          <input name="q" type="search" enterKeyHint="search" defaultValue={q} placeholder="Titre de la série" className="w-full bg-transparent py-3 text-[15px] placeholder:text-dim focus:outline-none" aria-label="Titre de la série" />
          <button className="rounded-lg bg-panel px-3 py-1.5 text-sm hover:bg-line">Chercher</button>
        </label>
      </form>
      {error && <p className="mt-6 text-danger">{error}</p>}
      {q && !error && !cards.length && <p className="mt-6 text-muted">Aucune série trouvée pour « {q} ».</p>}
      <div className="mt-6 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:mt-8 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 md:grid-cols-4 xl:grid-cols-6">
        {cards.map((c) => (
          <ShowCard key={c.id} card={c} width="w-full" />
        ))}
      </div>
    </div>
  );
}
