import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const DOC_ID = "visibility";
const SAFE_KEY_RE = /^(blog|go):[a-zA-Z0-9_-]+$/;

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

export async function GET(request: NextRequest) {
  const expectedKey = process.env.AUTOMATION_API_KEY?.trim() ?? "";
  if (expectedKey) {
    const provided = extractApiKey(request);
    if (!provided || !timingSafeMatch(provided, expectedKey)) {
      return NextResponse.json(
        { error: "غير مصرح: مفتاح الـ API غير صحيح." },
        { status: 401 }
      );
    }
  }

  if (!isFirebaseConfigured()) {
    return NextResponse.json({ hidden: [] });
  }

  try {
    const db = getFirestoreAdmin();
    const doc = await db.collection(COLLECTIONS.BLOG_SETTINGS).doc(DOC_ID).get();
    const data = doc.data() as { hidden?: unknown } | undefined;
    const hidden = Array.isArray(data?.hidden)
      ? data.hidden.map(String)
      : [];

    return NextResponse.json({ hidden });
  } catch {
    return NextResponse.json({ hidden: [] });
  }
}

export async function POST(request: NextRequest) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      key?: unknown;
      visible?: unknown;
    };

    const key = String(body.key ?? "").trim();
    const visible = Boolean(body.visible);

    if (!SAFE_KEY_RE.test(key)) {
      return NextResponse.json(
        { error: "معرّف المحتوى غير صالح." },
        { status: 400 }
      );
    }

    const db = getFirestoreAdmin();
    const docRef = db.collection(COLLECTIONS.BLOG_SETTINGS).doc(DOC_ID);
    const snap = await docRef.get();
    const existing = snap.data() as { hidden?: unknown } | undefined;
    const set = new Set<string>(
      Array.isArray(existing?.hidden) ? existing.hidden.map(String) : []
    );

    if (visible) {
      set.delete(key);
    } else {
      set.add(key);
    }

    const hidden = Array.from(set).sort();
    await docRef.set(
      {
        hidden,
        updated_at: new Date().toISOString(),
      },
      { merge: true }
    );

    return NextResponse.json({ ok: true, key, visible, hidden });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "تعذر تحديث حالة الظهور.",
      },
      { status: 500 }
    );
  }
}
