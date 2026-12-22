"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { COMPANY_EMPLOYEES, getEmployeeById } from "@/lib/company/employees";
import type {
  CompanyTask,
  EmployeeId,
  TaskPriority,
  TaskStatus,
} from "@/types/company";

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string; dot: string }> = [
  { id: "assigned", label: "مسندة", dot: "bg-slate-400" },
  { id: "in_progress", label: "قيد التنفيذ", dot: "bg-sky-500" },
  { id: "review", label: "تحت المراجعة", dot: "bg-amber-500" },
  { id: "needs_revision", label: "تحتاج تعديل", dot: "bg-rose-500" },
  { id: "completed", label: "مكتملة", dot: "bg-emerald-500" },
];

const PRIORITY_BADGE: Record<TaskPriority, { label: string; cls: string }> = {
  normal: { label: "عادية", cls: "bg-slate-100 text-slate-700" },
  high: { label: "عالية", cls: "bg-amber-100 text-amber-800" },
  urgent: { label: "عاجلة", cls: "bg-rose-100 text-rose-800" },
};

export default function TasksPage() {
  const [tasks, setTasks] = useState<CompanyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterEmp, setFilterEmp] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [executingIds, setExecutingIds] = useState<Set<string>>(new Set());
  const [runningAll, setRunningAll] = useState(false);
  const [execError, setExecError] = useState<string | null>(null);

  // Pre-execution brief preview/edit modal
  const [inspectingTask, setInspectingTask] = useState<CompanyTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editAssignee, setEditAssignee] = useState<EmployeeId>("yunus");
  const [editPriority, setEditPriority] = useState<TaskPriority>("normal");
  const [savingBrief, setSavingBrief] = useState(false);

  // Deliverable viewer modal
  const [viewingTask, setViewingTask] = useState<CompanyTask | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [copiedDeliverable, setCopiedDeliverable] = useState(false);

  // New task form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState<EmployeeId>("yunus");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [saving, setSaving] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/company/tasks");
      const data = await res.json();
      if (res.ok) setTasks(data.tasks || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/company/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, assigneeId, priority }),
      });
      if (res.ok) {
        setTitle("");
        setDescription("");
        setShowForm(false);
        await loadTasks();
      }
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id: string, status: TaskStatus) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    if (viewingTask?.id === id) {
      setViewingTask((prev) => (prev ? { ...prev, status } : null));
    }
    await fetch(`/api/company/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  };

  const executeTask = async (taskId: string, note?: string) => {
    setExecError(null);
    setExecutingIds((prev) => new Set(prev).add(taskId));
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: "in_progress" } : t))
    );

    try {
      const res = await fetch(`/api/company/tasks/${taskId}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(note ? { revisionNote: note } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        setExecError(data.error || "فشل تنفيذ المهمة");
        await loadTasks();
        return null;
      }
      const updated = data.task as CompanyTask;
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      if (viewingTask?.id === taskId) {
        setViewingTask(updated);
      }
      return updated;
    } catch {
      setExecError("تعذر الاتصال بالخادم أثناء تنفيذ المهمة");
      await loadTasks();
      return null;
    } finally {
      setExecutingIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const runAllAssigned = async () => {
    const assigned = filteredTasks.filter((t) => t.status === "assigned");
    if (assigned.length === 0 || runningAll) return;
    setRunningAll(true);
    setExecError(null);
    try {
      await Promise.all(assigned.map((t) => executeTask(t.id)));
    } finally {
      setRunningAll(false);
    }
  };

  const openBriefInspector = (task: CompanyTask) => {
    setInspectingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || "");
    setEditAssignee(task.assigneeId);
    setEditPriority(task.priority);
  };

  const saveBriefChanges = async (runAfterSave: boolean) => {
    if (!inspectingTask || !editTitle.trim() || savingBrief) return;
    setSavingBrief(true);
    try {
      const updates = {
        title: editTitle.trim(),
        description: editDesc.trim(),
        assigneeId: editAssignee,
        priority: editPriority,
      };
      const res = await fetch(`/api/company/tasks/${inspectingTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const taskId = inspectingTask.id;
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
        );
        setInspectingTask(null);
        if (runAfterSave) {
          await executeTask(taskId);
        }
      }
    } finally {
      setSavingBrief(false);
    }
  };

  const deleteTask = async (id: string) => {
    if (!confirm("هل تريد حذف هذه المهمة؟")) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (viewingTask?.id === id) setViewingTask(null);
    await fetch(`/api/company/tasks/${id}`, { method: "DELETE" });
  };

  const copyForAntigravity = (task: CompanyTask) => {
    const emp = getEmployeeById(task.assigneeId);
    const brief = `مهمة من Anas Company OS:
- العنوان: ${task.title}
- المسؤول المقترح: ${emp?.name ?? task.assigneeId} (${emp?.role ?? ""})
- الأولوية: ${PRIORITY_BADGE[task.priority].label}
- التفاصيل: ${task.description || "لا توجد تفاصيل إضافية"}

نفّذ هذه المهمة عملياً وبدقة.`;
    navigator.clipboard.writeText(brief);
    setCopiedId(task.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadDeliverable = (task: CompanyTask) => {
    if (!task.deliverable) return;
    const blob = new Blob([`# ${task.title}\n\n${task.deliverable}`], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${task.title.replace(/[^\w\u0600-\u06FF-]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredTasks =
    filterEmp === "all"
      ? tasks
      : tasks.filter((t) => t.assigneeId === filterEmp);

  const assignedCount = filteredTasks.filter((t) => t.status === "assigned").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">لوحة المهام (Kanban)</h1>
          <p className="mt-1 text-sm text-slate-600">
            اضغط «نفّذ الآن» ليقوم الموظف بإنجاز المهمة فعلياً ورفعها للمراجعة، أو انسخها لـ Antigravity للمهام البرمجية الثقيلة.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterEmp}
            onChange={(e) => setFilterEmp(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">كل الموظفين ({tasks.length})</option>
            {COMPANY_EMPLOYEES.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} — {emp.role}
              </option>
            ))}
          </select>

          {assignedCount > 0 && (
            <button
              type="button"
              onClick={runAllAssigned}
              disabled={runningAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {runningAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              تشغيل المهام المسندة ({assignedCount})
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A5C]"
          >
            <Plus className="h-4 w-4" />
            مهمة جديدة
          </button>
        </div>
      </div>

      {execError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between">
          <span>{execError}</span>
          <button
            type="button"
            onClick={() => setExecError(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={createTask}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان المهمة..."
              className="md:col-span-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value as EmployeeId)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {COMPANY_EMPLOYEES.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  إسناد إلى: {emp.name} ({emp.role})
                </option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="normal">الأولوية: عادية</option>
              <option value="high">الأولوية: عالية</option>
              <option value="urgent">الأولوية: عاجلة</option>
            </select>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="تفاصيل المهمة والنتيجة المتوقعة..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0F2942] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#163A5C]"
            >
              {saving ? "جاري الحفظ..." : "حفظ المهمة"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          جاري تحميل المهام...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="rounded-xl border border-slate-200 bg-slate-100/60 p-3 space-y-2.5 min-h-[300px]"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    <h2 className="text-xs font-bold text-slate-800">
                      {col.label}
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <p className="py-8 text-center text-[11px] text-slate-400">
                    لا توجد مهام
                  </p>
                ) : (
                  colTasks.map((task) => {
                    const emp = getEmployeeById(task.assigneeId);
                    const prio = PRIORITY_BADGE[task.priority];
                    const isRunning = executingIds.has(task.id);
                    return (
                      <div
                        key={task.id}
                        className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${prio.cls}`}
                          >
                            {prio.label}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => copyForAntigravity(task)}
                              title="نسخ أمر التنفيذ لـ Antigravity"
                              className="p-1 rounded text-slate-400 hover:bg-slate-100 hover:text-[#0F2942]"
                            >
                              {copiedId === task.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTask(task.id)}
                              title="حذف"
                              className="p-1 rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs font-bold text-slate-900 leading-snug">
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-3">
                            {task.description}
                          </p>
                        )}

                        {/* Action buttons: Inspect Brief, Execute, or View Deliverable */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => openBriefInspector(task)}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5 text-slate-500" />
                            معاينة وتعديل الأمر قبل التنفيذ
                          </button>

                          {(task.status === "assigned" ||
                            task.status === "needs_revision") && (
                            <button
                              type="button"
                              disabled={isRunning}
                              onClick={() => executeTask(task.id)}
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              {isRunning ? (
                                <>
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  {emp?.name} ينفّذ الآن...
                                </>
                              ) : (
                                <>
                                  <Play className="h-3 w-3" />
                                  نفّذ المهمة الآن ({emp?.name})
                                </>
                              )}
                            </button>
                          )}

                          {isRunning && task.status === "in_progress" && (
                            <div className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-50 border border-sky-200 px-2.5 py-1.5 text-[11px] font-medium text-sky-800">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              {emp?.name} يعمل على المهمة...
                            </div>
                          )}

                          {task.deliverable && (
                            <button
                              type="button"
                              onClick={() => {
                                setViewingTask(task);
                                setRevisionNote("");
                              }}
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0F2942]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F2942] hover:bg-[#0F2942]/15"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              عرض المخرج النهائي
                            </button>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-600 truncate">
                            {emp?.name ?? task.assigneeId}
                          </span>
                          <select
                            value={task.status}
                            onChange={(e) =>
                              updateStatus(task.id, e.target.value as TaskStatus)
                            }
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-700"
                          >
                            {STATUS_COLUMNS.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pre-Execution Task Brief Inspector & Editor Modal */}
      {inspectingTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  معاينة وتعديل أمر المهمة قبل التنفيذ
                </h3>
                <p className="text-xs text-slate-500">
                  راجع التعليمات التي سيتلقاها الموظف وعدّلها كما تريد قبل بدء التنفيذ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingTask(null)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  عنوان المهمة
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الموظف المسؤول
                  </label>
                  <select
                    value={editAssignee}
                    onChange={(e) =>
                      setEditAssignee(e.target.value as EmployeeId)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {COMPANY_EMPLOYEES.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} — {emp.role}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الأولوية
                  </label>
                  <select
                    value={editPriority}
                    onChange={(e) =>
                      setEditPriority(e.target.value as TaskPriority)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="normal">عادية</option>
                    <option value="high">عالية</option>
                    <option value="urgent">عاجلة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  أمر وتفاصيل المهمة (ما سيقرأه الموظف عند التنفيذ)
                </label>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={6}
                  placeholder="أضف هنا أي تفاصيل أو شروط أو حساب مستهدف أو أسلوب محدد تريد من الموظف الالتزام به..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm leading-relaxed"
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectingTask(null)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={savingBrief || !editTitle.trim()}
                onClick={() => saveBriefChanges(false)}
                className="rounded-lg border border-[#0F2942]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2942] hover:bg-slate-100 disabled:opacity-50"
              >
                {savingBrief ? "جاري الحفظ..." : "حفظ التعديلات فقط"}
              </button>
              <button
                type="button"
                disabled={savingBrief || !editTitle.trim()}
                onClick={() => saveBriefChanges(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                حفظ وتنفيذ المهمة الآن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deliverable Viewer Modal */}
      {viewingTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {viewingTask.title}
                </h3>
                <p className="text-xs text-slate-500">
                  تم التنفيذ بواسطة:{" "}
                  <strong>
                    {getEmployeeById(viewingTask.assigneeId)?.name ??
                      viewingTask.assigneeId}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!viewingTask.deliverable) return;
                    navigator.clipboard.writeText(viewingTask.deliverable);
                    setCopiedDeliverable(true);
                    setTimeout(() => setCopiedDeliverable(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedDeliverable ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  نسخ
                </button>
                <button
                  type="button"
                  onClick={() => downloadDeliverable(viewingTask)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  تحميل .md
                </button>
                <button
                  type="button"
                  onClick={() => setViewingTask(null)}
                  className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed bg-white">
              {viewingTask.deliverable}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="ملاحظة تعديل (اختياري) لإعادة التنفيذ من نفس الموظف..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={executingIds.has(viewingTask.id) || !revisionNote.trim()}
                  onClick={async () => {
                    const note = revisionNote.trim();
                    if (!note) return;
                    setRevisionNote("");
                    await executeTask(viewingTask.id, note);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  {executingIds.has(viewingTask.id) ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  اطلب تعديلاً ونفّذ
                </button>
                {viewingTask.status !== "completed" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await updateStatus(viewingTask.id, "completed");
                      setViewingTask(null);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    اعتماد وإكمال
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
