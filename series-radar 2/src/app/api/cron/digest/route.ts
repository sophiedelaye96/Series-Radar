import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { sendDigests } from "@/lib/notify/dispatch";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (!env.cronSecret || auth !== `Bearer ${env.cronSecret}`) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const kind = new URL(req.url).searchParams.get("kind") === "weekly" ? "weekly" : "daily";
  return NextResponse.json({ ok: true, sent: await sendDigests(kind) });
}
