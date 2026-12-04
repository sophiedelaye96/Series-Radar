"use client";

import { useState, useTransition } from "react";
import { refreshCandidates } from "@/app/actions";

export function RefreshButton({ subtle = false }: { subtle?: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await refreshCandidates();
          setMsg(`${r.count} séries vérifiées`);
        })
      }
      className={subtle ? "text-violet hover:text-fg disabled:opacity-60" : "rounded-full border border-line px-5 py-2.5 text-sm hover:bg-panel disabled:opacity-60"}
    >
      {pending ? "Recherche en cours…" : (msg ?? "Chercher de nouveaux candidats")}
    </button>
  );
}
