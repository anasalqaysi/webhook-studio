import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import type { CrmChannel, CrmStage } from "@/types/company";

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

    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim();
    }
    if (typeof body.roleOrCompany === "string") {
      updates.roleOrCompany = body.roleOrCompany.trim();
    }
    if (typeof body.contactInfo === "string") {
      updates.contactInfo = body.contactInfo.trim();
    }
    if (typeof body.projectTitle === "string") {
      updates.projectTitle = body.projectTitle.trim();
    }
    if (typeof body.nextFollowUp === "string") {
      updates.nextFollowUp = body.nextFollowUp.trim();
    }
    if (typeof body.notes === "string") updates.notes = body.notes.trim();
    if (body.budget !== undefined) updates.budget = Number(body.budget) || 0;
    if (body.paidAmount !== undefined) {
      updates.paidAmount = Number(body.paidAmount) || 0;
    }

    const validChannels = new Set<CrmChannel>([
      "whatsapp",
      "instagram",
      "x",
      "tiktok",
      "phone",
      "email",
    ]);
    if (validChannels.has(body.channel)) updates.channel = body.channel;

    const validStages = new Set<CrmStage>([
      "lead",
      "replied",
      "proposal",
      "active_client",
      "completed",
      "cold",
    ]);
    if (validStages.has(body.stage)) updates.stage = body.stage;

    const db = getFirestoreAdmin();
    await db.collection(COLLECTIONS.COMPANY_CLIENTS).doc(id).update(updates);
    return NextResponse.json({ ok: true, id, updates });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحديث العميل" },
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
    await db.collection(COLLECTIONS.COMPANY_CLIENTS).doc(id).delete();
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حذف العميل" },
      { status: 500 }
    );
  }
}
