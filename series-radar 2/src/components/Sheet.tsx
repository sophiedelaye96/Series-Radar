"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Panneau glissant depuis le bas de l'écran, comme dans une app native.
 * Se ferme en touchant le fond, avec Échap, ou en le faisant glisser vers le bas.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => setVisible(true));
      document.body.style.overflow = "hidden";
      panel.current?.focus();
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
      window.addEventListener("keydown", onKey);
      return () => {
        cancelAnimationFrame(id);
        document.body.style.overflow = "";
        window.removeEventListener("keydown", onKey);
      };
    }
    setVisible(false);
    setDrag(0);
  }, [open, onClose]);

  if (!mounted || !open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fermer" onClick={onClose} className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`} />
      <div
        ref={panel}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] max-w-lg overflow-y-auto rounded-t-[28px] border-t border-line bg-ink-2 px-5 pb-[calc(env(safe-area-inset-bottom)+20px+var(--badge-space,0px))] pt-2 shadow-2xl shadow-black outline-none sm:bottom-6 sm:rounded-[28px] sm:border"
        style={{
          transform: visible ? `translateY(${drag}px)` : "translateY(100%)",
          transition: startY.current === null ? "transform 320ms var(--ease-out-soft)" : "none",
        }}
        onTouchStart={(e) => {
          if ((panel.current?.scrollTop ?? 0) > 0) return;
          startY.current = e.touches[0].clientY;
        }}
        onTouchMove={(e) => {
          if (startY.current === null) return;
          setDrag(Math.max(0, e.touches[0].clientY - startY.current));
        }}
        onTouchEnd={() => {
          const d = drag;
          startY.current = null;
          if (d > 90) onClose();
          else setDrag(0);
        }}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" aria-hidden />
        {title && <h2 className="mb-4 text-center text-[15px] font-semibold">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
