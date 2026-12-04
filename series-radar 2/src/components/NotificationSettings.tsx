"use client";

import { useEffect, useState, useTransition } from "react";
import clsx from "clsx";
import { saveNotificationSettings } from "@/app/actions";
import type { NotifPrefs } from "@/lib/user";

const MODES: { value: NotifPrefs["mode"]; label: string; sub: string }[] = [
  { value: "immediate", label: "Immédiates", sub: "Dès que le radar détecte une série pour toi" },
  { value: "daily", label: "Résumé quotidien", sub: "Chaque matin à 9 h" },
  { value: "weekly", label: "Résumé hebdomadaire", sub: "Le lundi matin" },
  { value: "off", label: "Dans l'application seulement", sub: "Aucun envoi" },
];

function urlB64ToUint8Array(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function NotificationSettings({
  initial,
  platforms,
  pushAvailable,
  vapidKey,
  emailAvailable,
  email,
}: {
  initial: NotifPrefs;
  platforms: { id: number; name: string }[];
  pushAvailable: boolean;
  vapidKey: string;
  emailAvailable: boolean;
  email: string;
}) {
  const [s, setS] = useState(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const [pushState, setPushState] = useState<"unknown" | "on" | "off" | "denied" | "unsupported">("unknown");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setPushState("unsupported");
    if (Notification.permission === "denied") return setPushState("denied");
    navigator.serviceWorker.getRegistration("/sw.js").then(async (reg) => setPushState((await reg?.pushManager.getSubscription()) ? "on" : "off"));
  }, []);

  const enablePush = async () => {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return setPushState("denied");
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(vapidKey) });
    await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
    setPushState("on");
  };
  const disablePush = async () => {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setPushState("off");
  };

  const update = (patch: Partial<NotifPrefs>) => {
    const next = { ...s, ...patch };
    setS(next);
    setSaved(false);
    start(async () => {
      await saveNotificationSettings(next);
      setSaved(true);
    });
  };

  return (
    <div className="mt-5 space-y-8">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Fréquence</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODES.map((m) => (
            <label key={m.value} className={clsx("cursor-pointer rounded-xl border p-3.5 transition-colors", s.mode === m.value ? "border-violet bg-violet/10" : "border-line hover:border-dim")}>
              <input type="radio" name="mode" value={m.value} checked={s.mode === m.value} onChange={() => update({ mode: m.value })} className="sr-only" />
              <span className="block text-sm font-semibold">{m.label}</span>
              <span className="block text-[13px] text-muted">{m.sub}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="threshold" className="flex items-baseline justify-between text-sm font-semibold">
          Seuil de compatibilité
          <span className="font-display text-3xl font-normal tabular-nums">{s.threshold} %</span>
        </label>
        <input
          id="threshold"
          type="range"
          min={40}
          max={98}
          step={1}
          value={s.threshold}
          onChange={(e) => setS({ ...s, threshold: Number(e.target.value) })}
          onPointerUp={() => update({ threshold: s.threshold })}
          onKeyUp={() => update({ threshold: s.threshold })}
          className="mt-2 w-full accent-[var(--color-violet)]"
        />
        <p className="text-[13px] text-muted">Tu ne seras alerté que pour les nouveautés au-dessus de ce score. Les nouvelles saisons de tes séries ne sont pas concernées.</p>
      </div>

      <div>
        <p className="mb-3 text-sm font-semibold">Plateformes à surveiller</p>
        {platforms.length ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => update({ platforms: [] })} aria-pressed={!s.platforms.length} className={clsx("rounded-full border px-3.5 py-1.5 text-sm", !s.platforms.length ? "border-violet bg-violet/15" : "border-line text-muted")}>
              Toutes mes plateformes
            </button>
            {platforms.map((p) => {
              const on = s.platforms.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ platforms: on ? s.platforms.filter((x) => x !== p.id) : [...s.platforms, p.id] })}
                  className={clsx("rounded-full border px-3.5 py-1.5 text-sm", on ? "border-violet bg-violet/15" : "border-line text-muted")}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted">Aucune plateforme déclarée : le radar surveille toutes les plateformes. Ajoute tes abonnements dans « Mes goûts ».</p>
        )}
      </div>

      <div className="space-y-3">
        <Toggle label="Nouvelles saisons, dates annoncées ou reportées des séries que je suis" checked={s.newSeasons} onChange={(v) => update({ newSeasons: v })} />
        <Toggle label="Séries annoncées, avant leur sortie" checked={s.upcoming} onChange={(v) => update({ upcoming: v })} />
      </div>

      <div className="space-y-3 rounded-2xl border border-line p-4">
        <p className="text-sm font-semibold">Canaux</p>
        <Toggle label={`Notifications push sur cet appareil et mes autres appareils`} checked={s.push} onChange={(v) => update({ push: v })} />
        {s.push && (
          <div className="pl-12 text-[13px] text-muted">
            {!pushAvailable ? (
              <span className="text-gold">Le serveur n&apos;a pas de clés VAPID : les push sont désactivées.</span>
            ) : pushState === "on" ? (
              <>
                Cet appareil reçoit les notifications.{" "}
                <button onClick={disablePush} className="text-violet">
                  Le désactiver
                </button>
              </>
            ) : pushState === "denied" ? (
              <span className="text-gold">Ton navigateur bloque les notifications pour ce site.</span>
            ) : pushState === "unsupported" ? (
              <span>Ce navigateur ne prend pas en charge les notifications push.</span>
            ) : (
              <button onClick={enablePush} className="rounded-full border border-line px-3 py-1 text-fg hover:bg-panel">
                Activer sur cet appareil
              </button>
            )}
          </div>
        )}
        <Toggle label={`E-mail à ${email}`} checked={s.email} disabled={!emailAvailable} onChange={(v) => update({ email: v })} />
        {!emailAvailable && <p className="pl-12 text-[13px] text-gold">Aucun serveur d&apos;envoi configuré (SMTP).</p>}
      </div>

      <p className="h-5 text-[13px] text-dim" role="status">
        {pending ? "Enregistrement…" : saved ? "Réglages enregistrés" : ""}
      </p>
    </div>
  );
}

function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={clsx("flex cursor-pointer items-center gap-3 text-sm", disabled && "cursor-not-allowed opacity-50")}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx("relative h-6 w-10 shrink-0 rounded-full transition-colors", checked ? "bg-violet" : "bg-line")}
      >
        <span className={clsx("absolute top-0.5 h-5 w-5 rounded-full bg-fg transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
      </button>
      {label}
    </label>
  );
}
