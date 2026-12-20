import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type { AccountRecord } from "@/types/domain";

export const dynamic = "force-dynamic";

export interface AccountMediaItem {
  id: string;
  caption: string;
  media_type: string;
  media_product_type: string | null;
  timestamp: string | null;
  permalink: string | null;
}

interface GraphMediaItem {
  id?: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  timestamp?: string;
  permalink?: string;
}

interface GraphMediaResponse {
  data?: GraphMediaItem[];
  error?: {
    message?: string;
    code?: number;
  };
}

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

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
    const accDoc = await db.collection(COLLECTIONS.ACCOUNTS).doc(id).get();

    if (!accDoc.exists) {
      return NextResponse.json(
        { error: "الحساب غير موجود." },
        { status: 404 }
      );
    }

    const account = {
      id: accDoc.id,
      ...(accDoc.data() as Omit<AccountRecord, "id">),
    };

    if (account.platform !== "instagram") {
      return NextResponse.json({ data: [] });
    }

    const isInstagramLoginToken = account.access_token.startsWith("IG");
    const baseUrl = isInstagramLoginToken
      ? `https://graph.instagram.com/${GRAPH_VERSION}/me/media`
      : `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
          account.platform_account_id
        )}/media`;

    const params = new URLSearchParams({
      fields: "id,caption,media_type,media_product_type,timestamp,permalink",
      limit: "25",
    });

    const res = await fetch(`${baseUrl}?${params.toString()}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${account.access_token}`,
      },
      cache: "no-store",
    });

    const json = (await res.json().catch(() => ({}))) as GraphMediaResponse;

    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            json.error?.message ||
            `تعذر جلب منشورات إنستقرام (HTTP ${res.status}).`,
        },
        { status: 502 }
      );
    }

    const items: AccountMediaItem[] = (json.data ?? [])
      .filter((item): item is GraphMediaItem & { id: string } =>
        Boolean(item.id)
      )
      .map((item) => ({
        id: item.id,
        caption: (item.caption || "").replace(/\s+/g, " ").trim(),
        media_type: item.media_type || "POST",
        media_product_type: item.media_product_type || null,
        timestamp: item.timestamp || null,
        permalink: item.permalink || null,
      }));

    return NextResponse.json({ data: items });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "حدث خطأ غير متوقع أثناء جلب المنشورات.",
      },
      { status: 500 }
    );
  }
}
