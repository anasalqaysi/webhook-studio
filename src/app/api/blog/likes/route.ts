import crypto from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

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

function isAuthorized(request: NextRequest): boolean {
  const expectedKey = process.env.AUTOMATION_API_KEY?.trim() ?? "";
  if (!expectedKey) return true;
  const provided = extractApiKey(request);
  return Boolean(provided && timingSafeMatch(provided, expectedKey));
}

function toDocId(key: string): string {
  return key.replace(":", "__");
}

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key")?.trim();

  if (!isFirebaseConfigured()) {
    return key
      ? NextResponse.json({ key, count: 0 })
      : NextResponse.json({ counts: {} });
  }

  try {
    const db = getFirestoreAdmin();

    if (key) {
      if (!SAFE_KEY_RE.test(key)) {
        return NextResponse.json({ error: "معرّف غير صالح." }, { status: 400 });
      }
      const doc = await db
        .collection(COLLECTIONS.BLOG_LIKES)
        .doc(toDocId(key))
        .get();
      const count = Math.max(0, Number(doc.data()?.count ?? 0));
      return NextResponse.json({ key, count });
    }

    const snap = await db.collection(COLLECTIONS.BLOG_LIKES).get();
    const counts: Record<string, number> = {};
    for (const doc of snap.docs) {
      const data = doc.data();
      const itemKey = String(data.key ?? doc.id.replace("__", ":"));
      counts[itemKey] = Math.max(0, Number(data.count ?? 0));
    }
    return NextResponse.json({ counts });
  } catch {
    return key
      ? NextResponse.json({ key, count: 0 })
      : NextResponse.json({ counts: {} });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  }

  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      key?: unknown;
      delta?: unknown;
    };

    const key = String(body.key ?? "").trim();
    const delta = body.delta === -1 ? -1 : 1;

    if (!SAFE_KEY_RE.test(key)) {
      return NextResponse.json(
        { error: "معرّف المحتوى غير صالح." },
        { status: 400 }
      );
    }

    const [kind, slug] = key.split(":");
    const db = getFirestoreAdmin();
    const docRef = db.collection(COLLECTIONS.BLOG_LIKES).doc(toDocId(key));

    const updatedCount = await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const current = Math.max(0, Number(snap.data()?.count ?? 0));
      const next = Math.max(0, current + delta);
      tx.set(
        docRef,
        {
          key,
          kind,
          slug,
          count: next,
          updated_at: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return next;
    });

    return NextResponse.json({ ok: true, key, count: updatedCount });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "تعذر تحديث الإعجاب.",
      },
      { status: 500 }
    );
  }
}
