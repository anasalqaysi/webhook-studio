import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  buildTikTokAuthorizeUrl,
  getTikTokRedirectUri,
  isTikTokConfigured,
} from "@/lib/tiktok";

export const dynamic = "force-dynamic";

const STATE_COOKIE = "tiktok_oauth_state";

export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;

  if (!isTikTokConfigured()) {
    return NextResponse.redirect(
      new URL("/tiktok-insights?error=not_configured", origin)
    );
  }

  const state = crypto.randomBytes(16).toString("hex");
  const redirectUri = getTikTokRedirectUri(origin);
  const authorizeUrl = buildTikTokAuthorizeUrl(state, redirectUri);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });

  return response;
}
