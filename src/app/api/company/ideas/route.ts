import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import type { BrandChannel, CompanyIdea, IdeaStatus } from "@/types/company";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ ideas: [], configured: false });
  }
  try {
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COMPANY_IDEAS)
      .orderBy("updatedAt", "desc")
      .limit(100)
      .get();

    const ideas: CompanyIdea[] = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<CompanyIdea, "id">),
    }));

    return NextResponse.json({ ideas, configured: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل الأفكار" },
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
    if (!title) {
      return NextResponse.json({ error: "عنوان الفكرة مطلوب" }, { status: 400 });
    }

    const validStatuses = new Set<IdeaStatus>([
      "new",
      "validating",
      "approved",
      "in_production",
      "launched",
    ]);
    const validBrands = new Set<BrandChannel>([
      "انس-برمجة-AI",
      "انس-تصميم-مواقع",
      "قناة-خطى",
      "كفاف-كفي",
      "المدونة",
      "منتج-رقمي",
    ]);

    const now = new Date().toISOString();
    const payload: Omit<CompanyIdea, "id"> = {
      title,
      problem: typeof body.problem === "string" ? body.problem.trim() : "",
      audience: typeof body.audience === "string" ? body.audience.trim() : "",
      brand: validBrands.has(body.brand) ? body.brand : "انس-برمجة-AI",
      status: validStatuses.has(body.status) ? body.status : "new",
      notes: typeof body.notes === "string" ? body.notes.trim() : "",
      createdAt: now,
      updatedAt: now,
    };

    const db = getFirestoreAdmin();
    const ref = await db.collection(COLLECTIONS.COMPANY_IDEAS).add(payload);

    return NextResponse.json(
      { idea: { id: ref.id, ...payload } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حفظ الفكرة" },
      { status: 500 }
    );
  }
}
