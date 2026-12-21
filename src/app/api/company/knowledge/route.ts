import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import { isValidEmployeeId } from "@/lib/company/employees";
import type { KnowledgeDoc, KnowledgeScope } from "@/types/company";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ docs: [], configured: false });
  }
  try {
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COMPANY_KNOWLEDGE)
      .orderBy("updatedAt", "desc")
      .limit(100)
      .get();

    const docs: KnowledgeDoc[] = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<KnowledgeDoc, "id">),
    }));

    return NextResponse.json({ docs, configured: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل خزانة المعرفة" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  try {
    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!title || !content) {
      return NextResponse.json(
        { error: "العنوان والمحتوى مطلوبان" },
        { status: 400 }
      );
    }

    const scope: KnowledgeScope =
      body.scope === "shared" ||
      (typeof body.scope === "string" && isValidEmployeeId(body.scope))
        ? body.scope
        : "shared";

    const now = new Date().toISOString();
    const payload: Omit<KnowledgeDoc, "id"> = {
      title,
      content,
      scope,
      category:
        typeof body.category === "string" && body.category.trim()
          ? body.category.trim()
          : "عام",
      createdAt: now,
      updatedAt: now,
    };

    const db = getFirestoreAdmin();
    const ref = await db.collection(COLLECTIONS.COMPANY_KNOWLEDGE).add(payload);

    return NextResponse.json(
      { doc: { id: ref.id, ...payload } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حفظ ملف المعرفة" },
      { status: 500 }
    );
  }
}
