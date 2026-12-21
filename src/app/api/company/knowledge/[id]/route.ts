import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  try {
    const { id } = await context.params;
    const db = getFirestoreAdmin();
    // Deleting from Firestore immediately excludes this document from all future AI employee prompts.
    await db.collection(COLLECTIONS.COMPANY_KNOWLEDGE).doc(id).delete();
    return NextResponse.json({
      ok: true,
      id,
      note: "تم حذف المستند نهائياً وإزالته فوراً من قاعدة المعرفة النشطة للموظفين.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حذف ملف المعرفة" },
      { status: 500 }
    );
  }
}
