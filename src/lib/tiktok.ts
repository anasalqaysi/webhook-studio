import { COLLECTIONS, getFirestoreAdmin } from "@/lib/firebase/admin";

export interface TikTokAccountRecord {
  open_id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  refresh_expires_at: string;
  scope: string;
  connected_at: string;
  updated_at: string;
}

export interface PublicTikTokAccount {
  open_id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  scope: string;
  connected_at: string;
  updated_at: string;
}

export interface TikTokProfileSummary {
  open_id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  profile_deep_link: string | null;
  is_verified: boolean;
  follower_count: number | null;
  following_count: number | null;
  likes_count: number | null;
  video_count: number | null;
}

export interface TikTokVideoItem {
  id: string;
  title: string;
  video_description: string;
  create_time: number | null;
  created_at: string | null;
  duration: number | null;
  cover_image_url: string | null;
  share_url: string | null;
  view_count: number;
  like_count: number;
  comment_count: number;
  share_count: number;
  engagement_rate: number | null;
}

export interface TikTokTokenResponse {
  access_token: string;
  expires_in: number;
  open_id: string;
  refresh_expires_in: number;
  refresh_token: string;
  scope: string;
  token_type: string;
}

export const TIKTOK_SCOPES =
  "user.info.basic,user.info.profile,user.info.stats,video.list";

const TIKTOK_AUTHORIZE_URL = "https://www.tiktok.com/v2/auth/authorize/";
const TIKTOK_TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const TIKTOK_USER_INFO_URL = "https://open.tiktokapis.com/v2/user/info/";
const TIKTOK_VIDEO_LIST_URL = "https://open.tiktokapis.com/v2/video/list/";

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

export function isTikTokConfigured(): boolean {
  return Boolean(
    process.env.TIKTOK_CLIENT_KEY?.trim() &&
      process.env.TIKTOK_CLIENT_SECRET?.trim()
  );
}

export function getTikTokRedirectUri(requestOrigin: string): string {
  const explicit = process.env.TIKTOK_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || requestOrigin).replace(
    /\/$/,
    ""
  );
  return `${baseUrl}/api/tiktok/callback`;
}

export function toPublicTikTokAccount(
  account: TikTokAccountRecord
): PublicTikTokAccount {
  return {
    open_id: account.open_id,
    display_name: account.display_name,
    username: account.username,
    avatar_url: account.avatar_url,
    scope: account.scope,
    connected_at: account.connected_at,
    updated_at: account.updated_at,
  };
}

export function buildTikTokAuthorizeUrl(
  state: string,
  redirectUri: string
): string {
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim() || "";
  const params = new URLSearchParams({
    client_key: clientKey,
    scope: TIKTOK_SCOPES,
    response_type: "code",
    redirect_uri: redirectUri,
    state,
  });
  return `${TIKTOK_AUTHORIZE_URL}?${params.toString()}`;
}

interface RawTokenJson {
  access_token?: string;
  expires_in?: number;
  open_id?: string;
  refresh_expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
  message?: string;
}

async function requestTikTokToken(
  params: Record<string, string>
): Promise<TikTokTokenResponse> {
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim();
  if (!clientKey || !clientSecret) {
    throw new Error(
      "متغيرات TIKTOK_CLIENT_KEY و TIKTOK_CLIENT_SECRET غير مضبوطة."
    );
  }

  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    ...params,
  });

  const res = await fetch(TIKTOK_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });

  const json = (await res.json().catch(() => ({}))) as RawTokenJson;

  if (!res.ok || json.error || !json.access_token || !json.open_id) {
    const errMsg =
      json.error_description ||
      json.message ||
      json.error ||
      `HTTP ${res.status}`;
    throw new Error(`فشل الحصول على توكن تيك توك: ${errMsg}`);
  }

  return {
    access_token: json.access_token,
    expires_in: Number(json.expires_in) || 86400,
    open_id: json.open_id,
    refresh_expires_in: Number(json.refresh_expires_in) || 31536000,
    refresh_token: json.refresh_token || "",
    scope: json.scope || "",
    token_type: json.token_type || "Bearer",
  };
}

export async function exchangeCodeForToken(
  code: string,
  redirectUri: string
): Promise<TikTokTokenResponse> {
  return requestTikTokToken({
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
  });
}

