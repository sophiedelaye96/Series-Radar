"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { analyzeTaste } from "@/lib/ai/claude";
import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, parseJson, t } from "@/lib/db";
import { seedStep } from "@/lib/radar/seed";
import { signalOf } from "@/lib/reco/engine";
import { getShow } from "@/lib/shows";
import { ensurePreferences } from "@/lib/user";

export type FormState = { error?: string; ok?: boolean } | undefined;

// ─── Authentification ──────────────────────────────────────────────

const Credentials = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères."),
  name: z.string().trim().max(60).optional(),
});

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const parsed = Credentials.safeParse({ email: form.get("email"), password: form.get("password"), name: form.get("name") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, name } = parsed.data;
  if (await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.email, email)).get()) return { error: "Un compte existe déjà avec cette adresse. Connecte-toi." };
  const user = await db.insert(t.users).values({ email, name, passwordHash: await hashPassword(password) }).returning().get();
  await db.insert(t.preferences).values({ userId: user.id }).run();
  await createSession(user.id);
  redirect("/onboarding");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const user = await db.select().from(t.users).where(eq(t.users.email, email)).get();
  if (!user || !(await verifyPassword(password, user.passwordHash))) return { error: "E-mail ou mot de passe incorrect." };
  await createSession(user.id);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

// ─── Séries de l'utilisateur ───────────────────────────────────────

const STATUSES = ["watched", "watching", "abandoned", "want", "loved"] as const;

export async function setUserShow(input: { showId: number; status?: (typeof STATUSES)[number]; rating?: number | null; favorite?: boolean }) {
  const user = await requireUser();
  const show = await getShow(input.showId, { region: user.region });
  if (!show) return { error: "Série introuvable." };
  const rating = input.rating == null ? input.rating : Math.max(1, Math.min(10, Math.round(input.rating)));
  const key = and(eq(t.userShows.userId, user.id), eq(t.userShows.showId, show.id));
  const existing = await db.select().from(t.userShows).where(key).get();
  const status = input.status ?? existing?.status ?? "watched";
  if (existing) {
    await db.update(t.userShows)
      .set({ status, updatedAt: new Date(), ...(rating !== undefined ? { rating } : {}), ...(input.favorite !== undefined ? { favorite: input.favorite } : {}) })
      .where(key)
      .run();
  } else {
    await db.insert(t.userShows).values({ userId: user.id, showId: show.id, status, rating: rating ?? null, favorite: input.favorite ?? status === "loved" }).run();
  }
  return { ok: true };
}

export async function removeUserShow(showId: number) {
  const user = await requireUser();
  await db.delete(t.userShows).where(and(eq(t.userShows.userId, user.id), eq(t.userShows.showId, showId))).run();
}

// ─── Retours sur les recommandations ───────────────────────────────

export async function sendFeedback(input: { showId: number; action: "interested" | "seen" | "not_interested" | "block_genre"; genre?: string; rating?: number | null }) {
  const user = await requireUser();
  const show = await getShow(input.showId, { region: user.region });
  if (!show) return { error: "Série introuvable." };
  await db.insert(t.feedback).values({ userId: user.id, showId: show.id, action: input.action }).run();

  if (input.action === "interested") {
    await db.insert(t.userShows).values({ userId: user.id, showId: show.id, status: "want" }).onConflictDoNothing().run();
  }
  if (input.action === "seen") {
    await db.insert(t.userShows)
      .values({ userId: user.id, showId: show.id, status: "watched", rating: input.rating ?? null })
      .onConflictDoUpdate({ target: [t.userShows.userId, t.userShows.showId], set: { status: "watched", updatedAt: new Date(), ...(input.rating ? { rating: input.rating } : {}) } })
      .run();
  }
  if (input.action === "block_genre" && input.genre) {
    const prefs = await ensurePreferences(user.id);
    const blocked = new Set(parseJson<string[]>(prefs.blockedGenresJson, []));
    blocked.add(input.genre);
    const liked = parseJson<string[]>(prefs.genresJson, []).filter((g) => g !== input.genre);
    await db.update(t.preferences).set({ blockedGenresJson: JSON.stringify([...blocked]), genresJson: JSON.stringify(liked) }).where(eq(t.preferences.userId, user.id)).run();
  }
  return { ok: true };
}

export async function undoFeedback(showId: number) {
  const user = await requireUser();
  const last = await db.select().from(t.feedback).where(and(eq(t.feedback.userId, user.id), eq(t.feedback.showId, showId))).orderBy(desc(t.feedback.createdAt)).get();
  if (!last) return;
  await db.delete(t.feedback).where(eq(t.feedback.id, last.id)).run();
  const mine = and(eq(t.userShows.userId, user.id), eq(t.userShows.showId, showId));
  if (last.action === "interested") await db.delete(t.userShows).where(and(mine, eq(t.userShows.status, "want"))).run();
  if (last.action === "seen") await db.delete(t.userShows).where(and(mine, eq(t.userShows.status, "watched"), isNull(t.userShows.rating))).run();
}

