import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type { ApprovalItem, ApprovalStatus } from "@/types/company";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<ApprovalStatus>([
  "pending_approval",
  "approved",
  "in_progress",
  "completed",
  "needs_revision",
  "rejected",
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    const db = getFirestoreAdmin();
    const snap = await db.collection(COLLECTIONS.COMPANY_APPROVALS).doc(id).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "العنصر غير موجود" }, { status: 404 });
    }
    return NextResponse.json({
      item: { id: snap.id, ...(snap.data() as Omit<ApprovalItem, "id">) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل جلب العنصر" },
      { status: 500 }
    );
  }
}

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
    const db = getFirestoreAdmin();
    const docRef = db.collection(COLLECTIONS.COMPANY_APPROVALS).doc(id);
    const snap = await docRef.get();

    if (!snap.exists) {
      return NextResponse.json({ error: "العنصر غير موجود" }, { status: 404 });
    }

    const existing = snap.data() as Omit<ApprovalItem, "id">;
    const updates: Partial<Omit<ApprovalItem, "id">> = {
      updatedAt: new Date().toISOString(),
    };

    if (typeof body.title === "string" && body.title.trim()) {
      updates.title = body.title.trim();
    }
    if (typeof body.summary === "string") {
      updates.summary = body.summary.trim();
    }
    if (typeof body.content === "string") {
      updates.content = body.content;
    }
    if (typeof body.voiceScript === "string") {
      updates.voiceScript = body.voiceScript;
    }
    if (typeof body.ownerNotes === "string") {
      updates.ownerNotes = body.ownerNotes.trim();
    }
    if (
      typeof body.status === "string" &&
      VALID_STATUSES.has(body.status as ApprovalStatus)
    ) {
      updates.status = body.status as ApprovalStatus;
    }
    if (body.metadata && typeof body.metadata === "object") {
      updates.metadata = {
        ...(existing.metadata || {}),
        ...body.metadata,
      };
    }

    await docRef.update(updates);

    return NextResponse.json({
      item: { id, ...existing, ...updates },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحديث العنصر" },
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

    // Clean up any stored audio chunks for this approval item
    const chunksSnap = await db
      .collection(COLLECTIONS.COMPANY_AUDIO)
      .where("approvalId", "==", id)
      .get();

    const batch = db.batch();
    chunksSnap.docs.forEach((doc) => batch.delete(doc.ref));
    batch.delete(db.collection(COLLECTIONS.COMPANY_APPROVALS).doc(id));
    await batch.commit();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حذف العنصر" },
      { status: 500 }
    );
  }
}
