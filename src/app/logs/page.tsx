"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, Send } from "lucide-react";
import { ManualReplyModal } from "@/components/ManualReplyModal";
import { SetupNotice } from "@/components/SetupNotice";
import { LogStatusBadge, PlatformBadge } from "@/components/StatusBadge";
import type {
  AutomationRecord,
  ChannelPlatform,
  WebhookLogRecord,
  WebhookLogStatus,
} from "@/types/domain";

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("ar-SA", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(iso));
}

const SELF_COMMENT_REASON = "تم تجاهل تعليق صادر من نفس الحساب.";

function isSelfCommentLog(log: WebhookLogRecord): boolean {
  return log.error_message === SELF_COMMENT_REASON;
}

export default function LogsPage() {
  const [logs, setLogs] = useState<WebhookLogRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<WebhookLogStatus | "">("");
  const [platformFilter, setPlatformFilter] = useState<ChannelPlatform | "">("");
  const [hideSelfComments, setHideSelfComments] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [loading, setLoading] = useState(true);
  const [unconfigured, setUnconfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [automations, setAutomations] = useState<AutomationRecord[]>([]);
  const [automationsLoading, setAutomationsLoading] = useState(false);
  const [replyTarget, setReplyTarget] = useState<WebhookLogRecord | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnconfigured(false);

    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter) params.set("status", statusFilter);
      if (platformFilter) params.set("platform", platformFilter);

      const res = await fetch(`/api/logs?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (res.status === 503 && json.configured === false) {
        setUnconfigured(true);
        setError(json.error);
        setLogs([]);
        return;
      }

      if (!res.ok) throw new Error(json.error || "تعذر جلب السجلات.");

      setLogs(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, platformFilter]);

  const fetchAutomations = useCallback(async () => {
    setAutomationsLoading(true);
    try {
      const res = await fetch("/api/automations", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setAutomations(json.data ?? []);
    } catch {
      // Non-blocking: user can still send a custom reply
    } finally {
      setAutomationsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    fetchAutomations();
  }, [fetchAutomations]);

  function handleReplied(updatedLog: WebhookLogRecord) {
    setLogs((prev) =>
      prev.map((item) => (item.id === updatedLog.id ? updatedLog : item))
    );
    if (updatedLog.status === "sent") {
      setSuccessNotice(
        `تم إرسال الرد بنجاح إلى ${
          updatedLog.sender_username
            ? `@${updatedLog.sender_username}`
            : "المستخدم"
        }.`
      );
    }
  }

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(fetchLogs, 10000);
    const visibleLogs = hideSelfComments
    ? logs.filter((log) => !isSelfCommentLog(log))
    : logs;
  const hiddenSelfCount = logs.length - visibleLogs.length;

  return () => window.clearInterval(id);
  }, [autoRefresh, fetchLogs]);

  const visibleLogs = hideSelfComments
    ? logs.filter((log) => !isSelfCommentLog(log))
    : logs;
  const hiddenSelfCount = logs.length - visibleLogs.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            السجلات المباشرة
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            تتبع التعليقات الواردة عبر الويب هوك، حالة الإرسال، وتفاصيل أخطاء الـ API.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F2942]"
            />
            <span>تحديث تلقائي (10 ثوانٍ)</span>
          </label>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
        </div>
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

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <label
            htmlFor="status-filter"
            className="text-xs font-medium text-slate-600"
          >
            الحالة:
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as WebhookLogStatus | "")
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
          >
            <option value="">الكل</option>
            <option value="sent">تم الإرسال</option>
            <option value="failed">فشل</option>
            <option value="ignored">تم التجاهل</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="platform-filter"
            className="text-xs font-medium text-slate-600"
          >
            المنصة:
          </label>
          <select
            id="platform-filter"
            value={platformFilter}
            onChange={(e) =>
              setPlatformFilter(e.target.value as ChannelPlatform | "")
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
          >
            <option value="">الكل</option>
            <option value="instagram">إنستقرام</option>
            <option value="messenger">ماسنجر</option>
            <option value="whatsapp">واتساب</option>
            <option value="telegram">تيليقرام</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={hideSelfComments}
            onChange={(e) => setHideSelfComments(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#0F2942]"
          />
          <span>
            إخفاء ردودي التلقائية
            {hiddenSelfCount > 0 ? ` (${hiddenSelfCount})` : ""}
          </span>
        </label>

        <span className="ms-auto text-xs text-slate-500">
          عدد السجلات المعروضة: {visibleLogs.length}
        </span>
      </div>

      {/* Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">التوقيت</th>
                <th className="py-3 px-4 text-start">المنصة</th>
                <th className="py-3 px-4 text-start">المستخدم</th>
                <th className="py-3 px-4 text-start">نص التعليق</th>
                <th className="py-3 px-4 text-start">الحالة</th>
                <th className="py-3 px-4 text-start">ملاحظات / أخطاء API</th>
                <th className="py-3 px-4 text-start">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    جاري تحميل السجلات...
                  </td>
                </tr>
              ) : visibleLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    لا توجد سجلات مطابقة لمعايير التصفية الحالية.
                  </td>
                </tr>
              ) : (
                visibleLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                      <div>{formatDateTime(log.created_at)}</div>
                      <div
                        dir="ltr"
                        className="mt-0.5 font-mono text-[11px] text-slate-400"
                      >
                        {log.event_id}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <PlatformBadge platform={log.platform} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-slate-800">
                      {log.sender_username ? `@${log.sender_username}` : "—"}
                    </td>
                    <td className="py-3 px-4 min-w-[220px] max-w-md text-slate-800">
                      <p
                        title={log.comment_text || undefined}
                        className="line-clamp-2 break-words leading-relaxed"
                      >
                        {log.comment_text || "—"}
                      </p>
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
                    <td className="py-3 px-4 min-w-[180px] max-w-xs text-xs">
                      {log.error_message ? (
                        <p
                          title={log.error_message}
                          className={`line-clamp-2 break-words leading-relaxed ${
                            log.status === "failed"
                              ? "text-rose-700 font-medium"
                              : "text-slate-500"
                          }`}
                        >
                          {log.error_message}
                        </p>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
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
