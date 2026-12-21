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
  media?: GraphMediaPayload;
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
): Promise<{ media: LogMediaContext | null; error?: string }> {
  const params = new URLSearchParams({ fields: MEDIA_FIELDS });
  const res = await fetch(
    `${graphBaseUrl}/${encodeURIComponent(mediaId)}?${params.toString()}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  const json = (await res.json().catch(() => ({}))) as GraphMediaPayload;
  if (!res.ok) {
    return {
      media: null,
      error: json.error?.message || `HTTP ${res.status}`,
    };
  }

  return { media: normalizeMedia(json) };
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

    // 1. If post_id is already stored on the log, fetch media details directly
    if (log.post_id) {
      const { media } = await fetchMediaById(
        graphBaseUrl,
        account.access_token,
        log.post_id
      );
      if (media) {
        return NextResponse.json({ data: media });
      }
    }

    // 2. Fallback for older logs without post_id: resolve via Instagram Comment object
    const commentParams = new URLSearchParams({
      fields: `id,media{${MEDIA_FIELDS}}`,
    });
    const commentRes = await fetch(
      `${graphBaseUrl}/${encodeURIComponent(log.event_id)}?${commentParams.toString()}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${account.access_token}` },
        cache: "no-store",
      }
    );

    const commentJson = (await commentRes
      .json()
      .catch(() => ({}))) as GraphCommentPayload;

    if (!commentRes.ok || !commentJson.media?.id) {
      return NextResponse.json({
        data: null,
        error:
          commentJson.error?.message ||
          "تعذر تحديد المنشور أو الفيديو المرتبط بهذا التعليق.",
      });
    }

    // Backfill post_id on the log document so future opens are faster
    if (!log.post_id) {
      await logRef.update({ post_id: commentJson.media.id }).catch(() => {
        // Non-critical backfill
      });
    }

    // If nested media already has caption/permalink/media_type, return directly
    const nested = normalizeMedia(commentJson.media);
    if (nested && (nested.caption || nested.permalink || nested.thumbnail_url)) {
      return NextResponse.json({ data: nested });
    }

    // Otherwise fetch full media fields by media.id
    const { media } = await fetchMediaById(
      graphBaseUrl,
      account.access_token,
      commentJson.media.id
    );

    return NextResponse.json({ data: media ?? nested });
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
