"use client";

import {
  Download,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

interface CourseWaitlistEntry {
  id: string;
  name: string;
  contact: string;
  ai_level: string;
  tools: string[];
  other_tool?: string | null;
  blockers: string[];
  other_blocker?: string | null;
  suggested_price: string;
  requested_topic?: string | null;
  referral_code: string;
  early_bird_discount: number;
  status: string;
  created_at: string;
}

function countMap(items: string[]): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

export default function CourseWaitlistPage() {
  const [entries, setEntries] = useState<CourseWaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/webhooks/course-waitlist", {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        data?: CourseWaitlistEntry[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "تعذر تحميل بيانات الاستبيان.");
        setEntries([]);
      } else {
        setEntries(json.data ?? []);
      }
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEntries();
  }, [fetchEntries]);

  const handleDelete = async (id: string) => {
    const res = await fetch(
      `/api/webhooks/course-waitlist?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setEntries((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.contact.toLowerCase().includes(q) ||
        e.referral_code.toLowerCase().includes(q) ||
        e.ai_level.toLowerCase().includes(q) ||
        e.tools.some((t) => t.toLowerCase().includes(q)) ||
        e.blockers.some((b) => b.toLowerCase().includes(q)) ||
        (e.requested_topic || "").toLowerCase().includes(q)
    );
  }, [entries, query]);

  const stats = useMemo(() => {
    const levels = countMap(entries.map((e) => e.ai_level));
    const tools = countMap(entries.flatMap((e) => e.tools));
    const blockers = countMap(entries.flatMap((e) => e.blockers));
    const prices = countMap(entries.map((e) => e.suggested_price));
    return { levels, tools, blockers, prices };
  }, [entries]);

  const exportCsv = () => {
    const headers = [
      "الاسم",
      "التواصل",
      "المستوى",
      "الأدوات",
      "نقطة التعليق",
      "السعر المقترح",
      "المقترح للشرح",
      "كود الإحالة",
      "التاريخ",
    ];
    const rows = entries.map((e) => [
      e.name,
      e.contact,
      e.ai_level,
      [...e.tools, e.other_tool].filter(Boolean).join(" | "),
      [...e.blockers, e.other_blocker].filter(Boolean).join(" | "),
      e.suggested_price,
      e.requested_topic || "",
      e.referral_code,
      e.created_at,
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `course-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            استبيان الدورة وحجوزات المقاعد
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            متابعة المهتمين بدورة إطلاق مواقع الـ AI، تحليل الإجابات، والأكواد المحجوزة.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تصدير CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void fetchEntries()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3 py-2 text-xs font-medium text-white hover:bg-[#16385a] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>إجمالي المسجلين</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {entries.length}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">أكثر أداة استخداماً</p>
          <p className="mt-2 truncate text-base font-bold text-slate-900">
            {stats.tools[0]?.label ?? "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {stats.tools[0] ? `${stats.tools[0].count} مسجل` : ""}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">أكثر نقطة تعليق</p>
          <p className="mt-2 truncate text-base font-bold text-slate-900">
            {stats.blockers[0]?.label ?? "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {stats.blockers[0] ? `${stats.blockers[0].count} مسجل` : ""}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">السعر الأكثر اختياراً</p>
          <p className="mt-2 truncate text-base font-bold text-slate-900">
            {stats.prices[0]?.label ?? "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {stats.prices[0] ? `${stats.prices[0].count} مسجل` : ""}
          </p>
        </div>
      </div>

      {/* Analytics Breakdown */}
      {entries.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              أكثر نقاط التعليق
            </h2>
            <div className="space-y-2.5">
              {stats.blockers.slice(0, 6).map((item) => {
                const pct = Math.round((item.count / entries.length) * 100);
                return (
                  <div key={item.label}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-700">{item.label}</span>
                      <span className="font-mono text-slate-500">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#0F2942]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              السعر المقترح ومستوى الـ AI
            </h2>
            <div className="space-y-2.5">
              {stats.prices.map((item) => {
                const pct = Math.round((item.count / entries.length) * 100);
                return (
                  <div key={item.label}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-700">{item.label}</span>
                      <span className="font-mono text-slate-500">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Registrants Table */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            قائمة المسجلين ({filtered.length})
          </h2>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث بالاسم، الجوال، الكود، الأداة..."
              className="w-full rounded-md border border-slate-200 py-2 pe-3 ps-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">
            جاري تحميل البيانات...
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            لا توجد تسجيلات حتى الآن.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">الاسم والتواصل</th>
                  <th className="px-4 py-3 font-semibold">المستوى</th>
                  <th className="px-4 py-3 font-semibold">الأدوات</th>
                  <th className="px-4 py-3 font-semibold">نقطة التعليق</th>
                  <th className="px-4 py-3 font-semibold">السعر</th>
                  <th className="px-4 py-3 font-semibold">الكود المحجوز</th>
                  <th className="px-4 py-3 font-semibold">مقترح للشرح</th>
                  <th className="px-4 py-3 font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-slate-900">{entry.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500" dir="ltr">
                        {entry.contact}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top text-slate-700">
                      {entry.ai_level}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {entry.tools.map((t) => (
                          <span
                            key={t}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700"
                          >
                            {t}
                          </span>
                        ))}
                        {entry.other_tool ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                            {entry.other_tool}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {entry.blockers.map((b) => (
                          <span
                            key={b}
                            className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800"
                          >
                            {b}
                          </span>
                        ))}
                        {entry.other_blocker ? (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">
                            {entry.other_blocker}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top font-medium text-slate-800 whitespace-nowrap">
                      {entry.suggested_price}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        dir="ltr"
                        className="inline-block rounded bg-[#0F2942]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F2942]"
                      >
                        {entry.referral_code}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-4 py-3 align-top text-slate-600">
                      {entry.requested_topic || "—"}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => void handleDelete(entry.id)}
                        aria-label="حذف"
                        title="حذف السجل"
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
