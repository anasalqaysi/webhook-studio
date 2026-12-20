import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import { maskToken } from "@/lib/utils/security";
import type { AccountRecord } from "@/types/domain";

export const dynamic = "force-dynamic";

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
    const body = (await request.json()) as Partial<AccountRecord>;

    const updates: Record<string, unknown> = {};
    if (typeof body.account_name === "string" && body.account_name.trim()) {
      updates.account_name = body.account_name.trim();
    }
    if (
      typeof body.platform_account_id === "string" &&
      body.platform_account_id.trim()
    ) {
      updates.platform_account_id = body.platform_account_id.trim();
    }
    if (typeof body.access_token === "string" && body.access_token.trim()) {
      updates.access_token = body.access_token.trim();
    }
    if (typeof body.verify_token === "string" && body.verify_token.trim()) {
      updates.verify_token = body.verify_token.trim();
    }
    if (typeof body.is_active === "boolean") {
      updates.is_active = body.is_active;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "لا توجد حقول صالحة للتحديث." },
        { status: 400 }
      );
    }

    updates.updated_at = new Date().toISOString();

    const db = getFirestoreAdmin();
    const docRef = db.collection(COLLECTIONS.ACCOUNTS).doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "الحساب غير موجود." }, { status: 404 });
    }

    await docRef.update(updates);
    const updatedSnap = await docRef.get();
    const data = {
      id: updatedSnap.id,
      ...(updatedSnap.data() as Omit<AccountRecord, "id">),
    };

    return NextResponse.json({
      data: {
        id: data.id,
        platform: data.platform,
        account_name: data.account_name,
        platform_account_id: data.platform_account_id,
        access_token_masked: maskToken(data.access_token),
        verify_token: data.verify_token,
        is_active: data.is_active,
        created_at: data.created_at,
        updated_at: data.updated_at,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "فشل تحديث بيانات الحساب.",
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

    // Cascade delete automations linked to this account
    const relatedAutomations = await db
      .collection(COLLECTIONS.AUTOMATIONS)
      .where("account_id", "==", id)
      .get();

    const batch = db.batch();
    for (const doc of relatedAutomations.docs) {
      batch.delete(doc.ref);
    }
    batch.delete(db.collection(COLLECTIONS.ACCOUNTS).doc(id));
    await batch.commit();

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "فشل حذف الحساب.",
      },
      { status: 500 }
    );
  }
}
