"use client";

import { useEffect, useState } from "react";
import { IconShare, IconX } from "./icons";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "sr-install-dismissed";

/** Invite à installer l'app sur l'écran d'accueil (Android : bouton ; iPhone : instructions Safari). */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    let dismissed = false;
    try {
      dismissed = Date.now() - Number(localStorage.getItem(KEY) || 0) < 14 * 864e5;
    } catch {}
    if (standalone || dismissed) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    if (isIos) {
      setIos(true);
      const t = setTimeout(() => setShow(true), 2500);
      return () => clearTimeout(t);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(KEY, String(Date.now()));
    } catch {}
  };

  if (!show) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom)+var(--badge-space,0px))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-ink-2/95 p-3 pl-3.5 shadow-2xl shadow-black backdrop-blur-xl lg:hidden" role="dialog" aria-label="Installer l'application">
      <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
      <div className="min-w-0 flex-1 text-[13px] leading-snug">
        <p className="font-semibold text-fg">Installer Series Radar</p>
        {ios ? (
          <p className="text-muted">
            Touche <IconShare width={14} height={14} className="inline -translate-y-0.5" /> puis « Sur l&apos;écran d&apos;accueil » pour recevoir les alertes.
          </p>
        ) : (
          <p className="text-muted">Comme une vraie app, avec les alertes sur ton téléphone.</p>
        )}
      </div>
      {!ios && evt && (
        <button
          onClick={async () => {
            await evt.prompt();
            await evt.userChoice;
            dismiss();
          }}
          className="rounded-full bg-fg px-4 py-2 text-[13px] font-semibold text-ink"
        >
          Installer
        </button>
      )}
      <button onClick={dismiss} aria-label="Plus tard" className="grid h-9 w-9 place-items-center rounded-full text-dim">
        <IconX width={16} height={16} />
      </button>
    </div>
  );
}
