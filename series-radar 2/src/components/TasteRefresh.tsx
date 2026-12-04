"use client";

import { useState, useTransition } from "react";
import { refreshTasteProfile } from "@/app/actions";

export function TasteRefresh({ hasPortrait }: { hasPortrait: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-5">
      <button
        onClick={() =>
          start(async () => {
            const r = await refreshTasteProfile();
            setError(r.error ?? null);
          })
        }
        disabled={pending}
        className="rounded-full border border-line px-4 py-2 text-sm hover:bg-panel disabled:opacity-60"
      >
        {pending ? "Analyse en cours…" : hasPortrait ? "Mettre à jour mon portrait" : "Analyser mes goûts"}
      </button>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
