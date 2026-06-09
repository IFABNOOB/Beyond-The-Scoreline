import { NextResponse } from "next/server";

import { createAuthorizationUrl } from "@/lib/youtube-oauth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    return NextResponse.redirect(await createAuthorizationUrl(request.url));
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 400 }
    );
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Unable to start YouTube authorization.";
}