// ─── Préférences ───────────────────────────────────────────────────

const Prefs = z.object({
  genres: z.array(z.string()).optional(),
  blockedGenres: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
  countries: z.array(z.string()).optional(),
  people: z.array(z.object({ id: z.number(), name: z.string(), role: z.string().optional() })).optional(),
  platforms: z.array(z.number()).optional(),
  region: z.string().length(2).optional(),
});

export async function savePreferences(input: z.infer<typeof Prefs>) {
  const user = await requireUser();
  const p = Prefs.parse(input);
  await ensurePreferences(user.id);
  await db.update(t.preferences)
    .set({
      ...(p.genres ? { genresJson: JSON.stringify(p.genres) } : {}),
      ...(p.blockedGenres ? { blockedGenresJson: JSON.stringify(p.blockedGenres) } : {}),
      ...(p.languages ? { languagesJson: JSON.stringify(p.languages) } : {}),
      ...(p.countries ? { countriesJson: JSON.stringify(p.countries) } : {}),
      ...(p.people ? { peopleJson: JSON.stringify(p.people) } : {}),
      ...(p.platforms ? { platformsJson: JSON.stringify(p.platforms) } : {}),
    })
    .where(eq(t.preferences.userId, user.id))
    .run();
  if (p.region) await db.update(t.users).set({ region: p.region }).where(eq(t.users.id, user.id)).run();
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function completeOnboarding() {
  const user = await requireUser();
  await db.update(t.preferences).set({ onboarded: true }).where(eq(t.preferences.userId, user.id)).run();
  await seedStep(user.id, 0, 4000).catch((e) => console.error("[seed]", e));
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Une étape de recherche de candidats (appelée en boucle par le navigateur, chaque appel reste court). */
export async function refreshCandidates(step = 0) {
  const user = await requireUser();
  const n = await seedStep(user.id, step, 6000).catch((e) => {
    console.error("[seed]", e);
    return 0;
  });
  return { ok: true, count: n };
}

const Notif = z.object({
  mode: z.enum(["immediate", "daily", "weekly", "off"]),
  threshold: z.number().min(0).max(100),
  platforms: z.array(z.number()),
  newSeasons: z.boolean(),
  upcoming: z.boolean(),
  email: z.boolean(),
  push: z.boolean(),
});

export async function saveNotificationSettings(input: z.infer<typeof Notif>) {
  const user = await requireUser();
  const n = Notif.parse(input);
  await db.update(t.preferences)
    .set({
      notifMode: n.mode,
      notifThreshold: Math.round(n.threshold),
      notifPlatformsJson: JSON.stringify(n.platforms),
      notifNewSeasons: n.newSeasons,
      notifUpcoming: n.upcoming,
      emailEnabled: n.email,
      pushEnabled: n.push,
    })
    .where(eq(t.preferences.userId, user.id))
    .run();
  revalidatePath("/settings");
  return { ok: true };
}

export async function markAllRead() {
  const user = await requireUser();
  await db.update(t.notifications).set({ readAt: new Date() }).where(and(eq(t.notifications.userId, user.id), isNull(t.notifications.readAt))).run();
  revalidatePath("/", "layout");
}

// ─── Portrait de goûts (IA) ────────────────────────────────────────

export async function refreshTasteProfile() {
  const user = await requireUser();
  const shows = await db.query.userShows.findMany({ where: eq(t.userShows.userId, user.id), with: { show: true } });
  const { fromRow } = await import("@/lib/shows");
  const loved = shows
    .filter((s) => signalOf(s) >= 0.5)
    .sort((a, b) => signalOf(b) - signalOf(a))
    .slice(0, 25)
    .map((s) => ({ show: fromRow(s.show), rating: s.rating }));
  const disliked = shows.filter((s) => signalOf(s) < 0).map((s) => fromRow(s.show));
  const res = await analyzeTaste({ loved, disliked }).catch((e) => {
    console.error("[ai]", e);
    return null;
  });
  if (!res) return { error: "Analyse indisponible : ajoute au moins deux séries aimées et vérifie la clé IA." };
  const values = { summary: res.summary, traitsJson: JSON.stringify(res.traits), basedOn: loved.length, updatedAt: new Date() };
  await db.insert(t.tasteProfiles).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: t.tasteProfiles.userId, set: values }).run();
  revalidatePath("/taste");
  return { ok: true };
}

// ─── Surveillance manuelle ─────────────────────────────────────────

export async function runScanNow() {
  await requireUser();
  const { runScan } = await import("@/lib/radar/scan");
  // Hébergement serverless (Netlify…) : passage limité à ~8 s ; le passage complet tourne via la tâche planifiée
  const stats = await runScan({ maxMs: 8000 });
  revalidatePath("/", "layout");
  return stats;
}
