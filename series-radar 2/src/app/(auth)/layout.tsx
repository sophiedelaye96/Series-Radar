import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "@/components/Logo";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-line/60 lg:block">
        <div className="absolute inset-0 grain" style={{ background: "radial-gradient(90% 70% at 30% 35%, #2a2350 0%, #171826 50%, #141519 100%)" }} />
        <svg className="absolute -right-40 top-1/2 h-[900px] w-[900px] -translate-y-1/2 opacity-60" viewBox="0 0 100 100" aria-hidden>
          {[46, 36, 26, 16].map((r) => (
            <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#2c2e39" strokeWidth="0.25" />
          ))}
          <path d="M50 4a46 46 0 0 1 44 32" fill="none" stroke="url(#ag)" strokeWidth="0.8" strokeLinecap="round" />
          <defs>
            <linearGradient id="ag"><stop offset="0" stopColor="#9d8cff" /><stop offset="1" stopColor="#4d8dff" /></linearGradient>
          </defs>
        </svg>
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo />
          <div>
            <p className="font-display text-[5.5rem] leading-[0.92] text-fg">
              Stop searching.
              <br />
              Start watching.
            </p>
            <p className="mt-6 max-w-md text-muted">
              Un radar personnel qui apprend tes goûts, surveille Netflix, Prime Video, Disney+, Apple TV+, Max, Paramount+ et les autres, puis te prévient quand une série est faite pour toi.
            </p>
          </div>
        </div>
      </section>
      <section className="flex flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+32px)] pt-[calc(env(safe-area-inset-top)+32px)]">
        <div className="mb-10 text-center lg:hidden">
          <Logo />
          <p className="mt-6 font-display text-[2.6rem] leading-[0.95]">
            Stop searching.
            <br />
            Start watching.
          </p>
        </div>
        {children}
      </section>
    </main>
  );
}
