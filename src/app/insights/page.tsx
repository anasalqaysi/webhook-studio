"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  MessageCircle,
  RefreshCw,
  Share2,
  Users,
} from "lucide-react";
import { SetupNotice } from "@/components/SetupNotice";
import type { InstagramInsightsResponse } from "@/app/api/insights/route";

function formatNumber(val: number | null | undefined): string {
  if (typeof val !== "number") return "—";
  return new Intl.NumberFormat("en-US").format(val);
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("ar-SA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default function InsightsPage() {
  const [data, setData] = useState<InstagramInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unconfigured, setUnconfigured] = useState(false);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnconfigured(false);

    try {
      const res = await fetch("/api/insights", { cache: "no-store" });
      const json = await res.json();

      if (res.status === 503 && json.configured === false) {
        setUnconfigured(true);
        setError(json.error);
        setData(null);
        return;
      }

      if (!res.ok) {
        throw new Error(json.error || "تعذر جلب إحصائيات إنستقرام.");
      }

      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold text-slate-900">
              إحصائيات إنستقرام المباشرة
            </h1>
            {data?.profile.username && (
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">
                @{data.profile.username}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            قراءة فورية لأداء الحساب والريلز مباشرة من Instagram Graph API.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchInsights}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors duration-150"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث مباشر</span>
        </button>
      </div>

      {unconfigured && error && <SetupNotice message={error} />}

      {!unconfigured && error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {/* Permission Hint Banner */}
      {data?.insights_permission_missing && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1.5 min-w-0">
              <p className="font-semibold text-amber-900">
                صلاحية الإحصائيات التفصيلية غير مفعّلة في التوكن الحالي
              </p>
              <p className="text-xs leading-relaxed text-amber-900/90">
                {data.insights_permission_hint}
              </p>
              <p className="text-xs text-amber-800">
                حالياً يتم عرض <strong>المتابعين، عدد المنشورات، الإعجابات، والتعليقات</strong> مباشرة. وبمجرد إضافة الصلاحية وتحديث التوكن من{" "}
                <Link
                  href="/connections"
                  className="font-semibold underline hover:text-amber-950"
                >
                  صفحة الإعدادات والربط
                </Link>{" "}
                ستظهر <strong>المشاهدات، الوصول، الحفظ، المشاركات، ومتوسط وقت المشاهدة</strong> تلقائياً.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* KPI Metrics Row */}
      <section aria-label="ملخص الحساب">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Users}
            label="المتابعون"
            value={loading ? "—" : formatNumber(data?.profile.followers_count)}
            helper={
              data
                ? `إجمالي المنشورات: ${formatNumber(data.profile.media_count)}`
                : "حالة حساب إنستقرام"
            }
          />
          <StatCard
            icon={Eye}
            label="إجمالي المشاهدات"
            value={loading ? "—" : formatNumber(data?.totals.views)}
            helper={
              data?.totals.reach !== null && data?.totals.reach !== undefined
                ? `الوصول: ${formatNumber(data.totals.reach)} مشاهد`
                : "يتطلب صلاحية Insights"
            }
          />
          <StatCard
            icon={Heart}
            label="الإعجابات والتعليقات"
            value={
              loading
                ? "—"
                : formatNumber(
                    (data?.totals.likes ?? 0) + (data?.totals.comments ?? 0)
                  )
            }
            helper={
              data
                ? `إعجاب: ${formatNumber(data.totals.likes)} · تعليق: ${formatNumber(
                    data.totals.comments
                  )}`
                : "مجموع التفاعلات الأساسية"
            }
          />
          <StatCard
            icon={Bookmark}
            label="الحفظ والمشاركات"
            value={
              loading
                ? "—"
                : data?.totals.saved !== null && data?.totals.saved !== undefined
                ? formatNumber(
                    (data.totals.saved ?? 0) + (data.totals.shares ?? 0)
                  )
                : "—"
            }
            helper={
              data?.totals.avg_watch_time_sec
                ? `متوسط المشاهدة: ${data.totals.avg_watch_time_sec} ث`
                : data?.totals.saved !== null && data?.totals.saved !== undefined
                ? `حفظ: ${formatNumber(data.totals.saved)} · مشاركة: ${formatNumber(
                    data.totals.shares
                  )}`
                : "يتطلب صلاحية Insights"
            }
          />
        </div>
      </section>

      {/* Media Performance Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              أداء الريلز والمنشورات
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              أحدث {data?.media.length ?? 0} منشور مرتّبة من الأحدث للأقدم.
            </p>
          </div>
          {data?.fetched_at && (
            <p className="text-xs text-slate-400">
              آخر تحديث: {formatDate(data.fetched_at)}
            </p>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">الريل / المنشور</th>
                <th className="py-3 px-3 text-start">المشاهدات</th>
                <th className="py-3 px-3 text-start">الوصول</th>
                <th className="py-3 px-3 text-start">الإعجابات</th>
                <th className="py-3 px-3 text-start">التعليقات</th>
                <th className="py-3 px-3 text-start">الحفظ</th>
                <th className="py-3 px-3 text-start">المشاركات</th>
                <th className="py-3 px-3 text-start">متوسط المشاهدة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    جاري سحب الإحصائيات من Instagram Graph API...
                  </td>
                </tr>
              ) : !data || data.media.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    لا توجد منشورات أو ريلز على الحساب حتى الآن.
                  </td>
                </tr>
              ) : (
                data.media.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 max-w-sm">
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center rounded bg-[#0F2942]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F2942]">
                              {item.media_product_type === "REELS"
                                ? "REEL"
                                : item.media_type}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatDate(item.timestamp)}
                            </span>
                            {item.permalink && (
                              <a
                                href={item.permalink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center text-slate-400 hover:text-[#0F2942]"
                                title="فتح على إنستقرام"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-800 line-clamp-2">
                            {item.caption || "(بدون وصف)"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums font-semibold text-slate-900">
                      {formatNumber(item.views)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                      {formatNumber(item.reach)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5 text-slate-400" />
                        {formatNumber(item.like_count)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5 text-slate-400" />
                        {formatNumber(item.comments_count)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Bookmark className="h-3.5 w-3.5 text-slate-400" />
                        {formatNumber(item.saved)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Share2 className="h-3.5 w-3.5 text-slate-400" />
                        {formatNumber(item.shares)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                      {typeof item.avg_watch_time_sec === "number" ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {item.avg_watch_time_sec} ث
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  helper,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{helper}</p>
    </div>
  );
}
