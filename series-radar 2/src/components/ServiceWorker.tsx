"use client";

import { useEffect } from "react";

/** Enregistre le service worker : installation sur l'écran d'accueil, écran hors ligne, notifications push. */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
    if (secure) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
