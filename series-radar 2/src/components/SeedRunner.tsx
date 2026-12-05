"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { refreshCandidates } from "@/app/actions";

/**
 * Cherche des séries pour la personne en plusieurs petites requêtes successives
 * (chacune reste sous la limite de temps de l'hébergement), puis rafraîchit le radar.
 */
export function SeedRunner({ steps, auto }: { steps: number; auto: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "running" | "done">("idle");
  const [step, setStep] = useState(0);
  const started = useRef(false);

  const run = async () => {
    if (started.current) return;
    started.current = true;
    setState("running");
    let found = 0;
    for (let s = 0; s < steps; s++) {
      setStep(s + 1);
      const r = await refreshCandidates(s).catch(() => ({ count: 0 }));
      found += r.count;
    }
    setState("done");
    if (found > 0) router.refresh();
  };

  useEffect(() => {
    if (auto) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  if (state === "running")
    return (
      <div className="mx-4 mt-4 flex items-center gap-3 rounded-2xl border border-line bg-ink-2 px-4 py-3 text-[13px] text-muted sm:mx-8 lg:mx-12" role="status">
        <span className="h-2 w-2 animate-pulse rounded-full bg-violet" aria-hidden />
        Le radar cherche des séries pour toi ({step}/{steps})… Tu peux continuer à naviguer.
      </div>
    );
  if (state === "done" || auto) return null;
  return (
    <button onClick={run} className="text-violet hover:text-fg">
      Chercher de nouveaux candidats
    </button>
  );
}
