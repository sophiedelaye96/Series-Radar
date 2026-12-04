import { requireOnboardedUser } from "@/lib/auth";
import { desc, eq } from "drizzle-orm";
import { db, parseJson, t } from "@/lib/db";
import { env, isAiEnabled, isDemoMode, isEmailEnabled, isPushEnabled } from "@/lib/env";
import { getSource } from "@/lib/sources";
import { loadUserContext } from "@/lib/user";
import { NotificationSettings } from "@/components/NotificationSettings";
import { ScanNow } from "@/components/ScanNow";

export const metadata = { title: "Réglages" };
export const dynamic = "force-dynamic";

export default async function Settings() {
  const user = await requireOnboardedUser();
  const ctx = await loadUserContext(user.id);
  const providers = await getSource()
    .listProviders(user.region)
    .catch(() => []);
  const mine = providers.filter((p) => ctx.prefs.platforms.includes(p.id));
  const lastScan = await db.select().from(t.jobRuns).where(eq(t.jobRuns.job, "scan")).orderBy(desc(t.jobRuns.startedAt)).get();
  const stats = lastScan?.ok ? parseJson<Record<string, number>>(lastScan.summary, {}) : null;
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" });

  return (
    <div className="max-w-3xl px-4 pb-10 pt-6 sm:px-8 sm:pt-10 lg:px-12">
      <h1 className="font-display text-[2.6rem] leading-none sm:text-5xl">Réglages</h1>

      <section className="mt-10">
        <h2 className="font-display text-3xl">Notifications</h2>
        <NotificationSettings
          initial={ctx.notif}
          platforms={mine.map((p) => ({ id: p.id, name: p.name }))}
          pushAvailable={isPushEnabled()}
          vapidKey={env.vapidPublic}
          emailAvailable={isEmailEnabled()}
          email={user.email}
        />
      </section>

      <section className="mt-14">
        <h2 className="font-display text-3xl">Surveillance des sorties</h2>
        <p className="mt-2 text-sm text-muted">
          Le radar vérifie les sorties toutes les six heures (worker <code className="rounded bg-black/30 px-1">npm run worker</code> ou cron sur <code className="rounded bg-black/30 px-1">/api/cron/scan</code>).
        </p>
        <div className="mt-4 rounded-2xl border border-line p-5 text-sm">
          {lastScan ? (
            <p>
              Dernier passage : {fmt.format(lastScan.startedAt)}{" "}
              {lastScan.ok ? (
                stats && (
                  <span className="text-muted">
                    — {stats.checked} séries vérifiées, {stats.events} événements détectés, {stats.notifications} alertes créées.
                  </span>
                )
              ) : (
                <span className="text-danger">— en échec ou en cours.</span>
              )}
            </p>
          ) : (
            <p className="text-muted">Le radar n&apos;a pas encore effectué de passage.</p>
          )}
          <ScanNow />
        </div>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-3xl">Sources et intégrations</h2>
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line text-sm">
          <Status label="Données des séries" on={!isDemoMode()} onText="TMDB connecté" offText="Mode démo : données fictives. Renseigne TMDB_READ_TOKEN." />
          <Status label="Disponibilités streaming" on={!isDemoMode()} onText="JustWatch via TMDB" offText="Fictives en mode démo" />
          <Status label="Analyse IA (ambiance, rythme, portrait)" on={isAiEnabled()} onText={`Active (${env.anthropicModel})`} offText="Désactivée. Renseigne ANTHROPIC_API_KEY." />
          <Status label="Notifications push" on={isPushEnabled()} onText="Clés VAPID configurées" offText="Non configurées. Lance npm run vapid." />
          <Status label="E-mails" on={isEmailEnabled()} onText="SMTP configuré" offText="Non configuré. Renseigne SMTP_HOST." />
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-3xl">Compte</h2>
        <p className="mt-2 text-sm text-muted">
          {user.email}, région de disponibilité : {user.region}. Modifie ta région et tes plateformes dans « Mes goûts ».
        </p>
      </section>
    </div>
  );
}

function Status({ label, on, onText, offText }: { label: string; on: boolean; onText: string; offText: string }) {
  return (
    <li className="flex items-start justify-between gap-4 px-4 py-3">
      <span>{label}</span>
      <span className={`text-right ${on ? "text-fg" : "text-gold"}`}>
        <span className={`mr-2 inline-block h-2 w-2 rounded-full ${on ? "bg-violet" : "bg-gold"}`} aria-hidden />
        {on ? onText : offText}
      </span>
    </li>
  );
}
