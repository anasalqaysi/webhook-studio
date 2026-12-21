import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import type { BrandChannel, IdeaStatus } from "@/types/company";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (typeof body.title === "string" && body.title.trim()) {
      updates.title = body.title.trim();
    }
    if (typeof body.problem === "string") updates.problem = body.problem.trim();
    if (typeof body.audience === "string") updates.audience = body.audience.trim();
    if (typeof body.notes === "string") updates.notes = body.notes.trim();
    if (typeof body.linkedTaskId === "string") {
      updates.linkedTaskId = body.linkedTaskId;
    }

    const validStatuses = new Set<IdeaStatus>([
      "new",
      "validating",
      "approved",
      "in_production",
      "launched",
    ]);
    if (validStatuses.has(body.status)) updates.status = body.status;

    const validBrands = new Set<BrandChannel>([
      "انس-برمجة-AI",
      "انس-تصميم-مواقع",
      "قناة-خطى",
      "كفاف-كفي",
      "المدونة",
      "منتج-رقمي",
    ]);
    if (validBrands.has(body.brand)) updates.brand = body.brand;

    const db = getFirestoreAdmin();
    await db.collection(COLLECTIONS.COMPANY_IDEAS).doc(id).update(updates);
    return NextResponse.json({ ok: true, id, updates });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحديث الفكرة" },
      { status: 500 }
    );
  }
}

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
    await db.collection(COLLECTIONS.COMPANY_IDEAS).doc(id).delete();
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حذف الفكرة" },
      { status: 500 }
    );
  }
}
