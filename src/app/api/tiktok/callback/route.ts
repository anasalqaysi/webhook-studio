import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import {
  exchangeCodeForToken,
  fetchTikTokProfile,
  getTikTokRedirectUri,
  isTikTokConfigured,
  type TikTokAccountRecord,
} from "@/lib/tiktok";

export const dynamic = "force-dynamic";

const STATE_COOKIE = "tiktok_oauth_state";

function redirectWithError(origin: string, message: string) {
  const url = new URL("/tiktok-insights", origin);
  url.searchParams.set("error", message);
  const res = NextResponse.redirect(url);
  res.cookies.delete(STATE_COOKIE);
  return res;
}

export async function GET(request: NextRequest) {
  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;

  const oauthError = reqUrl.searchParams.get("error");
  if (oauthError) {
    const desc =
      reqUrl.searchParams.get("error_description") || oauthError;
    return redirectWithError(origin, desc);
  }

  const code = reqUrl.searchParams.get("code")?.trim();
  const state = reqUrl.searchParams.get("state")?.trim();
  const cookieState = request.cookies.get(STATE_COOKIE)?.value;

  if (!code) {
    return redirectWithError(origin, "لم يصل رمز التفويض (code) من تيك توك.");
  }

  if (!state || !cookieState || state !== cookieState) {
    return redirectWithError(
      origin,
      "فشل التحقق من حالة الأمان (state). حاول ربط الحساب مرة أخرى."
    );
  }

  if (!isTikTokConfigured()) {
    return redirectWithError(origin, "not_configured");
  }

  if (!isFirebaseConfigured()) {
    return redirectWithError(origin, "إعدادات Firebase غير مكتملة.");
  }

  try {
    const redirectUri = getTikTokRedirectUri(origin);
    const token = await exchangeCodeForToken(code, redirectUri);
    const profile = await fetchTikTokProfile(token.access_token, token.scope);

    const db = getFirestoreAdmin();
    const docRef = db.collection(COLLECTIONS.TIKTOK_ACCOUNTS).doc(token.open_id);
    const existingSnap = await docRef.get();
    const now = new Date();
    const nowIso = now.toISOString();
    const existingData = existingSnap.exists
      ? (existingSnap.data() as Partial<TikTokAccountRecord>)
      : null;

    const record: TikTokAccountRecord = {
      open_id: token.open_id,
      display_name: profile.display_name || "حساب تيك توك",
      username: profile.username,
      avatar_url: profile.avatar_url,
      access_token: token.access_token,
      refresh_token: token.refresh_token,
      expires_at: new Date(now.getTime() + token.expires_in * 1000).toISOString(),
      refresh_expires_at: new Date(
        now.getTime() + token.refresh_expires_in * 1000
      ).toISOString(),
      scope: token.scope,
      connected_at: existingData?.connected_at || nowIso,
      updated_at: nowIso,
    };

    await docRef.set(record);

    const successUrl = new URL("/tiktok-insights", origin);
    successUrl.searchParams.set("connected", token.open_id);
    const res = NextResponse.redirect(successUrl);
    res.cookies.delete(STATE_COOKIE);
    return res;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "حدث خطأ غير متوقع أثناء ربط حساب تيك توك.";
    return redirectWithError(origin, message);
  }
}
