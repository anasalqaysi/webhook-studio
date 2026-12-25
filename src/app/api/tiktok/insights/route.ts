import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import {
  ensureFreshTikTokAccount,
  fetchTikTokProfile,
  fetchTikTokVideos,
  getTikTokRedirectUri,
  isTikTokConfigured,
  toPublicTikTokAccount,
  type PublicTikTokAccount,
  type TikTokAccountRecord,
  type TikTokProfileSummary,
  type TikTokVideoItem,
} from "@/lib/tiktok";

export const dynamic = "force-dynamic";

export interface TikTokInsightsResponse {
  tiktok_configured: boolean;
  callback_url: string;
  accounts: PublicTikTokAccount[];
  selected_account: PublicTikTokAccount | null;
  profile: TikTokProfileSummary | null;
  scope_warning: string | null;
  totals: {
    videos_fetched: number;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    avg_views: number;
    engagement_rate: number | null;
  } | null;
  videos: TikTokVideoItem[];
  fetched_at: string;
}

function hasVideoListScope(scope: string): boolean {
  return scope
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .includes("video.list");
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
    const reqUrl = new URL(request.url);
    const requestedAccountId = reqUrl.searchParams.get("account_id")?.trim() || null;
    const callbackUrl = getTikTokRedirectUri(reqUrl.origin);
    const tiktokConfigured = isTikTokConfigured();
    const fetchedAt = new Date().toISOString();

    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.TIKTOK_ACCOUNTS)
      .orderBy("updated_at", "desc")
      .get();

    const allAccounts: TikTokAccountRecord[] = snap.docs.map(
      (doc) => doc.data() as TikTokAccountRecord
    );
    const publicAccounts = allAccounts.map(toPublicTikTokAccount);

    if (allAccounts.length === 0) {
      const emptyPayload: TikTokInsightsResponse = {
        tiktok_configured: tiktokConfigured,
        callback_url: callbackUrl,
        accounts: [],
        selected_account: null,
        profile: null,
        scope_warning: null,
        totals: null,
        videos: [],
        fetched_at: fetchedAt,
      };
      return NextResponse.json({ data: emptyPayload });
    }

    const targetAccount =
      (requestedAccountId
        ? allAccounts.find((a) => a.open_id === requestedAccountId)
        : null) || allAccounts[0];

    const freshAccount = await ensureFreshTikTokAccount(targetAccount);
    const canReadVideos = hasVideoListScope(freshAccount.scope);

    let scopeWarning: string | null = null;
    const [profile, videos] = await Promise.all([
      fetchTikTokProfile(freshAccount.access_token, freshAccount.scope),
      canReadVideos
        ? fetchTikTokVideos(freshAccount.access_token, 20).catch((err) => {
            scopeWarning =
              err instanceof Error
                ? err.message
                : "تعذر جلب قائمة الفيديوهات من تيك توك.";
            return [] as TikTokVideoItem[];
          })
        : Promise.resolve().then(() => {
            scopeWarning =
              "الحساب المربوط لا يملك صلاحية video.list. يرجى تفعيل الصلاحية في TikTok Developers وإعادة ربط الحساب لعرض أداء الفيديوهات.";
            return [] as TikTokVideoItem[];
          }),
    ]);

    // Sync cached username/avatar/display_name quietly if changed
    if (
      profile.display_name !== freshAccount.display_name ||
      profile.username !== freshAccount.username ||
      profile.avatar_url !== freshAccount.avatar_url
    ) {
      await db
        .collection(COLLECTIONS.TIKTOK_ACCOUNTS)
        .doc(freshAccount.open_id)
        .set(
          {
            display_name: profile.display_name,
            username: profile.username,
            avatar_url: profile.avatar_url,
            updated_at: fetchedAt,
          },
          { merge: true }
        );
    }

    const totalViews = videos.reduce((sum, v) => sum + v.view_count, 0);
    const totalLikes = videos.reduce((sum, v) => sum + v.like_count, 0);
    const totalComments = videos.reduce((sum, v) => sum + v.comment_count, 0);
    const totalShares = videos.reduce((sum, v) => sum + v.share_count, 0);
    const avgViews =
      videos.length > 0 ? Math.round(totalViews / videos.length) : 0;
    const engagementRate =
      totalViews > 0
        ? Math.round(
            ((totalLikes + totalComments + totalShares) / totalViews) * 10000
          ) / 100
        : null;

    const updatedSelected: PublicTikTokAccount = {
      ...toPublicTikTokAccount(freshAccount),
      display_name: profile.display_name,
      username: profile.username,
      avatar_url: profile.avatar_url,
    };

    const responsePayload: TikTokInsightsResponse = {
      tiktok_configured: tiktokConfigured,
      callback_url: callbackUrl,
      accounts: publicAccounts.map((acc) =>
        acc.open_id === updatedSelected.open_id ? updatedSelected : acc
      ),
      selected_account: updatedSelected,
      profile,
      scope_warning: scopeWarning,
      totals: {
        videos_fetched: videos.length,
        views: totalViews,
        likes: totalLikes,
        comments: totalComments,
        shares: totalShares,
        avg_views: avgViews,
        engagement_rate: engagementRate,
      },
      videos,
      fetched_at: fetchedAt,
    };

    return NextResponse.json({ data: responsePayload });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "حدث خطأ غير متوقع أثناء جلب إحصائيات تيك توك.",
      },
      { status: 500 }
    );
  }
}
