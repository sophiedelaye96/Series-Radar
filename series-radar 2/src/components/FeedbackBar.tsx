"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { sendFeedback, undoFeedback } from "@/app/actions";
import { Sheet } from "./Sheet";
import { IconBan, IconBookmark, IconDots, IconEye, IconX } from "./icons";

type Action = "interested" | "seen" | "not_interested" | "block_genre";
type Genre = { slug: string; label: string };

const DONE: Record<Action, string> = {
  interested: "Ajoutée à ta liste",
  seen: "Notée comme vue",
  not_interested: "On ne te la proposera plus",
  block_genre: "Genre retiré de tes recommandations",
};

function vibrate() {
  try {
    navigator.vibrate?.(12);
  } catch {}
}

function useFeedback(showId: number, inWatchlist: boolean, onHide?: (h: boolean) => void) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<Action | null>(inWatchlist ? "interested" : null);
  const run = (action: Action, extra: { genre?: string; rating?: number | null } = {}, after?: () => void) =>
    start(async () => {
      vibrate();
      await sendFeedback({ showId, action, ...extra });
      setDone(action);
      after?.();
      if (action !== "interested") onHide?.(true);
    });
  const undo = () =>
    start(async () => {
      await undoFeedback(showId);
      setDone(null);
      onHide?.(false);
    });
  return { pending, done, run, undo };
}

/**
 * Les quatre retours possibles sur une recommandation, en plusieurs présentations :
 *  - "card"  : sur téléphone un bouton « ⋯ » qui ouvre un panneau ; sur grand écran des icônes
 *  - "full"  : boutons libellés (fiche série, grand écran)
 *  - "bar"   : barre d'action fixe en bas de la fiche série (téléphone)
 */
export function FeedbackBar({
  showId,
  showName,
  genres,
  inWatchlist = false,
  variant = "card",
  onHide,
}: {
  showId: number;
  showName?: string;
  genres: Genre[];
  inWatchlist?: boolean;
  variant?: "card" | "full" | "bar";
  compact?: boolean;
  onHide?: (hidden: boolean) => void;
}) {
  const fb = useFeedback(showId, inWatchlist, onHide);
  const [sheet, setSheet] = useState<null | "menu" | "rate" | "genre">(null);
  const close = () => setSheet(null);

  const sheets = (
    <>
      <Sheet open={sheet === "menu"} onClose={close} title={showName}>
        <MenuList genres={genres} done={fb.done} pending={fb.pending} onAction={(a) => (a === "seen" ? setSheet("rate") : a === "block_genre" ? (genres.length === 1 ? fb.run("block_genre", { genre: genres[0].slug }, close) : setSheet("genre")) : fb.run(a, {}, close))} />
      </Sheet>
      <Sheet open={sheet === "rate"} onClose={close} title="Ta note sur 10">
        <RateGrid pending={fb.pending} onRate={(r) => fb.run("seen", { rating: r }, close)} />
      </Sheet>
      <Sheet open={sheet === "genre"} onClose={close} title="Quel genre ne plus voir ?">
        <GenreList genres={genres} pending={fb.pending} onPick={(g) => fb.run("block_genre", { genre: g }, close)} />
      </Sheet>
    </>
  );

  const doneLine = fb.done && !(fb.done === "interested" && inWatchlist && variant === "card") && (
    <div className="flex min-h-9 items-center justify-between gap-2 text-[13px] text-muted" role="status">
      <span>{DONE[fb.done]}</span>
      {fb.done !== "block_genre" && (
        <button onClick={fb.undo} disabled={fb.pending} className="px-1 py-2 text-violet">
          Annuler
        </button>
      )}
    </div>
  );

  if (variant === "bar") {
    return (
      <>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fb.run("interested")}
            disabled={fb.pending || fb.done === "interested"}
            className={clsx("flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold", fb.done === "interested" ? "bg-violet/20 text-violet" : "bg-fg text-ink")}
          >
            <IconBookmark /> {fb.done === "interested" ? "Dans ma liste" : "Ça m'intéresse"}
          </button>
          <button onClick={() => setSheet("rate")} disabled={fb.pending} className="flex h-12 items-center gap-2 rounded-full border border-line px-4 text-[15px]">
            <IconEye /> Déjà vu
          </button>
          <button onClick={() => setSheet("menu")} aria-label="Autres actions" className="grid h-12 w-12 place-items-center rounded-full border border-line">
            <IconDots />
          </button>
        </div>
        {sheets}
      </>
    );
  }

  if (doneLine && variant === "card") return doneLine;

  if (variant === "full") {
    const btn = "inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-2 text-sm text-fg/90 hover:border-dim hover:bg-panel disabled:opacity-40";
    return (
      <>
        {doneLine || (
          <div className="flex flex-wrap gap-2">
            <button className={btn} disabled={fb.pending} onClick={() => fb.run("interested")}>
              <IconBookmark /> Ça m&apos;intéresse
            </button>
            <button className={btn} disabled={fb.pending} onClick={() => setSheet("rate")}>
              <IconEye /> Déjà vu
            </button>
            <button className={btn} disabled={fb.pending} onClick={() => fb.run("not_interested")}>
              <IconX /> Pas intéressé
            </button>
            {genres.length > 0 && (
              <button className={btn} disabled={fb.pending} onClick={() => (genres.length === 1 ? fb.run("block_genre", { genre: genres[0].slug }) : setSheet("genre"))}>
                <IconBan /> Ne plus me recommander ce genre
              </button>
            )}
          </div>
        )}
        {sheets}
      </>
    );
  }

  // variant "card"
  const icon = "grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-panel hover:text-fg disabled:opacity-40";
  return (
    <>
      <div className="flex items-center justify-between sm:hidden">
        <button
          onClick={() => fb.run("interested")}
          disabled={fb.pending || fb.done === "interested"}
          className={clsx("-ml-2 grid h-10 w-10 place-items-center rounded-full", fb.done === "interested" ? "text-violet" : "text-muted")}
          aria-label="Ça m'intéresse"
        >
          <IconBookmark />
        </button>
        <button onClick={() => setSheet("menu")} className="-mr-2 grid h-10 w-10 place-items-center rounded-full text-muted" aria-label="Plus d'actions">
          <IconDots />
        </button>
      </div>
      <div className="-ml-1.5 hidden items-center gap-0.5 sm:flex">
        <button className={clsx(icon, fb.done === "interested" && "text-violet")} disabled={fb.pending || fb.done === "interested"} onClick={() => fb.run("interested")} aria-label="Ça m'intéresse" title="Ça m'intéresse">
          <IconBookmark />
        </button>
        <button className={icon} disabled={fb.pending} onClick={() => setSheet("rate")} aria-label="Déjà vu" title="Déjà vu">
          <IconEye />
        </button>
        <button className={icon} disabled={fb.pending} onClick={() => fb.run("not_interested")} aria-label="Pas intéressé" title="Pas intéressé">
          <IconX />
        </button>
        {genres.length > 0 && (
          <button className={icon} disabled={fb.pending} onClick={() => (genres.length === 1 ? fb.run("block_genre", { genre: genres[0].slug }) : setSheet("genre"))} aria-label="Ne plus me recommander ce genre" title="Ne plus me recommander ce genre">
            <IconBan />
          </button>
        )}
      </div>
      {sheets}
    </>
  );
}

