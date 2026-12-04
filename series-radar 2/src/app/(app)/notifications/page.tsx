import Link from "next/link";
import { requireOnboardedUser } from "@/lib/auth";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { CompatRing } from "@/components/CompatRing";
import { Poster } from "@/components/Poster";
import { markAllRead } from "@/app/actions";

export const metadata = { title: "Alertes" };
export const dynamic = "force-dynamic";

const day = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export default async function Notifications() {
  const user = await requireOnboardedUser();
  const items = await db.query.notifications.findMany({ where: eq(t.notifications.userId, user.id), with: { show: true }, orderBy: desc(t.notifications.createdAt), limit: 100 });
  const unread = items.filter((i) => !i.readAt).length;
  const groups = new Map<string, typeof items>();
  for (const n of items) {
    const k = day.format(n.createdAt);
    groups.set(k, [...(groups.get(k) ?? []), n]);
  }
  return (
    <div className="px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2.6rem] leading-none sm:text-5xl">Alertes</h1>
          <p className="mt-2 text-muted">{unread ? `${unread} non lue${unread > 1 ? "s" : ""}.` : "Tout est lu."} Le radar ne t&apos;alerte qu&apos;au-dessus de ton seuil de compatibilité.</p>
        </div>
        <div className="flex gap-2 text-[13px] sm:gap-3 sm:text-sm">
          {unread > 0 && (
            <form action={markAllRead}>
              <button className="h-10 rounded-full border border-line px-4 hover:bg-panel">Tout marquer comme lu</button>
            </form>
          )}
          <Link href="/settings" className="flex h-10 items-center rounded-full border border-line px-4 hover:bg-panel">
            Régler les alertes
          </Link>
        </div>
      </div>

      {!items.length && (
        <div className="mt-10 max-w-xl rounded-2xl border border-dashed border-line p-6 text-muted">
          Aucune alerte pour l&apos;instant. Dès qu&apos;une série compatible sort, qu&apos;une saison revient ou qu&apos;une date change, elle apparaîtra ici.
        </div>
      )}

      <div className="-mx-4 mt-6 max-w-3xl space-y-8 sm:mx-0 sm:mt-8 sm:space-y-10">
        {[...groups.entries()].map(([label, list]) => (
          <section key={label}>
            <h2 className="mb-2 px-4 text-sm text-dim first-letter:uppercase sm:px-0">{label}</h2>
            <ul className="divide-y divide-line border-y border-line sm:rounded-2xl sm:border">
              {list.map((n) => (
                <li key={n.id}>
                  <Link href={`/series/${n.showId}`} className="flex gap-3.5 px-4 py-3.5 hover:bg-ink-2 active:bg-ink-2 sm:gap-4 sm:p-4">
                    <div className="w-12 shrink-0">
                      <Poster path={n.show.posterPath} name={n.show.name} size="w185" className="!rounded-md [&>span:first-child]:hidden [&>span:last-child]:text-[9px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-start gap-2 text-[15px] font-semibold leading-snug">
                        {!n.readAt && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet" aria-label="Non lue" />}
                        {n.title}
                      </p>
                      <p className="mt-1 text-[13px] leading-snug text-muted sm:text-sm">{n.body}</p>
                      <p className="mt-1.5 text-xs text-dim">{time.format(n.createdAt)}</p>
                    </div>
                    <CompatRing score={n.score} size={40} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
