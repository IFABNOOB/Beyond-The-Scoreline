import { NextResponse } from "next/server";

import { exchangeCodeForToken } from "@/lib/youtube-oauth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  const oauthError = requestUrl.searchParams.get("error");

  if (oauthError) {
    return redirectHome(request.url, `youtube=error&message=${oauthError}`);
  }

  if (!code || !state) {
    return redirectHome(request.url, "youtube=error&message=missing_code");
  }

  try {
    await exchangeCodeForToken({
      code,
      requestUrl: request.url,
      state
    });

    return redirectHome(request.url, "youtube=connected");
  } catch (error) {
    return redirectHome(
      request.url,
      `youtube=error&message=${encodeURIComponent(getErrorMessage(error))}`
    );
  }
}

function redirectHome(requestUrl: string, query: string) {
  const url = new URL("/", requestUrl);
  url.search = query;
  return NextResponse.redirect(url);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Unable to finish YouTube authorization.";
}
