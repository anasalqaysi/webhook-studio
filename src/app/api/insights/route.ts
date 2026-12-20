import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type { AccountRecord } from "@/types/domain";

export const dynamic = "force-dynamic";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export interface InstagramProfileSummary {
  id: string;
  username: string | null;
  name: string | null;
  profile_picture_url: string | null;
  followers_count: number | null;
  follows_count: number | null;
  media_count: number | null;
}

export interface InstagramMediaInsightItem {
  id: string;
  caption: string;
  media_type: string;
  media_product_type: string | null;
  timestamp: string | null;
  permalink: string | null;
  thumbnail_url: string | null;
  like_count: number;
  comments_count: number;
  views: number | null;
  reach: number | null;
  saved: number | null;
  shares: number | null;
  total_interactions: number | null;
  avg_watch_time_ms: number | null;
  avg_watch_time_sec: number | null;
}

export interface InstagramInsightsResponse {
  account: {
    id: string;
    account_name: string;
    platform_account_id: string;
    token_type: "instagram_login" | "facebook_login";
  };
  profile: InstagramProfileSummary;
  insights_available: boolean;
  insights_permission_missing: boolean;
  insights_permission_hint: string | null;
  totals: {
    media_fetched: number;
    views: number | null;
    reach: number | null;
    likes: number;
    comments: number;
    saved: number | null;
    shares: number | null;
    avg_watch_time_sec: number | null;
  };
  media: InstagramMediaInsightItem[];
  fetched_at: string;
}

interface GraphError {
  message?: string;
  code?: number;
  error_subcode?: number;
}

interface GraphProfileResponse {
  id?: string;
  username?: string;
  name?: string;
  profile_picture_url?: string;
  followers_count?: number;
  follows_count?: number;
  media_count?: number;
  error?: GraphError;
}

interface GraphMediaItem {
  id?: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  timestamp?: string;
  permalink?: string;
  thumbnail_url?: string;
  media_url?: string;
  like_count?: number;
  comments_count?: number;
}

interface GraphMediaListResponse {
  data?: GraphMediaItem[];
  error?: GraphError;
}

interface GraphInsightMetric {
  name?: string;
  values?: Array<{ value?: number }>;
}

interface GraphInsightsResponse {
  data?: GraphInsightMetric[];
  error?: GraphError;
}

