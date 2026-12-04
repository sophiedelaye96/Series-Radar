import { asc, eq } from "drizzle-orm";
import { db, parseJson, t } from "./db";
import type { UserPrefs } from "./reco/engine";

export type NotifPrefs = {
  mode: "immediate" | "daily" | "weekly" | "off";
  threshold: number;
  platforms: number[];
  newSeasons: boolean;
  upcoming: boolean;
  email: boolean;
  push: boolean;
};

export async function ensurePreferences(userId: string) {
  await db.insert(t.preferences).values({ userId }).onConflictDoNothing().run();
  return (await db.select().from(t.preferences).where(eq(t.preferences.userId, userId)).get())!;
}

export async function loadUserContext(userId: string) {
  const user = await db.select().from(t.users).where(eq(t.users.id, userId)).get();
  if (!user) throw new Error(`Utilisateur ${userId} introuvable`);
  const prefsRow = await ensurePreferences(userId);
  const userShows = await db.select().from(t.userShows).where(eq(t.userShows.userId, userId)).all();
  const feedback = await db.select().from(t.feedback).where(eq(t.feedback.userId, userId)).orderBy(asc(t.feedback.createdAt)).all();
  const prefs: UserPrefs = {
    genres: parseJson(prefsRow.genresJson, []),
    blockedGenres: parseJson(prefsRow.blockedGenresJson, []),
    languages: parseJson(prefsRow.languagesJson, []),
    countries: parseJson(prefsRow.countriesJson, []),
    people: parseJson(prefsRow.peopleJson, []),
    platforms: parseJson(prefsRow.platformsJson, []),
  };
  const notif: NotifPrefs = {
    mode: prefsRow.notifMode as NotifPrefs["mode"],
    threshold: prefsRow.notifThreshold,
    platforms: parseJson(prefsRow.notifPlatformsJson, []),
    newSeasons: prefsRow.notifNewSeasons,
    upcoming: prefsRow.notifUpcoming,
    email: prefsRow.emailEnabled,
    push: prefsRow.pushEnabled,
  };
  return {
    user,
    region: user.region,
    prefs,
    notif,
    onboarded: prefsRow.onboarded,
    userShows: userShows.map((u) => ({ showId: u.showId, status: u.status, rating: u.rating, favorite: u.favorite })),
    feedback: feedback.map((f) => ({ showId: f.showId, action: f.action })),
  };
}

export type UserContext = Awaited<ReturnType<typeof loadUserContext>>;
