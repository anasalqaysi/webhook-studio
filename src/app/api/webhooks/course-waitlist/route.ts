import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

export interface CourseWaitlistEntry {
  id: string;
  name: string;
  contact: string;
  ai_level: string;
  tools: string[];
  other_tool?: string | null;
  blockers: string[];
  other_blocker?: string | null;
  suggested_price: string;
  requested_topic?: string | null;
  referral_code: string;
  early_bird_discount: number;
  source?: string;
  status: "new" | "contacted" | "enrolled";
  created_at: string;
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractApiKey(request: NextRequest): string {
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey) return headerKey;
  const auth = request.headers.get("authorization")?.trim() ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

export async function GET() {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة.", data: [] },
      { status: 503 }
    );
  }

  try {
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COURSE_WAITLIST)
      .orderBy("created_at", "desc")
      .limit(500)
      .get();

    const entries: CourseWaitlistEntry[] = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<CourseWaitlistEntry, "id">),
    }));

    return NextResponse.json({ data: entries });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "تعذر جلب بيانات استبيان الدورة.",
        data: [],
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const expectedKey = process.env.AUTOMATION_API_KEY?.trim() ?? "";
  if (expectedKey) {
    const providedKey = extractApiKey(request);
    if (!providedKey || !timingSafeMatch(providedKey, expectedKey)) {
      return NextResponse.json(
        { error: "غير مصرح: مفتاح الويب هوك غير صحيح." },
        { status: 401 }
      );
    }
  }

  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as Partial<CourseWaitlistEntry>;

    const name = String(body.name ?? "").trim();
    const contact = String(body.contact ?? "").trim();
    const ai_level = String(body.ai_level ?? "").trim();
    const tools = Array.isArray(body.tools)
      ? body.tools.map((t) => String(t).trim()).filter(Boolean)
      : [];
    const other_tool = body.other_tool ? String(body.other_tool).trim() : null;
    const blockers = Array.isArray(body.blockers)
      ? body.blockers.map((b) => String(b).trim()).filter(Boolean)
      : [];
    const other_blocker = body.other_blocker
      ? String(body.other_blocker).trim()
      : null;
    const suggested_price = String(body.suggested_price ?? "").trim();
    const requested_topic = body.requested_topic
      ? String(body.requested_topic).trim()
      : null;
    const referral_code = String(body.referral_code ?? "").trim();

    if (!name || !contact || !ai_level || !suggested_price) {
      return NextResponse.json(
        { error: "حقول مطلوبة ناقصة في الاستبيان." },
        { status: 400 }
      );
    }

    const db = getFirestoreAdmin();
    const now = new Date().toISOString();

    const record: Omit<CourseWaitlistEntry, "id"> = {
      name,
      contact,
      ai_level,
      tools,
      other_tool,
      blockers,
      other_blocker,
      suggested_price,
      requested_topic,
      referral_code: referral_code || `VIP-${Math.floor(100 + Math.random() * 900)}`,
      early_bird_discount: 25,
      source: body.source ? String(body.source) : "blog-course-page",
      status: "new",
      created_at: now,
    };

    const docRef = await db
      .collection(COLLECTIONS.COURSE_WAITLIST)
      .add(record);

    return NextResponse.json(
      {
        ok: true,
        id: docRef.id,
        referral_code: record.referral_code,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "تعذر حفظ بيانات الاستبيان.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const id = request.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "معرّف السجل مطلوب." }, { status: 400 });
    }
    const db = getFirestoreAdmin();
    await db.collection(COLLECTIONS.COURSE_WAITLIST).doc(id).delete();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "فشل حذف السجل." },
      { status: 500 }
    );
  }
}
