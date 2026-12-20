"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { SetupNotice } from "@/components/SetupNotice";
import { ActiveBadge, PlatformBadge } from "@/components/StatusBadge";
import {
  MATCH_TYPE_LABELS,
  PLATFORM_LABELS,
  type AutomationRecord,
  type KeywordMatchType,
  type PublicAccountRecord,
} from "@/types/domain";

interface FormState {
  account_id: string;
  post_id: string;
  trigger_keyword: string;
  match_type: KeywordMatchType;
  dm_message: string;
  dm_button_text: string;
  dm_button_url: string;
  public_comment_reply: string;
  is_active: boolean;
}

const INITIAL_FORM: FormState = {
  account_id: "",
  post_id: "",
  trigger_keyword: "",
  match_type: "contains",
  dm_message: "",
  dm_button_text: "",
  dm_button_url: "",
  public_comment_reply: "",
  is_active: true,
};

interface MediaOption {
  id: string;
  caption: string;
  media_type: string;
  media_product_type: string | null;
  timestamp: string | null;
  permalink: string | null;
}

function formatMediaLabel(item: MediaOption): string {
  const kind =
    item.media_product_type === "REELS"
      ? "ريل"
      : item.media_type === "VIDEO"
      ? "فيديو"
      : item.media_type === "CAROUSEL_ALBUM"
      ? "كاروسيل"
      : "منشور";

  const datePart = item.timestamp
    ? new Intl.DateTimeFormat("ar-SA", { dateStyle: "short" }).format(
        new Date(item.timestamp)
      )
    : "";

  const snippet = item.caption
    ? item.caption.length > 48
      ? `${item.caption.slice(0, 48)}...`
      : item.caption
    : `بدون نص (${item.id.slice(-6)})`;

  return `[${kind}${datePart ? ` · ${datePart}` : ""}] ${snippet}`;
}

