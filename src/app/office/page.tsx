"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { COMPANY_EMPLOYEES, getEmployeeById } from "@/lib/company/employees";
import type { ChatMessage, EmployeeId, EmployeeProfile } from "@/types/company";

interface OverviewData {
  aiConfigured: boolean;
  firebaseConfigured: boolean;
  stats: {
    employees: number;
    openTasks: number;
    completedTasks: number;
    ideas: number;
    clients: number;
    knowledgeDocs: number;
  };
  employeeTaskCounts: Record<
    string,
    { open: number; review: number; completed: number }
  >;
}

const QUICK_PROMPTS: Record<EmployeeId, string[]> = {
  fatima: [
    "أعطيني ملخص حالة الشركة اليوم والمهام المفتوحة",
    "نحتاج خطة أسبوعية لـ 3 ريلز ومقال في المدونة — وزّعي المهام على الفريق",
  ],
  yunus: [
    "اقترح 3 خطافات قوية لريل عن الذكاء الاصطناعي في البرمجة",
    "راجع الأفكار في راصد الأفكار واقترح أيهما نبدأ بتصويره",
  ],
  abdulrahman: [
    "حوّل فكرة من راصد الأفكار إلى هيكل مقال سريع (/go) متوافق مع SEO",
    "اقترح 5 كلمات مفتاحية عربية لمقالات البرمجة بالذكاء الاصطناعي",
  ],
  jubran: [
    "اكتب نص رد آلي (DM) جذاب لريل عن أداة مجانية مع كلمة مفتاحية مناسبة",
    "كيف نرفع نسبة التحويل من الريلز إلى استبيان الدورة؟",
  ],
  ali: [
    "من هم العملاء أو المهتمون الذين يحتاجون متابعة اليوم؟",
    "اكتب رسالة متابعة واتساب لطيفة ومختصرة لعميل لم يرد بعد العرض",
  ],
  hamza: [
    "قيّم أولويات التطوير التقني للشركة الافتراضية في المرحلة القادمة",
    "جهز لي برومبت تقني واضح لـ Antigravity لإضافة ميزة جديدة",
  ],
};

