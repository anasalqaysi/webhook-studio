import crypto from "crypto";
import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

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

function getTodayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function sanitizePath(raw: unknown): string {
  const value = String(raw ?? "/").trim().split("?")[0].slice(0, 140);
  if (!value.startsWith("/")) return "/";
  return value.length > 1 ? value.replace(/\/+$/, "") : "/";
}

function sanitizeToken(raw: unknown, fallback: string): string {
  const clean = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 32);
  return clean || fallback;
}

function sanitizeCountry(raw: unknown): string {
  const clean = String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 2);
  return clean.length === 2 ? clean : "UN";
}

interface DayDoc {
  date?: string;
  views?: number;
  unique_visitors?: number;
  pages?: Record<string, number>;
  sources?: Record<string, number>;
  devices?: Record<string, number>;
  countries?: Record<string, number>;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
  }

  if (!isFirebaseConfigured()) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  try {
    const body = (await request.json()) as {
      path?: unknown;
      source?: unknown;
      device?: unknown;
      country?: unknown;
      is_unique_today?: unknown;
    };

    const pagePath = sanitizePath(body.path);
    const source = sanitizeToken(body.source, "direct");
    const device = body.device === "mobile" ? "mobile" : "desktop";
    const country = sanitizeCountry(body.country);
    const isUniqueToday = Boolean(body.is_unique_today);

    const dateKey = getTodayUtcKey();
    const db = getFirestoreAdmin();
    const docRef = db
      .collection(COLLECTIONS.BLOG_ANALYTICS)
      .doc(`day_${dateKey}`);

    // Ensure base doc exists, then use FieldPath for safe map keys (paths contain `/`)
    await docRef.set(
      {
        date: dateKey,
        updated_at: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    const updates: Array<[FieldPath | string, unknown]> = [
      ["views", FieldValue.increment(1)],
      [new FieldPath("pages", pagePath), FieldValue.increment(1)],
      [new FieldPath("sources", source), FieldValue.increment(1)],
      [new FieldPath("devices", device), FieldValue.increment(1)],
      [new FieldPath("countries", country), FieldValue.increment(1)],
    ];

    if (isUniqueToday) {
      updates.push(["unique_visitors", FieldValue.increment(1)]);
    }

    // Firestore update accepts alternating field, value arguments
    const flatArgs: unknown[] = [];
    for (const [field, value] of updates) {
      flatArgs.push(field, value);
    }

    await (
      docRef.update as (...args: unknown[]) => Promise<FirebaseFirestore.WriteResult>
    )(...flatArgs);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "تعذر تسجيل الزيارة.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const daysParam = Number(request.nextUrl.searchParams.get("days") ?? "30");
  const days = daysParam === 7 || daysParam === 90 ? daysParam : 30;

  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const db = getFirestoreAdmin();

    // Build chronological list of date keys for the selected range
    const dateKeys: string[] = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)
      );
      dateKeys.push(d.toISOString().slice(0, 10));
    }

    const startDate = dateKeys[0];

    const [analyticsSnap, likesSnap] = await Promise.all([
      db
        .collection(COLLECTIONS.BLOG_ANALYTICS)
        .where("date", ">=", startDate)
        .get(),
      db.collection(COLLECTIONS.BLOG_LIKES).get(),
    ]);

    const dayMap = new Map<string, DayDoc>();
    for (const doc of analyticsSnap.docs) {
      const data = doc.data() as DayDoc;
      if (data.date) dayMap.set(data.date, data);
    }

    const likesByPath = new Map<string, number>();
    let totalLikes = 0;
    for (const doc of likesSnap.docs) {
      const data = doc.data();
      const count = Math.max(0, Number(data.count ?? 0));
      totalLikes += count;
      const kind = String(data.kind ?? "");
      const slug = String(data.slug ?? "");
      if (kind && slug) {
        likesByPath.set(`/${kind}/${slug}`, count);
      }
    }

    let totalViews = 0;
    let totalUniqueVisitors = 0;
    const pageTotals = new Map<string, number>();
    const sourceTotals = new Map<string, number>();
    const deviceTotals = new Map<string, number>();
    const countryTotals = new Map<string, number>();

    const daily = dateKeys.map((date) => {
      const doc = dayMap.get(date);
      const views = Number(doc?.views ?? 0);
      const uniqueVisitors = Number(doc?.unique_visitors ?? 0);
      totalViews += views;
      totalUniqueVisitors += uniqueVisitors;

      if (doc?.pages) {
        for (const [k, v] of Object.entries(doc.pages)) {
          pageTotals.set(k, (pageTotals.get(k) ?? 0) + Number(v ?? 0));
        }
      }
      if (doc?.sources) {
        for (const [k, v] of Object.entries(doc.sources)) {
          sourceTotals.set(k, (sourceTotals.get(k) ?? 0) + Number(v ?? 0));
        }
      }
      if (doc?.devices) {
        for (const [k, v] of Object.entries(doc.devices)) {
          deviceTotals.set(k, (deviceTotals.get(k) ?? 0) + Number(v ?? 0));
        }
      }
      if (doc?.countries) {
        for (const [k, v] of Object.entries(doc.countries)) {
          countryTotals.set(k, (countryTotals.get(k) ?? 0) + Number(v ?? 0));
        }
      }

      return { date, views, uniqueVisitors };
    });

    const todayDoc = dayMap.get(getTodayUtcKey());

    const topPages = Array.from(pageTotals.entries())
      .map(([path, views]) => ({
        path,
        views,
        likes: likesByPath.get(path) ?? 0,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 15);

    const sources = Array.from(sourceTotals.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count);

    const devices = {
      mobile: deviceTotals.get("mobile") ?? 0,
      desktop: deviceTotals.get("desktop") ?? 0,
    };

    const countries = Array.from(countryTotals.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return NextResponse.json({
      days,
      summary: {
        totalViews,
        totalUniqueVisitors,
        todayViews: Number(todayDoc?.views ?? 0),
        todayUniqueVisitors: Number(todayDoc?.unique_visitors ?? 0),
        totalLikes,
      },
      daily,
      topPages,
      sources,
      devices,
      countries,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "تعذر جلب تحليلات المدونة.",
      },
      { status: 500 }
    );
  }
}
