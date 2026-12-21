import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import { isValidEmployeeId } from "@/lib/company/employees";
import {
  extractAutoTasks,
  generateEmployeeReply,
  isAiConfigured,
} from "@/lib/company/ai";
import type { ChatMessage, CompanyTask } from "@/types/company";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId") || "fatima";

  if (!isValidEmployeeId(employeeId)) {
    return NextResponse.json({ error: "موظف غير معروف" }, { status: 400 });
  }

  if (!isFirebaseConfigured()) {
    return NextResponse.json({
      messages: [],
      aiConfigured: isAiConfigured(),
      firebaseConfigured: false,
    });
  }

  try {
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COMPANY_MESSAGES)
      .where("employeeId", "==", employeeId)
      .get();

    const messages: ChatMessage[] = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, "id">) }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-50);

    return NextResponse.json({
      messages,
      aiConfigured: isAiConfigured(),
      firebaseConfigured: true,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل المحادثة" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  if (!isAiConfigured()) {
    return NextResponse.json(
      {
        error:
          "مفتاح GEMINI_API_KEY غير مضبوط بعد في .env.local — يمكنك الحصول عليه مجاناً من aistudio.google.com.",
        code: "GEMINI_API_KEY_MISSING",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const employeeId =
      typeof body.employeeId === "string" && isValidEmployeeId(body.employeeId)
        ? body.employeeId
        : null;
    const content = typeof body.content === "string" ? body.content.trim() : "";

    if (!employeeId || !content) {
      return NextResponse.json(
        { error: "الموظف ونص الرسالة مطلوبان" },
        { status: 400 }
      );
    }

    const db = getFirestoreAdmin();

    // Load recent history before saving new message
    const historySnap = await db
      .collection(COLLECTIONS.COMPANY_MESSAGES)
      .where("employeeId", "==", employeeId)
      .get();

    const history = historySnap.docs
      .map((d) => d.data() as Omit<ChatMessage, "id">)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    const userNow = new Date().toISOString();
    const userPayload: Omit<ChatMessage, "id"> = {
      employeeId,
      role: "user",
      content,
      createdAt: userNow,
    };
    const userRef = await db
      .collection(COLLECTIONS.COMPANY_MESSAGES)
      .add(userPayload);

    // Call Gemini
    const rawReply = await generateEmployeeReply({
      employeeId,
      history,
      userMessage: content,
    });

    const { cleanText, tasks } =
      employeeId === "fatima"
        ? extractAutoTasks(rawReply)
        : { cleanText: rawReply, tasks: [] };

    const createdTasks: Array<{
      id: string;
      title: string;
      assigneeId: typeof employeeId;
    }> = [];

    if (tasks.length > 0) {
      const taskNow = new Date().toISOString();
      for (const t of tasks) {
        const taskDoc: Omit<CompanyTask, "id"> = {
          title: t.title,
          description: t.description,
          assigneeId: t.assigneeId,
          priority: t.priority,
          status: "assigned",
          source: "ceo",
          createdAt: taskNow,
          updatedAt: taskNow,
        };
        const ref = await db.collection(COLLECTIONS.COMPANY_TASKS).add(taskDoc);
        createdTasks.push({
          id: ref.id,
          title: t.title,
          assigneeId: t.assigneeId,
        });
      }
    }

    const assistantNow = new Date().toISOString();
    const assistantPayload: Omit<ChatMessage, "id"> = {
      employeeId,
      role: "assistant",
      content: cleanText,
      createdAt: assistantNow,
      ...(createdTasks.length > 0 ? { createdTasks } : {}),
    };
    const assistantRef = await db
      .collection(COLLECTIONS.COMPANY_MESSAGES)
      .add(assistantPayload);

    return NextResponse.json({
      userMessage: { id: userRef.id, ...userPayload },
      assistantMessage: { id: assistantRef.id, ...assistantPayload },
      createdTasks,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل إرسال الرسالة" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const employeeId = searchParams.get("employeeId");
    if (!employeeId || !isValidEmployeeId(employeeId)) {
      return NextResponse.json({ error: "موظف غير معروف" }, { status: 400 });
    }

    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COMPANY_MESSAGES)
      .where("employeeId", "==", employeeId)
      .get();

    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();

    return NextResponse.json({ ok: true, deleted: snap.size });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل مسح المحادثة" },
      { status: 500 }
    );
  }
}
