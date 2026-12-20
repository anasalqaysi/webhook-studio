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

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET() {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error: "إعدادات Firebase غير مكتملة.",
        data: [],
      },
      { status: 503 }
    );
  }

  try {
    const db = getFirestoreAdmin();
    const [autoSnap, accSnap] = await Promise.all([
      db
        .collection(COLLECTIONS.AUTOMATIONS)
        .orderBy("created_at", "desc")
        .get(),
      db.collection(COLLECTIONS.ACCOUNTS).get(),
    ]);

    const accountMap = new Map<
      string,
      { id: string; account_name: string; platform_account_id: string }
    >();
    for (const doc of accSnap.docs) {
      const d = doc.data() as Omit<AccountRecord, "id">;
      accountMap.set(doc.id, {
        id: doc.id,
        account_name: d.account_name,
        platform_account_id: d.platform_account_id,
      });
    }

    const automations: AutomationRecord[] = autoSnap.docs.map((doc) => {
      const raw = doc.data() as Omit<AutomationRecord, "id" | "account">;
      return {
        id: doc.id,
        ...raw,
        account: accountMap.get(raw.account_id),
      };
    });

    return NextResponse.json({ configured: true, data: automations });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "فشل جلب قواعد الأتمتة.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as Partial<AutomationRecord>;

    const triggerKeyword = body.trigger_keyword?.trim() ?? "";
    const dmMessage = body.dm_message?.trim() ?? "";
    const matchType: KeywordMatchType =
      body.match_type === "exact" ? "exact" : "contains";
    const buttonText = body.dm_button_text?.trim() || null;
    const buttonUrl = body.dm_button_url?.trim() || null;
    const postId = body.post_id?.trim() || null;
    const publicCommentReply = body.public_comment_reply?.trim() || null;

    if (!body.account_id || !triggerKeyword || !dmMessage) {
      return NextResponse.json(
        { error: "الحساب، الكلمة المفتاحية، ونص الرسالة الخاصة حقول مطلوبة." },
        { status: 400 }
      );
    }

    if ((buttonText && !buttonUrl) || (!buttonText && buttonUrl)) {
      return NextResponse.json(
        { error: "عند إضافة زر للرسالة يجب تعبئة كل من نص الزر والرابط معاً." },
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
    const accDoc = await db
      .collection(COLLECTIONS.ACCOUNTS)
      .doc(body.account_id)
      .get();

    if (!accDoc.exists) {
      return NextResponse.json(
        { error: "الحساب المحدد غير موجود." },
        { status: 400 }
      );
    }

    const accData = accDoc.data() as Omit<AccountRecord, "id">;
    const now = new Date().toISOString();

    const recordData: Omit<AutomationRecord, "id" | "account"> = {
      account_id: accDoc.id,
      platform: accData.platform,
      post_id: postId,
      trigger_keyword: triggerKeyword,
      match_type: matchType,
      dm_message: dmMessage,
      dm_button_text: buttonText,
      dm_button_url: buttonUrl,
      public_comment_reply: publicCommentReply,
      is_active: body.is_active ?? true,
      created_at: now,
      updated_at: now,
    };

    const docRef = await db.collection(COLLECTIONS.AUTOMATIONS).add(recordData);

    const responseData: AutomationRecord = {
      id: docRef.id,
      ...recordData,
      account: {
        id: accDoc.id,
        account_name: accData.account_name,
        platform_account_id: accData.platform_account_id,
      },
    };

    return NextResponse.json({ data: responseData }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "فشل إنشاء قاعدة الأتمتة.",
      },
      { status: 500 }
    );
  }
}
