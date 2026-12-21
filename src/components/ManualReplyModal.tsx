"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ExternalLink,
  Film,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { ActiveBadge, PlatformBadge } from "@/components/StatusBadge";
import type {
  AutomationRecord,
  LogMediaContext,
  WebhookLogRecord,
} from "@/types/domain";

function getMediaKindLabel(media: LogMediaContext): string {
  if (media.media_product_type === "REELS") return "ريل";
  if (media.media_type === "VIDEO") return "فيديو";
  if (media.media_type === "CAROUSEL_ALBUM") return "كاروسيل";
  return "منشور";
}

function formatMediaDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("ar-SA", { dateStyle: "medium" }).format(
      new Date(iso)
    );
  } catch {
    return "";
  }
}

interface ManualReplyModalProps {
  log: WebhookLogRecord;
  automations: AutomationRecord[];
  automationsLoading: boolean;
  onClose: () => void;
  onReplied: (updatedLog: WebhookLogRecord) => void;
}

export function ManualReplyModal({
  log,
  automations,
  automationsLoading,
  onClose,
  onReplied,
}: ManualReplyModalProps) {
  const [media, setMedia] = useState<LogMediaContext | null>(null);
  const [mediaLoading, setMediaLoading] = useState(
    log.platform === "instagram" && Boolean(log.account_id)
  );
  const [mediaError, setMediaError] = useState<string | null>(null);
  const userManuallyPickedRule = useRef(false);

  const effectivePostId = media?.id ?? log.post_id ?? null;

  const compatibleRules = useMemo(() => {
    const byAccount = automations.filter(
      (rule) => rule.account_id === log.account_id && rule.platform === log.platform
    );
    const list =
      byAccount.length > 0
        ? byAccount
        : automations.filter((rule) => rule.platform === log.platform);

    if (!effectivePostId) return list;

    return [...list].sort((a, b) => {
      const aMatches = a.post_id === effectivePostId ? 1 : 0;
      const bMatches = b.post_id === effectivePostId ? 1 : 0;
      if (aMatches !== bMatches) return bMatches - aMatches;
      return Number(b.is_active) - Number(a.is_active);
    });
  }, [automations, log.account_id, log.platform, effectivePostId]);

  const [mode, setMode] = useState<"automation" | "custom">("automation");
  const [selectedRuleId, setSelectedRuleId] = useState<string>("");
  const [includePublicReply, setIncludePublicReply] = useState(true);

  const [customDm, setCustomDm] = useState("");
  const [customButtonText, setCustomButtonText] = useState("");
  const [customButtonUrl, setCustomButtonUrl] = useState("");
  const [customPublicReply, setCustomPublicReply] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (log.platform !== "instagram" || !log.account_id) {
      setMedia(null);
      setMediaLoading(false);
      setMediaError(null);
      return;
    }

    const controller = new AbortController();
    setMediaLoading(true);
    setMediaError(null);

    fetch(`/api/logs/${encodeURIComponent(log.id)}/media`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((json: { data?: LogMediaContext | null; error?: string }) => {
        if (controller.signal.aborted) return;
        setMedia(json.data ?? null);
        if (!json.data && json.error) {
          setMediaError(json.error);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setMedia(null);
        setMediaError(
          err instanceof Error ? err.message : "تعذر جلب بيانات الفيديو."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setMediaLoading(false);
        }
      });

    return () => controller.abort();
  }, [log.id, log.platform, log.account_id]);

  useEffect(() => {
    if (compatibleRules.length === 0) return;

    const matchingRule = effectivePostId
      ? compatibleRules.find(
          (r) => r.post_id === effectivePostId && r.is_active
        ) ?? compatibleRules.find((r) => r.post_id === effectivePostId)
      : null;

    if (matchingRule && !userManuallyPickedRule.current) {
      setSelectedRuleId(matchingRule.id);
      return;
    }

    if (!selectedRuleId) {
      const preferred =
        compatibleRules.find((r) => r.is_active) ?? compatibleRules[0];
      setSelectedRuleId(preferred.id);
    }
  }, [compatibleRules, effectivePostId, selectedRuleId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const selectedRule = useMemo(
    () => compatibleRules.find((r) => r.id === selectedRuleId) ?? null,
    [compatibleRules, selectedRuleId]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "automation" && !selectedRuleId) {
      setError("يرجى اختيار قاعدة أتمتة أولاً أو التبديل إلى رد مخصص.");
      return;
    }

    if (mode === "custom" && !customDm.trim()) {
      setError("يرجى كتابة نص الرسالة الخاصة (DM).");
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        mode === "automation"
          ? {
              mode: "automation",
              automation_id: selectedRuleId,
              include_public_reply: includePublicReply,
            }
          : {
              mode: "custom",
              dm_message: customDm.trim(),
              dm_button_text: customButtonText.trim() || null,
              dm_button_url: customButtonUrl.trim() || null,
              public_comment_reply: customPublicReply.trim() || null,
            };

      const res = await fetch(`/api/logs/${encodeURIComponent(log.id)}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (json.data) {
        onReplied(json.data as WebhookLogRecord);
      }

      if (!res.ok || !json.ok) {
        setError(json.error || "تعذر إرسال الرد عبر المنصة.");
        return;
      }

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء الإرسال."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-reply-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="manual-reply-title"
              className="text-base font-semibold text-slate-900"
            >
              إرسال رد مباشر للتعليق
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              سيُرسل الرد تلقائياً للخاص (DM) المرتبط بهذا التعليق دون الحاجة لفتح التطبيق.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Comment Context */}
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <PlatformBadge platform={log.platform} />
            <span className="font-mono font-medium text-slate-800">
              {log.sender_username ? `@${log.sender_username}` : "مستخدم غير معروف"}
            </span>
            <span
              dir="ltr"
              className="ms-auto font-mono text-[11px] text-slate-400"
            >
              {log.event_id}
            </span>
          </div>

          <p className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800">
            {log.comment_text || "—"}
          </p>

          {/* Video / Post Context */}
          {log.platform === "instagram" && log.account_id && (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
              {mediaLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                  <span>جاري تحديد الفيديو المرتبط بالتعليق...</span>
                </div>
              ) : media ? (
                <div className="flex items-start gap-3">
                  {media.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={media.thumbnail_url}
                      alt={media.caption || "صورة الفيديو"}
                      className="h-14 w-11 shrink-0 rounded-md border border-slate-200 object-cover bg-slate-100"
                    />
                  ) : (
                    <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-500">
                      <Film className="h-4 w-4" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">
                        <Film className="h-3 w-3" />
                        {getMediaKindLabel(media)}
                      </span>
                      {media.timestamp && (
                        <span className="text-slate-400">
                          {formatMediaDate(media.timestamp)}
                        </span>
                      )}
                      {media.permalink && (
                        <a
                          href={media.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ms-auto inline-flex items-center gap-1 font-medium text-[#0F2942] hover:underline"
                        >
                          <span>فتح الفيديو</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 line-clamp-2">
                      {media.caption || `فيديو بدون وصف (${media.id})`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Film className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    {effectivePostId
                      ? `معرف الفيديو: ${effectivePostId}`
                      : mediaError || "تعذر تحديد الفيديو المرتبط بهذا التعليق."}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="border-b border-slate-200 px-5 pt-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setMode("automation");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
                mode === "automation"
                  ? "border-[#0F2942] text-[#0F2942]"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>اختر من الردود التلقائية ({compatibleRules.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("custom");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
                mode === "custom"
                  ? "border-[#0F2942] text-[#0F2942]"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>رسالة مخصصة سريعة</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit}>
          <div className="max-h-[52vh] overflow-y-auto px-5 py-4 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {error}
              </div>
            )}

            {mode === "automation" ? (
              automationsLoading ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  جاري تحميل قواعد الأتمتة...
                </div>
              ) : compatibleRules.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-600">
                  لا توجد قواعد أتمتة محفوظة لهذا الحساب بعد. يمكنك التبديل إلى{" "}
                  <button
                    type="button"
                    onClick={() => setMode("custom")}
                    className="font-semibold text-[#0F2942] underline"
                  >
                    رسالة مخصصة سريعة
                  </button>{" "}
                  لإرسال رد فوري.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {compatibleRules.map((rule) => {
                    const isSelected = rule.id === selectedRuleId;
                    const matchesThisPost = Boolean(
                      effectivePostId && rule.post_id === effectivePostId
                    );
                    return (
                      <label
                        key={rule.id}
                        className={`block cursor-pointer rounded-lg border p-3.5 transition-colors ${
                          isSelected
                            ? "border-[#0F2942] bg-slate-50/90 ring-1 ring-[#0F2942]"
                            : matchesThisPost
                              ? "border-emerald-300 bg-emerald-50/40 hover:border-emerald-400"
                              : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="radio"
                            name="automation-rule"
                            value={rule.id}
                            checked={isSelected}
                            onChange={() => {
                              userManuallyPickedRule.current = true;
                              setSelectedRuleId(rule.id);
                            }}
                            className="mt-1 h-4 w-4 accent-[#0F2942]"
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded bg-[#0F2942]/10 px-2 py-0.5 text-xs font-semibold text-[#0F2942]">
                                {rule.trigger_keyword}
                              </span>
                              <ActiveBadge active={rule.is_active} />
                              {matchesThisPost && (
                                <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  مرتبط بهذا الفيديو
                                </span>
                              )}
                              {rule.dm_button_text && rule.dm_button_url && (
                                <span className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                                  <ExternalLink className="h-3 w-3" />
                                  {rule.dm_button_text}
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-slate-700 whitespace-pre-line line-clamp-3">
                              {rule.dm_message}
                            </p>

                            {rule.public_comment_reply && (
                              <p className="text-[11px] text-slate-500">
                                <span className="font-medium text-slate-600">
                                  رد عام على التعليق:
                                </span>{" "}
                                {rule.public_comment_reply}
                              </p>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}

                  {selectedRule?.public_comment_reply && (
                    <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includePublicReply}
                        onChange={(e) => setIncludePublicReply(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#0F2942]"
                      />
                      <span>إرسال الرد العام على التعليق أيضاً مع الرسالة الخاصة</span>
                    </label>
                  )}
                </div>
              )
            ) : (
              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="custom-dm-message"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    نص الرسالة الخاصة (DM) *
                  </label>
                  <textarea
                    id="custom-dm-message"
                    rows={4}
                    value={customDm}
                    onChange={(e) => setCustomDm(e.target.value)}
                    placeholder="اكتب الرسالة التي ستصل للمستخدم في الخاص..."
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                    required={mode === "custom"}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="custom-btn-text"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      نص الزر (اختياري)
                    </label>
                    <input
                      id="custom-btn-text"
                      type="text"
                      value={customButtonText}
                      onChange={(e) => setCustomButtonText(e.target.value)}
                      placeholder="مثال: افتح الرابط"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="custom-btn-url"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      رابط الزر (اختياري)
                    </label>
                    <input
                      id="custom-btn-url"
                      type="url"
                      dir="ltr"
                      value={customButtonUrl}
                      onChange={(e) => setCustomButtonUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="custom-public-reply"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    رد عام على التعليق (اختياري)
                  </label>
                  <input
                    id="custom-public-reply"
                    type="text"
                    value={customPublicReply}
                    onChange={(e) => setCustomPublicReply(e.target.value)}
                    placeholder="مثال: أرسلت لك التفاصيل في الخاص"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={
                submitting ||
                (mode === "automation" && compatibleRules.length === 0)
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-4 py-2 text-xs font-medium text-white hover:bg-[#173b5c] disabled:opacity-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {submitting
                  ? "جاري الإرسال..."
                  : mode === "automation"
                    ? "إرسال الرد التلقائي"
                    : "إرسال الرد المخصص"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
