"use client";

import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import type { CardData } from "@/lib/view";
import { CompatRing } from "./CompatRing";
import { FeedbackBar } from "./FeedbackBar";
import { Poster } from "./Poster";
import { IconGem } from "./icons";

export function ShowCard({ card, width = "w-[142px] sm:w-[188px]" }: { card: CardData; width?: string }) {
  const [hidden, setHidden] = useState(false);
  const meta = [card.year, card.platforms[0] ?? null, card.seasons ? `${card.seasons} saison${card.seasons > 1 ? "s" : ""}` : null].filter(Boolean).join(", ");
  return (
    <article className={clsx("group relative shrink-0 transition-opacity duration-300", width, hidden && "opacity-35")}>
      <Link href={`/series/${card.id}`} className="block rounded-[10px]">
        <div className="relative">
          <Poster path={card.posterPath} name={card.name} />
          <CompatRing score={card.score} size={40} className="absolute -bottom-3 right-1.5 shadow-lg shadow-black/40 sm:right-2" />
          {card.gem && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink/85 px-2 py-0.5 text-[11px] font-semibold text-gold backdrop-blur">
              <IconGem width={12} height={12} /> Pépite
            </span>
          )}
          {card.discovery && <span className="absolute left-2 top-2 rounded-full bg-ink/85 px-2 py-0.5 text-[11px] font-semibold text-volt backdrop-blur">Pas de côté</span>}
        </div>
        <h3 className="mt-4 line-clamp-1 pr-1 text-[14px] sm:text-[15px] font-semibold leading-snug text-fg group-hover:text-white">{card.name}</h3>
        {card.note ? (
          <p className={clsx("text-[13px]", card.noteTone === "live" ? "text-violet" : card.noteTone === "unconfirmed" ? "text-gold" : "text-muted")}>{card.note}</p>
        ) : (
          <p className="line-clamp-1 text-[13px] text-dim">{meta || " "}</p>
        )}
        <p className="mt-1 line-clamp-3 text-[12.5px] leading-snug text-muted sm:mt-1.5 sm:text-[13px]">{card.headline}</p>
      </Link>
      <div className="mt-1 sm:mt-2">
        <FeedbackBar showId={card.id} showName={card.name} genres={card.genres} inWatchlist={card.inWatchlist} onHide={setHidden} />
      </div>
    </article>
  );
}
