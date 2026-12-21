import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import { getEmployeeById, isValidEmployeeId } from "@/lib/company/employees";
import type {
  CompanyIdea,
  CompanyTask,
  CrmClient,
  EmployeeId,
  KnowledgeDoc,
  TaskPriority,
} from "@/types/company";

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

async function buildLiveContext(employeeId: EmployeeId): Promise<string> {
  if (!isFirebaseConfigured()) return "";

  const db = getFirestoreAdmin();
  const sections: string[] = [];

  // 1. Knowledge Base (ONLY active docs in Firestore — deleted docs are immediately excluded)
  try {
    const knowledgeSnap = await db.collection(COLLECTIONS.COMPANY_KNOWLEDGE).get();
    const docs = knowledgeSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<KnowledgeDoc, "id">) }))
      .filter((doc) => doc.scope === "shared" || doc.scope === employeeId);

    if (docs.length > 0) {
      const formatted = docs
        .slice(0, 15)
        .map((doc) => `- [${doc.title}] (${doc.category}):\n${doc.content.slice(0, 1200)}`)
        .join("\n\n");
      sections.push(`### خزانة المعرفة النشطة:\n${formatted}`);
    }
  } catch {
    // non-fatal
  }

  // 2. Role-specific live operational data
  try {
    if (employeeId === "fatima" || employeeId === "hamza") {
      const tasksSnap = await db
        .collection(COLLECTIONS.COMPANY_TASKS)
        .orderBy("updatedAt", "desc")
        .limit(15)
        .get();
      const tasks = tasksSnap.docs.map((d) => d.data() as CompanyTask);
      if (tasks.length > 0) {
        sections.push(
          `### المهام الحالية في الشركة:\n${tasks
            .map((t) => `- [${t.status}] (${t.assigneeId} | ${t.priority}): ${t.title}`)
            .join("\n")}`
        );
      }
    }

    if (employeeId === "yunus" || employeeId === "abdulrahman" || employeeId === "fatima") {
      const ideasSnap = await db
        .collection(COLLECTIONS.COMPANY_IDEAS)
        .orderBy("updatedAt", "desc")
        .limit(12)
        .get();
      const ideas = ideasSnap.docs.map((d) => d.data() as CompanyIdea);
      if (ideas.length > 0) {
        sections.push(
          `### الأفكار الحالية في راصد الأفكار:\n${ideas
            .map((i) => `- [${i.status}] (${i.brand}): ${i.title} — ${i.problem || "بدون وصف"}`)
            .join("\n")}`
        );
      }
    }

    if (employeeId === "ali" || employeeId === "fatima") {
      const clientsSnap = await db
        .collection(COLLECTIONS.COMPANY_CLIENTS)
        .orderBy("updatedAt", "desc")
        .limit(20)
        .get();
      const clients = clientsSnap.docs.map((d) => d.data() as CrmClient);
      if (clients.length > 0) {
        sections.push(
          `### سجل العملاء والمهتمين (CRM):\n${clients
            .map(
              (c) =>
                `- ${c.name} (${c.roleOrCompany || "فرد"}) | المرحلة: ${c.stage} | المشروع: ${c.projectTitle || "-"} | الميزانية: ${c.budget} (مدفوع: ${c.paidAmount}) | القناة: ${c.channel} (${c.contactInfo || "-"}) | المتابعة القادمة: ${c.nextFollowUp || "غير محددة"} | ملاحظات: ${c.notes || "-"}`
            )
            .join("\n")}`
        );
      }
    }

    if (employeeId === "jubran") {
      const [autoSnap, waitSnap] = await Promise.all([
        db.collection(COLLECTIONS.AUTOMATIONS).limit(10).get(),
        db.collection(COLLECTIONS.COURSE_WAITLIST).limit(50).get(),
      ]);
      sections.push(
        `### ملخص قنوات الرد الآلي:\n- عدد قواعد الأتمتة الحالية: ${autoSnap.size}\n- عدد المسجلين في استبيان الدورة: ${waitSnap.size}`
      );
    }
  } catch {
    // non-fatal
  }

  return sections.join("\n\n");
}

export interface ParsedAutoTask {
  title: string;
  description: string;
  assigneeId: EmployeeId;
  priority: TaskPriority;
}

export function extractAutoTasks(rawText: string): {
  cleanText: string;
  tasks: ParsedAutoTask[];
} {
  const regex = /\[\[TASKS_JSON\]\]([\s\S]*?)\[\[\/TASKS_JSON\]\]/;
  const match = rawText.match(regex);
  if (!match) {
    return { cleanText: rawText.trim(), tasks: [] };
  }

  const cleanText = rawText.replace(regex, "").trim();
  try {
    const parsed = JSON.parse(match[1].trim());
    if (!Array.isArray(parsed)) return { cleanText, tasks: [] };

    const validPriorities = new Set<TaskPriority>(["normal", "high", "urgent"]);
    const tasks: ParsedAutoTask[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const title = typeof item.title === "string" ? item.title.trim() : "";
      const description =
        typeof item.description === "string" ? item.description.trim() : "";
      const assigneeId =
        typeof item.assigneeId === "string" && isValidEmployeeId(item.assigneeId)
          ? item.assigneeId
          : "fatima";
      const priority: TaskPriority = validPriorities.has(item.priority)
        ? item.priority
        : "normal";

      if (title) {
        tasks.push({ title, description, assigneeId, priority });
      }
    }

    return { cleanText, tasks };
  } catch {
    return { cleanText, tasks: [] };
  }
}

export async function generateEmployeeReply(params: {
  employeeId: EmployeeId;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userMessage: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }

  const employee = getEmployeeById(params.employeeId);
  if (!employee) {
    throw new Error("موظف غير معروف");
  }

  const liveContext = await buildLiveContext(params.employeeId);
  const fullSystemInstruction = liveContext
    ? `${employee.systemPrompt}\n\n---\n## السياق المباشر الحالي من قاعدة بيانات الشركة:\n${liveContext}`
    : employee.systemPrompt;

  const contents = [
    ...params.history.slice(-12).map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    })),
    {
      role: "user",
      parts: [{ text: params.userMessage }],
    },
  ];

  const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const defaultFallbacks = [
    "gemini-3.8-flash",
    "gemini-flash-latest",
    "gemini-flash-lite-latest",
  ];
  const modelsToTry = Array.from(new Set([primaryModel, ...defaultFallbacks]));

  let lastError = "تعذر الاتصال بنموذج الذكاء الاصطناعي.";

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: fullSystemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("")
          .trim() || "";
      if (text) return text;
    } else {
      const errBody = await res.text();
      lastError = `Gemini API (${model}) error ${res.status}: ${errBody.slice(0, 200)}`;
    }
  }

  throw new Error(lastError);
}
