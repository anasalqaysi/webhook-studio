import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import { getEmployeeById, isValidEmployeeId } from "@/lib/company/employees";
import { generateEmployeeReply, isAiConfigured } from "@/lib/company/ai";
import type { ChatMessage, CompanyTask } from "@/types/company";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  if (!isAiConfigured()) {
    return NextResponse.json(
      { error: "مفتاح GEMINI_API_KEY غير مضبوط" },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const db = getFirestoreAdmin();
  const taskRef = db.collection(COLLECTIONS.COMPANY_TASKS).doc(id);

  try {
    const snap = await taskRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "المهمة غير موجودة" }, { status: 404 });
    }

    const task = { id: snap.id, ...(snap.data() as Omit<CompanyTask, "id">) };
    const employeeId = isValidEmployeeId(task.assigneeId)
      ? task.assigneeId
      : "fatima";
    const emp = getEmployeeById(employeeId);

    let revisionNote = "";
    try {
      const body = await request.json();
      if (typeof body?.revisionNote === "string") {
        revisionNote = body.revisionNote.trim();
      }
    } catch {
      // empty body is fine
    }

    // 1. Mark task as in_progress immediately
    await taskRef.update({
      status: "in_progress",
      updatedAt: new Date().toISOString(),
    });

    // 2. Build execution prompt for the assigned employee
    const executionPrompt = revisionNote
      ? `تم إرجاع المهمة التالية إليك للتعديل:\n\nعنوان المهمة: ${task.title}\nالتفاصيل: ${task.description || "بدون تفاصيل إضافية"}\n\nالنتيجة السابقة:\n${task.deliverable || "-"}\n\nملاحظة أنس للتعديل:\n${revisionNote}\n\nنفّذ التعديل المطلوب وسلم النتيجة النهائية الكاملة والجاهزة للاستخدام المباشر بدون مقدمات طويلة.`
      : `تم إسناد المهمة التالية إليك للتنفيذ الفعلي الآن:\n\nعنوان المهمة: ${task.title}\nالتفاصيل: ${task.description || "بدون تفاصيل إضافية"}\nالأولوية: ${task.priority}\n\nالمطلوب منك الآن: نفّذ المهمة فعلياً وسلم المخرج النهائي الكامل والجاهز للاستخدام المباشر (وليس مجرد خطة أو وعود بالتنفيذ). نسّق المخرج بشكل واضح ومنظم باللغة العربية.`;

    // 3. Generate real deliverable via Gemini
    const deliverable = await generateEmployeeReply({
      employeeId,
      history: [],
      userMessage: executionPrompt,
    });

    const finishedAt = new Date().toISOString();

    // 4. Save deliverable & move task to "review" (تحت المراجعة)
    await taskRef.update({
      deliverable,
      status: "review",
      updatedAt: finishedAt,
    });

    // 5. Log completion in the employee's chat stream so the owner can follow up
    const logMessage: Omit<ChatMessage, "id"> = {
      employeeId,
      role: "assistant",
      content: `✅ أنهيت تنفيذ المهمة: «${task.title}» ورفعتها للمراجعة في لوحة المهام.\n\nملخص المخرج:\n${deliverable.slice(0, 500)}${deliverable.length > 500 ? "..." : ""}`,
      createdAt: finishedAt,
    };
    await db.collection(COLLECTIONS.COMPANY_MESSAGES).add(logMessage);

    return NextResponse.json({
      ok: true,
      task: {
        ...task,
        deliverable,
        status: "review",
        updatedAt: finishedAt,
      },
      employeeName: emp?.name ?? employeeId,
    });
  } catch (err) {
    // Rollback status if execution failed
    try {
      await taskRef.update({
        status: "assigned",
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // ignore
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تنفيذ المهمة" },
      { status: 500 }
    );
  }
}
