"use client";

import { useState, useTransition } from "react";
import { runScanNow } from "@/app/actions";

export function ScanNow() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button
        onClick={() =>
          start(async () => {
            try {
              const s = await runScanNow();
              setMsg(`${s.checked} séries vérifiées, ${s.events} événements, ${s.notifications} alertes.${s.partial ? " Passage rapide : la suite se fera lors du prochain passage planifié." : ""}`);
            } catch {
              setMsg("Le passage a échoué. Consulte les journaux du serveur.");
            }
          })
        }
        disabled={pending}
        className="rounded-full border border-line px-4 py-2 hover:bg-panel disabled:opacity-60"
      >
        {pending ? "Passage du radar en cours…" : "Lancer un passage maintenant"}
      </button>
      {msg && <span className="text-muted">{msg}</span>}
    </div>
  );
}
