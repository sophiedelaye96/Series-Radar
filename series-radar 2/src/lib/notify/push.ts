import webpush from "web-push";
import { eq } from "drizzle-orm";
import { db, t } from "../db";
import { env, isPushEnabled } from "../env";

let configured = false;
function configure() {
  if (!configured && isPushEnabled()) {
    webpush.setVapidDetails(env.vapidSubject, env.vapidPublic, env.vapidPrivate);
    configured = true;
  }
  return configured;
}

export type PushPayload = { title: string; body: string; url: string; tag?: string; icon?: string };

/** Envoie une notification push à tous les appareils d'un utilisateur. Renvoie le nombre d'envois réussis. */
export async function pushToUser(userId: string, payload: PushPayload): Promise<number> {
  if (!configure()) return 0;
  const subs = await db.select().from(t.pushSubscriptions).where(eq(t.pushSubscriptions.userId, userId)).all();
  let ok = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 24 });
        ok++;
      } catch (e: unknown) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.delete(t.pushSubscriptions).where(eq(t.pushSubscriptions.id, s.id)).run();
        else console.error("[push] échec", code, e);
      }
    }),
  );
  return ok;
}
