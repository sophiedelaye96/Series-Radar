"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import clsx from "clsx";
import { completeOnboarding, savePreferences } from "@/app/actions";
import { Logo } from "@/components/Logo";
import { Chips, PeoplePicker, PlatformPicker, ShowPicker, type PickedShow } from "@/components/pickers";
import type { UserPrefs } from "@/lib/reco/engine";
import { COUNTRIES, LANGUAGES, REGIONS, TASTE_GENRES } from "@/lib/taxonomy";

const STEPS = ["Tes séries", "Tes genres", "Tes plateformes", "Tes affinités"];

export function Onboarding({ demo, region: initialRegion, initialShows, initialPrefs }: { demo: boolean; region: string; initialShows: PickedShow[]; initialPrefs: UserPrefs }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [prefs, setPrefs] = useState(initialPrefs);
  const [region, setRegion] = useState(initialRegion);
  const [pending, start] = useTransition();

  const save = (patch: Partial<UserPrefs> & { region?: string }) => savePreferences(patch);
  const next = () =>
    start(async () => {
      if (step === 1) await save({ genres: prefs.genres });
      if (step === 2) await save({ platforms: prefs.platforms, region });
      if (step === 3) {
        await save({ languages: prefs.languages, countries: prefs.countries, people: prefs.people });
        await completeOnboarding();
        router.push("/?calibrage=1");
        router.refresh();
        return;
      }
      setStep(step + 1);
      window.scrollTo({ top: 0 });
    });

  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-4 pb-52 pt-[calc(env(safe-area-inset-top)+16px)] sm:px-8 sm:pt-8">
      <header className="flex items-center justify-between">
        <Logo />
        {demo && <span className="rounded-full border border-gold/30 px-3 py-1 text-xs text-gold">Mode démo : séries fictives</span>}
      </header>

      <p className="mt-7 text-[13px] text-dim sm:hidden">Étape {step + 1} sur 4 : {STEPS[step]}</p>
      <ol className="mt-2 grid grid-cols-4 gap-2 sm:mt-10" aria-label="Étapes">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" onClick={() => i < step && setStep(i)} disabled={i > step} className="w-full text-left disabled:cursor-default">
              <span className={clsx("block h-1 rounded-full", i <= step ? "bg-gradient-to-r from-violet to-volt" : "bg-line")} />
              <span className={clsx("mt-2 hidden text-[13px] sm:block", i === step ? "text-fg" : "text-dim")}>
                {i + 1}. {s}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <section className="mt-7 sm:mt-10">
        {step === 0 && (
          <>
            <Title title="Quelles séries as-tu regardées ?" sub="Adorées, vues, en cours ou abandonnées : tout compte. Les notes sur 10 sont facultatives mais précieuses." />
            <ShowPicker initial={initialShows} suggestOnEmpty={demo} autoFocus={!demo} />
          </>
        )}
        {step === 1 && (
          <>
            <Title title="Les genres vers lesquels tu reviens" sub="Un point de départ seulement : le radar apprend surtout de tes séries et de tes retours, au-delà des étiquettes." />
            <Chips options={TASTE_GENRES.map((g) => ({ value: g.slug, label: g.label }))} value={prefs.genres} onChange={(genres) => setPrefs({ ...prefs, genres })} />
          </>
        )}
        {step === 2 && (
          <>
            <Title title="Tes abonnements" sub="Les séries disponibles sur tes plateformes passent devant, et tu choisiras plus tard celles à surveiller." />
            <label className="mb-5 flex max-w-xs items-center gap-3 text-sm text-muted">
              Pays
              <select value={region} onChange={(e) => setRegion(e.target.value)} className="flex-1 rounded-lg border border-line bg-ink-2 px-3 py-2 text-fg">
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <PlatformPicker region={region} value={prefs.platforms} onChange={(platforms) => setPrefs({ ...prefs, platforms })} />
          </>
        )}
        {step === 3 && (
          <div className="space-y-10">
            <Title title="Tes affinités" sub="Tout est facultatif. Tu pourras y revenir dans « Mes goûts »." />
            <div>
              <h3 className="mb-3 text-sm font-semibold text-fg">Langues originales que tu aimes</h3>
              <Chips options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} value={prefs.languages} onChange={(languages) => setPrefs({ ...prefs, languages })} />
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold text-fg">Pays de production</h3>
              <Chips options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} value={prefs.countries} onChange={(countries) => setPrefs({ ...prefs, countries })} />
            </div>
            <div className="max-w-xl">
              <h3 className="mb-3 text-sm font-semibold text-fg">Acteurs, actrices, créateurs et créatrices</h3>
              <PeoplePicker value={prefs.people} onChange={(people) => setPrefs({ ...prefs, people })} />
            </div>
          </div>
        )}
      </section>

      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/92 pb-[calc(env(safe-area-inset-bottom)+var(--badge-space,0px))] backdrop-blur-lg">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8">
          <button type="button" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0 || pending} className="text-sm text-muted hover:text-fg disabled:invisible">
            Retour
          </button>
          <button type="button" onClick={next} disabled={pending} className="h-12 rounded-full bg-fg px-7 text-[15px] font-semibold text-ink hover:bg-white disabled:opacity-60 sm:h-auto sm:py-2.5 sm:text-sm">
            {pending ? (step === 3 ? "Calibrage du radar…" : "Enregistrement…") : step === 3 ? "Lancer mon radar" : "Continuer"}
          </button>
        </div>
      </footer>
    </main>
  );
}

function Title({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-7">
      <h1 className="font-display text-[2.3rem] leading-[1.02] sm:text-5xl">{title}</h1>
      <p className="mt-2 max-w-[60ch] text-[14px] text-muted sm:text-base">{sub}</p>
    </div>
  );
}
