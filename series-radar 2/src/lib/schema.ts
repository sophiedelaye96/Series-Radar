/**
 * SERIES RADAR — schéma de données (Drizzle ORM, SQLite).
 * Les colonnes *Json contiennent du JSON sérialisé. Les dates de diffusion sont stockées en texte ISO (AAAA-MM-JJ),
 * les horodatages en millisecondes.
 * Migrations : `npm run db:generate` puis appliquées automatiquement au démarrage (lib/db.ts).
 */
import { relations } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { randomUUID } from "node:crypto";

const id = () => text("id").primaryKey().$defaultFn(() => randomUUID());
const ts = (name: string) => integer(name, { mode: "timestamp_ms" });
const now = (name: string) => ts(name).notNull().$defaultFn(() => new Date());

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  region: text("region").notNull().default("BE"), // pays de disponibilité streaming (ISO 3166-1)
  createdAt: now("created_at"),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(), // hash SHA-256 du jeton
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

export const preferences = sqliteTable("preferences", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  genresJson: text("genres").notNull().default("[]"), // [slug]
  blockedGenresJson: text("blocked_genres").notNull().default("[]"), // [slug] — « Ne plus me recommander ce genre »
  languagesJson: text("languages").notNull().default("[]"),
  countriesJson: text("countries").notNull().default("[]"),
  peopleJson: text("people").notNull().default("[]"), // [{id,name}]
  platformsJson: text("platforms").notNull().default("[]"), // [providerId]
  notifMode: text("notif_mode").notNull().default("daily"), // immediate | daily | weekly | off
  notifThreshold: integer("notif_threshold").notNull().default(75),
  notifPlatformsJson: text("notif_platforms").notNull().default("[]"),
  notifNewSeasons: integer("notif_new_seasons", { mode: "boolean" }).notNull().default(true),
  notifUpcoming: integer("notif_upcoming", { mode: "boolean" }).notNull().default(true),
  emailEnabled: integer("email_enabled", { mode: "boolean" }).notNull().default(false),
  pushEnabled: integer("push_enabled", { mode: "boolean" }).notNull().default(true),
  onboarded: integer("onboarded", { mode: "boolean" }).notNull().default(false),
});

/** Cache local des métadonnées d'une série (source TMDB, ou démo avec identifiants négatifs). */
export const shows = sqliteTable(
  "shows",
  {
    id: integer("id").primaryKey({ autoIncrement: false }),
    source: text("source").notNull().default("tmdb"),
    name: text("name").notNull(),
    originalName: text("original_name"),
    overview: text("overview"),
    tagline: text("tagline"),
    posterPath: text("poster_path"),
    backdropPath: text("backdrop_path"),
    firstAirDate: text("first_air_date"),
    lastAirDate: text("last_air_date"),
    nextEpisodeDate: text("next_episode_date"),
    nextSeasonNumber: integer("next_season_number"),
    nextEpisodeNumber: integer("next_episode_number"),
    lastSeasonAirDate: text("last_season_air_date"),
    status: text("status"),
    inProduction: integer("in_production", { mode: "boolean" }).notNull().default(false),
    seasons: integer("seasons"),
    episodes: integer("episodes"),
    voteAverage: real("vote_average"),
    voteCount: integer("vote_count"),
    popularity: real("popularity"),
    imdbId: text("imdb_id"),
    homepage: text("homepage"),
    trailerKey: text("trailer_key"),
    genresJson: text("genres").notNull().default("[]"),
    keywordsJson: text("keywords").notNull().default("[]"),
    castJson: text("cast").notNull().default("[]"),
    creatorsJson: text("creators").notNull().default("[]"),
    countriesJson: text("countries").notNull().default("[]"),
    languagesJson: text("languages").notNull().default("[]"),
    networksJson: text("networks").notNull().default("[]"),
    seasonsJson: text("season_list").notNull().default("[]"),
    providersJson: text("providers").notNull().default("{}"),
    aiTagsJson: text("ai_tags").notNull().default("[]"),
    similarIdsJson: text("similar_ids").notNull().default("[]"),
    detailsFetched: integer("details_fetched", { mode: "boolean" }).notNull().default(false),
    fetchedAt: now("fetched_at"),
  },
  (t) => [index("shows_first_air").on(t.firstAirDate), index("shows_source").on(t.source)],
);

export const userShows = sqliteTable(
  "user_shows",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    showId: integer("show_id").notNull().references(() => shows.id, { onDelete: "cascade" }),
    status: text("status").notNull(), // loved | watched | watching | abandoned | want
    rating: integer("rating"), // 1..10
    favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.showId] })],
);

export const feedback = sqliteTable(
  "feedback",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    showId: integer("show_id").notNull().references(() => shows.id, { onDelete: "cascade" }),
    action: text("action").notNull(), // interested | seen | not_interested | block_genre
    createdAt: now("created_at"),
  },
  (t) => [index("feedback_user").on(t.userId)],
);

/** Événement détecté par la surveillance automatique. */
export const radarEvents = sqliteTable(
  "radar_events",
  {
    id: id(),
    showId: integer("show_id").notNull().references(() => shows.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // new_show | premiere | new_season | season_announced | date_changed | availability
    key: text("key").notNull().unique(), // déduplication
    payloadJson: text("payload").notNull().default("{}"),
    confirmed: integer("confirmed", { mode: "boolean" }).notNull().default(true),
    detectedAt: now("detected_at"),
  },
  (t) => [index("events_detected").on(t.detectedAt)],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    showId: integer("show_id").notNull().references(() => shows.id, { onDelete: "cascade" }),
    eventId: text("event_id"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    score: integer("score").notNull(),
    createdAt: now("created_at"),
    readAt: ts("read_at"),
    pushedAt: ts("pushed_at"),
    emailedAt: ts("emailed_at"),
    digestedAt: ts("digested_at"),
  },
  (t) => [uniqueIndex("notif_user_event").on(t.userId, t.eventId), index("notif_user_created").on(t.userId, t.createdAt)],
);

export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: now("created_at"),
});

/** Portrait de goûts rédigé par l'IA (optionnel). */
export const tasteProfiles = sqliteTable("taste_profiles", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  summary: text("summary").notNull(),
  traitsJson: text("traits").notNull().default("[]"),
  basedOn: integer("based_on").notNull().default(0),
  updatedAt: now("updated_at"),
});

export const jobRuns = sqliteTable("job_runs", {
  id: id(),
  job: text("job").notNull(),
  startedAt: now("started_at"),
  finishedAt: ts("finished_at"),
  ok: integer("ok", { mode: "boolean" }).notNull().default(false),
  summary: text("summary"),
});

export const userShowsRelations = relations(userShows, ({ one }) => ({ show: one(shows, { fields: [userShows.showId], references: [shows.id] }) }));
export const notificationsRelations = relations(notifications, ({ one }) => ({ show: one(shows, { fields: [notifications.showId], references: [shows.id] }) }));

export type ShowRow = typeof shows.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type PrefsRow = typeof preferences.$inferSelect;
