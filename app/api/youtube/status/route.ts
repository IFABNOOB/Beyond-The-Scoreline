import { NextResponse } from "next/server";

import { getYouTubeConnectionStatus } from "@/lib/youtube-api";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return NextResponse.json(await getYouTubeConnectionStatus(request.url));
}
