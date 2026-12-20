"use client";

import { ExternalLink, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface ManagedItem {
  kind: "blog" | "go";
  key: string;
  slug: string;
  title: string;
  category: string;
  type?: string;
  date: string;
  url: string;
  visible: boolean;
}

export default function BlogContentPage() {
  const [blogUrl, setBlogUrl] = useState("https://anasalqaysi.me");
  const [articles, setArticles] = useState<ManagedItem[]>([]);
  const [guides, setGuides] = useState<ManagedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/blog/content", { cache: "no-store" });
      const json = (await res.json()) as {
        blogUrl?: string;
        articles?: ManagedItem[];
        guides?: ManagedItem[];
        error?: string;
      };
      if (json.blogUrl) setBlogUrl(json.blogUrl);
      if (!res.ok) {
        setError(json.error || "تعذر جلب قائمة المقالات والشروحات.");
      }
      setArticles(json.articles ?? []);
      setGuides(json.guides ?? []);
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  const toggleVisibility = async (item: ManagedItem) => {
    const nextVisible = !item.visible;
    setSavingKey(item.key);
    setError(null);

    const updateList = (list: ManagedItem[]) =>
      list.map((row) =>
        row.key === item.key ? { ...row, visible: nextVisible } : row
      );

    if (item.kind === "blog") {
      setArticles(updateList);
    } else {
      setGuides(updateList);
    }

    try {
      const res = await fetch("/api/blog/visibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: item.key, visible: nextVisible }),
      });

      if (!res.ok) {
        throw new Error("فشل حفظ الحالة");
      }
    } catch {
      // Revert optimistic update on failure
      const revert = (list: ManagedItem[]) =>
        list.map((row) =>
          row.key === item.key ? { ...row, visible: item.visible } : row
        );
      if (item.kind === "blog") {
        setArticles(revert);
      } else {
        setGuides(revert);
      }
      setError("تعذر حفظ حالة الإظهار/الإخفاء، حاول مرة أخرى.");
    } finally {
      setSavingKey(null);
    }
  };

  const renderSection = (title: string, emptyText: string, items: ManagedItem[]) => (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">
          {title} ({items.length})
        </h2>
      </div>

      {loading ? (
        <p className="p-6 text-center text-sm text-slate-500">
          جاري جلب العناوين من المدونة...
        </p>
      ) : items.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="divide-y divide-slate-200">
          {items.map((item) => {
            const busy = savingKey === item.key;
            return (
              <div
                key={item.key}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        item.visible
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.visible ? "ظاهر" : "مخفي"}
                    </span>
                    <span className="text-xs text-slate-500">{item.category}</span>
                    <span className="text-xs text-slate-300">•</span>
                    <span className="font-mono text-[11px] text-slate-400" dir="ltr">
                      {item.date}
                    </span>
                  </div>

                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {item.title}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={`${blogUrl}${item.url}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    title="فتح الصفحة"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>معاينة</span>
                  </a>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleVisibility(item)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                      item.visible
                        ? "border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                        : "bg-[#0F2942] text-white hover:bg-[#16385a]"
                    }`}
                  >
                    {item.visible ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>إخفاء</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>إظهار</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            محتوى المدونة (إظهار / إخفاء)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            تحكّم سريع بإظهار أو إخفاء المقالات والشروحات المنشورة على{" "}
            <span className="font-mono text-xs text-slate-700" dir="ltr">
              {blogUrl}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadContent()}
          className="inline-flex items-center gap-1.5 self-start rounded-md bg-[#0F2942] px-3 py-2 text-xs font-medium text-white hover:bg-[#16385a] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث القائمة</span>
        </button>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {renderSection(
        "المقالات التقنية (/blog)",
        "لا توجد مقالات مضافة في المدونة بعد.",
        articles
      )}

      {renderSection(
        "الشروحات السريعة (/go)",
        "لا توجد شروحات سريعة مضافة في المدونة بعد.",
        guides
      )}
    </div>
  );
}
