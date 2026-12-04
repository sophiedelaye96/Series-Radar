import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, t } from "../db";
import { env } from "../env";
import { sendMail } from "./email";
import { pushToUser } from "./push";

const showUrl = (id: number) => `${env.appUrl}/series/${id}`;

/** Livraison immédiate (utilisateurs en mode « immédiat »). */
export async function deliverImmediate() {
  const pending = await db
    .select({ n: t.notifications, email: t.users.email, prefs: t.preferences })
    .from(t.notifications)
    .innerJoin(t.users, eq(t.users.id, t.notifications.userId))
    .innerJoin(t.preferences, eq(t.preferences.userId, t.users.id))
    .where(and(isNull(t.notifications.digestedAt), eq(t.preferences.notifMode, "immediate")))
    .orderBy(asc(t.notifications.createdAt))
    .limit(500)
    .all();
  let sent = 0;
  for (const { n, email, prefs } of pending) {
    const url = showUrl(n.showId);
    const pushed = prefs.pushEnabled ? await pushToUser(n.userId, { title: n.title, body: n.body, url, tag: `show-${n.showId}` }) : 0;
    const mailed = prefs.emailEnabled
      ? await sendMail(email, n.title, "Une nouveauté vient d'entrer dans ton radar.", [{ title: n.title, body: n.body, url, score: n.score }]).catch(() => false)
      : false;
    await db.update(t.notifications)
      .set({ pushedAt: pushed ? new Date() : null, emailedAt: mailed ? new Date() : null, digestedAt: new Date() })
      .where(eq(t.notifications.id, n.id))
      .run();
    sent += pushed || mailed ? 1 : 0;
  }
  return sent;
}

/** Résumé quotidien ou hebdomadaire. */
export async function sendDigests(kind: "daily" | "weekly") {
  const users = await db
    .select({ id: t.users.id, email: t.users.email, prefs: t.preferences })
    .from(t.users)
    .innerJoin(t.preferences, eq(t.preferences.userId, t.users.id))
    .where(eq(t.preferences.notifMode, kind))
    .all();
  let count = 0;
  for (const u of users) {
    const items = await db
      .select()
      .from(t.notifications)
      .where(and(eq(t.notifications.userId, u.id), isNull(t.notifications.digestedAt)))
      .orderBy(desc(t.notifications.score))
      .limit(20)
      .all();
    if (!items.length) continue;
    const heading = kind === "daily" ? "Ton résumé du jour" : "Ton résumé de la semaine";
    const top = items[0];
    if (u.prefs.pushEnabled) {
      await pushToUser(u.id, {
        title: items.length === 1 ? top.title : `${items.length} nouveautés dans ton radar`,
        body: items.length === 1 ? top.body : `En tête : ${top.title} (${top.score} %)`,
        url: `${env.appUrl}/notifications`,
        tag: `digest-${kind}`,
      });
    }
    if (u.prefs.emailEnabled) {
      await sendMail(u.email, `Series Radar : ${heading.toLowerCase()}`, heading, items.map((n) => ({ title: n.title, body: n.body, url: showUrl(n.showId), score: n.score }))).catch((e) =>
        console.error("[mail]", e),
      );
    }
    await db.update(t.notifications).set({ digestedAt: new Date() }).where(inArray(t.notifications.id, items.map((i) => i.id))).run();
    count++;
  }
  return count;
}
