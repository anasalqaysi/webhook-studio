"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Link2,
  Menu,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useState } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/insights", label: "إحصائيات إنستقرام", icon: BarChart3 },
  { href: "/automations", label: "إدارة الأتمتة", icon: SlidersHorizontal },
  { href: "/logs", label: "السجلات المباشرة", icon: Activity },
  { href: "/course-waitlist", label: "استبيان الدورة", icon: GraduationCap },
  { href: "/blog-content", label: "محتوى المدونة", icon: FileText },
  { href: "/connections", label: "الإعدادات والربط", icon: Link2 },
  { href: "/r", label: "صفحة الموارد العامة", icon: BookOpen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (pathname.startsWith("/r")) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-white border-b border-slate-200 px-4 h-14">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0F2942] text-white font-mono text-xs font-medium">
            AR
          </span>
          <span className="text-sm font-semibold text-slate-900">
            منصة الردود التلقائية
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors duration-150"
          aria-label="فتح القائمة"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? "block" : "hidden"
        } lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-b lg:border-b-0 lg:border-e border-slate-200`}
      >
        <div className="hidden lg:flex items-center gap-3 px-5 h-16 border-b border-slate-200">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#0F2942] text-white font-mono text-xs font-medium">
            AR
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              منصة الردود التلقائية
            </p>
            <p className="text-xs text-slate-500 truncate">
              متعددة القنوات والويب هوك
            </p>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1" aria-label="التنقل الرئيسي">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#0F2942] text-white"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-white" : "text-slate-500"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-slate-200">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-xs font-medium text-slate-800">
              القناة النشطة حالياً
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Instagram Graph API
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              جاهز للتوسع: WhatsApp · Telegram · Messenger
            </p>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-7">
          {children}
        </div>
      </main>
    </div>
  );
}
