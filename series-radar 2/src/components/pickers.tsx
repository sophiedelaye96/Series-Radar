"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { removeUserShow, setUserShow } from "@/app/actions";
import type { Person, Provider, ShowSummary } from "@/lib/sources/types";
import { tmdbImage } from "@/lib/sources/tmdb";
import { Poster } from "./Poster";
import { IconSearch, IconX } from "./icons";

// ─── Puces de sélection multiple ───────────────────────────────────
export function Chips({
  options,
  value,
  onChange,
  tone = "violet",
}: {
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  tone?: "violet" | "danger";
}) {
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(o.value)}
            className={clsx(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              on ? (tone === "danger" ? "border-danger/60 bg-danger/15 text-danger" : "border-violet bg-violet/15 text-fg") : "border-line text-muted hover:border-dim hover:text-fg",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── Plateformes ───────────────────────────────────────────────────
export function PlatformPicker({ region, value, onChange }: { region: string; value: number[]; onChange: (v: number[]) => void }) {
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    setProviders(null);
    fetch(`/api/providers?region=${region}`)
      .then((r) => r.json())
      .then((d) => setProviders(Array.isArray(d) ? d : []))
      .catch(() => setProviders([]));
  }, [region]);
  if (!providers) return <p className="text-sm text-dim">Chargement des plateformes disponibles…</p>;
  if (!providers.length) return <p className="text-sm text-danger">Impossible de charger les plateformes pour cette région.</p>;
  const shown = all ? providers : providers.slice(0, 18);
  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shown.map((p) => {
          const on = value.includes(p.id);
          const logo = tmdbImage(p.logoPath, "w92");
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(p.id)}
              className={clsx("flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors", on ? "border-violet bg-violet/10 text-fg" : "border-line text-muted hover:border-dim")}
            >
              {logo ? <img src={logo} alt="" className="h-8 w-8 rounded-lg" /> : <span className="grid h-8 w-8 place-items-center rounded-lg bg-panel text-xs font-bold text-fg">{p.name.slice(0, 2)}</span>}
              <span className="line-clamp-2 leading-tight">{p.name}</span>
            </button>
          );
        })}
      </div>
      {providers.length > 18 && (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 text-sm text-violet hover:text-fg">
          {all ? "Afficher moins" : `Afficher les ${providers.length} plateformes`}
        </button>
      )}
    </div>
  );
}

