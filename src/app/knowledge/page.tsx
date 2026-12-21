"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  FileUp,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { COMPANY_EMPLOYEES, getEmployeeById } from "@/lib/company/employees";
import type { KnowledgeDoc, KnowledgeScope } from "@/types/company";

export default function KnowledgePage() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("هوية وأسلوب");
  const [scope, setScope] = useState<KnowledgeScope>("shared");
  const [content, setContent] = useState("");

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/company/knowledge");
      const data = await res.json();
      if (res.ok) setDocs(data.docs || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setTitle((prev) => prev || file.name.replace(/\.[^.]+$/, ""));
    setContent(text.slice(0, 15000));
  };

  const addDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/company/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, scope, content }),
      });
      if (res.ok) {
        setTitle("");
        setContent("");
        setShowForm(false);
        await loadDocs();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteDoc = async (doc: KnowledgeDoc) => {
    if (
      !confirm(
        `سيتم حذف «${doc.title}» نهائياً وإزالته فوراً من قاعدة المعرفة النشطة للموظفين بحيث لا يعتمدون عليه مستقبلاً. متأكد؟`
      )
    ) {
      return;
    }
    setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    await fetch(`/api/company/knowledge/${doc.id}`, { method: "DELETE" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">خزانة المعرفة والملفات</h1>
          <p className="mt-1 text-sm text-slate-600">
            ارفع هويات حساباتك أو تعليماتك هنا ليعتمد عليها الموظفون مباشرة — وعند حذف أي مستند يُزال فوراً من ذاكرة الموظف النشطة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A5C]"
        >
          <Plus className="h-4 w-4" />
          إضافة مستند معرفة
        </button>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center gap-2.5 text-xs text-emerald-900">
        <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
        <span>
          <strong>قاعدة تحكم صارمة:</strong> يقرأ الموظفون المستندات النشطة فقط من قاعدة البيانات لحظياً — حذف أي مستند يمنع استخدامه في أي رد مستقبلي فوراً.
        </span>
      </div>

      {showForm && (
        <form
          onSubmit={addDoc}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان المستند (مثلاً: هوية حساب أنس برمجة وAI)"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as KnowledgeScope)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="shared">مكتبة عامة (يقرأه كل الموظفين)</option>
              {COMPANY_EMPLOYEES.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  خاص بـ: {emp.name} ({emp.role})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="التصنيف (هوية / تسعير / إجراءات)"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer">
              <FileUp className="h-3.5 w-3.5" />
              استيراد ملف نصي (.md / .txt / .json)
              <input
                type="file"
                accept=".md,.txt,.json,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-slate-400">
              أو اكتب المحتوى مباشرة بالأسفل
            </span>
          </div>

          <textarea
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={6}
            placeholder="محتوى المستند الذي تريد من الموظف الالتزام به..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0F2942] px-4 py-1.5 text-xs font-semibold text-white"
            >
              {saving ? "جاري الحفظ..." : "حفظ في خزانة المعرفة"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          جاري تحميل الخزانة...
        </div>
      ) : docs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="h-8 w-8 text-[#0F2942] mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            خزانة المعرفة فارغة حالياً
          </p>
          <p className="mt-1 text-xs text-slate-500">
            ارفع ملفات الـ SKILL.md أو هوية حساباتك أو قائمة أسعارك لتصبح مرجعاً فورياً لفريقك الافتراضي.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docs.map((doc) => {
            const emp = doc.scope === "shared" ? null : getEmployeeById(doc.scope);
            return (
              <div
                key={doc.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#0F2942]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0F2942]">
                        {emp ? `خاص بـ ${emp.name}` : "مكتبة عامة"}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                        {doc.category}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                      {doc.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteDoc(doc)}
                    className="p-1.5 rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="حذف نهائي وإزالة من ذاكرة الموظف"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 whitespace-pre-wrap line-clamp-5 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                  {doc.content}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