export async function refreshTikTokToken(
  refreshToken: string
): Promise<TikTokTokenResponse> {
  return requestTikTokToken({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
}

export async function ensureFreshTikTokAccount(
  account: TikTokAccountRecord
): Promise<TikTokAccountRecord> {
  const expiresMs = Date.parse(account.expires_at);
  const needsRefresh =
    !Number.isFinite(expiresMs) ||
    expiresMs - Date.now() <= TOKEN_REFRESH_BUFFER_MS;

  if (!needsRefresh) {
    return account;
  }

  if (!account.refresh_token) {
    throw new Error(
      "انتهت صلاحية توكن تيك توك ولا يوجد refresh_token. يرجى إعادة ربط الحساب."
    );
  }

  const refreshed = await refreshTikTokToken(account.refresh_token);
  const now = new Date();
  const updated: TikTokAccountRecord = {
    ...account,
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token || account.refresh_token,
    expires_at: new Date(
      now.getTime() + refreshed.expires_in * 1000
    ).toISOString(),
    refresh_expires_at: new Date(
      now.getTime() + refreshed.refresh_expires_in * 1000
    ).toISOString(),
    scope: refreshed.scope || account.scope,
    updated_at: now.toISOString(),
  };

  const db = getFirestoreAdmin();
  await db
    .collection(COLLECTIONS.TIKTOK_ACCOUNTS)
    .doc(account.open_id)
    .set(updated, { merge: true });

  return updated;
}

interface RawTikTokUserInfoResponse {
  data?: {
    user?: {
      open_id?: string;
      display_name?: string;
      username?: string;
      avatar_url?: string;
      profile_deep_link?: string;
      is_verified?: boolean;
      follower_count?: number;
      following_count?: number;
      likes_count?: number;
      video_count?: number;
    };
  };
  error?: {
    code?: string;
    message?: string;
  };
}

function hasScope(grantedScope: string, target: string): boolean {
  return grantedScope
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(target);
}

export async function fetchTikTokProfile(
  accessToken: string,
  grantedScope: string
): Promise<TikTokProfileSummary> {
  const fields = ["open_id", "avatar_url", "display_name"];

  if (hasScope(grantedScope, "user.info.profile")) {
    fields.push("username", "profile_deep_link", "is_verified");
  }
  if (hasScope(grantedScope, "user.info.stats")) {
    fields.push(
      "follower_count",
      "following_count",
      "likes_count",
      "video_count"
    );
  }

  const res = await fetch(
    `${TIKTOK_USER_INFO_URL}?fields=${encodeURIComponent(fields.join(","))}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  const json = (await res
    .json()
    .catch(() => ({}))) as RawTikTokUserInfoResponse;

  if (
    !res.ok ||
    (json.error?.code && json.error.code !== "ok") ||
    !json.data?.user
  ) {
    const errMsg =
      json.error?.message || json.error?.code || `HTTP ${res.status}`;
    throw new Error(`تعذر جلب بيانات حساب تيك توك: ${errMsg}`);
  }

  const user = json.data.user;
  return {
    open_id: user.open_id || "",
    display_name: user.display_name || "حساب تيك توك",
    username: user.username || null,
    avatar_url: user.avatar_url || null,
    profile_deep_link: user.profile_deep_link || null,
    is_verified: Boolean(user.is_verified),
    follower_count:
      typeof user.follower_count === "number" ? user.follower_count : null,
    following_count:
      typeof user.following_count === "number" ? user.following_count : null,
    likes_count:
      typeof user.likes_count === "number" ? user.likes_count : null,
    video_count:
      typeof user.video_count === "number" ? user.video_count : null,
  };
}

interface RawTikTokVideoObject {
  id?: string;
  title?: string;
  video_description?: string;
  create_time?: number;
  duration?: number;
  cover_image_url?: string;
  share_url?: string;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
}

interface RawTikTokVideoListResponse {
  data?: {
    videos?: RawTikTokVideoObject[];
    cursor?: number;
    has_more?: boolean;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

const VIDEO_FIELDS = [
  "id",
  "create_time",
  "cover_image_url",
  "share_url",
  "video_description",
  "duration",
  "title",
  "like_count",
  "comment_count",
  "share_count",
  "view_count",
].join(",");

export async function fetchTikTokVideos(
  accessToken: string,
  maxCount = 20
): Promise<TikTokVideoItem[]> {
  const safeMax = Math.min(Math.max(Math.trunc(maxCount), 1), 20);
  const res = await fetch(
    `${TIKTOK_VIDEO_LIST_URL}?fields=${encodeURIComponent(VIDEO_FIELDS)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ max_count: safeMax }),
      cache: "no-store",
    }
  );

  const json = (await res
    .json()
    .catch(() => ({}))) as RawTikTokVideoListResponse;

  if (!res.ok || (json.error?.code && json.error.code !== "ok")) {
    const errMsg =
      json.error?.message || json.error?.code || `HTTP ${res.status}`;
    throw new Error(`تعذر جلب فيديوهات تيك توك: ${errMsg}`);
  }

  const videos = json.data?.videos ?? [];
  return videos
    .filter((v): v is RawTikTokVideoObject & { id: string } => Boolean(v.id))
    .map((v) => {
      const viewCount = typeof v.view_count === "number" ? v.view_count : 0;
      const likeCount = typeof v.like_count === "number" ? v.like_count : 0;
      const commentCount =
        typeof v.comment_count === "number" ? v.comment_count : 0;
      const shareCount = typeof v.share_count === "number" ? v.share_count : 0;
      const engagementRate =
        viewCount > 0
          ? Math.round(
              ((likeCount + commentCount + shareCount) / viewCount) * 10000
            ) / 100
          : null;

      return {
        id: v.id,
        title: (v.title || "").trim(),
        video_description: (v.video_description || "").replace(/\s+/g, " ").trim(),
        create_time: typeof v.create_time === "number" ? v.create_time : null,
        created_at:
          typeof v.create_time === "number"
            ? new Date(v.create_time * 1000).toISOString()
            : null,
        duration: typeof v.duration === "number" ? v.duration : null,
        cover_image_url: v.cover_image_url || null,
        share_url: v.share_url || null,
        view_count: viewCount,
        like_count: likeCount,
        comment_count: commentCount,
        share_count: shareCount,
        engagement_rate: engagementRate,
      };
    });
}
