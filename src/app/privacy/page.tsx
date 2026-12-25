import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "سياسة الخصوصية | Privacy Policy — Anas Insights",
  description:
    "سياسة الخصوصية لتطبيق التحليلات الشخصية Anas Insights وربط TikTok Display API v2.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <header className="border-b border-slate-200 pb-4">
          <h1 className="text-xl font-bold text-slate-900">
            سياسة الخصوصية — Anas Insights
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            آخر تحديث: 25 ديسمبر 2026
          </p>
        </header>

        <div className="space-y-3 text-sm leading-7 text-slate-700">
          <p>
            تطبيق <strong>Anas Insights</strong> هو لوحة تحليلات شخصية داخلية
            خاصة بمالك الحساب (<strong>أنس القيسي</strong>)، ولا يُقدَّم كخدمة
            عامة لجمع بيانات الزوار أو المستخدمين الخارجيين.
          </p>
          <h2 className="text-base font-semibold text-slate-900 pt-2">
            البيانات التي نصل إليها عبر TikTok Display API v2
          </h2>
          <ul className="list-disc list-inside space-y-1">
            <li>
              <strong>معلومات الحساب الأساسية والملف الشخصي</strong>{" "}
              (<code dir="ltr" className="font-mono text-xs">user.info.basic</code>,{" "}
              <code dir="ltr" className="font-mono text-xs">user.info.profile</code>):
              الاسم الظاهر، اسم المستخدم، الصورة الرمزية، ورابط الحساب.
            </li>
            <li>
              <strong>إحصائيات الحساب</strong>{" "}
              (<code dir="ltr" className="font-mono text-xs">user.info.stats</code>):
              عدد المتابعين، إجمالي الإعجابات، وعدد الفيديوهات.
            </li>
            <li>
              <strong>قائمة الفيديوهات</strong>{" "}
              (<code dir="ltr" className="font-mono text-xs">video.list</code>):
              عنوان ووصف الفيديو، المدة، الرابط، وعدد المشاهدات والإعجابات والتعليقات والمشاركات.
            </li>
          </ul>
          <h2 className="text-base font-semibold text-slate-900 pt-2">
            استخدام البيانات وحمايتها
          </h2>
          <p>
            تُستخدم هذه البيانات حصراً لعرض الإحصائيات داخل لوحة التحكم الخاصة
            بالمالك على{" "}
            <code dir="ltr" className="font-mono text-xs">
              https://anas-auto-reply-dashboard.vercel.app
            </code>
            ، ولا يتم بيعها أو مشاركتها مع أي طرف ثالث. تُحفظ رموز الوصول
            (Access/Refresh Tokens) في قاعدة بيانات خاصة ومحمية (Firebase Cloud
            Firestore).
          </p>
          <h2 className="text-base font-semibold text-slate-900 pt-2">
            فصل الحساب وحذف البيانات
          </h2>
          <p>
            يمكن فصل أي حساب مربوط وحذف رموز الوصول الخاصة به فوراً من داخل
            صفحة <strong>إحصائيات تيك توك</strong> عبر زر «فصل الحساب»، أو إلغاء
            التفويض مباشرة من إعدادات الأمان في تطبيق TikTok.
          </p>
          <h2 className="text-base font-semibold text-slate-900 pt-2">
            التواصل
          </h2>
          <p>
            لأي استفسار حول الخصوصية أو حذف البيانات يمكن زيارة:{" "}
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
            Privacy Policy — Anas Insights
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Last updated: December 25, 2026
          </p>
        </header>

        <div className="space-y-3 text-sm leading-7 text-slate-700">
          <p>
            <strong>Anas Insights</strong> is a private, internal creator
            analytics dashboard owned and operated by{" "}
            <strong>Anas Alqaysi</strong> for personal account monitoring only.
            It does not collect or monetize third-party user data.
          </p>
          <h3 className="text-base font-semibold text-slate-900 pt-2">
            Data Accessed via TikTok Display API v2
          </h3>
          <ul className="list-disc list-inside space-y-1">
            <li>
              <strong>Basic profile info</strong> (
              <code className="font-mono text-xs">user.info.basic</code>,{" "}
              <code className="font-mono text-xs">user.info.profile</code>):
              display name, username, avatar URL, and profile link.
            </li>
            <li>
              <strong>Account statistics</strong> (
              <code className="font-mono text-xs">user.info.stats</code>):
              follower count, following count, total likes, and video count.
            </li>
            <li>
              <strong>Video list &amp; metrics</strong> (
              <code className="font-mono text-xs">video.list</code>): video
              title/description, duration, share URL, views, likes, comments,
              and shares.
            </li>
          </ul>
          <h3 className="text-base font-semibold text-slate-900 pt-2">
            Storage, Sharing &amp; Deletion
          </h3>
          <p>
            Data is used solely to display analytics inside the owner&apos;s
            dashboard at{" "}
            <code className="font-mono text-xs">
              https://anas-auto-reply-dashboard.vercel.app
            </code>
            . No data is sold, rented, or shared with third parties. OAuth
            tokens are stored securely in a private Firebase Cloud Firestore
            database. You may disconnect an account and permanently delete its
            stored tokens at any time using the Disconnect button inside the
            dashboard or by revoking access in TikTok security settings.
          </p>
          <h3 className="text-base font-semibold text-slate-900 pt-2">
            Contact
          </h3>
          <p>
            Website:{" "}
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
