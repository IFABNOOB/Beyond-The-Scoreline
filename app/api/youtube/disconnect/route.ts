import { NextResponse } from "next/server";

import { deleteStoredToken } from "@/lib/youtube-oauth";

export const runtime = "nodejs";

export async function POST() {
  await deleteStoredToken();
  return NextResponse.json({ ok: true });
}
