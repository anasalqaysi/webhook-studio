import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "موارد أنس القيسي | برمجة و AI",
  description:
    "مكتبة البرومبتات، القوالب، وخرائط البرمجة المجانية من حساب أنس القيسي | برمجة و AI.",
};

export default function ResourcesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="min-h-screen flex flex-col bg-[#E6ECF4] text-[#0F172A]"
      style={{
        backgroundImage:
          "radial-gradient(rgba(19, 41, 75, 0.085) 1.25px, transparent 1.25px)",
        backgroundSize: "30px 30px",
      }}
    >
      {/* Minimal Brand Header */}
      <header className="sticky top-0 z-20 border-b border-[#CBD5E1] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/r"
            className="inline-flex items-center gap-2.5 rounded-full border border-[#B4C2D6] bg-white px-3.5 py-1.5 shadow-xs hover:border-[#13294B] transition-colors"
            dir="ltr"
          >
            <svg className="h-5 w-5" viewBox="0 0 128 128" fill="none">
              <path
                d="M24 36 L58 64 L24 92"
                stroke="#9EB4D2"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x="66"
                y="80"
                width="40"
                height="14"
                rx="4.5"
                fill="#13294B"
              />
            </svg>
            <span className="text-sm font-bold text-[#0F172A]" dir="rtl">
              أنس القيسي
            </span>
          </Link>

          <Link
            href="/r"
            className="text-xs sm:text-sm font-semibold text-[#13294B] hover:underline"
          >
            كل الموارد
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 sm:px-6 py-8">
        {children}
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#CBD5E1] bg-white/90">
        <div className="mx-auto flex max-w-3xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-5 text-xs text-[#475569]">
          <p className="font-medium">أنس القيسي | برمجة و AI</p>
          <div className="flex items-center gap-4" dir="ltr">
            <a
              href="https://www.instagram.com/anasalqaysi.cs/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono font-semibold text-[#13294B] hover:underline"
            >
              Instagram @anasalqaysi.cs
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
