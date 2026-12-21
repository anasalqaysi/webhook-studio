import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type {
  AccountRecord,
  LogMediaContext,
  WebhookLogRecord,
} from "@/types/domain";

export const dynamic = "force-dynamic";

interface GraphMediaPayload {
  id?: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  timestamp?: string;
  permalink?: string;
  thumbnail_url?: string;
  media_url?: string;
  error?: {
    message?: string;
    code?: number;
  };
}

interface GraphCommentPayload {
  id?: string;
  media?: {
    id?: string;
  };
  error?: {
    message?: string;
    code?: number;
  };
}

interface GraphListResponse<T> {
  data?: T[];
  error?: {
    message?: string;
    code?: number;
  };
}

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";
const MEDIA_FIELDS =
  "id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url";

function getGraphBaseUrl(accessToken: string): string {
  if (accessToken.startsWith("IG")) {
    return `https://graph.instagram.com/${GRAPH_VERSION}`;
  }
  return `https://graph.facebook.com/${GRAPH_VERSION}`;
}

function normalizeMedia(item: GraphMediaPayload): LogMediaContext | null {
  if (!item.id) return null;
  const mediaType = item.media_type || "POST";
  const thumbnailUrl =
    item.thumbnail_url ||
    (mediaType === "IMAGE" || mediaType === "CAROUSEL_ALBUM"
      ? item.media_url || null
      : null);

  return {
    id: item.id,
    caption: (item.caption || "").replace(/\s+/g, " ").trim(),
    media_type: mediaType,
    media_product_type: item.media_product_type || null,
    timestamp: item.timestamp || null,
    permalink: item.permalink || null,
    thumbnail_url: thumbnailUrl,
  };
}

async function fetchMediaById(
  graphBaseUrl: string,
  accessToken: string,
  mediaId: string
): Promise<LogMediaContext | null> {
  const params = new URLSearchParams({ fields: MEDIA_FIELDS });
  const res = await fetch(
    `${graphBaseUrl}/${encodeURIComponent(mediaId)}?${params.toString()}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  if (!res.ok) return null;
  const json = (await res.json().catch(() => ({}))) as GraphMediaPayload;
  return normalizeMedia(json);
}

/**
 * Fallback for legacy logs without `post_id`:
 * Lists recent account media and checks their comments in parallel for `commentId`.
 */
async function findMediaByScanningRecentComments(
  account: AccountRecord,
  graphBaseUrl: string,
  commentId: string
): Promise<LogMediaContext | null> {
  const mediaEndpoint = account.access_token.startsWith("IG")
    ? `${graphBaseUrl}/me/media`
    : `${graphBaseUrl}/${encodeURIComponent(account.platform_account_id)}/media`;

  const mediaParams = new URLSearchParams({
    fields: MEDIA_FIELDS,
    limit: "15",
  });

  const mediaRes = await fetch(`${mediaEndpoint}?${mediaParams.toString()}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${account.access_token}` },
    cache: "no-store",
  });

  if (!mediaRes.ok) return null;
  const mediaJson = (await mediaRes
    .json()
    .catch(() => ({}))) as GraphListResponse<GraphMediaPayload>;

  const recentMedia = (mediaJson.data ?? [])
    .map(normalizeMedia)
    .filter((m): m is LogMediaContext => m !== null);

  if (recentMedia.length === 0) return null;

  const matches = await Promise.all(
    recentMedia.map(async (item) => {
      try {
        const cParams = new URLSearchParams({
          fields: "id",
          limit: "100",
        });
        const cRes = await fetch(
          `${graphBaseUrl}/${encodeURIComponent(item.id)}/comments?${cParams.toString()}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${account.access_token}` },
            cache: "no-store",
          }
        );
        if (!cRes.ok) return null;
        const cJson = (await cRes
          .json()
          .catch(() => ({}))) as GraphListResponse<{ id?: string }>;
        const found = (cJson.data ?? []).some((c) => c.id === commentId);
        return found ? item : null;
      } catch {
        return null;
      }
    })
  );

  return matches.find((m) => m !== null) ?? null;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const db = getFirestoreAdmin();
    const logRef = db.collection(COLLECTIONS.WEBHOOK_LOGS).doc(id);
    const logSnap = await logRef.get();

    if (!logSnap.exists) {
      return NextResponse.json(
        { error: "سجل التعليق غير موجود." },
        { status: 404 }
      );
    }

    const log = {
      id: logSnap.id,
      ...(logSnap.data() as Omit<WebhookLogRecord, "id">),
    };

    if (log.platform !== "instagram" || !log.account_id) {
      return NextResponse.json({ data: null });
    }

    const accSnap = await db
      .collection(COLLECTIONS.ACCOUNTS)
      .doc(log.account_id)
      .get();

    if (!accSnap.exists) {
      return NextResponse.json({ data: null });
    }

    const account: AccountRecord = {
      id: accSnap.id,
      ...(accSnap.data() as Omit<AccountRecord, "id">),
    };

    const graphBaseUrl = getGraphBaseUrl(account.access_token);

    // 1. Fast path: if post_id is already stored on the log, fetch media details directly
    if (log.post_id) {
      const media = await fetchMediaById(
        graphBaseUrl,
        account.access_token,
        log.post_id
      );
      if (media) {
        return NextResponse.json({ data: media });
      }
    }

    // 2. Try direct comment -> media.id lookup (without nested field expansion)
    const commentParams = new URLSearchParams({ fields: "id,media" });
    const commentRes = await fetch(
      `${graphBaseUrl}/${encodeURIComponent(log.event_id)}?${commentParams.toString()}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${account.access_token}` },
        cache: "no-store",
      }
    );

    if (commentRes.ok) {
      const commentJson = (await commentRes
        .json()
        .catch(() => ({}))) as GraphCommentPayload;

      if (commentJson.media?.id) {
        await logRef.update({ post_id: commentJson.media.id }).catch(() => {});
        const media = await fetchMediaById(
          graphBaseUrl,
          account.access_token,
          commentJson.media.id
        );
        if (media) {
          return NextResponse.json({ data: media });
        }
      }
    }

    // 3. Fallback for legacy logs: scan recent account media comments in parallel
    const scannedMedia = await findMediaByScanningRecentComments(
      account,
      graphBaseUrl,
      log.event_id
    );

    if (scannedMedia) {
      await logRef.update({ post_id: scannedMedia.id }).catch(() => {});
      return NextResponse.json({ data: scannedMedia });
    }

    return NextResponse.json({
      data: null,
      error:
        "لم نتمكن من تحديد الفيديو لهذا التعليق القديم (قد يكون محذوفاً أو على فيديو أقدم). التعليقات الجديدة ستعرض الفيديو مباشرة.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        data: null,
        error:
          error instanceof Error
            ? error.message
            : "حدث خطأ أثناء جلب بيانات الفيديو.",
      },
      { status: 500 }
    );
  }
}
