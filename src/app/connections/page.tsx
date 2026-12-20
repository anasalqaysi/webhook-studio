"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { SetupNotice } from "@/components/SetupNotice";
import { ActiveBadge, PlatformBadge } from "@/components/StatusBadge";
import type { ChannelPlatform, PublicAccountRecord } from "@/types/domain";

interface AccountFormState {
  platform: ChannelPlatform;
  account_name: string;
  platform_account_id: string;
  access_token: string;
  verify_token: string;
}

const INITIAL_ACCOUNT_FORM: AccountFormState = {
  platform: "instagram",
  account_name: "",
  platform_account_id: "",
  access_token: "",
  verify_token: "",
};

export default function ConnectionsPage() {
  const [accounts, setAccounts] = useState<PublicAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [unconfigured, setUnconfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<AccountFormState>(INITIAL_ACCOUNT_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [origin, setOrigin] = useState<string>(
    process.env.NEXT_PUBLIC_APP_URL || "https://your-domain.com"
  );

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_APP_URL && typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnconfigured(false);

    try {
      const res = await fetch("/api/accounts", { cache: "no-store" });
      const json = await res.json();

      if (res.status === 503 && json.configured === false) {
        setUnconfigured(true);
        setError(json.error);
        setAccounts([]);
        return;
      }

      if (!res.ok) throw new Error(json.error || "تعذر جلب الحسابات.");

      setAccounts(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  async function copyToClipboard(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "تعذر ربط الحساب.");
      }

      setForm(INITIAL_ACCOUNT_FORM);
      await loadAccounts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "فشل حفظ الحساب.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAccount(account: PublicAccountRecord) {
    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !account.is_active }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "فشل تحديث حالة الحساب.");
      }
      setAccounts((prev) =>
        prev.map((row) =>
          row.id === account.id ? { ...row, is_active: !row.is_active } : row
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ.");
    }
  }

  async function deleteAccount(id: string) {
    if (
      !window.confirm(
        "سيؤدي حذف الحساب إلى حذف جميع قواعد الأتمتة المرتبطة به. هل تريد المتابعة؟"
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/accounts/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "فشل حذف الحساب.");
      }
      setAccounts((prev) => prev.filter((row) => row.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل حذف الحساب.");
    }
  }

  const webhookEndpoints = [
    {
      key: "instagram",
      label: "Instagram Graph API (نشط)",
      url: `${origin}/api/webhooks/instagram`,
    },
    {
      key: "whatsapp",
      label: "WhatsApp Cloud API (جاهز للتوسع)",
      url: `${origin}/api/webhooks/whatsapp`,
    },
    {
      key: "telegram",
      label: "Telegram Bot API (جاهز للتوسع)",
      url: `${origin}/api/webhooks/telegram`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          الإعدادات والربط
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          إدارة توكنات الحسابات، نسخ روابط الويب هوك، وخطوات الربط مع لوحة مطوري Meta.
        </p>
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

      {/* Webhook Endpoints Section */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            روابط الويب هوك الجاهزة (Callback URLs)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            انسخ الرابط المناسب وألصقه في إعدادات الويب هوك لدى المنصة. يجب أن يكون النطاق على HTTPS في بيئة الإنتاج.
          </p>
        </div>

        <div className="space-y-2.5">
          {webhookEndpoints.map((ep) => (
            <div
              key={ep.key}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-700">{ep.label}</p>
                <p
                  dir="ltr"
                  className="mt-0.5 font-mono text-xs text-slate-900 truncate text-left"
                >
                  {ep.url}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(ep.key, ep.url)}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0"
              >
                {copiedKey === ep.key ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Grid: Add Account Form + Meta Setup Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Account Form */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            ربط حساب جديد
          </h2>

          <form onSubmit={handleCreateAccount} className="space-y-4">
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
                  المنصة
                </label>
                <select
                  value={form.platform}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      platform: e.target.value as ChannelPlatform,
                    })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="instagram">إنستقرام (Instagram)</option>
                  <option value="whatsapp">واتساب (قريباً)</option>
                  <option value="telegram">تيليقرام (قريباً)</option>
                  <option value="messenger">ماسنجر (قريباً)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  اسم الحساب للعرض
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أنس القيسي | برمجة و AI"
                  value={form.account_name}
                  onChange={(e) =>
                    setForm({ ...form, account_name: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                معرف الحساب في المنصة (Instagram Business Account ID)
              </label>
              <input
                type="text"
                dir="ltr"
                required
                placeholder="17841400000000000"
                value={form.platform_account_id}
                onChange={(e) =>
                  setForm({ ...form, platform_account_id: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                توكن الوصول طويل الأمد (Page / Instagram Access Token)
              </label>
              <input
                type="password"
                dir="ltr"
                required
                placeholder="EAA..."
                value={form.access_token}
                onChange={(e) =>
                  setForm({ ...form, access_token: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                رمز التحقق للويب هوك (Verify Token)
              </label>
              <input
                type="text"
                dir="ltr"
                required
                placeholder="my_secure_verify_token_2026"
                value={form.verify_token}
                onChange={(e) =>
                  setForm({ ...form, verify_token: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
              />
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={saving || unconfigured}
                className="inline-flex items-center gap-2 rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{saving ? "جاري الحفظ..." : "حفظ وربط الحساب"}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Meta Developer Setup Steps */}
        <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            خطوات الربط في لوحة مطوري Meta
          </h2>
          <ol className="space-y-3 text-xs text-slate-700 list-decimal list-inside leading-6">
            <li>
              تأكد من أن حساب إنستقرام محوّل إلى{" "}
              <span className="font-semibold text-slate-900">
                حساب احترافي (Business / Creator)
              </span>{" "}
              ومربوط بصفحة فيسبوك.
            </li>
            <li>
              في لوحة مطوري Meta، افتح تطبيقك وانتقل إلى{" "}
              <span className="font-mono text-slate-900">
                App Settings &gt; Basic
              </span>{" "}
              وانسخ <span className="font-mono text-slate-900">App Secret</span>{" "}
              وضعه في المتغير{" "}
              <span className="font-mono text-slate-900">META_APP_SECRET</span>{" "}
              للتحقق من التوقيع الأمني{" "}
              <span className="font-mono text-slate-900">
                X-Hub-Signature-256
              </span>
              .
            </li>
            <li>
              أضف منتج <span className="font-mono text-slate-900">Webhooks</span>{" "}
              واختر الكائن{" "}
              <span className="font-mono text-slate-900">Instagram</span>، ثم
              أدخل رابط الويب هوك أعلاه مع نفس{" "}
              <span className="font-mono text-slate-900">Verify Token</span>{" "}
              الذي حفظته هنا.
            </li>
            <li>
              اشترك في حقل{" "}
              <span className="font-mono text-slate-900">comments</span> ليصل كل
              تعليق جديد تلقائياً إلى المسار{" "}
              <span className="font-mono text-slate-900">
                /api/webhooks/instagram
              </span>
              .
            </li>
            <li>
              تأكد من منح الصلاحيات المطلوبة:{" "}
              <span className="font-mono text-slate-900">
                instagram_basic, instagram_manage_comments,
                instagram_manage_messages, pages_manage_metadata
              </span>
              .
            </li>
          </ol>
        </section>
      </div>

      {/* Connected Accounts Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            الحسابات المربوطة
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">المنصة</th>
                <th className="py-3 px-4 text-start">اسم الحساب</th>
                <th className="py-3 px-4 text-start">معرف الحساب</th>
                <th className="py-3 px-4 text-start">التوكن</th>
                <th className="py-3 px-4 text-start">الحالة</th>
                <th className="py-3 px-4 text-end">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    جاري تحميل الحسابات...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    لا توجد حسابات مربوطة بعد.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <PlatformBadge platform={acc.platform} />
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {acc.account_name}
                    </td>
                    <td
                      dir="ltr"
                      className="py-3 px-4 font-mono text-xs text-slate-700 text-right"
                    >
                      {acc.platform_account_id}
                    </td>
                    <td
                      dir="ltr"
                      className="py-3 px-4 font-mono text-xs text-slate-500 text-right"
                    >
                      {acc.access_token_masked}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleAccount(acc)}
                        className="cursor-pointer"
                      >
                        <ActiveBadge active={acc.is_active} />
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-end">
                      <button
                        type="button"
                        onClick={() => deleteAccount(acc.id)}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                        aria-label="حذف الحساب"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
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
