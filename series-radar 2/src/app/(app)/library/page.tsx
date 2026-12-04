import { requireOnboardedUser } from "@/lib/auth";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { ShowPicker } from "@/components/pickers";

export const metadata = { title: "Mes séries" };
export const dynamic = "force-dynamic";

const LABELS: Record<string, string> = { loved: "adorées", watched: "vues", watching: "en cours", want: "à voir", abandoned: "abandonnées" };

export default async function Library() {
  const user = await requireOnboardedUser();
  const shows = await db.query.userShows.findMany({ where: eq(t.userShows.userId, user.id), with: { show: true }, orderBy: desc(t.userShows.updatedAt) });
  const counts = Object.entries(
    shows.reduce<Record<string, number>>((acc, s) => ((acc[s.status] = (acc[s.status] ?? 0) + 1), acc), {}),
  );
  const rated = shows.filter((s) => s.rating != null);
  const avg = rated.length ? (rated.reduce((a, s) => a + s.rating!, 0) / rated.length).toFixed(1).replace(".", ",") : null;
  return (
    <div className="px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12">
      <h1 className="font-display text-[2.6rem] leading-none sm:text-5xl">Mes séries</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        Chaque série ajoutée, notée ou abandonnée affine immédiatement tes recommandations.
        {shows.length > 0 && (
          <>
            {" "}
            Tu en as {shows.length} : {counts.map(([k, n]) => `${n} ${LABELS[k] ?? k}`).join(", ")}
            {avg ? `, note moyenne ${avg}/10` : ""}.
          </>
        )}
      </p>
      <div className="mt-8">
        <ShowPicker
          suggestOnEmpty={isDemoMode()}
          initial={shows.map((s) => ({ id: s.showId, name: s.show.name, posterPath: s.show.posterPath, year: s.show.firstAirDate?.slice(0, 4) ?? null, status: s.status, rating: s.rating }))}
        />
      </div>
    </div>
  );
}
