import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type {
  ChannelPlatform,
  WebhookLogRecord,
  WebhookLogStatus,
} from "@/types/domain";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error: "إعدادات Firebase غير مكتملة.",
        data: [],
      },
      { status: 503 }
    );
  }

  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status") as WebhookLogStatus | null;
    const platform = searchParams.get("platform") as ChannelPlatform | null;
    const limitParam = Number(searchParams.get("limit") || "50");
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 200)
      : 50;

    const db = getFirestoreAdmin();
    let query: FirebaseFirestore.Query = db.collection(
      COLLECTIONS.WEBHOOK_LOGS
    );

    if (
      platform &&
      ["instagram", "messenger", "whatsapp", "telegram"].includes(platform)
    ) {
      query = query.where("platform", "==", platform);
    }
    if (status && ["sent", "failed", "ignored"].includes(status)) {
      query = query.where("status", "==", status);
    }

    const snap = await query
      .orderBy("created_at", "desc")
      .limit(limit)
      .get();

    const logs: WebhookLogRecord[] = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<WebhookLogRecord, "id">),
    }));

    return NextResponse.json({ configured: true, data: logs });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "فشل جلب سجلات الويب هوك.",
      },
      { status: 500 }
    );
  }
}
