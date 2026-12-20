import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type { AccountRecord, AutomationRecord } from "@/types/domain";

export const dynamic = "force-dynamic";

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function PATCH(
  request: NextRequest,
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
    const body = (await request.json()) as Partial<AutomationRecord>;

    const updates: Record<string, unknown> = {};

    if (typeof body.is_active === "boolean") {
      updates.is_active = body.is_active;
    }
    if (typeof body.post_id === "string" || body.post_id === null) {
      updates.post_id = body.post_id ? body.post_id.trim() : null;
    }
    if (typeof body.trigger_keyword === "string") {
      const kw = body.trigger_keyword.trim();
      if (!kw) {
        return NextResponse.json(
          { error: "الكلمة المفتاحية لا يمكن أن تكون فارغة." },
          { status: 400 }
        );
      }
      updates.trigger_keyword = kw;
    }
    if (body.match_type === "exact" || body.match_type === "contains") {
      updates.match_type = body.match_type;
    }
    if (typeof body.dm_message === "string") {
      const msg = body.dm_message.trim();
      if (!msg) {
        return NextResponse.json(
          { error: "نص الرسالة الخاصة لا يمكن أن يكون فارغاً." },
          { status: 400 }
        );
      }
      updates.dm_message = msg;
    }
    if (
      body.dm_button_text !== undefined ||
      body.dm_button_url !== undefined
    ) {
      const btnText = body.dm_button_text?.trim() || null;
      const btnUrl = body.dm_button_url?.trim() || null;
      if ((btnText && !btnUrl) || (!btnText && btnUrl)) {
        return NextResponse.json(
          { error: "يجب تعبئة نص الزر والرابط معاً أو تركهما فارغين." },
          { status: 400 }
        );
      }
      if (btnUrl && !isValidUrl(btnUrl)) {
        return NextResponse.json(
          { error: "رابط الزر غير صالح." },
          { status: 400 }
        );
      }
      updates.dm_button_text = btnText;
      updates.dm_button_url = btnUrl;
    }
    if (body.public_comment_reply !== undefined) {
      updates.public_comment_reply = body.public_comment_reply?.trim() || null;
    }

    const db = getFirestoreAdmin();

    if (body.account_id) {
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
      updates.account_id = accDoc.id;
      updates.platform = accData.platform;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "لا توجد تعديلات لحفظها." },
        { status: 400 }
      );
    }

    updates.updated_at = new Date().toISOString();

    const docRef = db.collection(COLLECTIONS.AUTOMATIONS).doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "قاعدة الأتمتة غير موجودة." },
        { status: 404 }
      );
    }

    await docRef.update(updates);
    const updatedSnap = await docRef.get();
    const raw = updatedSnap.data() as Omit<AutomationRecord, "id" | "account">;

    return NextResponse.json({
      data: {
        id: updatedSnap.id,
        ...raw,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "فشل تحديث قاعدة الأتمتة.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    await db.collection(COLLECTIONS.AUTOMATIONS).doc(id).delete();

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "فشل حذف قاعدة الأتمتة.",
      },
      { status: 500 }
    );
  }
}
