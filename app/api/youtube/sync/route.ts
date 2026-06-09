import { NextResponse } from "next/server";

import { syncYouTubeAnalytics } from "@/lib/youtube-api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    return NextResponse.json(await syncYouTubeAnalytics(request.url));
  } catch (error) {
    return NextResponse.json(
      {
        configured: true,
        connected: false,
        videos: [],
        error: getErrorMessage(error)
      },
      { status: 400 }
    );
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Unable to sync YouTube analytics.";
}
