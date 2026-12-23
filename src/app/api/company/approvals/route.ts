import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import { isElevenLabsConfigured } from "@/lib/company/elevenlabs";
import type {
  ApprovalItem,
  ApprovalItemType,
  ApprovalStatus,
  BrandChannel,
  ExecutionMode,
} from "@/types/company";

export const dynamic = "force-dynamic";

const VALID_TYPES = new Set<ApprovalItemType>([
  "video_script",
  "competitor_report",
  "skill_install",
  "site_review",
  "custom_request",
]);

const VALID_STATUSES = new Set<ApprovalStatus>([
  "pending_approval",
  "approved",
  "in_progress",
  "completed",
  "needs_revision",
  "rejected",
]);

const VALID_MODES = new Set<ExecutionMode>([
  "cloud_elevenlabs",
  "local_antigravity",
  "manual",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status");
  const typeFilter = searchParams.get("type");

  if (!isFirebaseConfigured()) {
    return NextResponse.json({
      items: [],
      firebaseConfigured: false,
      elevenLabsConfigured: isElevenLabsConfigured(),
    });
  }

  try {
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COMPANY_APPROVALS)
      .orderBy("updatedAt", "desc")
      .limit(100)
      .get();

    let items: ApprovalItem[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ApprovalItem, "id">),
    }));

    if (statusFilter && VALID_STATUSES.has(statusFilter as ApprovalStatus)) {
      items = items.filter((i) => i.status === statusFilter);
    }
    if (typeFilter && VALID_TYPES.has(typeFilter as ApprovalItemType)) {
      items = items.filter((i) => i.type === typeFilter);
    }

    return NextResponse.json({
      items,
      firebaseConfigured: true,
      elevenLabsConfigured: isElevenLabsConfigured(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل بوابة الاعتماد" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }

  try {
    const body = await request.json();

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json({ error: "العنوان مطلوب" }, { status: 400 });
    }

    const type: ApprovalItemType = VALID_TYPES.has(body.type)
      ? body.type
      : "custom_request";

    const status: ApprovalStatus = VALID_STATUSES.has(body.status)
      ? body.status
      : "pending_approval";

    const executionMode: ExecutionMode = VALID_MODES.has(body.executionMode)
      ? body.executionMode
      : type === "video_script"
      ? "cloud_elevenlabs"
      : "local_antigravity";

    const now = new Date().toISOString();
    const payload: Omit<ApprovalItem, "id"> = {
      type,
      title,
      summary: typeof body.summary === "string" ? body.summary.trim() : "",
      ...(typeof body.brand === "string" && body.brand.trim()
        ? { brand: body.brand.trim() as BrandChannel }
        : {}),
      createdBy:
        typeof body.createdBy === "string" && body.createdBy.trim()
          ? body.createdBy.trim()
          : "owner",
      status,
      executionMode,
      content: typeof body.content === "string" ? body.content.trim() : "",
      ...(typeof body.voiceScript === "string" && body.voiceScript.trim()
        ? { voiceScript: body.voiceScript.trim() }
        : {}),
      ...(typeof body.ownerNotes === "string" && body.ownerNotes.trim()
        ? { ownerNotes: body.ownerNotes.trim() }
        : {}),
      ...(body.metadata && typeof body.metadata === "object"
        ? { metadata: body.metadata }
        : {}),
      createdAt: now,
      updatedAt: now,
    };

    const db = getFirestoreAdmin();
    const ref = await db.collection(COLLECTIONS.COMPANY_APPROVALS).add(payload);

    return NextResponse.json(
      { item: { id: ref.id, ...payload } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل إنشاء الطلب" },
      { status: 500 }
    );
  }
}
