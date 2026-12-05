import Link from "next/link";
import { and, count, eq, isNull } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { logout } from "@/app/actions";
import { InstallPrompt } from "./InstallPrompt";
import { Logo } from "./Logo";
import { BottomNav, SideNav } from "./NavLinks";
import { IconBell, IconGear } from "./icons";

export async function AppShell({ userId, userName, children }: { userId: string; userName?: string | null; children: React.ReactNode }) {
  const unread = (await db.select({ n: count() }).from(t.notifications).where(and(eq(t.notifications.userId, userId), isNull(t.notifications.readAt))).get())?.n ?? 0;
  const demo = isDemoMode();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line/70 px-5 py-7 lg:flex">
        <Link href="/" aria-label="Accueil Series Radar">
          <Logo />
        </Link>
        <SideNav unread={unread} />
        <div className="mt-auto space-y-3 text-[13px] text-dim">
          <p className="font-display text-lg leading-tight text-muted">Stop searching. Start watching.</p>
          <div className="flex items-center justify-between">
            <span className="truncate">{userName || "Mon compte"}</span>
            <form action={logout}>
              <button className="text-dim hover:text-fg">Se déconnecter</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 pb-[calc(84px+env(safe-area-inset-bottom)+var(--badge-space,0px))] lg:pb-10">
        {/* Barre d'app (téléphone) */}
        <header className="sticky top-0 z-40 border-b border-line/50 bg-ink/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <Link href="/" aria-label="Accueil Series Radar" className="-ml-1">
              <Logo compact />
            </Link>
            <div className="flex items-center">
              {demo && (
                <details className="relative mr-1">
                  <summary className="cursor-pointer list-none rounded-full border border-gold/30 px-2.5 py-1 text-[11px] font-semibold text-gold [&::-webkit-details-marker]:hidden">Démo</summary>
                  <p className="absolute right-0 top-9 w-64 rounded-2xl border border-line bg-ink-2 p-3.5 text-[13px] leading-snug text-muted shadow-2xl shadow-black">
                    Les séries, dates et disponibilités affichées sont fictives. Ajoute une clé TMDB sur le serveur pour activer les vraies données.
                  </p>
                </details>
              )}
              <Link href="/notifications" aria-label={`Alertes${unread ? `, ${unread} non lues` : ""}`} className="relative grid h-11 w-11 place-items-center rounded-full text-fg/90 active:bg-panel">
                <IconBell />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 min-w-[18px] rounded-full bg-violet px-1 text-center text-[11px] font-bold leading-[18px] text-ink">{unread > 9 ? "9+" : unread}</span>}
              </Link>
              <Link href="/settings" aria-label="Réglages" className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-fg/90 active:bg-panel">
                <IconGear />
              </Link>
            </div>
          </div>
        </header>

        {demo && (
          <div className="hidden border-b border-gold/25 bg-gold/[0.07] px-12 py-2.5 text-[13px] text-gold lg:block" role="note">
            <strong className="font-semibold">Mode démo :</strong> les séries, dates et disponibilités affichées sont fictives. Ajoute une clé TMDB dans <code className="rounded bg-black/30 px-1">.env</code> pour activer les vraies données.
          </div>
        )}
        {children}
      </div>
      <BottomNav />
      <InstallPrompt />
    </div>
  );
}
