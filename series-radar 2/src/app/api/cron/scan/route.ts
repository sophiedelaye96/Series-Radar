import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runScan } from "@/lib/radar/scan";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Déclenchement HTTP du scan (ex. Vercel Cron, GitHub Actions, cron système). Authorization: Bearer <CRON_SECRET> */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (!env.cronSecret || auth !== `Bearer ${env.cronSecret}`) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const stats = await runScan();
  return NextResponse.json({ ok: true, stats });
}
