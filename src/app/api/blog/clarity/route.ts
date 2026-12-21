import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const CLARITY_PROJECT_ID = "zw4cdbvcf5";
const CLARITY_ENDPOINT =
  "https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=3";
const CACHE_DOC_ID = "clarity_cache";
const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours (keeps well under 10 req/day limit)

interface ClarityRawMetric {
  metricName?: string;
  information?: Array<Record<string, unknown>>;
}

interface ClaritySummary {
  sessions: number;
  distinctUsers: number;
  pagesPerSession: number;
  totalEngagementSec: number;
  activeEngagementSec: number;
  scrollDepthPct: number;
  deadClicks: number;
  rageClicks: number;
  quickbacks: number;
}

function toNum(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function parseClarityPayload(raw: ClarityRawMetric[]): ClaritySummary {
  const findMetric = (name: string) =>
    raw.find(
      (item) => (item.metricName ?? "").toLowerCase() === name.toLowerCase()
    )?.information?.[0] ?? {};

  const traffic = findMetric("Traffic");
  const engagement = findMetric("EngagementTime");
  const scroll = findMetric("ScrollDepth");
  const dead = findMetric("DeadClickCount");
  const rage = findMetric("RageClickCount");
  const quickback = findMetric("QuickbackClick");

  return {
    sessions: toNum(traffic.totalSessionCount),
    distinctUsers: toNum(traffic.distantUserCount ?? traffic.distinctUserCount),
    pagesPerSession: Number(toNum(traffic.pagesPerSessionPercentage).toFixed(1)),
    totalEngagementSec: Math.round(toNum(engagement.totalTime)),
    activeEngagementSec: Math.round(toNum(engagement.activeTime)),
    scrollDepthPct: Math.round(toNum(scroll.averageScrollDepth)),
    deadClicks: toNum(dead.subTotal ?? dead.sessionsCount),
    rageClicks: toNum(rage.subTotal ?? rage.sessionsCount),
    quickbacks: toNum(quickback.subTotal ?? quickback.sessionsCount),
  };
}

export async function GET(request: NextRequest) {
  const token = process.env.CLARITY_API_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({
      configured: false,
      projectId: CLARITY_PROJECT_ID,
      metrics: null,
    });
  }

  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";

  // 1. Check Firestore cache first to protect the 10 req/day Clarity quota
  if (isFirebaseConfigured()) {
    try {
      const db = getFirestoreAdmin();
      const cacheDoc = await db
        .collection(COLLECTIONS.BLOG_SETTINGS)
        .doc(CACHE_DOC_ID)
        .get();

      if (cacheDoc.exists) {
        const cached = cacheDoc.data() as {
          metrics?: ClaritySummary;
          updated_at?: string;
        };
        const updatedMs = cached.updated_at
          ? new Date(cached.updated_at).getTime()
          : 0;
        const ageMs = Date.now() - updatedMs;

        // Serve cache if fresh (< 3h), or if forceRefresh was requested within 15 min
        const minRefreshMs = 15 * 60 * 1000;
        if (
          cached.metrics &&
          ((!forceRefresh && ageMs < CACHE_TTL_MS) ||
            (forceRefresh && ageMs < minRefreshMs))
        ) {
          return NextResponse.json({
            configured: true,
            cached: true,
            projectId: CLARITY_PROJECT_ID,
            updatedAt: cached.updated_at,
            metrics: cached.metrics,
          });
        }
      }
    } catch {
      // Fall through to live fetch
    }
  }

  // 2. Fetch fresh insights from Microsoft Clarity Data Export API
  try {
    const res = await fetch(CLARITY_ENDPOINT, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const statusText = res.status === 429
        ? "تم الوصول للحد اليومي لـ Clarity API (10 طلبات/يوم). سيتم التحديث تلقائياً غداً."
        : `تعذر جلب بيانات Microsoft Clarity (رمز ${res.status}).`;

      return NextResponse.json(
        {
          configured: true,
          projectId: CLARITY_PROJECT_ID,
          error: statusText,
          metrics: null,
        },
        { status: res.status === 429 ? 429 : 502 }
      );
    }

    const raw = (await res.json()) as ClarityRawMetric[];
    const metrics = parseClarityPayload(Array.isArray(raw) ? raw : []);
    const updatedAt = new Date().toISOString();

    if (isFirebaseConfigured()) {
      try {
        const db = getFirestoreAdmin();
        await db
          .collection(COLLECTIONS.BLOG_SETTINGS)
          .doc(CACHE_DOC_ID)
          .set({ metrics, updated_at: updatedAt }, { merge: true });
      } catch {
        // Ignore cache write errors
      }
    }

    return NextResponse.json({
      configured: true,
      cached: false,
      projectId: CLARITY_PROJECT_ID,
      updatedAt,
      metrics,
    });
  } catch (error) {
    return NextResponse.json(
      {
        configured: true,
        projectId: CLARITY_PROJECT_ID,
        error:
          error instanceof Error
            ? error.message
            : "تعذر الاتصال بخدمة Microsoft Clarity.",
        metrics: null,
      },
      { status: 500 }
    );
  }
}
