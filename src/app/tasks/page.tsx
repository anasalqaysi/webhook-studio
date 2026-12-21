"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Plus,
  Trash2,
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
    await fetch(`/api/company/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  };

  const deleteTask = async (id: string) => {
    if (!confirm("هل تريد حذف هذه المهمة؟")) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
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

  const filteredTasks =
    filterEmp === "all"
      ? tasks
      : tasks.filter((t) => t.assigneeId === filterEmp);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">لوحة المهام (Kanban)</h1>
          <p className="mt-1 text-sm text-slate-600">
            تنظيم مهام الموظفين وتتبع مراحلها، مع إمكانية نسخ أي مهمة ثقيلة للتنفيذ المباشر في Antigravity.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
                    return (
                      <div
                        key={task.id}
                        className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 shadow-2xs"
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
    </div>
  );
}
