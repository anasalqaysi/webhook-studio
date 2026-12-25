"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  ExternalLink,
  Eye,
  Heart,
  Link2,
  MessageCircle,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import { SetupNotice } from "@/components/SetupNotice";
import type { TikTokInsightsResponse } from "@/app/api/tiktok/insights/route";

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

function formatDuration(seconds: number | null): string {
  if (typeof seconds !== "number" || seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function TikTokInsightsPage() {
  const [data, setData] = useState<TikTokInsightsResponse | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unconfigured, setUnconfigured] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  // Read OAuth result query params once on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const err = params.get("error");

    if (connected) {
      setNotice("تم ربط حساب تيك توك بنجاح وجاري جلب أحدث الإحصائيات.");
      setSelectedAccountId(connected);
      window.history.replaceState({}, "", "/tiktok-insights");
    } else if (err) {
      setOauthError(
        err === "not_configured"
          ? "متغيرات TIKTOK_CLIENT_KEY و TIKTOK_CLIENT_SECRET غير مضافة بعد في البيئة."
          : err
      );
      window.history.replaceState({}, "", "/tiktok-insights");
    }
  }, []);

  const fetchInsights = useCallback(async (accountId?: string | null) => {
    setLoading(true);
    setError(null);
    setUnconfigured(false);

    try {
      const query = accountId
        ? `?account_id=${encodeURIComponent(accountId)}`
        : "";
      const res = await fetch(`/api/tiktok/insights${query}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (res.status === 503 && json.configured === false) {
        setUnconfigured(true);
        setError(json.error);
        setData(null);
        return;
      }

      if (!res.ok) {
        throw new Error(json.error || "تعذر جلب إحصائيات تيك توك.");
      }

      setData(json.data);
      if (json.data?.selected_account?.open_id) {
        setSelectedAccountId(json.data.selected_account.open_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInsights(selectedAccountId);
  }, [fetchInsights, selectedAccountId]);

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleDisconnectAccount(openId: string, label: string) {
    if (!confirm(`هل تريد فصل حساب تيك توك "${label}" من اللوحة؟`)) return;
    setDisconnecting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/tiktok/accounts/${encodeURIComponent(openId)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر فصل الحساب.");
      }
      setNotice("تم فصل حساب تيك توك بنجاح.");
      setSelectedAccountId(null);
      await fetchInsights(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل فصل الحساب.");
    } finally {
      setDisconnecting(false);
    }
  }

  const activeAccount = data?.selected_account ?? null;
  const activeProfile = data?.profile ?? null;
  const activeHandle = activeProfile?.username || activeAccount?.username;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold text-slate-900">
              إحصائيات تيك توك المباشرة
            </h1>
            {activeHandle && (
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">
                @{activeHandle}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            قراءة تلقائية لأداء الحساب وآخر الفيديوهات عبر TikTok Display API v2.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {data?.tiktok_configured && (
            <a
              href="/api/tiktok/auth"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#0F2942] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#163A5C] transition-colors duration-150"
            >
              <Plus className="h-4 w-4" />
              <span>ربط حساب تيك توك</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => fetchInsights(selectedAccountId)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors duration-150"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث مباشر</span>
          </button>
        </div>
      </div>

      {unconfigured && error && <SetupNotice message={error} />}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            إخفاء
          </button>
        </div>
      )}

      {(oauthError || (!unconfigured && error)) && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {oauthError || error}
        </div>
      )}

      {/* Setup Card when TIKTOK_CLIENT_KEY / SECRET are not set yet */}
      {!loading && data && !data.tiktok_configured && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F2942]/10 text-[#0F2942] shrink-0">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                خطوة واحدة لتفعيل الربط الرسمي مع تيك توك
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                بمجرد إضافة مفتاح تطبيق TikTok Developers في Vercel، سيتاح لك ربط
                حساباتك (برمجة وAI وتصميم مواقع) بضغطة زر وتحديث التوكن تلقائياً كل 24 ساعة.
              </p>
            </div>
          </div>

          <ol className="space-y-3 text-sm text-slate-700 list-decimal list-inside">
            <li>
              أنشئ تطبيقاً جديداً في{" "}
              <a
                href="https://developers.tiktok.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0F2942] underline"
              >
                developers.tiktok.com
              </a>{" "}
              وفعّل منتجي <strong>Login Kit</strong> و<strong>Display API</strong>.
            </li>
            <li>
              أضف رابط العودة (Redirect URI) التالي في إعدادات Login Kit:
              <div className="mt-2 flex items-center gap-2">
                <code
                  dir="ltr"
                  className="flex-1 truncate rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
                >
                  {data.callback_url}
                </code>
                <button
                  type="button"
                  onClick={() => copyText("callback", data.callback_url)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedKey === "callback" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ</span>
                    </>
                  )}
                </button>
              </div>
            </li>
            <li>
              فعّل الصلاحيات (Scopes) التالية في التطبيق:
              <div className="mt-2">
                <code
                  dir="ltr"
                  className="inline-block rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-800"
                >
                  user.info.basic, user.info.profile, user.info.stats, video.list
                </code>
              </div>
            </li>
            <li>
              أضف المتغيرين التاليين في <strong>Vercel Environment Variables</strong>{" "}
              (ثم أعد النشر Redeploy):
              <div className="mt-2 flex flex-wrap gap-2">
                <code
                  dir="ltr"
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-800"
                >
                  TIKTOK_CLIENT_KEY
                </code>
                <code
                  dir="ltr"
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-800"
                >
                  TIKTOK_CLIENT_SECRET
                </code>
              </div>
            </li>
          </ol>
        </section>
      )}

      {/* Ready to connect state */}
      {!loading && data && data.tiktok_configured && data.accounts.length === 0 && (
        <section className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F2942]/10 text-[#0F2942] mx-auto">
            <Clapperboard className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              لا يوجد حساب تيك توك مربوط بعد
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              اربط حسابك الأول الآن وستظهر لك أرقام المتابعين والمشاهدات والتفاعل وآخر
              20 فيديو مباشرة في هذه الصفحة.
            </p>
          </div>
          <a
            href="/api/tiktok/auth"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#0F2942] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#163A5C] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>ربط حساب تيك توك الآن</span>
          </a>
        </section>
      )}

      {/* Connected accounts switcher */}
      {data && data.accounts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 me-1">
              الحسابات المربوطة:
            </span>
            {data.accounts.map((acc) => {
              const active = acc.open_id === activeAccount?.open_id;
              return (
                <button
                  key={acc.open_id}
                  type="button"
                  onClick={() => setSelectedAccountId(acc.open_id)}
                  className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#0F2942] bg-[#0F2942] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{acc.username ? `@${acc.username}` : acc.display_name}</span>
                </button>
              );
            })}
          </div>

          {activeAccount && (
            <button
              type="button"
              disabled={disconnecting}
              onClick={() =>
                handleDisconnectAccount(
                  activeAccount.open_id,
                  activeHandle ? `@${activeHandle}` : activeAccount.display_name
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>فصل الحساب</span>
            </button>
          )}
        </div>
      )}

      {/* Scope warning */}
      {data?.scope_warning && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-amber-900">
              {data.scope_warning}
            </p>
          </div>
        </div>
      )}

      {/* KPI Metrics & Videos Table when an account is active */}
      {(loading || activeAccount) && (
        <>
          <section aria-label="ملخص حساب تيك توك">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                icon={Users}
                label="المتابعون"
                value={
                  loading ? "—" : formatNumber(activeProfile?.follower_count)
                }
                helper={
                  activeProfile
                    ? `فيديوهات: ${formatNumber(
                        activeProfile.video_count
                      )} · إجمالي اللايكات: ${formatNumber(
                        activeProfile.likes_count
                      )}`
                    : "حالة حساب تيك توك"
                }
              />
              <StatCard
                icon={Eye}
                label="إجمالي المشاهدات"
                value={loading ? "—" : formatNumber(data?.totals?.views)}
                helper={
                  data?.totals
                    ? `متوسط المشاهدات/فيديو: ${formatNumber(
                        data.totals.avg_views
                      )}`
                    : "مجموع آخر 20 فيديو"
                }
              />
              <StatCard
                icon={Heart}
                label="الإعجابات والتعليقات"
                value={
                  loading
                    ? "—"
                    : formatNumber(
                        (data?.totals?.likes ?? 0) +
                          (data?.totals?.comments ?? 0)
                      )
                }
                helper={
                  data?.totals
                    ? `إعجاب: ${formatNumber(
                        data.totals.likes
                      )} · تعليق: ${formatNumber(data.totals.comments)}`
                    : "مجموع التفاعلات الأساسية"
                }
              />
              <StatCard
                icon={Share2}
                label="المشاركات ونسبة التفاعل"
                value={
                  loading
                    ? "—"
                    : data?.totals?.engagement_rate !== null &&
                      data?.totals?.engagement_rate !== undefined
                    ? `${data.totals.engagement_rate}%`
                    : "—"
                }
                helper={
                  data?.totals
                    ? `مشاركات: ${formatNumber(data.totals.shares)}`
                    : "نسبة التفاعل من المشاهدات"
                }
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  أداء آخر الفيديوهات
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  أحدث {data?.videos.length ?? 0} فيديو منشور على الحساب.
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
                    <th className="py-3 px-4 text-start">الفيديو</th>
                    <th className="py-3 px-3 text-start">المدة</th>
                    <th className="py-3 px-3 text-start">المشاهدات</th>
                    <th className="py-3 px-3 text-start">الإعجابات</th>
                    <th className="py-3 px-3 text-start">التعليقات</th>
                    <th className="py-3 px-3 text-start">المشاركات</th>
                    <th className="py-3 px-3 text-start">التفاعل %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-slate-500"
                      >
                        جاري سحب الإحصائيات من TikTok Display API...
                      </td>
                    </tr>
                  ) : !data || data.videos.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-slate-500"
                      >
                        لا توجد فيديوهات معروضة حالياً.
                      </td>
                    </tr>
                  ) : (
                    data.videos.map((video) => (
                      <tr key={video.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 max-w-sm">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center rounded bg-[#0F2942]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F2942]">
                              VIDEO
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatDate(video.created_at)}
                            </span>
                            {video.share_url && (
                              <a
                                href={video.share_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center text-slate-400 hover:text-[#0F2942]"
                                title="فتح على تيك توك"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-800 line-clamp-2">
                            {video.video_description ||
                              video.title ||
                              "(بدون وصف)"}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-xs text-slate-600 font-mono">
                          {formatDuration(video.duration)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap tabular-nums font-semibold text-slate-900">
                          {formatNumber(video.view_count)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Heart className="h-3.5 w-3.5 text-slate-400" />
                            {formatNumber(video.like_count)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle className="h-3.5 w-3.5 text-slate-400" />
                            {formatNumber(video.comment_count)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Share2 className="h-3.5 w-3.5 text-slate-400" />
                            {formatNumber(video.share_count)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-xs font-medium text-slate-700">
                          {typeof video.engagement_rate === "number"
                            ? `${video.engagement_rate}%`
                            : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">
              ملاحظة: مقاييس متوسط وقت المشاهدة ونسبة الإكمال ومنحنى الخروج غير متاحة عبر
              TikTok Display API الرسمي، وتظهر داخل TikTok Studio فقط.
            </div>
          </section>
        </>
      )}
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
