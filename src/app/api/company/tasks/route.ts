import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import { isValidEmployeeId } from "@/lib/company/employees";
import type { CompanyTask, TaskPriority, TaskStatus } from "@/types/company";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ tasks: [], configured: false });
  }
  try {
    const { searchParams } = new URL(request.url);
    const assigneeId = searchParams.get("assigneeId");
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COMPANY_TASKS)
      .orderBy("updatedAt", "desc")
      .limit(100)
      .get();

    let tasks: CompanyTask[] = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<CompanyTask, "id">),
    }));

    if (assigneeId && isValidEmployeeId(assigneeId)) {
      tasks = tasks.filter((t) => t.assigneeId === assigneeId);
    }

    return NextResponse.json({ tasks, configured: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل المهام" },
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
      return NextResponse.json({ error: "عنوان المهمة مطلوب" }, { status: 400 });
    }

    const assigneeId =
      typeof body.assigneeId === "string" && isValidEmployeeId(body.assigneeId)
        ? body.assigneeId
        : "fatima";
    const validPriorities = new Set<TaskPriority>(["normal", "high", "urgent"]);
    const priority: TaskPriority = validPriorities.has(body.priority)
      ? body.priority
      : "normal";
    const validStatuses = new Set<TaskStatus>([
      "assigned",
      "in_progress",
      "review",
      "needs_revision",
      "completed",
    ]);
    const status: TaskStatus = validStatuses.has(body.status)
      ? body.status
      : "assigned";

    const now = new Date().toISOString();
    const payload: Omit<CompanyTask, "id"> = {
      title,
      description:
        typeof body.description === "string" ? body.description.trim() : "",
      assigneeId,
      priority,
      status,
      source:
        body.source === "ceo" || body.source === "idea" || body.source === "crm"
          ? body.source
          : "manual",
      ...(typeof body.sourceId === "string" ? { sourceId: body.sourceId } : {}),
      createdAt: now,
      updatedAt: now,
    };

    const db = getFirestoreAdmin();
    const ref = await db.collection(COLLECTIONS.COMPANY_TASKS).add(payload);

    return NextResponse.json(
      { task: { id: ref.id, ...payload } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل إنشاء المهمة" },
      { status: 500 }
    );
  }
}
