"use client";

import { useState, useTransition } from "react";
import { savePreferences } from "@/app/actions";
import { Chips, PeoplePicker, PlatformPicker } from "@/components/pickers";
import type { UserPrefs } from "@/lib/reco/engine";
import { COUNTRIES, LANGUAGES, REGIONS, TASTE_GENRES } from "@/lib/taxonomy";

export function TasteEditor({ region: r0, prefs: p0 }: { region: string; prefs: UserPrefs }) {
  const [p, setP] = useState(p0);
  const [region, setRegion] = useState(r0);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(p) !== JSON.stringify(p0) || region !== r0;
  const genreOptions = TASTE_GENRES.map((g) => ({ value: g.slug, label: g.label }));

  const save = () =>
    start(async () => {
      await savePreferences({ ...p, region });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    });

  return (
    <section className="mt-12 space-y-10 pb-24">
      <Block title="Genres préférés" sub="Un coup de pouce initial ; tes notes pèsent davantage.">
        <Chips options={genreOptions.filter((g) => !p.blockedGenres.includes(g.value))} value={p.genres} onChange={(genres) => setP({ ...p, genres })} />
      </Block>
      <Block title="Genres exclus" sub="Le radar ne te les proposera plus. Touche un genre pour l'exclure ou le réautoriser.">
        <Chips tone="danger" options={genreOptions} value={p.blockedGenres} onChange={(blockedGenres) => setP({ ...p, blockedGenres, genres: p.genres.filter((g) => !blockedGenres.includes(g)) })} />
      </Block>
      <Block title="Langues originales">
        <Chips options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} value={p.languages} onChange={(languages) => setP({ ...p, languages })} />
      </Block>
      <Block title="Pays de production">
        <Chips options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} value={p.countries} onChange={(countries) => setP({ ...p, countries })} />
      </Block>
      <Block title="Acteurs, actrices, créateurs et créatrices">
        <div className="max-w-xl">
          <PeoplePicker value={p.people} onChange={(people) => setP({ ...p, people })} />
        </div>
      </Block>
      <Block title="Mes plateformes de streaming">
        <label className="mb-4 flex max-w-xs items-center gap-3 text-sm text-muted">
          Pays
          <select value={region} onChange={(e) => setRegion(e.target.value)} className="flex-1 rounded-lg border border-line bg-ink-2 px-3 py-2 text-fg">
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <PlatformPicker region={region} value={p.platforms} onChange={(platforms) => setP({ ...p, platforms })} />
      </Block>

      <div className="fixed inset-x-0 bottom-16 z-30 flex justify-center px-5 lg:bottom-6 lg:left-[248px]">
        {(dirty || saved) && (
          <div className="flex items-center gap-4 rounded-full border border-line bg-ink-2/95 py-2 pl-5 pr-2 shadow-2xl shadow-black/60 backdrop-blur">
            <span className="text-sm text-muted">{saved ? "Préférences enregistrées" : "Modifications non enregistrées"}</span>
            {!saved && (
              <button onClick={save} disabled={pending} className="rounded-full bg-fg px-4 py-2 text-sm font-semibold text-ink disabled:opacity-60">
                {pending ? "Enregistrement…" : "Enregistrer"}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Block({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-lg font-semibold">{title}</h2>
      {sub && <p className="mb-3 mt-0.5 text-sm text-muted">{sub}</p>}
      <div className={sub ? "" : "mt-3"}>{children}</div>
    </div>
  );
}
