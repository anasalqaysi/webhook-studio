"use client";

import { useState } from "react";
import { Check, Copy, Download, ExternalLink, Share2 } from "lucide-react";
import type { PublicResource } from "@/lib/resources";

export function ResourceViewer({ resource }: { resource: PublicResource }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shared, setShared] = useState(false);

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
  }

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: resource.title, url });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy("share-url", url);
    setShared(true);
    setTimeout(() => setShared(false), 2200);
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <section className="rounded-2xl border border-[#B4C2D6] bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[#13294B] px-3.5 py-1 text-xs font-semibold text-white">
              {resource.category}
            </span>
            <span className="inline-flex items-center rounded-full bg-[#DCE5F2] px-3 py-1 text-xs font-semibold text-[#13294B]">
              {resource.episode}
            </span>
            <span className="inline-flex items-center rounded-full border border-[#CBD5E1] bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              كلمة التعليق: <strong className="mr-1 text-[#13294B]">{resource.keyword}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {shared ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                <span className="text-emerald-700">تم نسخ الرابط</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>مشاركة الصفحة</span>
              </>
            )}
          </button>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] leading-snug">
          {resource.title}
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[#475569] leading-relaxed">
          {resource.subtitle}
        </p>
      </section>

      {/* Downloadable Image / Infographic Block */}
      {resource.image && (
        <section className="rounded-2xl border border-[#B4C2D6] bg-white overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4F0] bg-[#F8FAFC] px-5 py-3.5">
            <span className="text-sm font-bold text-[#13294B]">
              معاينة الصورة عالية الدقة
            </span>
            <div className="flex items-center gap-2">
              <a
                href={resource.image.src}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>فتح بالحجم الكامل</span>
              </a>
              <a
                href={resource.image.src}
                download={resource.image.downloadName}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#13294B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C3B6B] transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تحميل الصورة (PNG)</span>
              </a>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-[#EEF3FA] flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resource.image.src}
              alt={resource.image.alt}
              className="w-full max-w-xl rounded-xl border border-[#B4C2D6] shadow-md"
            />
          </div>

          {resource.image.caption && (
            <p className="px-5 py-3 text-xs text-slate-500 border-t border-[#DCE4F0] bg-white">
              {resource.image.caption}
            </p>
          )}
        </section>
      )}

      {/* Copyable Prompt / Code Blocks */}
      {resource.codeBlocks?.map((block) => {
        const isCopied = copiedId === block.id;
        return (
          <section
            key={block.id}
            className="rounded-2xl border-2 border-[#13294B] bg-white overflow-hidden shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4F0] bg-[#F8FAFC] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-bold text-[#0F172A]">
                  {block.title}
                </span>
                {block.badge && (
                  <span
                    dir="ltr"
                    className="rounded-md bg-[#DCE5F2] px-2.5 py-0.5 font-mono text-xs font-bold text-[#13294B]"
                  >
                    {block.badge}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleCopy(block.id, block.content)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  isCopied
                    ? "bg-[#15803D] text-white"
                    : "bg-[#13294B] text-white hover:bg-[#1C3B6B]"
                }`}
              >
                {isCopied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>تم النسخ بنجاح</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>نسخ البرومبت</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-5 sm:p-6 bg-[#0F172A] text-slate-100">
              <pre
                dir={block.dir || "rtl"}
                className="whitespace-pre-wrap break-words font-sans text-sm sm:text-[15px] leading-7 text-slate-100 select-all"
              >
                {block.content}
              </pre>
            </div>

            {block.hint && (
              <div className="px-5 py-3 text-xs text-slate-600 bg-[#F8FAFC] border-t border-[#DCE4F0]">
                {block.hint}
              </div>
            )}
          </section>
        );
      })}

      {/* Structured Breakdown Cards */}
      {resource.cards && resource.cards.length > 0 && (
        <section className="rounded-2xl border border-[#B4C2D6] bg-white p-5 sm:p-6 shadow-sm">
          <h2 className="text-base font-bold text-[#13294B] mb-4">
            الملخص السريع
          </h2>
          <div className="space-y-3">
            {resource.cards.map((item) => (
              <div
                key={item.num}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4"
              >
                <div className="flex items-start gap-3.5">
                  <span
                    dir="ltr"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#DCE5F2] font-mono text-sm font-bold text-[#13294B]"
                  >
                    {item.num}
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs sm:text-sm text-[#475569]">
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                {item.tags && item.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 sm:justify-end" dir="ltr">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-[#13294B] px-2.5 py-1 font-mono text-xs font-semibold text-white"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Practical Tip */}
      {resource.tip && (
        <section className="rounded-2xl bg-[#13294B] p-5 sm:p-6 text-white shadow-sm">
          <p className="text-sm font-bold text-[#C7D7EE]">{resource.tip.title}</p>
          <p className="mt-1.5 text-sm sm:text-base leading-relaxed text-white">
            {resource.tip.body}
          </p>
        </section>
      )}
    </div>
  );
}