export default function AutomationsPage() {
  const [automations, setAutomations] = useState<AutomationRecord[]>([]);
  const [accounts, setAccounts] = useState<PublicAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [unconfigured, setUnconfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [mediaItems, setMediaItems] = useState<MediaOption[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [manualPostId, setManualPostId] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnconfigured(false);

    try {
      const [autoRes, accRes] = await Promise.all([
        fetch("/api/automations", { cache: "no-store" }),
        fetch("/api/accounts", { cache: "no-store" }),
      ]);

      const autoJson = await autoRes.json();
      const accJson = await accRes.json();

      if (autoRes.status === 503 && autoJson.configured === false) {
        setUnconfigured(true);
        setError(autoJson.error);
        return;
      }

      if (!autoRes.ok) throw new Error(autoJson.error || "تعذر جلب القواعد.");
      if (!accRes.ok) throw new Error(accJson.error || "تعذر جلب الحسابات.");

      setAutomations(autoJson.data ?? []);
      setAccounts(accJson.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fetchAccountMedia = useCallback(async (accountId: string) => {
    if (!accountId) {
      setMediaItems([]);
      setMediaError(null);
      return;
    }

    setMediaLoading(true);
    setMediaError(null);
    try {
      const res = await fetch(`/api/accounts/${accountId}/media`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر جلب منشورات الحساب.");
      }
      setMediaItems(json.data ?? []);
    } catch (err) {
      setMediaItems([]);
      setMediaError(
        err instanceof Error ? err.message : "تعذر جلب المنشورات."
      );
    } finally {
      setMediaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (formOpen && form.account_id) {
      fetchAccountMedia(form.account_id);
    }
  }, [formOpen, form.account_id, fetchAccountMedia]);

  function openCreateForm() {
    setEditingId(null);
    setFormError(null);
    setManualPostId(false);
    setForm({
      ...INITIAL_FORM,
      account_id: accounts[0]?.id ?? "",
    });
    setFormOpen(true);
  }

  function openEditForm(item: AutomationRecord) {
    setEditingId(item.id);
    setFormError(null);
    setManualPostId(false);
    setForm({
      account_id: item.account_id,
      post_id: item.post_id ?? "",
      trigger_keyword: item.trigger_keyword,
      match_type: item.match_type,
      dm_message: item.dm_message,
      dm_button_text: item.dm_button_text ?? "",
      dm_button_url: item.dm_button_url ?? "",
      public_comment_reply: item.public_comment_reply ?? "",
      is_active: item.is_active,
    });
    setFormOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const endpoint = editingId
        ? `/api/automations/${editingId}`
        : "/api/automations";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: form.account_id,
          post_id: form.post_id.trim() || null,
          trigger_keyword: form.trigger_keyword.trim(),
          match_type: form.match_type,
          dm_message: form.dm_message.trim(),
          dm_button_text: form.dm_button_text.trim() || null,
          dm_button_url: form.dm_button_url.trim() || null,
          public_comment_reply: form.public_comment_reply.trim() || null,
          is_active: form.is_active,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "تعذر حفظ قاعدة الأتمتة.");
      }

      setFormOpen(false);
      setEditingId(null);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "فشل الحفظ.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleRule(item: AutomationRecord) {
    try {
      const res = await fetch(`/api/automations/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "تعذر تغيير حالة القاعدة.");
      }
      setAutomations((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, is_active: !row.is_active } : row
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ.");
    }
  }

  async function deleteRule(id: string) {
    if (!window.confirm("هل أنت متأكد من حذف قاعدة الأتمتة هذه؟")) return;

    try {
      const res = await fetch(`/api/automations/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "فشل حذف القاعدة.");
      }
      setAutomations((prev) => prev.filter((row) => row.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل حذف القاعدة.");
    }
  }

  const selectedAccount = accounts.find((a) => a.id === form.account_id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            إدارة الأتمتة
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            إعداد كلمات التفعيل، الرسائل الخاصة، أزرار الروابط، والرد العام على التعليقات.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          disabled={unconfigured || accounts.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-50 transition-colors duration-150"
        >
          <Plus className="h-4 w-4" />
          <span>قاعدة أتمتة جديدة</span>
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

      {!loading && !unconfigured && accounts.length === 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-700">
          لا يوجد حساب مربوط حالياً. انتقل إلى صفحة{" "}
          <span className="font-semibold text-slate-900">الإعدادات والربط</span>{" "}
          لإضافة حساب إنستقرام أولاً قبل إنشاء قواعد الأتمتة.
        </div>
      )}

      {/* Create / Edit Form + Live Preview */}
      {formOpen && (
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              {editingId ? "تعديل قاعدة الأتمتة" : "إنشاء قاعدة أتمتة جديدة"}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="إغلاق النموذج"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5">
            {/* Form Column */}
            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    الحساب المربوط
                  </label>
                  <select
                    required
                    value={form.account_id}
                    onChange={(e) =>
                      setForm({ ...form, account_id: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="" disabled>
                      اختر الحساب
                    </option>
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.account_name} ({PLATFORM_LABELS[acc.platform]})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      نطاق المنشور (اختياري)
                    </label>
                    <div className="flex items-center gap-2">
                      {form.account_id && (
                        <button
                          type="button"
                          onClick={() => fetchAccountMedia(form.account_id)}
                          disabled={mediaLoading}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${
                              mediaLoading ? "animate-spin" : ""
                            }`}
                          />
                          <span>تحديث المنشورات</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setManualPostId((prev) => !prev)}
                        className="text-[11px] font-medium text-[#0F2942] hover:underline"
                      >
                        {manualPostId ? "اختيار من القائمة" : "إدخال ID يدوياً"}
                      </button>
                    </div>
                  </div>

                  {manualPostId ? (
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="اتركه فارغاً للتطبيق على جميع المنشورات"
                      value={form.post_id}
                      onChange={(e) =>
                        setForm({ ...form, post_id: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400"
                    />
                  ) : (
                    <select
                      value={form.post_id}
                      onChange={(e) =>
                        setForm({ ...form, post_id: e.target.value })
                      }
                      disabled={mediaLoading}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
                    >
                      <option value="">
                        {mediaLoading
                          ? "جاري جلب منشورات الحساب..."
                          : "جميع المنشورات والريلز (قاعدة عامة)"}
                      </option>
                      {form.post_id &&
                        !mediaItems.some((m) => m.id === form.post_id) && (
                          <option value={form.post_id}>
                            منشور محدد ({form.post_id})
                          </option>
                        )}
                      {mediaItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {formatMediaLabel(item)}
                        </option>
                      ))}
                    </select>
                  )}

                  {mediaError && !manualPostId && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      {mediaError} (يمكنك التبديل إلى «إدخال ID يدوياً»).
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    الكلمة المفتاحية في التعليق
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: قالب أو الرابط"
                    value={form.trigger_keyword}
                    onChange={(e) =>
                      setForm({ ...form, trigger_keyword: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    نوع المطابقة
                  </label>
                  <select
                    value={form.match_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        match_type: e.target.value as KeywordMatchType,
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="contains">يحتوي على الكلمة (contains)</option>
                    <option value="exact">تطابق تام (exact)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  نص الرسالة الخاصة (Private Reply DM)
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="أهلاً بك، هذا هو الرابط المطلوب..."
                  value={form.dm_message}
                  onChange={(e) =>
                    setForm({ ...form, dm_message: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    نص الزر داخل الرسالة — اختياري
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: تحميل القالب الآن"
                    value={form.dm_button_text}
                    onChange={(e) =>
                      setForm({ ...form, dm_button_text: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    رابط الزر — اختياري
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    placeholder="https://example.com/resource"
                    value={form.dm_button_url}
                    onChange={(e) =>
                      setForm({ ...form, dm_button_url: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  الرد العام على التعليق — اختياري
                </label>
                <input
                  type="text"
                  placeholder="مثال: تم إرسال التفاصيل لك في الرسائل الخاصة."
                  value={form.public_comment_reply}
                  onChange={(e) =>
                    setForm({ ...form, public_comment_reply: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) =>
                      setForm({ ...form, is_active: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-[#0F2942]"
                  />
                  <span>تفعيل القاعدة فور الحفظ</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-50"
                  >
                    {saving
                      ? "جاري الحفظ..."
                      : editingId
                      ? "حفظ التعديلات"
                      : "إنشاء القاعدة"}
                  </button>
                </div>
              </div>
            </form>

            {/* Live Message Preview Column */}
            <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-s border-slate-200 pt-5 lg:pt-0 lg:ps-6">
              <p className="text-xs font-semibold text-slate-700 mb-3">
                معاينة شكل الرسالة والرد
              </p>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-4">
                {/* Simulated comment & public reply */}
                <div className="space-y-2 border-b border-slate-200 pb-3">
                  <p className="text-[11px] font-medium text-slate-500">
                    التعليق الوارد على المنشور
                  </p>
                  <div className="rounded-md bg-white border border-slate-200 px-3 py-2 text-xs text-slate-800">
                    <span className="font-mono font-medium text-slate-600 me-1.5">
                      @user
                    </span>
                    <span>{form.trigger_keyword || "الكلمة المفتاحية"}</span>
                  </div>

                  {form.public_comment_reply.trim() && (
                    <div className="ms-5 rounded-md bg-white border border-slate-200 px-3 py-2 text-xs text-slate-700">
                      <span className="font-medium text-slate-900 me-1.5">
                        {selectedAccount?.account_name || "حسابك"}
                      </span>
                      <span>{form.public_comment_reply}</span>
                    </div>
                  )}
                </div>

                {/* Simulated DM bubble */}
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-slate-500">
                    الرسالة الخاصة (Direct Message)
                  </p>
                  <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                    <div className="px-3.5 py-3 text-sm text-slate-800 whitespace-pre-wrap break-words">
                      {form.dm_message.trim() ||
                        "سيظهر نص الرسالة الخاصة هنا أثناء الكتابة..."}
                    </div>

                    {form.dm_button_text.trim() && (
                      <div className="border-t border-slate-200 px-3.5 py-2.5 bg-slate-50 text-center">
                        <span className="text-xs font-semibold text-[#0F2942]">
                          {form.dm_button_text}
                        </span>
                        {form.dm_button_url.trim() && (
                          <p
                            dir="ltr"
                            className="mt-0.5 text-[11px] font-mono text-slate-400 truncate"
                          >
                            {form.dm_button_url}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Automations Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">الحساب</th>
                <th className="py-3 px-4 text-start">الكلمة المفتاحية</th>
                <th className="py-3 px-4 text-start">النطاق</th>
                <th className="py-3 px-4 text-start">الرسالة الخاصة</th>
                <th className="py-3 px-4 text-start">الحالة</th>
                <th className="py-3 px-4 text-end">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    جاري تحميل القواعد...
                  </td>
                </tr>
              ) : automations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    لا توجد قواعد أتمتة بعد. اضغط على «قاعدة أتمتة جديدة» للبدء.
                  </td>
                </tr>
              ) : (
                automations.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <PlatformBadge platform={item.platform} />
                        <span className="font-medium text-slate-900">
                          {item.account?.account_name || "—"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {item.trigger_keyword}
                      </div>
                      <div className="text-xs text-slate-500">
                        {MATCH_TYPE_LABELS[item.match_type]}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600">
                      {item.post_id ? (
                        <span className="font-mono">{item.post_id}</span>
                      ) : (
                        "جميع المنشورات"
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="truncate text-slate-800">{item.dm_message}</p>
                      {item.dm_button_text && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          زر: {item.dm_button_text}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleRule(item)}
                        className="cursor-pointer"
                        title="تغيير الحالة"
                      >
                        <ActiveBadge active={item.is_active} />
                      </button>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          aria-label="تعديل القاعدة"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRule(item.id)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          aria-label="حذف القاعدة"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
