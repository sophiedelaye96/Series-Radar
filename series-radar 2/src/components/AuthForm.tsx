"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, register, type FormState } from "@/app/actions";

const field = "mt-1.5 w-full rounded-lg border border-line bg-ink-2 px-3.5 py-3 text-[15px] text-fg placeholder:text-dim focus:border-violet focus:outline-none";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? login : register, undefined);
  return (
    <form action={action} className="w-full max-w-sm space-y-5">
      <div>
        <h1 className="font-display text-4xl leading-tight">{mode === "login" ? "Bon retour" : "Crée ton radar"}</h1>
        <p className="mt-1 text-sm text-muted">{mode === "login" ? "Tes recommandations t'attendent." : "Deux minutes pour décrire tes goûts, ensuite le radar travaille pour toi."}</p>
      </div>
      {mode === "register" && (
        <label className="block text-sm text-muted">
          Prénom <span className="text-dim">(facultatif)</span>
          <input name="name" autoComplete="given-name" className={field} />
        </label>
      )}
      <label className="block text-sm text-muted">
        E-mail
        <input name="email" type="email" required autoComplete="email" className={field} />
      </label>
      <label className="block text-sm text-muted">
        Mot de passe
        <input name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} className={field} />
        {mode === "register" && <span className="mt-1 block text-xs text-dim">8 caractères minimum.</span>}
      </label>
      {state?.error && (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="w-full rounded-lg bg-fg py-3 text-[15px] font-semibold text-ink transition hover:bg-white disabled:opacity-60">
        {pending ? "Un instant…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
      </button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            Pas encore de compte ? <Link href="/register" className="text-violet hover:text-fg">Créer un compte</Link>
          </>
        ) : (
          <>
            Déjà inscrit ? <Link href="/login" className="text-violet hover:text-fg">Se connecter</Link>
          </>
        )}
      </p>
    </form>
  );
}
