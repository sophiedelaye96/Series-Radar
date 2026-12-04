import { requireUser } from "@/lib/auth";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { loadUserContext } from "@/lib/user";
import { Onboarding } from "./Onboarding";

export const metadata = { title: "Tes goûts" };

export default async function Page() {
  const user = await requireUser();
  const ctx = await loadUserContext(user.id);
  const shows = await db.query.userShows.findMany({ where: eq(t.userShows.userId, user.id), with: { show: true }, orderBy: desc(t.userShows.createdAt) });
  return (
    <Onboarding
      demo={isDemoMode()}
      region={user.region}
      initialShows={shows.map((s) => ({ id: s.showId, name: s.show.name, posterPath: s.show.posterPath, year: s.show.firstAirDate?.slice(0, 4) ?? null, status: s.status, rating: s.rating }))}
      initialPrefs={ctx.prefs}
    />
  );
}
