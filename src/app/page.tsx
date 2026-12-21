"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, Send } from "lucide-react";
import { ManualReplyModal } from "@/components/ManualReplyModal";
import { SetupNotice } from "@/components/SetupNotice";
import { LogStatusBadge, PlatformBadge } from "@/components/StatusBadge";
import type {
  AutomationRecord,
  OverviewStats,
  WebhookLogRecord,
} from "@/types/domain";

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("ar-SA", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default function OverviewPage() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unconfigured, setUnconfigured] = useState(false);

  const [automations, setAutomations] = useState<AutomationRecord[]>([]);
  const [automationsLoading, setAutomationsLoading] = useState(false);
  const [replyTarget, setReplyTarget] = useState<WebhookLogRecord | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnconfigured(false);

    try {
      const res = await fetch("/api/overview", { cache: "no-store" });
      const json = await res.json();

      if (res.status === 503 && json.configured === false) {
        setUnconfigured(true);
        setError(json.error);
        setStats(null);
        return;
      }

      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل بيانات النظرة العامة.");
      }

      setStats(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAutomations = useCallback(async () => {
    setAutomationsLoading(true);
    try {
      const res = await fetch("/api/automations", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setAutomations(json.data ?? []);
    } catch {
      // Non-blocking
    } finally {
      setAutomationsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    fetchAutomations();
  }, [fetchAutomations]);

  function handleReplied(updatedLog: WebhookLogRecord) {
    setStats((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        recent_logs: prev.recent_logs.map((item) =>
          item.id === updatedLog.id ? updatedLog : item
        ),
      };
    });
    if (updatedLog.status === "sent") {
      setSuccessNotice(
        `تم إرسال الرد بنجاح إلى ${
          updatedLog.sender_username
            ? `@${updatedLog.sender_username}`
            : "المستخدم"
        }.`
      );
      fetchOverview();
    }
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">نظرة عامة</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ملخص أداء الردود التلقائية وحالة الويب هوك عبر القنوات المربوطة.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchOverview}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors duration-150"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث البيانات</span>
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

      {successNotice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            إخفاء
          </button>
        </div>
      )}

      {/* KPI Metrics Row */}
      <section aria-label="المؤشرات الرئيسية">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="إجمالي الردود المرسلة"
            value={loading ? "—" : String(stats?.total_sent ?? 0)}
            helper={
              stats
                ? `فشل: ${stats.total_failed} · تجاهل: ${stats.total_ignored}`
                : "إجمالي الرسائل الناجحة"
            }
          />
          <MetricCard
            label="نسبة النجاح"
            value={loading ? "—" : `${stats?.success_rate ?? 0}%`}
            helper="من إجمالي محاولات الإرسال"
          />
          <MetricCard
            label="القواعد النشطة"
            value={loading ? "—" : String(stats?.active_automations ?? 0)}
            helper="قواعد أتمتة مفعّلة حالياً"
          />
          <MetricCard
            label="الحسابات المربوطة"
            value={loading ? "—" : String(stats?.connected_accounts ?? 0)}
            helper="حسابات نشطة لاستقبال الويب هوك"
          />
        </div>
      </section>

      {/* Recent Activity Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              آخر أحداث الويب هوك
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              أحدث 8 تعليقات واردة وحالة معالجتها.
            </p>
          </div>
          <Link
            href="/logs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2942] hover:underline"
          >
            <span>عرض جميع السجلات</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">الوقت</th>
                <th className="py-3 px-4 text-start">المنصة</th>
                <th className="py-3 px-4 text-start">المستخدم</th>
                <th className="py-3 px-4 text-start">نص التعليق</th>
                <th className="py-3 px-4 text-start">الحالة</th>
                <th className="py-3 px-4 text-start">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    جاري تحميل البيانات...
                  </td>
                </tr>
              ) : !stats || stats.recent_logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    لا توجد أحداث ويب هوك مسجلة بعد. اربط حسابك من صفحة الإعدادات ثم أضف أول قاعدة أتمتة.
                  </td>
                </tr>
              ) : (
                stats.recent_logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <PlatformBadge platform={log.platform} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-slate-800">
                      {log.sender_username ? `@${log.sender_username}` : "—"}
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate text-slate-800">
                      {log.comment_text || "—"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <LogStatusBadge status={log.status} />
                        {log.manual_reply && log.status === "sent" && (
                          <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
                            يدوي
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {log.status !== "sent" && log.account_id ? (
                        <button
                          type="button"
                          onClick={() => setReplyTarget(log)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#0F2942]/25 bg-[#0F2942]/5 px-2.5 py-1.5 text-xs font-medium text-[#0F2942] hover:bg-[#0F2942] hover:text-white transition-colors"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>إرسال رد</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {replyTarget && (
        <ManualReplyModal
          log={replyTarget}
          automations={automations}
          automationsLoading={automationsLoading}
          onClose={() => setReplyTarget(null)}
          onReplied={handleReplied}
        />
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{helper}</p>
    </div>
  );
}
