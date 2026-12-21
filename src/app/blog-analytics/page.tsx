"use client";

import {
  Activity,
  ExternalLink,
  Eye,
  Globe,
  Heart,
  Monitor,
  RefreshCw,
  Smartphone,
  TrendingUp,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface AnalyticsResponse {
  days: number;
  summary: {
    totalViews: number;
    totalUniqueVisitors: number;
    todayViews: number;
    todayUniqueVisitors: number;
    totalLikes: number;
  };
  daily: Array<{
    date: string;
    views: number;
    uniqueVisitors: number;
  }>;
  topPages: Array<{
    path: string;
    views: number;
    likes: number;
  }>;
  sources: Array<{
    source: string;
    count: number;
  }>;
  devices: {
    mobile: number;
    desktop: number;
  };
  countries: Array<{
    code: string;
    count: number;
  }>;
}

const SOURCE_LABELS: Record<string, string> = {
  instagram: "إنستقرام",
  tiktok: "تيك توك",
  x: "منصة X",
  google: "بحث قوقل",
  github: "GitHub",
  portfolio: "الموقع الشخصي (anasalqaysi.tech)",
  direct: "دخول مباشر",
  other: "مصادر أخرى",
};

const COUNTRY_LABELS: Record<string, string> = {
  SA: "السعودية",
  AE: "الإمارات",
  KW: "الكويت",
  QA: "قطر",
  BH: "البحرين",
  OM: "عُمان",
  EG: "مصر",
  JO: "الأردن",
  IQ: "العراق",
  MA: "المغرب",
  DZ: "الجزائر",
  TN: "تونس",
  YE: "اليمن",
  SY: "سوريا",
  LB: "لبنان",
  US: "الولايات المتحدة",
  GB: "بريطانيا",
  DE: "ألمانيا",
  TR: "تركيا",
  UN: "غير محدد",
};

interface ClarityResponse {
  configured: boolean;
  cached?: boolean;
  projectId: string;
  updatedAt?: string;
  error?: string;
  metrics: {
    sessions: number;
    distinctUsers: number;
    pagesPerSession: number;
    totalEngagementSec: number;
    activeEngagementSec: number;
    scrollDepthPct: number;
    deadClicks: number;
    rageClicks: number;
    quickbacks: number;
  } | null;
}

export default function BlogAnalyticsPage() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [clarity, setClarity] = useState<ClarityResponse | null>(null);
  const [clarityLoading, setClarityLoading] = useState(true);

  const loadClarity = useCallback(async (forceRefresh = false) => {
    setClarityLoading(true);
    try {
      const res = await fetch(
        `/api/blog/clarity${forceRefresh ? "?refresh=1" : ""}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as ClarityResponse;
      setClarity(json);
    } catch {
      setClarity(null);
    } finally {
      setClarityLoading(false);
    }
  }, []);

  const loadAnalytics = useCallback(async (selectedDays: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/blog/analytics?days=${selectedDays}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as AnalyticsResponse & { error?: string };
      if (!res.ok) {
        setError(json.error || "تعذر تحميل تحليلات المدونة.");
      } else {
        setData(json);
      }
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(days);
  }, [days, loadAnalytics]);

  useEffect(() => {
    void loadClarity(false);
  }, [loadClarity]);

  const maxDailyViews = Math.max(
    1,
    ...(data?.daily.map((d) => d.views) ?? [1])
  );
  const totalDevices =
    (data?.devices.mobile ?? 0) + (data?.devices.desktop ?? 0);
  const mobilePct =
    totalDevices > 0
      ? Math.round(((data?.devices.mobile ?? 0) / totalDevices) * 100)
      : 0;
  const desktopPct = totalDevices > 0 ? 100 - mobilePct : 0;

  return (
    <div className="space-y-6">
      {/* Header + Range Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">تحليلات المدونة</h1>
          <p className="mt-1 text-sm text-slate-500">
            متابعة دقيقة للزوار، مصادر الزيارات، الأجهزة، الدول، والإعجابات على{" "}
            <span className="font-mono text-xs text-slate-700" dir="ltr">
              anasalqaysi.me
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
            {([7, 30, 90] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setDays(option)}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  days === option
                    ? "bg-[#0F2942] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                آخر {option} {option === 7 ? "أيام" : "يوماً"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadAnalytics(days)}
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>إجمالي المشاهدات ({days} يوم)</span>
            <Eye className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {(data?.summary.totalViews ?? 0).toLocaleString("en-US")}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>الزوار الفريدون ({days} يوم)</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {(data?.summary.totalUniqueVisitors ?? 0).toLocaleString("en-US")}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>زيارات اليوم</span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {(data?.summary.todayViews ?? 0).toLocaleString("en-US")}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {data?.summary.todayUniqueVisitors ?? 0} زائر فريد اليوم
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>إجمالي الإعجابات</span>
            <Heart className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {(data?.summary.totalLikes ?? 0).toLocaleString("en-US")}
          </p>
        </div>
      </div>

      {/* Daily Trend Chart */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            حركة المشاهدات اليومية
          </h2>
          <span className="text-xs text-slate-400">
            مرّر الماوس على أي يوم للتفاصيل
          </span>
        </div>

        {loading && !data ? (
          <p className="py-12 text-center text-sm text-slate-500">
            جاري تحميل الرسم البياني...
          </p>
        ) : (
          <div className="flex h-44 items-end gap-1 pt-4">
            {(data?.daily ?? []).map((item) => {
              const heightPct =
                item.views > 0
                  ? Math.max(8, Math.round((item.views / maxDailyViews) * 100))
                  : 2;
              return (
                <div
                  key={item.date}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end"
                >
                  <div
                    className={`w-full rounded-t transition-colors ${
                      item.views > 0
                        ? "bg-[#0F2942] group-hover:bg-[#244C8A]"
                        : "bg-slate-100"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <div className="pointer-events-none absolute -top-11 z-10 hidden whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[10px] text-white shadow group-hover:block">
                    <div className="font-mono">{item.date}</div>
                    <div>
                      {item.views} مشاهدة · {item.uniqueVisitors} زائر
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Sources + Devices & Countries */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Traffic Sources */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            مصادر الزيارات
          </h2>
          {!data || data.sources.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد بيانات زيارات بعد.</p>
          ) : (
            <div className="space-y-3">
              {data.sources.map((item) => {
                const pct =
                  data.summary.totalViews > 0
                    ? Math.round((item.count / data.summary.totalViews) * 100)
                    : 0;
                return (
                  <div key={item.source}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {SOURCE_LABELS[item.source] ?? item.source}
                      </span>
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
          )}
        </section>

        {/* Devices & Countries */}
        <div className="space-y-4">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              الأجهزة
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Smartphone className="h-4 w-4 text-[#0F2942]" />
                  <span>الجوال</span>
                </div>
                <p className="mt-1.5 text-lg font-bold text-slate-900">
                  {mobilePct}%
                </p>
                <p className="text-[11px] text-slate-400">
                  {data?.devices.mobile ?? 0} زيارة
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Monitor className="h-4 w-4 text-[#0F2942]" />
                  <span>الكمبيوتر</span>
                </div>
                <p className="mt-1.5 text-lg font-bold text-slate-900">
                  {desktopPct}%
                </p>
                <p className="text-[11px] text-slate-400">
                  {data?.devices.desktop ?? 0} زيارة
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center gap-2">
              <Globe className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">
                أكثر الدول زيارة
              </h2>
            </div>
            {!data || data.countries.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد بيانات بعد.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {data.countries.map((c) => (
                  <span
                    key={c.code}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                  >
                    <span>{COUNTRY_LABELS[c.code] ?? c.code}</span>
                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                      {c.count}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Top Pages Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            أكثر الصفحات زيارة وتفاعلاً
          </h2>
        </div>

        {!data || data.topPages.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            لا توجد زيارات مسجلة خلال هذه الفترة بعد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">الصفحة</th>
                  <th className="px-5 py-3 font-semibold">المشاهدات</th>
                  <th className="px-5 py-3 font-semibold">الإعجابات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.topPages.map((row) => (
                  <tr key={row.path} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <a
                        href={`https://anasalqaysi.me${row.path}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="font-mono text-xs font-medium text-[#0F2942] hover:underline"
                      >
                        {row.path}
                      </a>
                    </td>
                    <td className="px-5 py-3 font-mono font-semibold text-slate-800">
                      {row.views}
                    </td>
                    <td className="px-5 py-3">
                      {row.likes > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono text-rose-600">
                          <Heart className="h-3 w-3 fill-rose-500" />
                          {row.likes}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Separate Microsoft Clarity UX Insights Section (Last 3 Days, Cached) */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                رؤى تجربة المستخدم — Microsoft Clarity (آخر 3 أيام)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              قسم مستقل عن إحصائياتنا الأساسية لقياس التفاعل وعمق القراءة (تُحفظ مؤقتاً كل 3 ساعات لحماية الحد اليومي).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadClarity(true)}
              disabled={clarityLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${clarityLoading ? "animate-spin" : ""}`}
              />
              <span>تحديث Clarity</span>
            </button>
            <a
              href={`https://clarity.microsoft.com/projects/view/${clarity?.projectId || "zw4cdbvcf5"}/dashboard`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            >
              <span>خرائط الحرارة والتسجيلات</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="p-5">
          {clarityLoading && !clarity ? (
            <p className="py-4 text-center text-xs text-slate-500">
              جاري جلب مؤشرات Microsoft Clarity...
            </p>
          ) : clarity?.error ? (
            <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              {clarity.error}
            </p>
          ) : clarity?.metrics ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[11px] text-slate-500">الجلسات (3 أيام)</p>
                  <p className="mt-1 text-lg font-bold text-slate-900 font-mono">
                    {clarity.metrics.sessions}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[11px] text-slate-500">التفاعل النشط</p>
                  <p className="mt-1 text-lg font-bold text-slate-900 font-mono">
                    {clarity.metrics.activeEngagementSec} ث
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[11px] text-slate-500">عمق التمرير</p>
                  <p className="mt-1 text-lg font-bold text-sky-700 font-mono">
                    {clarity.metrics.scrollDepthPct}%
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[11px] text-slate-500">نقرات ميتة (Dead)</p>
                  <p className="mt-1 text-lg font-bold text-slate-900 font-mono">
                    {clarity.metrics.deadClicks}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[11px] text-slate-500">نقرات متكررة (Rage)</p>
                  <p className="mt-1 text-lg font-bold text-slate-900 font-mono">
                    {clarity.metrics.rageClicks}
                  </p>
                </div>
              </div>
              {clarity.updatedAt ? (
                <p className="text-[11px] text-slate-400">
                  آخر مزامنة:{" "}
                  <span dir="ltr" className="font-mono">
                    {new Date(clarity.updatedAt).toLocaleString("ar-SA")}
                  </span>
                  {clarity.cached ? " (من الذاكرة المؤقتة)" : " (تحديث مباشر)"}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              لم تتوفر بيانات من Microsoft Clarity بعد.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