function MenuList({ genres, done, pending, onAction }: { genres: Genre[]; done: Action | null; pending: boolean; onAction: (a: Action) => void }) {
  const row = "flex w-full items-center gap-4 rounded-2xl px-4 py-4 text-left text-[16px] active:bg-panel disabled:opacity-40";
  return (
    <div className="divide-y divide-line/60 overflow-hidden rounded-2xl bg-ink">
      <button className={row} disabled={pending || done === "interested"} onClick={() => onAction("interested")}>
        <IconBookmark className="text-violet" /> {done === "interested" ? "Déjà dans ta liste" : "Ça m'intéresse"}
      </button>
      <button className={row} disabled={pending} onClick={() => onAction("seen")}>
        <IconEye className="text-muted" /> Déjà vu
      </button>
      <button className={row} disabled={pending} onClick={() => onAction("not_interested")}>
        <IconX className="text-muted" /> Pas intéressé
      </button>
      {genres.length > 0 && (
        <button className={row} disabled={pending} onClick={() => onAction("block_genre")}>
          <IconBan className="text-danger" />
          <span>
            Ne plus me recommander ce genre
            <span className="block text-[13px] text-dim">{genres.map((g) => g.label).join(", ")}</span>
          </span>
        </button>
      )}
    </div>
  );
}

function RateGrid({ pending, onRate }: { pending: boolean; onRate: (r: number | null) => void }) {
  return (
    <div>
      <p className="mb-4 text-center text-sm text-muted">Ta note affine tes prochaines recommandations.</p>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} onClick={() => onRate(n)} disabled={pending} className="aspect-square rounded-2xl bg-panel text-lg font-semibold tabular-nums active:bg-violet active:text-ink sm:hover:bg-violet sm:hover:text-ink">
            {n}
          </button>
        ))}
      </div>
      <button onClick={() => onRate(null)} disabled={pending} className="mt-4 w-full rounded-full border border-line py-3 text-[15px] text-muted">
        Vue, sans la noter
      </button>
    </div>
  );
}

function GenreList({ genres, pending, onPick }: { genres: Genre[]; pending: boolean; onPick: (slug: string) => void }) {
  return (
    <div className="grid gap-2">
      {genres.map((g) => (
        <button key={g.slug} onClick={() => onPick(g.slug)} disabled={pending} className="rounded-2xl bg-panel px-4 py-4 text-left text-[16px] active:bg-danger/20">
          {g.label}
        </button>
      ))}
    </div>
  );
}
