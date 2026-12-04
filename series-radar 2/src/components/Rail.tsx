import type { CardData } from "@/lib/view";
import { ShowCard } from "./ShowCard";

export function Rail({ title, intro, cards, empty, id }: { title: string; intro?: string; cards: CardData[]; empty?: React.ReactNode; id?: string }) {
  return (
    <section className="mt-9 sm:mt-12" aria-labelledby={id}>
      <div className="mb-3.5 px-4 sm:mb-4 sm:px-8 lg:px-12">
        <h2 id={id} className="font-display text-[1.75rem] leading-none text-fg sm:text-[2.2rem]">
          {title}
        </h2>
        {intro && <p className="mt-1 max-w-[62ch] text-[13px] leading-snug text-muted sm:mt-1.5 sm:text-sm">{intro}</p>}
      </div>
      {cards.length ? (
        <div className="rail flex scroll-px-4 gap-3.5 overflow-x-auto px-4 pb-4 sm:scroll-px-8 sm:gap-5 sm:px-8 sm:pb-6 lg:px-12">
          {cards.map((c) => (
            <ShowCard key={c.id} card={c} />
          ))}
        </div>
      ) : (
        <div className="mx-4 rounded-2xl border border-dashed border-line px-4 py-5 text-[13px] text-muted sm:mx-8 sm:px-5 sm:py-6 sm:text-sm lg:mx-12">{empty}</div>
      )}
    </section>
  );
}
