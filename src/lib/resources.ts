export interface ResourceCodeBlock {
  id: string;
  title: string;
  badge?: string;
  hint?: string;
  content: string;
  dir?: "rtl" | "ltr";
}

export interface ResourceImage {
  src: string;
  alt: string;
  downloadName: string;
  caption?: string;
}

export interface ResourceCardItem {
  num: string;
  title: string;
  subtitle: string;
  tags?: string[];
}

export interface PublicResource {
  slug: string;
  keyword: string;
  episode: string;
  category: string;
  title: string;
  subtitle: string;
  image?: ResourceImage;
  codeBlocks?: ResourceCodeBlock[];
  cards?: ResourceCardItem[];
  tip?: {
    title: string;
    body: string;
  };
}

export const RESOURCES: PublicResource[] = [
  {
    slug: "plan",
    keyword: "خطة",
    episode: "الحلقة 02",
    category: "برومبت جاهز",
    title: "برومبت الثلاث ملفات لكود AI نظيف",
    subtitle:
      "انسخ هذا البرومبت والصقه في بداية أي محادثة جديدة مع Cursor أو Claude أو Antigravity قبل كتابة أي سطر كود.",
    codeBlocks: [
      {
        id: "plan-prompt",
        title: "البرومبت الجاهز للنسخ",
        badge: "3 FILES",
        hint: "استبدل [وصف مشروعك] بفكرتك باختصار واترك الـ AI يقود النقاش أولاً.",
        dir: "rtl",
        content: `قبل أن تكتب أي سطر كود، أريد منك العمل معي بمنهجية احترافية على 3 مراحل، وإنشاء 3 ملفات منظّمة في جذر المشروع:

1) ملف SPEC.md:
لا تبدأ البرمجة الآن. اسألني أولاً 5 أسئلة محددة لفهم فكرة المشروع، المستخدم المستهدف، التقنيات المناسبة، ونطاق النسخة الأولى، ثم لخّص المتطلبات بوضوح داخل SPEC.md.

2) ملف PLAN.md:
بعد اعتماد المتطلبات، قسّم المشروع إلى مراحل صغيرة ومستقلة (Phase 1, Phase 2, ...). حدّد لكل مرحلة الملفات التي ستُنشأ أو تُعدّل ومعيار نجاحها الواضح.

3) ملف CHECKLIST.md:
أضف قائمة اختبار لكل مرحلة (فحص البناء، اختبار الواجهات والأزرار، والتأكد من خلوّها من الأخطاء).

القاعدة الذهبية:
نفّذ مرحلة واحدة فقط في كل مرة، اختبر شغلك وتأكد أنه سليم 100%، ولا تنتقل للمرحلة التالية إلا بعد أن أقول لك «جاهز للمرحلة التالية».

فكرة المشروع باختصار: [اكتب فكرة مشروعك هنا]
ابدأ الآن بطرح الأسئلة لإنشاء SPEC.md.`,
      },
    ],
    cards: [
      {
        num: "01",
        title: "SPEC.md — فهم الفكرة قبل الكود",
        subtitle: "يمنع الـ AI من التخمين ويجبره يفهم متطلباتك بالضبط.",
        tags: ["نقاش", "متطلبات"],
      },
      {
        num: "02",
        title: "PLAN.md — خطة مقسّمة على مراحل",
        subtitle: "يحوّل المشروع الكبير إلى خطوات صغيرة سهلة المراجعة.",
        tags: ["تخطيط", "مراحل"],
      },
      {
        num: "03",
        title: "CHECKLIST.md — اختبار كل مرحلة",
        subtitle: "يضمن إن كل مرحلة شغّالة ونظيفة قبل الانتقال للتالية.",
        tags: ["اختبار", "0 Errors"],
      },
    ],
    tip: {
      title: "نصيحة سريعة",
      body: "إذا كبر المشروع وفتحت محادثة جديدة مع الـ AI، فقط اكتب له: «اقرأ SPEC.md و PLAN.md وكمّل من آخر مرحلة غير مكتملة».",
    },
  },
  {
    slug: "roadmap",
    keyword: "مسار",
    episode: "الحلقة 01",
    category: "خارطة وصورة قابلة للتحميل",
    title: "خارطة لغات البرمجة المختصرة",
    subtitle:
      "ما فيه شيء اسمه «أفضل لغة برمجة» — فيه اللغة الصح للمجال الصح. احفظ الخارطة بجودة عالية وابدأ بدون تشتت.",
    image: {
      src: "/resources/programming-roadmap.png",
      alt: "خارطة لغات البرمجة المختصرة حسب المجال — أنس القيسي",
      downloadName: "programming-languages-roadmap-anas.png",
      caption: "صورة عالية الدقة (2400×3200) جاهزة للحفظ في الجوال أو الرجوع لها لاحقاً.",
    },
    cards: [
      {
        num: "01",
        title: "مواقع الويب",
        subtitle: "ابدأ بالهيكل والتصميم ثم أضف الحركة والتفاعل والواجهات الحديثة.",
        tags: ["HTML / CSS", "JavaScript", "TypeScript"],
      },
      {
        num: "02",
        title: "تطبيقات الجوال",
        subtitle: "كود واحد للآيفون والأندرويد، أو لغة أصلية لكل نظام.",
        tags: ["Flutter (Dart)", "Swift", "Kotlin"],
      },
      {
        num: "03",
        title: "تطوير الألعاب",
        subtitle: "Unity بـ C# أسهل بداية، و Unreal بـ C++ للأداء العالي.",
        tags: ["C#", "C++"],
      },
      {
        num: "04",
        title: "الذكاء الاصطناعي والبيانات",
        subtitle: "اللغة المسيطرة بمكتبات جاهزة للتعلّم الآلي وتحليل البيانات.",
        tags: ["Python", "Pandas", "PyTorch"],
      },
      {
        num: "05",
        title: "السيرفرات وقواعد البيانات",
        subtitle: "للسيرفرات عالية التحمّل وتنظيم البيانات وحفظها بكفاءة.",
        tags: ["Go", "Rust", "SQL"],
      },
    ],
    tip: {
      title: "القاعدة الذهبية للمبتدئ",
      body: "اختر مجالاً واحداً فقط والتزم بلغة واحدة فيه أول 3 شهور، وابنِ فيها 3 مشاريع صغيرة بدل التنقل بين اللغات.",
    },
  },
  {
    slug: "agents",
    keyword: "AGENTS",
    episode: "الحلقة 04",
    category: "برومبت جاهز",
    title: "برومبت إنشاء ملف قواعد المشروع (AGENTS.md)",
    subtitle:
      "أوقف خراب الكود لما يكبر مشروعك — هذا البرومبت يخلّي الـ AI يفحص مشروعك ويكتب لك ملف قواعد يلتزم فيه بكل محادثة جديدة.",
    codeBlocks: [
      {
        id: "agents-prompt",
        title: "برومبت توليد AGENTS.md / RULES.md",
        badge: "AGENTS.md",
        hint: "افتح مشروعك الحالي والصق هذا الأمر للـ AI لينشئ لك الملف تلقائياً في جذر المشروع.",
        dir: "rtl",
        content: `افحص ملفات هذا المشروع بالكامل (بما في ذلك package.json وهيكل المجلدات وأسلوب الكود)، ثم أنشئ ملفاً في جذر المشروع باسم AGENTS.md (ونسخة RULES.md إذا لزم) يحتوي بوضوح واختصار على 3 أقسام فقط:

1) التقنيات والإصدارات المعتمدة (Tech Stack):
اذكر الإطار البرمجي، الإصدارات الفعلية للمكتبات، وأداة التنسيق حتى لا يتم خلط إصدارات أو مكتبات قديمة.

2) هيكل المجلدات (Folder Structure):
حدّد مكان الصفحات، المكوّنات، مسارات الـ API، والملفات المساعدة حتى يوضع كل ملف جديد في مكانه الصحيح.

3) القواعد والممنوعات (Rules & Don'ts):
- لا تعدّل أي ملف خارج نطاق الطلب المحدد.
- لا تثبّت أي مكتبة جديدة بدون استئذان مسبق.
- حافظ على أسلوب التسمية والتنسيق الحالي في المشروع.
- اختبر البناء (build/typecheck) بعد كل تعديل.

اجعل الملف مختصراً، مباشراً، وعملياً بحيث لا يستهلك ذاكرة السياق (Context Window).`,
      },
    ],
    cards: [
      {
        num: "01",
        title: "التقنيات والإصدارات",
        subtitle: "يمنع الـ AI من خلط مكتبات أو إصدارات قديمة وجديدة.",
        tags: ["Tech Stack"],
      },
      {
        num: "02",
        title: "هيكل المجلدات",
        subtitle: "يعرف مكان كل ملف ومكوّن بدون فوضى.",
        tags: ["Architecture"],
      },
      {
        num: "03",
        title: "ممنوعاتك وقواعدك",
        subtitle: "يوقف التعديلات العشوائية خارج نطاق طلبك.",
        tags: ["Guardrails"],
      },
    ],
    tip: {
      title: "متى تحدّث الملف؟",
      body: "كل ما تضيف مكتبة أساسية أو تغيّر قرار معماري مهم، اطلب من الـ AI يحدّث سطراً واحداً في AGENTS.md ليبقى دقيقاً دائماً.",
    },
  },
];

export function getResourceBySlug(slug: string): PublicResource | undefined {
  return RESOURCES.find((r) => r.slug.toLowerCase() === slug.toLowerCase());
}
