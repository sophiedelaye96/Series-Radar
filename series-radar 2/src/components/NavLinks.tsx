"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { IconBell, IconGear, IconRadar, IconSearch, IconSpark, IconStack } from "./icons";

const LINKS = [
  { href: "/", label: "Radar", icon: IconRadar },
  { href: "/library", label: "Mes séries", icon: IconStack },
  { href: "/taste", label: "Mes goûts", icon: IconSpark },
  { href: "/search", label: "Rechercher", icon: IconSearch },
  { href: "/notifications", label: "Alertes", icon: IconBell },
  { href: "/settings", label: "Réglages", icon: IconGear },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function SideNav({ unread }: { unread: number }) {
  const path = usePathname();
  return (
    <nav className="mt-10 flex flex-col gap-1" aria-label="Navigation principale">
      {LINKS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={clsx(
            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors",
            isActive(path, href) ? "bg-panel text-fg" : "text-muted hover:bg-ink-2 hover:text-fg",
          )}
          aria-current={isActive(path, href) ? "page" : undefined}
        >
          <Icon />
          <span className="flex-1">{label}</span>
          {href === "/notifications" && unread > 0 && <span className="rounded-full bg-violet px-1.5 text-[11px] font-bold leading-5 text-ink">{unread}</span>}
        </Link>
      ))}
    </nav>
  );
}

const TABS = [
  { href: "/", label: "Radar", icon: IconRadar },
  { href: "/search", label: "Rechercher", icon: IconSearch },
  { href: "/library", label: "Mes séries", icon: IconStack },
  { href: "/taste", label: "Mes goûts", icon: IconSpark },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-ink/90 pb-[calc(env(safe-area-inset-bottom)+var(--badge-space,0px))] backdrop-blur-xl lg:hidden" aria-label="Navigation principale">
      <div className="mx-auto grid max-w-lg grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const on = isActive(path, href);
          return (
            <Link
              key={href}
              href={href}
              className={clsx("relative flex h-16 select-none flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors", on ? "text-fg" : "text-dim active:text-muted")}
              aria-current={on ? "page" : undefined}
            >
              {on && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-violet to-volt" aria-hidden />}
              <Icon width={22} height={22} strokeWidth={on ? 2.1 : 1.7} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
