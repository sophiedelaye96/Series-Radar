"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { removeUserShow, setUserShow } from "@/app/actions";
import { RatingRow, STATUS_OPTIONS } from "./pickers";

export function MyShowControl({ showId, status: s0, rating: r0 }: { showId: number; status: string | null; rating: number | null }) {
  const [status, setStatus] = useState(s0);
  const [rating, setRating] = useState(r0);
  const [pending, start] = useTransition();
  const save = (st: string | null, r: number | null) =>
    start(async () => {
      if (!st) await removeUserShow(showId);
      else await setUserShow({ showId, status: st as "loved", rating: r, favorite: st === "loved" });
    });
  return (
    <div className={clsx("rounded-2xl border border-line bg-ink-2 p-4", pending && "opacity-70")}>
      <p className="text-sm font-semibold">Dans mes séries</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {STATUS_OPTIONS.map((o) => (
          <button
            key={o.value}
            onClick={() => {
              const next = status === o.value ? null : o.value;
              setStatus(next);
              save(next, rating);
            }}
            aria-pressed={status === o.value}
            className={clsx("rounded-full border px-3 py-1 text-[13px]", status === o.value ? (o.value === "abandoned" ? "border-danger/50 bg-danger/15 text-danger" : "border-violet bg-violet/15 text-fg") : "border-line text-muted hover:text-fg")}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <p className="text-[13px] text-muted">Ma note</p>
        <RatingRow
          value={rating}
          onChange={(r) => {
            setRating(r);
            const st = status ?? "watched";
            setStatus(st);
            save(st, r);
          }}
        />
      </div>
    </div>
  );
}
