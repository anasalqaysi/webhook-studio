import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import { COMPANY_EMPLOYEES } from "@/lib/company/employees";
import { isAiConfigured } from "@/lib/company/ai";
import type { CompanyTask, EmployeeId } from "@/types/company";

export const dynamic = "force-dynamic";

export async function GET() {
  const aiConfigured = isAiConfigured();
  const firebaseConfigured = isFirebaseConfigured();

  if (!firebaseConfigured) {
    return NextResponse.json({
      aiConfigured,
      firebaseConfigured,
      stats: {
        employees: COMPANY_EMPLOYEES.length,
        openTasks: 0,
        completedTasks: 0,
        ideas: 0,
        clients: 0,
        knowledgeDocs: 0,
      },
      employeeTaskCounts: {},
    });
  }

  try {
    const db = getFirestoreAdmin();
    const [tasksSnap, ideasSnap, clientsSnap, knowledgeSnap] = await Promise.all([
      db.collection(COLLECTIONS.COMPANY_TASKS).get(),
      db.collection(COLLECTIONS.COMPANY_IDEAS).get(),
      db.collection(COLLECTIONS.COMPANY_CLIENTS).get(),
      db.collection(COLLECTIONS.COMPANY_KNOWLEDGE).get(),
    ]);

    let openTasks = 0;
    let completedTasks = 0;
    const employeeTaskCounts: Record<string, { open: number; review: number; completed: number }> = {};

    for (const emp of COMPANY_EMPLOYEES) {
      employeeTaskCounts[emp.id] = { open: 0, review: 0, completed: 0 };
    }

    for (const doc of tasksSnap.docs) {
      const task = doc.data() as CompanyTask;
      const bucket = employeeTaskCounts[task.assigneeId as EmployeeId];
      if (task.status === "completed") {
        completedTasks++;
        if (bucket) bucket.completed++;
      } else {
        openTasks++;
        if (bucket) {
          if (task.status === "review") bucket.review++;
          else bucket.open++;
        }
      }
    }

    return NextResponse.json({
      aiConfigured,
      firebaseConfigured,
      stats: {
        employees: COMPANY_EMPLOYEES.length,
        openTasks,
        completedTasks,
        ideas: ideasSnap.size,
        clients: clientsSnap.size,
        knowledgeDocs: knowledgeSnap.size,
      },
      employeeTaskCounts,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل بيانات الشركة" },
      { status: 500 }
    );
  }
}
