"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpLeft,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import type { BrandChannel, CompanyIdea, IdeaStatus } from "@/types/company";

const BRANDS: BrandChannel[] = [
  "انس-برمجة-AI",
  "انس-تصميم-مواقع",
  "قناة-خطى",
  "كفاف-كفي",
  "المدونة",
  "منتج-رقمي",
];

const STATUS_LABELS: Record<IdeaStatus, { label: string; cls: string }> = {
  new: { label: "جديدة", cls: "bg-slate-100 text-slate-700" },
  validating: { label: "قيد التحقق", cls: "bg-amber-100 text-amber-800" },
  approved: { label: "معتمدة", cls: "bg-sky-100 text-sky-800" },
  in_production: { label: "قيد الإنتاج", cls: "bg-indigo-100 text-indigo-800" },
  launched: { label: "منشورة", cls: "bg-emerald-100 text-emerald-800" },
};

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<CompanyIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterBrand, setFilterBrand] = useState<string>("all");

  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [audience, setAudience] = useState("");
  const [brand, setBrand] = useState<BrandChannel>("انس-برمجة-AI");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const loadIdeas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/company/ideas");
      if (res.ok) {
        const data = await res.json();
        setIdeas(data.ideas || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas]);

  const addIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/company/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, problem, audience, brand, notes }),
      });
      if (res.ok) {
        const data = await res.json();
        setIdeas((prev) => [data.idea, ...prev]);
        setTitle("");
        setProblem("");
        setAudience("");
        setNotes("");
      }
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id: string, status: IdeaStatus) => {
    setIdeas((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
    await fetch(`/api/company/ideas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  };

  const convertToTask = async (idea: CompanyIdea) => {
    setConvertingId(idea.id);
    try {
      const assigneeId = idea.brand === "المدونة" ? "abdulrahman" : "yunus";
      const res = await fetch("/api/company/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `تنفيذ فكرة (${idea.brand}): ${idea.title}`,
          description: [
            idea.problem ? `المشكلة/الزاوية: ${idea.problem}` : "",
            idea.audience ? `الجمهور: ${idea.audience}` : "",
            idea.notes ? `ملاحظات: ${idea.notes}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
          assigneeId,
          priority: "high",
          source: "idea",
          sourceId: idea.id,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        await fetch(`/api/company/ideas/${idea.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "in_production",
            linkedTaskId: data.task.id,
          }),
        });
        setIdeas((prev) =>
          prev.map((i) =>
            i.id === idea.id
              ? { ...i, status: "in_production", linkedTaskId: data.task.id }
              : i
          )
        );
      }
    } finally {
      setConvertingId(null);
    }
  };

  const deleteIdea = async (id: string) => {
    if (!confirm("هل تريد حذف هذه الفكرة؟")) return;
    setIdeas((prev) => prev.filter((i) => i.id !== id));
    await fetch(`/api/company/ideas/${id}`, { method: "DELETE" });
  };

  const visibleIdeas =
    filterBrand === "all"
      ? ideas
      : ideas.filter((i) => i.brand === filterBrand);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            راصد الأفكار (Ideas Lab)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            سجّل أفكار المحتوى والمدونة والمنتجات في مكان واحد — ويقرأها «يونس» و«عبدالرحمن» مباشرة عند المحادثة.
          </p>
        </div>

        <select
          value={filterBrand}
          onChange={(e) => setFilterBrand(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="all">جميع الحسابات ({ideas.length})</option>
          {BRANDS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {/* Add Idea Form */}
      <form
        onSubmit={addIdea}
        className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان الفكرة..."
            required
            className="md:col-span-5 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value as BrandChannel)}
            className="md:col-span-3 rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            {BRANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="الجمهور المستهدف (اختياري)"
            className="md:col-span-4 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            placeholder="المشكلة أو الزاوية الجذابة للفكرة..."
            className="md:col-span-6 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات إضافية (اختياري)"
            className="md:col-span-4 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            حفظ الفكرة
          </button>
        </div>
      </form>

      {/* Ideas Grid */}
      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          جاري تحميل الأفكار...
        </div>
      ) : visibleIdeas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Lightbulb className="h-8 w-8 text-amber-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            لا توجد أفكار مسجلة بعد
          </p>
          <p className="text-xs text-slate-500 mt-1">
            أضف أول فكرة هنا، وبعدها يمكنك تحويلها إلى مهمة بضغطة زر أو مناقشتها مع يونس في المكتب.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleIdeas.map((idea) => {
            const st = STATUS_LABELS[idea.status];
            return (
              <div
                key={idea.id}
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3 shadow-2xs"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {idea.brand}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteIdea(idea.id)}
                      className="text-slate-300 hover:text-rose-600"
                      title="حذف الفكرة"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900">
                    {idea.title}
                  </h3>
                  {idea.problem && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {idea.problem}
                    </p>
                  )}
                  {idea.audience && (
                    <p className="text-[11px] text-slate-500">
                      الجمهور: {idea.audience}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={idea.status}
                      onChange={(e) =>
                        updateStatus(idea.id, e.target.value as IdeaStatus)
                      }
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold border-0 ${st.cls}`}
                    >
                      {Object.entries(STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>

                    {idea.linkedTaskId ? (
                      <Link
                        href="/tasks"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        في لوحة المهام
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => convertToTask(idea)}
                        disabled={convertingId === idea.id}
                        className="inline-flex items-center gap-1 rounded-md border border-[#0F2942]/20 bg-[#0F2942]/5 px-2.5 py-1 text-[11px] font-semibold text-[#0F2942] hover:bg-[#0F2942]/10 disabled:opacity-50"
                      >
                        {convertingId === idea.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ArrowUpLeft className="h-3 w-3" />
                        )}
                        تحويل لمهمة
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