function EmployeeDeskCard({
  emp,
  selected,
  counts,
  onSelect,
  large = false,
}: {
  emp: EmployeeProfile;
  selected: boolean;
  counts?: { open: number; review: number; completed: number };
  onSelect: () => void;
  large?: boolean;
}) {
  const openCount = counts?.open ?? 0;
  const reviewCount = counts?.review ?? 0;
  const statusText =
    reviewCount > 0
      ? `بانتظار مراجعة (${reviewCount})`
      : openCount > 0
      ? `يعمل على ${openCount} مهام`
      : "متاح الآن";
  const statusDot =
    reviewCount > 0
      ? "bg-amber-500"
      : openCount > 0
      ? "bg-sky-500"
      : "bg-emerald-500";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative w-full text-start rounded-xl border p-4 transition-all duration-150 ${
        selected
          ? "border-[#0F2942] bg-[#0F2942]/[0.04] ring-2 ring-[#0F2942]/15 shadow-sm"
          : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
      } ${large ? "md:p-5" : ""}`}
    >
      {/* Room header tag */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
          {emp.roomLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
          <span className={`h-2 w-2 rounded-full ${statusDot}`} />
          {statusText}
        </span>
      </div>

      {/* Visual Desk Representation */}
      <div className="flex items-center gap-3.5">
        <div className="relative shrink-0">
          <div
            className={`h-12 w-12 rounded-xl ${emp.accentBg} text-white flex items-center justify-center text-sm font-bold shadow-xs`}
          >
            {emp.initials}
          </div>
          {/* Tiny desk monitor visual accent */}
          <div className="mt-1.5 mx-auto h-1.5 w-8 rounded-full bg-slate-200 group-hover:bg-[#0F2942]/30 transition-colors" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 truncate">{emp.name}</p>
          <p className="text-xs font-medium text-slate-600 truncate">
            {emp.role}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 line-clamp-1">
            {emp.shortDesc}
          </p>
        </div>
      </div>

      {/* Desk footer */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span>القسم: {emp.department}</span>
        <span className="inline-flex items-center gap-1 font-medium text-[#0F2942] group-hover:underline">
          <MessageSquare className="h-3 w-3" />
          تحدث مع {emp.name}
        </span>
      </div>
    </button>
  );
}

export default function VirtualOfficePage() {
  const [selectedId, setSelectedId] = useState<EmployeeId>("fatima");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const selectedEmp = getEmployeeById(selectedId) ?? COMPANY_EMPLOYEES[0];

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/company/overview");
      if (res.ok) {
        const data = (await res.json()) as OverviewData;
        setOverview(data);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadChat = useCallback(async (empId: EmployeeId) => {
    setLoadingChat(true);
    setError(null);
    try {
      const res = await fetch(`/api/company/chat?employeeId=${empId}`);
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages || []);
      } else {
        setError(data.error || "تعذر تحميل المحادثة");
      }
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoadingChat(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadChat(selectedId);
  }, [selectedId, loadChat]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setSending(true);
    setError(null);
    setInput("");

    const optimisticUser: ChatMessage = {
      id: `temp-${Date.now()}`,
      employeeId: selectedId,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await fetch("/api/company/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: selectedId, content }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "فشل الحصول على رد الموظف");
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      } else {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticUser.id),
          data.userMessage,
          data.assistantMessage,
        ]);
        if (data.createdTasks?.length > 0) {
          loadOverview();
        }
      }
    } catch {
      setError("حدث خطأ في الاتصال بالخادم");
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
    } finally {
      setSending(false);
    }
  };

  const clearChat = async () => {
    if (!confirm(`هل تريد مسح سجل المحادثة مع ${selectedEmp.name}؟`)) return;
    try {
      const res = await fetch(`/api/company/chat?employeeId=${selectedId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMessages([]);
      }
    } catch {
      // ignore
    }
  };

  const fatima = COMPANY_EMPLOYEES.find((e) => e.id === "fatima")!;
  const contentWing = COMPANY_EMPLOYEES.filter((e) =>
    ["yunus", "abdulrahman", "jubran"].includes(e.id)
  );
  const opsWing = COMPANY_EMPLOYEES.filter((e) =>
    ["ali", "hamza"].includes(e.id)
  );

  return (
    <div className="space-y-6">
      {/* Header + Company Pulse */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            المكتب الافتراضي — مقر الشركة
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            اختر أي موظف من مخطط المكتب للتحدث معه مباشرة، مراجعة ملفاته، أو توزيع المهام.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/tasks"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            المهام المفتوحة:{" "}
            <strong className="text-slate-900">
              {overview?.stats.openTasks ?? "—"}
            </strong>
          </Link>
          <Link
            href="/ideas"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            الأفكار:{" "}
            <strong className="text-slate-900">
              {overview?.stats.ideas ?? "—"}
            </strong>
          </Link>
          <Link
            href="/crm"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            العملاء:{" "}
            <strong className="text-slate-900">
              {overview?.stats.clients ?? "—"}
            </strong>
          </Link>
        </div>
      </div>

      {/* Gemini API Key Notice if missing */}
      {overview && !overview.aiConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                مفتاح Gemini API المجاني غير مضاف بعد
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                لتفعيل محادثة الموظفين مجاناً (0 ريال)، أنشئ مفتاح API مجاني من
                Google AI Studio وأضفه باسم{" "}
                <code className="font-mono bg-amber-100 px-1 rounded">
                  GEMINI_API_KEY
                </code>{" "}
                داخل ملف{" "}
                <code className="font-mono bg-amber-100 px-1 rounded">
                  .env.local
                </code>{" "}
                ثم أعد تشغيل السيرفر.
              </p>
            </div>
          </div>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 shrink-0 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            احصل على مفتاح مجاني
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* Main Split: Visual Office Floorplan (Right) + Live Employee Desk Chat (Left) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Visual Office Floorplan */}
        <section className="xl:col-span-7 rounded-2xl border border-slate-200 bg-slate-100/70 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <h2 className="text-sm font-bold text-slate-800">
                مخطط الطابق الرئيسي — Anas HQ
              </h2>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              6 موظفين نشطين
            </span>
          </div>

          {/* Executive Wing */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 px-1">
              جناح الإدارة التنفيذية
            </p>
            <EmployeeDeskCard
              emp={fatima}
              selected={selectedId === fatima.id}
              counts={overview?.employeeTaskCounts?.[fatima.id]}
              onSelect={() => setSelectedId(fatima.id)}
              large
            />
          </div>

          {/* Central Corridor Divider */}
          <div className="relative py-1 flex items-center justify-center">
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-300" />
            <span className="relative bg-slate-100 px-3 text-[11px] font-medium text-slate-400">
              الممر الرئيسي — الأقسام التشغيلية
            </span>
          </div>

          {/* Two Wings Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Content & Growth Wing */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-500 px-1">
                جناح المحتوى والنمو
              </p>
              {contentWing.map((emp) => (
                <EmployeeDeskCard
                  key={emp.id}
                  emp={emp}
                  selected={selectedId === emp.id}
                  counts={overview?.employeeTaskCounts?.[emp.id]}
                  onSelect={() => setSelectedId(emp.id)}
                />
              ))}
            </div>

            {/* Clients & Tech Wing */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-500 px-1">
                جناح العملاء والتقنية
              </p>
              {opsWing.map((emp) => (
                <EmployeeDeskCard
                  key={emp.id}
                  emp={emp}
                  selected={selectedId === emp.id}
                  counts={overview?.employeeTaskCounts?.[emp.id]}
                  onSelect={() => setSelectedId(emp.id)}
                />
              ))}

              {/* Knowledge Vault Mini Room */}
              <Link
                href="/knowledge"
                className="block rounded-xl border border-dashed border-slate-300 bg-white/70 p-4 hover:border-[#0F2942]/40 hover:bg-white transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    خزانة المعرفة والملفات
                  </span>
                  <ArrowUpLeft className="h-4 w-4 text-slate-400" />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {overview?.stats.knowledgeDocs ?? 0} مستندات نشطة يقرأها
                  الموظفون تلقائياً عند المحادثة.
                </p>
              </Link>
            </div>
          </div>
        </section>

        {/* Employee Desk & Live Chat Panel */}
        <section className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white flex flex-col h-[680px] overflow-hidden shadow-xs">
          {/* Active Employee Header */}
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`h-10 w-10 rounded-xl ${selectedEmp.accentBg} text-white flex items-center justify-center text-sm font-bold shrink-0`}
              >
                {selectedEmp.initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  {selectedEmp.name} — {selectedEmp.role}
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  {selectedEmp.roomLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href={selectedEmp.linkedPath}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                {selectedEmp.linkedLabel}
              </Link>
              <button
                type="button"
                onClick={clearChat}
                title="مسح المحادثة"
                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/30">
            {loadingChat ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                جاري تحميل المحادثة...
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <div
                  className={`h-12 w-12 rounded-2xl ${selectedEmp.accentBg} text-white flex items-center justify-center text-base font-bold mb-3`}
                >
                  {selectedEmp.initials}
                </div>
                <p className="text-sm font-bold text-slate-900">
                  أهلاً بك في مكتب {selectedEmp.name}
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-xs">
                  {selectedEmp.shortDesc}
                </p>

                <div className="mt-4 w-full space-y-2">
                  <p className="text-[11px] font-medium text-slate-400">
                    أوامر سريعة مقترحة:
                  </p>
                  {QUICK_PROMPTS[selectedId].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="w-full text-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 hover:border-[#0F2942]/40 hover:bg-slate-50 transition-colors flex items-center gap-2"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === "user" ? "items-start" : "items-end"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                        msg.role === "user"
                          ? "bg-[#0F2942] text-white rounded-tr-sm"
                          : "bg-white border border-slate-200 text-slate-800 rounded-tl-sm shadow-2xs"
                      }`}
                    >
                      {msg.content}

                      {msg.createdTasks && msg.createdTasks.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-1.5">
                          <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            تم إنشاء وتوزيع {msg.createdTasks.length} مهام تلقائياً:
                          </p>
                          {msg.createdTasks.map((t) => {
                            const assignee = getEmployeeById(t.assigneeId);
                            return (
                              <Link
                                key={t.id}
                                href="/tasks"
                                className="block rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs text-emerald-900 hover:bg-emerald-100"
                              >
                                <span className="font-semibold">{t.title}</span>{" "}
                                <span className="text-emerald-700">
                                  ← {assignee?.name ?? t.assigneeId}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="flex items-end justify-end">
                    <div className="rounded-2xl bg-white border border-slate-200 px-3.5 py-2.5 text-xs text-slate-500 flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {selectedEmp.name} يكتب الرد...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </>
            )}
          </div>

          {/* Error Banner */}
          {error && (
            <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`اكتب رسالتك إلى ${selectedEmp.name}...`}
              disabled={sending}
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#0F2942] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center justify-center rounded-lg bg-[#0F2942] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-50 transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
