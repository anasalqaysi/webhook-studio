import Link from "next/link";
import { ArrowLeft, FileCode2, Image as ImageIcon } from "lucide-react";
import { RESOURCES } from "@/lib/resources";

export default function ResourcesIndexPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#B4C2D6] bg-white p-6 sm:p-8 shadow-sm">
        <span className="inline-flex items-center rounded-full bg-[#13294B] px-3.5 py-1 text-xs font-semibold text-white">
          مكتبة الموارد المجانية
        </span>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-[#0F172A]">
          برومبتات، قوالب، وخرائط برمجة
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#475569]">
          كل الملفات والبرومبتات والصور المذكورة في مقاطع حساب «أنس القيسي | برمجة و AI» في مكان واحد، جاهزة للنسخ أو التحميل مباشرة.
        </p>
      </section>

      <div className="grid gap-4">
        {RESOURCES.map((item) => (
          <Link
            key={item.slug}
            href={`/r/${item.slug}`}
            className="group rounded-2xl border border-[#B4C2D6] bg-white p-5 sm:p-6 shadow-sm hover:border-[#13294B] transition-all"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE5F2] px-3 py-0.5 text-xs font-semibold text-[#13294B]">
                    {item.image ? (
                      <ImageIcon className="h-3.5 w-3.5" />
                    ) : (
                      <FileCode2 className="h-3.5 w-3.5" />
                    )}
                    {item.category}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {item.episode} · كلمة التعليق: {item.keyword}
                  </span>
                </div>

                <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] group-hover:text-[#13294B]">
                  {item.title}
                </h2>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {item.subtitle}
                </p>
              </div>

              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#13294B] group-hover:bg-[#13294B] group-hover:text-white transition-colors">
                <ArrowLeft className="h-4 w-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
