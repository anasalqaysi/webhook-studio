import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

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
    const openId = decodeURIComponent(id || "").trim();
    if (!openId) {
      return NextResponse.json(
        { error: "معرّف الحساب غير صالح." },
        { status: 400 }
      );
    }

    const db = getFirestoreAdmin();
    await db.collection(COLLECTIONS.TIKTOK_ACCOUNTS).doc(openId).delete();

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "تعذر فصل حساب تيك توك.",
      },
      { status: 500 }
    );
  }
}
