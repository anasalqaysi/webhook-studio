import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "شروط الاستخدام | Terms of Service — Anas Insights",
  description:
    "شروط الاستخدام لتطبيق التحليلات الشخصية Anas Insights.",
};

export default function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <header className="border-b border-slate-200 pb-4">
          <h1 className="text-xl font-bold text-slate-900">
            شروط الاستخدام — Anas Insights
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            آخر تحديث: 25 ديسمبر 2026
          </p>
        </header>

        <div className="space-y-3 text-sm leading-7 text-slate-700">
          <p>
            تطبيق <strong>Anas Insights</strong> هو أداة تحليلات داخلية خاصة
            بإدارة ومتابعة أداء حسابات <strong>أنس القيسي</strong> الشخصية على
            منصة TikTok عبر واجهة TikTok Display API v2 الرسمية.
          </p>
          <h2 className="text-base font-semibold text-slate-900 pt-2">
            نطاق الاستخدام
          </h2>
          <ul className="list-disc list-inside space-y-1">
            <li>
              التطبيق مخصص للاستخدام الشخصي للمالك فقط، ولا يُقدَّم كخدمة عامة
              أو تجارية للغير.
            </li>
            <li>
              يتم الوصول فقط إلى الحسابات التي يربطها المالك صراحةً عبر تسجيل
              الدخول الرسمي (TikTok Login Kit OAuth v2).
            </li>
            <li>
              يلتزم التطبيق بجميع سياسات وإرشادات مطوري TikTok ولا يقوم بالنشر
              التلقائي أو التعديل على الحسابات.
            </li>
          </ul>
          <h2 className="text-base font-semibold text-slate-900 pt-2">
            إخلاء المسؤولية والتواصل
          </h2>
          <p>
            تُعرض الأرقام والإحصائيات كما ترد من واجهة TikTok الرسمية بدون أي
            ضمانات خارج ما توفره المنصة. يمكن التواصل عبر:{" "}
            <a
              href="https://anasalqaysi.me"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0F2942] underline font-medium"
            >
              https://anasalqaysi.me
            </a>
          </p>
        </div>
      </section>

      <section
        dir="ltr"
        lang="en"
        className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 text-left"
      >
        <header className="border-b border-slate-200 pb-4">
          <h2 className="text-xl font-bold text-slate-900">
            Terms of Service — Anas Insights
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Last updated: December 25, 2026
          </p>
        </header>

        <div className="space-y-3 text-sm leading-7 text-slate-700">
          <p>
            <strong>Anas Insights</strong> is an internal analytics tool built
            and operated solely for <strong>Anas Alqaysi</strong> to monitor
            personally owned TikTok accounts through the official TikTok Display
            API v2.
          </p>
          <h3 className="text-base font-semibold text-slate-900 pt-2">
            Scope of Use
          </h3>
          <ul className="list-disc list-inside space-y-1">
            <li>
              The application is strictly for private, owner-authorized use and
              is not offered as a public or commercial service.
            </li>
            <li>
              Access is granted exclusively via official TikTok Login Kit OAuth
              v2 authorization for read-only profile and video metrics.
            </li>
            <li>
              The application adheres to all TikTok Developer Guidelines and
              does not post, modify, or automate actions on connected accounts.
            </li>
          </ul>
          <h3 className="text-base font-semibold text-slate-900 pt-2">
            Disclaimer &amp; Contact
          </h3>
          <p>
            Metrics are displayed as returned by the official TikTok API on an
            &quot;as is&quot; basis. For inquiries, visit:{" "}
            <a
              href="https://anasalqaysi.me"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0F2942] underline font-medium"
            >
              https://anasalqaysi.me
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
