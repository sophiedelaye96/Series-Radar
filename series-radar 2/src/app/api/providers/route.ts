import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSource } from "@/lib/sources";

export async function GET(req: Request) {
  if (!(await getCurrentUser())) return NextResponse.json([], { status: 401 });
  const region = (new URL(req.url).searchParams.get("region") ?? "BE").toUpperCase().slice(0, 2);
  try {
    return NextResponse.json(await getSource().listProviders(region));
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
