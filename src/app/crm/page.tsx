"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import type { CrmChannel, CrmClient, CrmStage } from "@/types/company";

const STAGES: Record<CrmStage, { label: string; cls: string }> = {
  lead: { label: "مهتم جديد", cls: "bg-slate-100 text-slate-700" },
  replied: { label: "تم التواصل", cls: "bg-sky-100 text-sky-800" },
  proposal: { label: "عرض سعر", cls: "bg-amber-100 text-amber-800" },
  active_client: { label: "عميل نشط", cls: "bg-indigo-100 text-indigo-800" },
  completed: { label: "مكتمل", cls: "bg-emerald-100 text-emerald-800" },
  cold: { label: "مؤجل / بارد", cls: "bg-rose-100 text-rose-700" },
};

const CHANNELS: Record<CrmChannel, string> = {
  whatsapp: "واتساب",
  instagram: "إنستقرام",
  x: "منصة X",
  tiktok: "تيك توك",
  phone: "اتصال",
  email: "إيميل",
};

export default function CrmPage() {
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStage, setFilterStage] = useState<string>("all");

  // Form
  const [name, setName] = useState("");
  const [roleOrCompany, setRoleOrCompany] = useState("");
  const [channel, setChannel] = useState<CrmChannel>("whatsapp");
  const [contactInfo, setContactInfo] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [budget, setBudget] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [nextFollowUp, setNextFollowUp] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/company/crm");
      if (res.ok) {
        const data = await res.json();
        setClients(data.clients || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const addClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/company/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          roleOrCompany,
          channel,
          contactInfo,
          projectTitle,
          budget: Number(budget) || 0,
          paidAmount: Number(paidAmount) || 0,
          nextFollowUp,
          notes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setClients((prev) => [data.client, ...prev]);
        setName("");
        setRoleOrCompany("");
        setContactInfo("");
        setProjectTitle("");
        setBudget("");
        setPaidAmount("");
        setNextFollowUp("");
        setNotes("");
      }
    } finally {
      setSaving(false);
    }
  };

  const updateStage = async (id: string, stage: CrmStage) => {
    setClients((prev) => prev.map((c) => (c.id === id ? { ...c, stage } : c)));
    await fetch(`/api/company/crm/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
  };

  const deleteClient = async (id: string) => {
    if (!confirm("هل تريد حذف هذا السجل من العملاء؟")) return;
    setClients((prev) => prev.filter((c) => c.id !== id));
    await fetch(`/api/company/crm/${id}`, { method: "DELETE" });
  };

  const totalBudget = clients.reduce((sum, c) => sum + (c.budget || 0), 0);
  const totalPaid = clients.reduce((sum, c) => sum + (c.paidAmount || 0), 0);
  const activeCount = clients.filter((c) => c.stage === "active_client").length;

  const visibleClients =
    filterStage === "all"
      ? clients
      : clients.filter((c) => c.stage === filterStage);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            علاقات العملاء (CRM) — تحت إشراف علي
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            سجل مبسّط وعملي للعملاء والمهتمين والمشاريع؛ يقرأه «علي» مباشرة لمساعدتك في المتابعة وصياغة العروض.
          </p>
        </div>

        <Link
          href="/office"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
        >
          <MessageSquare className="h-4 w-4" />
          استشارة علي في المكتب
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">إجمالي السجلات</p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {clients.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">عملاء نشطون</p>
          <p className="mt-1 text-xl font-bold text-indigo-700">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">المبالغ المحصّلة</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            {totalPaid.toLocaleString("ar-SA")} ر.س
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">المتبقي للتحصيل</p>
          <p className="mt-1 text-xl font-bold text-amber-700">
            {Math.max(0, totalBudget - totalPaid).toLocaleString("ar-SA")} ر.س
          </p>
        </div>
      </div>

      {/* Add Client Form */}
      <form
        onSubmit={addClient}
        className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسم العميل / المهتم *"
            required
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={roleOrCompany}
            onChange={(e) => setRoleOrCompany(e.target.value)}
            placeholder="النشاط أو الجهة (مثلاً: مقهى، متجر...)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as CrmChannel)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
          >
            {Object.entries(CHANNELS).map(([k, v]) => (
              <option key={k} value={k}>
                القناة: {v}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="رقم الجوال أو الحساب"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="المشروع المطلوب (مثلاً: موقع تعريفي)"
            className="md:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="الميزانية (ر.س)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            value={paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            placeholder="المدفوع (ر.س)"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={nextFollowUp}
            onChange={(e) => setNextFollowUp(e.target.value)}
            title="موعد المتابعة القادمة"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات عن المحادثة أو المتطلبات..."
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            إضافة عميل
          </button>
        </div>
      </form>

      {/* Filter + Table */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-800">
          قائمة العملاء والمهتمين ({visibleClients.length})
        </h2>
        <select
          value={filterStage}
          onChange={(e) => setFilterStage(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
        >
          <option value="all">كل المراحل</option>
          {Object.entries(STAGES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          جاري تحميل سجل العملاء...
        </div>
      ) : visibleClients.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="h-8 w-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">
            سجل العملاء فارغ حالياً
          </p>
          <p className="text-xs text-slate-500 mt-1">
            أضف أول عميل أو مهتم هنا وستتمكن «هند» فوراً من متابعته وتجهيز ردود مخصصة له.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleClients.map((client) => {
            const st = STAGES[client.stage];
            const remaining = Math.max(
              0,
              (client.budget || 0) - (client.paidAmount || 0)
            );
            return (
              <div
                key={client.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {client.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {client.roleOrCompany || "عميل فردي"} ·{" "}
                      {CHANNELS[client.channel]}{" "}
                      {client.contactInfo ? `(${client.contactInfo})` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteClient(client.id)}
                    className="text-slate-300 hover:text-rose-600"
                    title="حذف"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {client.projectTitle && (
                  <p className="text-xs font-medium text-slate-800 bg-slate-50 rounded-md px-2.5 py-1.5">
                    المشروع: {client.projectTitle}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span>
                    الميزانية:{" "}
                    <strong>
                      {(client.budget || 0).toLocaleString("ar-SA")} ر.س
                    </strong>
                  </span>
                  <span>
                    المدفوع:{" "}
                    <strong className="text-emerald-700">
                      {(client.paidAmount || 0).toLocaleString("ar-SA")} ر.س
                    </strong>
                  </span>
                  {remaining > 0 && (
                    <span>
                      المتبقي:{" "}
                      <strong className="text-amber-700">
                        {remaining.toLocaleString("ar-SA")} ر.س
                      </strong>
                    </span>
                  )}
                </div>

                {client.notes && (
                  <p className="text-xs text-slate-500">{client.notes}</p>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <select
                    value={client.stage}
                    onChange={(e) =>
                      updateStage(client.id, e.target.value as CrmStage)
                    }
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold border-0 ${st.cls}`}
                  >
                    {Object.entries(STAGES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>

                  {client.nextFollowUp && (
                    <span className="text-[11px] text-slate-500">
                      المتابعة القادمة: <strong>{client.nextFollowUp}</strong>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
