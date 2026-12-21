import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import { isValidEmployeeId } from "@/lib/company/employees";
import type { TaskPriority, TaskStatus } from "@/types/company";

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
    if (typeof body.description === "string") {
      updates.description = body.description.trim();
    }
    if (typeof body.deliverable === "string") {
      updates.deliverable = body.deliverable.trim();
    }
    if (typeof body.assigneeId === "string" && isValidEmployeeId(body.assigneeId)) {
      updates.assigneeId = body.assigneeId;
    }
    const validPriorities = new Set<TaskPriority>(["normal", "high", "urgent"]);
    if (validPriorities.has(body.priority)) {
      updates.priority = body.priority;
    }
    const validStatuses = new Set<TaskStatus>([
      "assigned",
      "in_progress",
      "review",
      "needs_revision",
      "completed",
    ]);
    if (validStatuses.has(body.status)) {
      updates.status = body.status;
    }

    const db = getFirestoreAdmin();
    await db.collection(COLLECTIONS.COMPANY_TASKS).doc(id).update(updates);
    return NextResponse.json({ ok: true, id, updates });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحديث المهمة" },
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
    await db.collection(COLLECTIONS.COMPANY_TASKS).doc(id).delete();
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حذف المهمة" },
      { status: 500 }
    );
  }
}
