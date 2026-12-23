"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  FileText,
  GraduationCap,
  KanbanSquare,
  LayoutDashboard,
  Lightbulb,
  Link2,
  Menu,
  SlidersHorizontal,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const COMPANY_NAV_ITEMS: NavItem[] = [
  { href: "/approvals", label: "بوابة الاعتماد والطابور", icon: CheckCircle2 },
  { href: "/office", label: "المكتب الافتراضي", icon: Building2 },
  { href: "/tasks", label: "لوحة المهام", icon: KanbanSquare },
  { href: "/ideas", label: "راصد الأفكار", icon: Lightbulb },
  { href: "/crm", label: "علاقات العملاء CRM", icon: Users },
  { href: "/knowledge", label: "خزانة المعرفة", icon: BookOpen },
];

const CHANNELS_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/insights", label: "إحصائيات إنستقرام", icon: BarChart3 },
  { href: "/automations", label: "إدارة الأتمتة", icon: SlidersHorizontal },
  { href: "/logs", label: "السجلات المباشرة", icon: Activity },
  { href: "/course-waitlist", label: "استبيان الدورة", icon: GraduationCap },
  { href: "/blog-content", label: "محتوى المدونة", icon: FileText },
  { href: "/blog-analytics", label: "تحليلات المدونة", icon: TrendingUp },
  { href: "/connections", label: "الإعدادات والربط", icon: Link2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderNavGroup = (title: string, items: NavItem[]) => (
    <div className="space-y-1">
      <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-slate-400">
        {title}
      </p>
      {items.map((item) => {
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
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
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
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-white border-b border-slate-200 px-4 h-14">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0F2942] text-white font-mono text-xs font-medium">
            OS
          </span>
          <span className="text-sm font-semibold text-slate-900">
            Anas Company OS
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
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#0F2942] text-white font-mono text-xs font-semibold">
            OS
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              Anas Company OS
            </p>
            <p className="text-xs text-slate-500 truncate">
              مقر الشركة الافتراضية
            </p>
          </div>
        </div>

        <nav
          className="p-3 space-y-4 flex-1 overflow-y-auto"
          aria-label="التنقل الرئيسي"
        >
          {renderNavGroup("الشركة الافتراضية", COMPANY_NAV_ITEMS)}
          <div className="border-t border-slate-100 pt-2">
            {renderNavGroup("القنوات والمنصات", CHANNELS_NAV_ITEMS)}
          </div>
        </nav>

        <div className="hidden lg:block p-4 border-t border-slate-200">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-xs font-medium text-slate-800">
              بنية موحدة · صفر هدر
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              استضافة Vercel واحدة · Firebase واحد
            </p>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>
    </div>
  );
}
