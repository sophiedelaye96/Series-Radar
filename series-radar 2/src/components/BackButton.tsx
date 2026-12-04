"use client";

import { useRouter } from "next/navigation";
import { IconBack } from "./icons";

export function BackButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      onClick={() => (history.length > 1 ? router.back() : router.push("/"))}
      className={`inline-flex h-10 items-center gap-1 rounded-full bg-ink/60 pl-2 pr-3.5 text-[14px] text-fg backdrop-blur active:bg-panel ${className}`}
    >
      <IconBack width={20} height={20} /> Retour
    </button>
  );
}
