"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  ExternalLink,
  FileVideo,
  Globe,
  Laptop,
  Loader2,
  Mic,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import type {
  ApprovalItem,
  ApprovalItemType,
  ApprovalStatus,
  BrandChannel,
  ExecutionMode,
} from "@/types/company";

const TYPE_META: Record<
  ApprovalItemType,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }
> = {
  video_script: {
    label: "سكربت فيديو",
    icon: FileVideo,
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  competitor_report: {
    label: "تحليل منافسين",
    icon: Globe,
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  skill_install: {
    label: "مهارة (Skill)",
    icon: Wrench,
    badgeClass: "bg-violet-50 text-violet-800 border-violet-200",
  },
  site_review: {
    label: "مراجعة موقع",
    icon: ShieldCheck,
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  custom_request: {
    label: "طلب للطابور",
    icon: Sparkles,
    badgeClass: "bg-slate-100 text-slate-800 border-slate-200",
  },
};

const STATUS_META: Record<
  ApprovalStatus,
  { label: string; className: string }
> = {
  pending_approval: {
    label: "بانتظار اعتمادك",
    className: "bg-amber-100 text-amber-900 border-amber-300",
  },
  approved: {
    label: "معتمد · في الطابور",
    className: "bg-blue-100 text-blue-900 border-blue-300",
  },
  in_progress: {
    label: "جاري التنفيذ",
    className: "bg-indigo-100 text-indigo-900 border-indigo-300",
  },
  completed: {
    label: "جاهز للنشر",
    className: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  needs_revision: {
    label: "مطلوب تعديل",
    className: "bg-orange-100 text-orange-900 border-orange-300",
  },
  rejected: {
    label: "مرفوض",
    className: "bg-rose-100 text-rose-800 border-rose-300",
  },
};

const BRANDS: BrandChannel[] = [
  "انس-برمجة-AI",
  "انس-تصميم-مواقع",
  "قناة-خطى",
  "كفاف-كفي",
  "المدونة",
  "منتج-رقمي",
];

type FilterTab = "all" | ApprovalItemType;

export default function ApprovalsPage() {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [elevenLabsConfigured, setElevenLabsConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  // Per-card editing & action states
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draftScripts, setDraftScripts] = useState<Record<string, string>>({});
  const [revisionNotes, setRevisionNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [voiceBusyId, setVoiceBusyId] = useState<string | null>(null);
  const [audioCacheBust, setAudioCacheBust] = useState<Record<string, number>>(
    {}
  );

  // New Queue Request modal (mobile-friendly)
  const [showNewModal, setShowNewModal] = useState(false);
  const [newType, setNewType] = useState<ApprovalItemType>("video_script");
  const [newTitle, setNewTitle] = useState("");
  const [newBrand, setNewBrand] = useState<BrandChannel>("انس-برمجة-AI");
  const [newUrl, setNewUrl] = useState("");
  const [newContent, setNewContent] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchApprovals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/company/approvals", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل التحميل");
      setItems(data.items || []);
      setElevenLabsConfigured(Boolean(data.elevenLabsConfigured));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const handleUpdateItem = async (
    id: string,
    patch: Partial<ApprovalItem> & { status?: ApprovalStatus }
  ) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/company/approvals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل التحديث");
      setItems((prev) => prev.map((it) => (it.id === id ? data.item : it)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل التحديث");
    } finally {
      setBusyId(null);
    }
  };

  const handleGenerateVoice = async (item: ApprovalItem) => {
    setVoiceBusyId(item.id);
    setError(null);
    try {
      const textToSpeak =
        draftScripts[item.id] ?? item.voiceScript ?? item.content;
      const res = await fetch(`/api/company/approvals/${item.id}/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToSpeak }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل توليد الصوت");
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? data.item : it))
      );
      setAudioCacheBust((prev) => ({ ...prev, [item.id]: Date.now() }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل توليد الصوت");
    } finally {
      setVoiceBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("حذف هذا العنصر نهائياً؟")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/company/approvals/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("فشل الحذف");
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل الحذف");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);

    try {
      const executionMode: ExecutionMode =
        newType === "video_script" ? "cloud_elevenlabs" : "local_antigravity";
      const metadata: Record<string, string> = {};
      if (newUrl.trim()) {
        if (newType === "competitor_report") metadata.competitorUrl = newUrl.trim();
        else if (newType === "skill_install") metadata.skillSourceUrl = newUrl.trim();
        else if (newType === "site_review") metadata.previewUrl = newUrl.trim();
      }

      const res = await fetch("/api/company/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newType,
          title: newTitle.trim(),
          summary:
            newType === "video_script"
              ? "طلب سكربت / صوت جديد من المالك"
              : "طلب مضاف من الجوال لطابور Antigravity",
          brand: newType === "video_script" ? newBrand : undefined,
          createdBy: "owner",
          status: newType === "video_script" ? "pending_approval" : "approved",
          executionMode,
          content: newContent.trim(),
          voiceScript: newType === "video_script" ? newContent.trim() : undefined,
          metadata,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل إنشاء الطلب");
      setItems((prev) => [data.item, ...prev]);
      setNewTitle("");
      setNewUrl("");
      setNewContent("");
      setShowNewModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل إنشاء الطلب");
    } finally {
      setCreating(false);
    }
  };

  const filteredItems =
    activeTab === "all" ? items : items.filter((i) => i.type === activeTab);

  const pendingCount = items.filter((i) => i.status === "pending_approval").length;
  const queuedCount = items.filter(
    (i) => i.status === "approved" || i.status === "in_progress"
  ).length;
  const completedCount = items.filter((i) => i.status === "completed").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            بوابة الاعتماد والطابور
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            اعتمد من جوالك 24/7 — الصوت يُولّد فوراً بـ ElevenLabs، والشغل الثقيل
            يدخل طابور Antigravity تلقائياً.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchApprovals}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#163a5c] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>طلب جديد للطابور</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">بانتظار اعتمادك</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{pendingCount}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">في طابور التنفيذ</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">{queuedCount}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">جاهز للنشر</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {completedCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            ربط ElevenLabs (24/7)
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                elevenLabsConfigured ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />
            <span className="text-sm font-semibold text-slate-800">
              {elevenLabsConfigured ? "متصل وجاهز" : "يحتاج مفتاح API"}
            </span>
          </div>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-600 hover:text-rose-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: "all", label: "الكل" },
            { id: "video_script", label: "سكربتات الفيديو" },
            { id: "competitor_report", label: "تحليل المنافسين" },
            { id: "skill_install", label: "المهارات (Skills)" },
            { id: "site_review", label: "مراجعة المواقع" },
            { id: "custom_request", label: "طلبات الطابور" },
          ] as Array<{ id: FilterTab; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                active
                  ? "bg-[#0F2942] text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Items list */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin me-2" />
          <span>جاري تحميل صندوق الاعتمادات...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            الصندوق فاضي حالياً
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            أي سكربت أو تحليل منافسين أو مهارة أو تقرير مراجعة يرفعه Antigravity
            سيظهر هنا لاعتمادك، أو يمكنك رمي طلب جديد من جوالك الآن.
          </p>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163a5c]"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة طلب جديد</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const typeMeta = TYPE_META[item.type] || TYPE_META.custom_request;
            const statusMeta =
              STATUS_META[item.status] || STATUS_META.pending_approval;
            const TypeIcon = typeMeta.icon;
            const isExpanded = expandedId === item.id;
            const isBusy = busyId === item.id;
            const isVoiceBusy = voiceBusyId === item.id;
            const currentScript =
              draftScripts[item.id] ?? item.voiceScript ?? item.content;
            const audioUrl = item.metadata?.hasAudio
              ? `/api/company/approvals/${item.id}/voice?t=${
                  audioCacheBust[item.id] || item.metadata.audioGeneratedAt || 1
                }`
              : null;

            return (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs"
              >
                {/* Card Header */}
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${typeMeta.badgeClass}`}
                      >
                        <TypeIcon className="h-3.5 w-3.5" />
                        {typeMeta.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      {item.brand && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {item.brand}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600">
                        {item.executionMode === "cloud_elevenlabs" ? (
                          <>
                            <Cloud className="h-3 w-3 text-sky-600" />
                            <span>تنفيذ سحابي 24/7</span>
                          </>
                        ) : (
                          <>
                            <Laptop className="h-3 w-3 text-slate-600" />
                            <span>طابور Antigravity</span>
                          </>
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      disabled={isBusy}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded"
                      title="حذف"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-bold text-slate-900">
                        {item.title}
                      </h2>
                      {item.summary && (
                        <p className="mt-1 text-sm text-slate-600">
                          {item.summary}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(item.updatedAt).toLocaleString("ar-SA", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                        {item.metadata?.competitorUrl && (
                          <a
                            href={item.metadata.competitorUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            رابط المنافس
                          </a>
                        )}
                        {item.metadata?.previewUrl && (
                          <a
                            href={item.metadata.previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            رابط المعاينة
                          </a>
                        )}
                        {item.metadata?.skillSourceUrl && (
                          <a
                            href={item.metadata.skillSourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-violet-700 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            مصدر المهارة
                          </a>
                        )}
                        {item.metadata?.outputPath && (
                          <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                            {item.metadata.outputPath}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : item.id)
                      }
                      className="shrink-0 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {isExpanded ? "إخفاء التفاصيل" : "عرض / تعديل المحتوى"}
                    </button>
                  </div>

                  {/* Audio Player (if ElevenLabs generated audio) */}
                  {audioUrl && (
                    <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 shrink-0">
                        <Mic className="h-4 w-4 text-emerald-700" />
                        <span>الصوت جاهز (ElevenLabs)</span>
                      </div>
                      <audio
                        controls
                        src={audioUrl}
                        className="w-full sm:flex-1 h-9"
                      />
                      <a
                        href={audioUrl}
                        download={`${item.title.slice(0, 40)}.mp3`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>تحميل MP3</span>
                      </a>
                    </div>
                  )}

                  {/* Expanded Content & Inline Editor */}
                  {isExpanded && (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {item.type === "video_script"
                            ? "نص السكربت الصوتي (يمكنك التعديل قبل التوليد والاعتماد):"
                            : "التفاصيل والتقرير:"}
                        </label>
                        <textarea
                          rows={7}
                          value={currentScript}
                          onChange={(e) =>
                            setDraftScripts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          className="w-full rounded-md border border-slate-300 bg-slate-50/50 p-3 text-sm text-slate-900 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                        />
                      </div>

                      {item.ownerNotes && (
                        <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                          <strong>ملاحظتك السابقة:</strong> {item.ownerNotes}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="ملاحظة تعديل (اختياري)..."
                          value={revisionNotes[item.id] || ""}
                          onChange={(e) =>
                            setRevisionNotes((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-[#0F2942] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateItem(item.id, {
                              content:
                                item.type === "video_script"
                                  ? item.content
                                  : currentScript,
                              voiceScript:
                                item.type === "video_script"
                                  ? currentScript
                                  : item.voiceScript,
                            })
                          }
                          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          حفظ التعديل
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    {item.status !== "approved" &&
                      item.status !== "completed" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateItem(item.id, {
                              status: "approved",
                              ...(draftScripts[item.id]
                                ? {
                                    voiceScript:
                                      item.type === "video_script"
                                        ? draftScripts[item.id]
                                        : item.voiceScript,
                                    content:
                                      item.type === "video_script"
                                        ? item.content
                                        : draftScripts[item.id],
                                  }
                                : {}),
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>اعتماد للتنفيذ</span>
                        </button>
                      )}

                    {item.type === "video_script" && (
                      <button
                        type="button"
                        disabled={isVoiceBusy}
                        onClick={() => handleGenerateVoice(item)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163a5c] disabled:opacity-50"
                      >
                        {isVoiceBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mic className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {item.metadata?.hasAudio
                            ? "إعادة توليد الصوت (ElevenLabs)"
                            : "توليد الصوت الآن (ElevenLabs)"}
                        </span>
                      </button>
                    )}

                    {item.status !== "needs_revision" &&
                      item.status !== "completed" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateItem(item.id, {
                              status: "needs_revision",
                              ownerNotes:
                                revisionNotes[item.id] ||
                                "يرجى مراجعة وتطوير النسخة",
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-md border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-800 hover:bg-orange-100 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>طلب تعديل</span>
                        </button>
                      )}

                    {item.status !== "rejected" &&
                      item.status !== "completed" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateItem(item.id, { status: "rejected" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>رفض</span>
                        </button>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Request Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                طلب جديد للطابور / الاعتماد
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRequest} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    نوع الطلب
                  </label>
                  <select
                    value={newType}
                    onChange={(e) =>
                      setNewType(e.target.value as ApprovalItemType)
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  >
                    <option value="video_script">سكربت فيديو + صوت</option>
                    <option value="competitor_report">تحليل منافس / حساب</option>
                    <option value="skill_install">بحث وتثبيت مهارة (Skill)</option>
                    <option value="site_review">مراجعة موقع (أمن + UI/UX)</option>
                    <option value="custom_request">طلب عام لـ Antigravity</option>
                  </select>
                </div>

                {newType === "video_script" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      الحساب / العلامة
                    </label>
                    <select
                      value={newBrand}
                      onChange={(e) =>
                        setNewBrand(e.target.value as BrandChannel)
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                    >
                      {BRANDS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  العنوان *
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثلاً: تحليل قناة المنافس X أو سكربت ريل الذكاء الاصطناعي"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              {(newType === "competitor_report" ||
                newType === "skill_install" ||
                newType === "site_review") && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الرابط (حساب منافس / رابط معاينة / GitHub)
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {newType === "video_script"
                    ? "نص السكربت (جاهز للتوليد بـ ElevenLabs)"
                    : "التفاصيل والمطلوب بالضبط"}
                </label>
                <textarea
                  rows={5}
                  placeholder="اكتب التفاصيل أو السكربت هنا..."
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full rounded-md border border-slate-300 p-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2942] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163a5c] disabled:opacity-50"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>إرسال للطابور</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