async function fetchMediaInsights(
  baseUrl: string,
  accessToken: string,
  mediaId: string,
  isReel: boolean
): Promise<{
  metrics: Record<string, number | null>;
  permissionMissing: boolean;
  errorMessage: string | null;
}> {
  const metricList = isReel
    ? "views,reach,saved,shares,total_interactions,ig_reels_avg_watch_time"
    : "views,reach,saved,shares,total_interactions";

  const res = await fetch(
    `${baseUrl}/${encodeURIComponent(mediaId)}/insights?metric=${encodeURIComponent(
      metricList
    )}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  const json = (await res.json().catch(() => ({}))) as GraphInsightsResponse;

  if (!res.ok) {
    const code = json.error?.code;
    const msg = json.error?.message || `HTTP ${res.status}`;
    const permissionMissing =
      code === 10 ||
      code === 200 ||
      msg.toLowerCase().includes("permission");
    return {
      metrics: {},
      permissionMissing,
      errorMessage: msg,
    };
  }

  const metrics: Record<string, number | null> = {};
  for (const entry of json.data ?? []) {
    if (!entry.name) continue;
    const val = entry.values?.[0]?.value;
    metrics[entry.name] = typeof val === "number" ? val : null;
  }

  return {
    metrics,
    permissionMissing: false,
    errorMessage: null,
  };
}

export async function GET(request: NextRequest) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error: "إعدادات Firebase غير مكتملة.",
      },
      { status: 503 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const requestedAccountId = searchParams.get("account_id")?.trim() || null;
    const limitParam = Number(searchParams.get("limit") || "20");
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(Math.trunc(limitParam), 1), 50)
      : 20;

    const db = getFirestoreAdmin();

    let targetAccount: AccountRecord | null = null;

    if (requestedAccountId) {
      const doc = await db
        .collection(COLLECTIONS.ACCOUNTS)
        .doc(requestedAccountId)
        .get();
      if (doc.exists) {
        targetAccount = {
          id: doc.id,
          ...(doc.data() as Omit<AccountRecord, "id">),
        };
      }
    } else {
      const snap = await db
        .collection(COLLECTIONS.ACCOUNTS)
        .where("platform", "==", "instagram")
        .where("is_active", "==", true)
        .limit(1)
        .get();

      if (!snap.empty) {
        const doc = snap.docs[0];
        targetAccount = {
          id: doc.id,
          ...(doc.data() as Omit<AccountRecord, "id">),
        };
      }
    }

    if (!targetAccount || targetAccount.platform !== "instagram") {
      return NextResponse.json(
        { error: "لم يتم العثور على حساب إنستقرام مربوط ونشط." },
        { status: 404 }
      );
    }

    const isInstagramLoginToken = targetAccount.access_token.startsWith("IG");
    const baseUrl = isInstagramLoginToken
      ? `https://graph.instagram.com/${GRAPH_VERSION}`
      : `https://graph.facebook.com/${GRAPH_VERSION}`;
    const mePath = isInstagramLoginToken
      ? "me"
      : encodeURIComponent(targetAccount.platform_account_id);

    const authHeaders = {
      Authorization: `Bearer ${targetAccount.access_token}`,
    };

    // Fetch profile and recent media in parallel
    const [profileRes, mediaRes] = await Promise.all([
      fetch(
        `${baseUrl}/${mePath}?fields=id,username,name,profile_picture_url,followers_count,follows_count,media_count`,
        { method: "GET", headers: authHeaders, cache: "no-store" }
      ),
      fetch(
        `${baseUrl}/${mePath}/media?fields=id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count,thumbnail_url,media_url&limit=${limit}`,
        { method: "GET", headers: authHeaders, cache: "no-store" }
      ),
    ]);

    const profileJson = (await profileRes
      .json()
      .catch(() => ({}))) as GraphProfileResponse;
    const mediaJson = (await mediaRes
      .json()
      .catch(() => ({}))) as GraphMediaListResponse;

    if (!mediaRes.ok) {
      return NextResponse.json(
        {
          error:
            mediaJson.error?.message ||
            `تعذر جلب منشورات إنستقرام (HTTP ${mediaRes.status}).`,
        },
        { status: 502 }
      );
    }

    const rawMedia = (mediaJson.data ?? []).filter(
      (item): item is GraphMediaItem & { id: string } => Boolean(item.id)
    );

    let insightsPermissionMissing = false;
    let insightsAvailable = false;

    // Probe insights on all media items in parallel (fast for <= 25 items)
    const insightResults = await Promise.all(
      rawMedia.map((item) =>
        fetchMediaInsights(
          baseUrl,
          targetAccount.access_token,
          item.id,
          item.media_product_type === "REELS" || item.media_type === "VIDEO"
        )
      )
    );

    const mediaItems: InstagramMediaInsightItem[] = rawMedia.map((item, idx) => {
      const ins = insightResults[idx];
      if (ins.permissionMissing) {
        insightsPermissionMissing = true;
      }
      if (Object.keys(ins.metrics).length > 0) {
        insightsAvailable = true;
      }

      const avgWatchMs = ins.metrics.ig_reels_avg_watch_time ?? null;
      const avgWatchSec =
        typeof avgWatchMs === "number"
          ? Math.round((avgWatchMs / 1000) * 10) / 10
          : null;

      return {
        id: item.id,
        caption: (item.caption || "").replace(/\s+/g, " ").trim(),
        media_type: item.media_type || "POST",
        media_product_type: item.media_product_type || null,
        timestamp: item.timestamp || null,
        permalink: item.permalink || null,
        thumbnail_url: item.thumbnail_url || item.media_url || null,
        like_count: typeof item.like_count === "number" ? item.like_count : 0,
        comments_count:
          typeof item.comments_count === "number" ? item.comments_count : 0,
        views: ins.metrics.views ?? null,
        reach: ins.metrics.reach ?? null,
        saved: ins.metrics.saved ?? null,
        shares: ins.metrics.shares ?? null,
        total_interactions: ins.metrics.total_interactions ?? null,
        avg_watch_time_ms: avgWatchMs,
        avg_watch_time_sec: avgWatchSec,
      };
    });

    const sumOrNull = (vals: Array<number | null>): number | null => {
      const valid = vals.filter((v): v is number => typeof v === "number");
      if (valid.length === 0) return null;
      return valid.reduce((acc, n) => acc + n, 0);
    };

    const watchTimes = mediaItems
      .map((m) => m.avg_watch_time_sec)
      .filter((v): v is number => typeof v === "number" && v > 0);
    const overallAvgWatch =
      watchTimes.length > 0
        ? Math.round(
            (watchTimes.reduce((a, b) => a + b, 0) / watchTimes.length) * 10
          ) / 10
        : null;

    const requiredPermission = isInstagramLoginToken
      ? "instagram_business_manage_insights"
      : "instagram_manage_insights";

    const responsePayload: InstagramInsightsResponse = {
      account: {
        id: targetAccount.id,
        account_name: targetAccount.account_name,
        platform_account_id: targetAccount.platform_account_id,
        token_type: isInstagramLoginToken ? "instagram_login" : "facebook_login",
      },
      profile: {
        id: profileJson.id || targetAccount.platform_account_id,
        username: profileJson.username || null,
        name: profileJson.name || targetAccount.account_name,
        profile_picture_url: profileJson.profile_picture_url || null,
        followers_count:
          typeof profileJson.followers_count === "number"
            ? profileJson.followers_count
            : null,
        follows_count:
          typeof profileJson.follows_count === "number"
            ? profileJson.follows_count
            : null,
        media_count:
          typeof profileJson.media_count === "number"
            ? profileJson.media_count
            : null,
      },
      insights_available: insightsAvailable,
      insights_permission_missing: insightsPermissionMissing && !insightsAvailable,
      insights_permission_hint:
        insightsPermissionMissing && !insightsAvailable
          ? `التوكن الحالي لا يملك صلاحية ${requiredPermission} بعد. أضف هذه الصلاحية من Meta Graph API Explorer وحدّث التوكن من صفحة الإعدادات والربط لتفعيل المشاهدات والوصول والحفظ والمشاركات.`
          : null,
      totals: {
        media_fetched: mediaItems.length,
        views: sumOrNull(mediaItems.map((m) => m.views)),
        reach: sumOrNull(mediaItems.map((m) => m.reach)),
        likes: mediaItems.reduce((acc, m) => acc + m.like_count, 0),
        comments: mediaItems.reduce((acc, m) => acc + m.comments_count, 0),
        saved: sumOrNull(mediaItems.map((m) => m.saved)),
        shares: sumOrNull(mediaItems.map((m) => m.shares)),
        avg_watch_time_sec: overallAvgWatch,
      },
      media: mediaItems,
      fetched_at: new Date().toISOString(),
    };

    return NextResponse.json({ data: responsePayload });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "حدث خطأ غير متوقع أثناء جلب إحصائيات إنستقرام.",
      },
      { status: 500 }
    );
  }
}
