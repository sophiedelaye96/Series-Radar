import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSource } from "@/lib/sources";

export async function GET(req: Request) {
  if (!(await getCurrentUser())) return NextResponse.json([], { status: 401 });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  try {
    return NextResponse.json((await getSource().searchShows(q)).slice(0, 12));
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
