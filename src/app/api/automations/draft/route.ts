import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type {
  AccountRecord,
  AutomationRecord,
  KeywordMatchType,
} from "@/types/domain";

export const dynamic = "force-dynamic";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

interface DraftRequestBody {
  account_id?: string;
  platform_account_id?: string;
  post_id?: string | null;
  /** When true (default) and no post_id is passed, binds to the latest IG post/reel. */
  bind_latest?: boolean;
  /** Optional substring to match a specific recent IG post caption. */
  caption_match?: string;
  trigger_keyword?: string;
  match_type?: KeywordMatchType;
  dm_message?: string;
  dm_button_text?: string | null;
  dm_button_url?: string | null;
  public_comment_reply?: string | null;
  /** Defaults to false so the owner reviews and enables manually in the dashboard. */
  is_active?: boolean;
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
  error?: { message?: string; code?: number };
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractApiKey(request: NextRequest): string {
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey) return headerKey;
  const auth = request.headers.get("authorization")?.trim() ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

async function fetchRecentInstagramMedia(
  account: AccountRecord
): Promise<GraphMediaItem[]> {
  const isInstagramLoginToken = account.access_token.startsWith("IG");
  const baseUrl = isInstagramLoginToken
    ? `https://graph.instagram.com/${GRAPH_VERSION}/me/media`
    : `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
        account.platform_account_id
      )}/media`;

  const params = new URLSearchParams({
    fields: "id,caption,media_type,media_product_type,timestamp,permalink",
    limit: "15",
  });

  const res = await fetch(`${baseUrl}?${params.toString()}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${account.access_token}` },
    cache: "no-store",
  });

  if (!res.ok) return [];
  const json = (await res.json().catch(() => ({}))) as GraphMediaResponse;
  return (json.data ?? []).filter((item) => Boolean(item.id));
}

export async function POST(request: NextRequest) {
  const expectedKey = process.env.AUTOMATION_API_KEY?.trim() ?? "";
  if (!expectedKey) {
    return NextResponse.json(
      { error: "AUTOMATION_API_KEY غير مضبوط في متغيرات البيئة." },
      { status: 503 }
    );
  }

  const providedKey = extractApiKey(request);
  if (!providedKey || !timingSafeMatch(providedKey, expectedKey)) {
    return NextResponse.json(
      { error: "غير مصرح: مفتاح الـ API غير صحيح أو مفقود." },
      { status: 401 }
    );
  }

  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as DraftRequestBody;

    const triggerKeyword = body.trigger_keyword?.trim() ?? "";
    const dmMessage = body.dm_message?.trim() ?? "";
    const matchType: KeywordMatchType =
      body.match_type === "exact" ? "exact" : "contains";
    const buttonText = body.dm_button_text?.trim() || null;
    const buttonUrl = body.dm_button_url?.trim() || null;
    const publicCommentReply = body.public_comment_reply?.trim() || null;
    const isActive = body.is_active === true ? true : false;

    if (!triggerKeyword || !dmMessage) {
      return NextResponse.json(
        { error: "trigger_keyword و dm_message حقول مطلوبة." },
        { status: 400 }
      );
    }

    if ((buttonText && !buttonUrl) || (!buttonText && buttonUrl)) {
      return NextResponse.json(
        { error: "عند إضافة زر يجب إرسال dm_button_text و dm_button_url معاً." },
        { status: 400 }
      );
    }

    if (buttonUrl && !isValidUrl(buttonUrl)) {
      return NextResponse.json(
        { error: "رابط الزر يجب أن يبدأ بـ https:// أو http://" },
        { status: 400 }
      );
    }

    const db = getFirestoreAdmin();

    // Resolve target account: by account_id -> platform_account_id -> first active Instagram account
    let targetAccount: AccountRecord | null = null;

    if (body.account_id?.trim()) {
      const doc = await db
        .collection(COLLECTIONS.ACCOUNTS)
        .doc(body.account_id.trim())
        .get();
      if (doc.exists) {
        targetAccount = {
          id: doc.id,
          ...(doc.data() as Omit<AccountRecord, "id">),
        };
      }
    } else if (body.platform_account_id?.trim()) {
      const snap = await db
        .collection(COLLECTIONS.ACCOUNTS)
        .where("platform_account_id", "==", body.platform_account_id.trim())
        .limit(1)
        .get();
      if (!snap.empty) {
        const doc = snap.docs[0];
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

    if (!targetAccount) {
      return NextResponse.json(
        { error: "لم يتم العثور على حساب إنستقرام مربوط ونشط." },
        { status: 404 }
      );
    }

    // Resolve post_id (explicit OR auto-bound from Instagram Graph API)
    let postId: string | null = body.post_id?.trim() || null;
    let matchedPost: {
      id: string;
      caption: string;
      timestamp: string | null;
      permalink: string | null;
    } | null = null;

    const shouldAutoBind =
      !postId &&
      targetAccount.platform === "instagram" &&
      (body.bind_latest !== false || Boolean(body.caption_match?.trim()));

    if (shouldAutoBind) {
      const mediaList = await fetchRecentInstagramMedia(targetAccount);
      const needle = body.caption_match?.trim().toLowerCase() ?? "";
      const chosen = needle
        ? mediaList.find((m) =>
            (m.caption || "").toLowerCase().includes(needle)
          ) ?? mediaList[0]
        : mediaList[0];

      if (chosen?.id) {
        postId = chosen.id;
        matchedPost = {
          id: chosen.id,
          caption: (chosen.caption || "").replace(/\s+/g, " ").trim().slice(0, 120),
          timestamp: chosen.timestamp || null,
          permalink: chosen.permalink || null,
        };
      }
    }

    const now = new Date().toISOString();
    const recordData: Omit<AutomationRecord, "id" | "account"> = {
      account_id: targetAccount.id,
      platform: targetAccount.platform,
      post_id: postId,
      trigger_keyword: triggerKeyword,
      match_type: matchType,
      dm_message: dmMessage,
      dm_button_text: buttonText,
      dm_button_url: buttonUrl,
      public_comment_reply: publicCommentReply,
      is_active: isActive,
      created_at: now,
      updated_at: now,
    };

    const docRef = await db.collection(COLLECTIONS.AUTOMATIONS).add(recordData);

    const responseData: AutomationRecord = {
      id: docRef.id,
      ...recordData,
      account: {
        id: targetAccount.id,
        account_name: targetAccount.account_name,
        platform_account_id: targetAccount.platform_account_id,
      },
    };

    return NextResponse.json(
      {
        status: isActive ? "active" : "draft",
        matched_post: matchedPost,
        data: responseData,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "فشل إنشاء مسودة قاعدة الأتمتة.",
      },
      { status: 500 }
    );
  }
}