// ─── Personnes (acteurs, créateurs) ────────────────────────────────
export function PeoplePicker({ value, onChange }: { value: { id: number; name: string; role?: string }[]; onChange: (v: { id: number; name: string; role?: string }[]) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) return setResults([]);
    const t = setTimeout(() => {
      fetch(`/api/people?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => setResults(Array.isArray(d) ? d : []));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div>
      {value.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {value.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full border border-violet/60 bg-violet/10 py-1 pl-3 pr-1.5 text-sm">
              {p.name}
              <button type="button" onClick={() => onChange(value.filter((x) => x.id !== p.id))} aria-label={`Retirer ${p.name}`} className="rounded-full p-0.5 text-muted hover:text-fg">
                <IconX width={14} height={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <SearchInput value={q} onChange={setQ} placeholder="Un acteur, une actrice, un·e créateur·rice…" />
      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {results.slice(0, 6).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={value.some((v) => v.id === p.id)}
                onClick={() => {
                  onChange([...value, { id: p.id, name: p.name }]);
                  setQ("");
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-panel disabled:opacity-40"
              >
                {p.profilePath ? <img src={tmdbImage(p.profilePath, "w92")!} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="h-9 w-9 rounded-full bg-panel" />}
                <span>
                  <span className="block text-sm text-fg">{p.name}</span>
                  {p.knownFor && <span className="block text-xs text-dim">{p.knownFor}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean }) {
  return (
    <label className="flex items-center gap-2.5 rounded-xl border border-line bg-ink-2 px-3.5 focus-within:border-violet">
      <IconSearch className="text-dim" />
      <input type="search" enterKeyHint="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus} className="w-full bg-transparent py-3 text-[15px] placeholder:text-dim focus:outline-none" aria-label={placeholder} />
    </label>
  );
}

// ─── Séries de l'utilisateur ───────────────────────────────────────
export type PickedShow = { id: number; name: string; posterPath: string | null; year: string | null; status: string; rating: number | null };

export const STATUS_OPTIONS = [
  { value: "loved", label: "Adorée" },
  { value: "watched", label: "Vue" },
  { value: "watching", label: "En cours" },
  { value: "abandoned", label: "Abandonnée" },
  { value: "want", label: "À voir" },
];

export function ShowPicker({ initial, suggestOnEmpty = false, autoFocus = false }: { initial: PickedShow[]; suggestOnEmpty?: boolean; autoFocus?: boolean }) {
  const [picked, setPicked] = useState<PickedShow[]>(initial);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ShowSummary[]>([]);
  const [, start] = useTransition();
  const seq = useRef(0);

  useEffect(() => {
    if (!q.trim() && !suggestOnEmpty) return setResults([]);
    const n = ++seq.current;
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => n === seq.current && setResults(Array.isArray(d) ? d : []));
    }, 250);
    return () => clearTimeout(t);
  }, [q, suggestOnEmpty]);

  const add = (s: ShowSummary, status = "loved") => {
    if (picked.some((p) => p.id === s.id)) return;
    setPicked((p) => [{ id: s.id, name: s.name, posterPath: s.posterPath ?? null, year: s.firstAirDate?.slice(0, 4) ?? null, status, rating: null }, ...p]);
    start(() => setUserShow({ showId: s.id, status: status as "loved" }).then(() => undefined));
  };
  const update = (id: number, patch: Partial<PickedShow>) => {
    setPicked((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    const cur = picked.find((p) => p.id === id)!;
    const next = { ...cur, ...patch };
    start(() => setUserShow({ showId: id, status: next.status as "loved", rating: next.rating, favorite: next.status === "loved" }).then(() => undefined));
  };
  const remove = (id: number) => {
    setPicked((list) => list.filter((p) => p.id !== id));
    start(() => removeUserShow(id));
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <SearchInput value={q} onChange={setQ} placeholder="Chercher une série (titre français ou original)" autoFocus={autoFocus} />
        <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
          {results
            .filter((r) => !picked.some((p) => p.id === r.id))
            .slice(0, 12)
            .map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => add(r)} className="group w-full text-left" aria-label={`Ajouter ${r.name}`}>
                  <div className="relative">
                    <Poster path={r.posterPath} name={r.name} size="w185" className="transition group-hover:opacity-80" />
                    <span className="absolute inset-x-2 bottom-2 rounded-md bg-ink/85 py-1 text-center text-xs font-semibold opacity-0 backdrop-blur transition group-hover:opacity-100 group-focus-visible:opacity-100">Ajouter</span>
                  </div>
                  <span className="mt-1.5 line-clamp-1 text-[13px] text-fg">{r.name}</span>
                  <span className="text-xs text-dim">{r.firstAirDate?.slice(0, 4) ?? "Date inconnue"}</span>
                </button>
              </li>
            ))}
        </ul>
        {q && !results.length && <p className="mt-3 text-sm text-dim">Aucun résultat pour « {q} ».</p>}
      </div>

      <div>
        <p className="mb-3 text-sm text-muted">
          {picked.length === 0 ? "Ajoute au moins trois séries : celles que tu as adorées comptent le plus." : `${picked.length} série${picked.length > 1 ? "s" : ""} dans ton profil.`}
        </p>
        <ul className="space-y-2">
          {picked.map((p) => (
            <li key={p.id} className="flex gap-3 rounded-xl border border-line bg-ink-2 p-2.5">
              <div className="w-12 shrink-0">
                <Poster path={p.posterPath} name={p.name} size="w185" className="!rounded-md [&>span:first-child]:hidden [&>span:last-child]:text-[9px]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-sm font-semibold">
                    {p.name} <span className="font-normal text-dim">{p.year}</span>
                  </p>
                  <button type="button" onClick={() => remove(p.id)} aria-label={`Retirer ${p.name}`} className="text-dim hover:text-fg">
                    <IconX width={16} height={16} />
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {STATUS_OPTIONS.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => update(p.id, { status: s.value })}
                      aria-pressed={p.status === s.value}
                      className={clsx("rounded-full px-2.5 py-1 text-xs sm:py-0.5", p.status === s.value ? (s.value === "abandoned" ? "bg-danger/20 text-danger" : "bg-violet/20 text-fg") : "text-dim hover:text-fg")}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <RatingRow value={p.rating} onChange={(r) => update(p.id, { rating: r })} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function RatingRow({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="mt-1.5 flex items-center gap-0.5" role="radiogroup" aria-label="Note sur 10">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} sur 10`}
          onClick={() => onChange(value === n ? null : n)}
          className={clsx("h-7 min-w-0 flex-1 rounded text-[11px] tabular-nums transition-colors sm:h-6 sm:w-6 sm:flex-none", value != null && n <= value ? "bg-violet text-ink" : "bg-panel text-dim hover:text-fg")}
        >
          {n}
        </button>
      ))}
      <span className="ml-2 hidden text-xs text-dim sm:inline">{value ? `${value}/10` : "Non notée"}</span>
    </div>
  );
}
