import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type { OverviewStats, WebhookLogRecord } from "@/types/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "لم يتم ضبط متغيرات Firebase بعد. أضف FIREBASE_PROJECT_ID و FIREBASE_CLIENT_EMAIL و FIREBASE_PRIVATE_KEY في .env.local.",
      },
      { status: 503 }
    );
  }

  try {
    const db = getFirestoreAdmin();

    const [
      sentSnap,
      failedSnap,
      ignoredSnap,
      activeAutoSnap,
      accountsSnap,
      recentLogsSnap,
    ] = await Promise.all([
      db
        .collection(COLLECTIONS.WEBHOOK_LOGS)
        .where("status", "==", "sent")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.WEBHOOK_LOGS)
        .where("status", "==", "failed")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.WEBHOOK_LOGS)
        .where("status", "==", "ignored")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.AUTOMATIONS)
        .where("is_active", "==", true)
        .count()
        .get(),
      db
        .collection(COLLECTIONS.ACCOUNTS)
        .where("is_active", "==", true)
        .count()
        .get(),
      db
        .collection(COLLECTIONS.WEBHOOK_LOGS)
        .orderBy("created_at", "desc")
        .limit(25)
        .get(),
    ]);

    const totalSent = sentSnap.data().count;
    const totalFailed = failedSnap.data().count;
    const totalIgnored = ignoredSnap.data().count;
    const attempted = totalSent + totalFailed;
    const successRate =
      attempted > 0 ? Math.round((totalSent / attempted) * 1000) / 10 : 0;

    const recentLogs: WebhookLogRecord[] = recentLogsSnap.docs
      .map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<WebhookLogRecord, "id">),
      }))
      .filter(
        (log) => log.error_message !== "تم تجاهل تعليق صادر من نفس الحساب."
      )
      .slice(0, 8);

    const payload: OverviewStats = {
      total_sent: totalSent,
      total_failed: totalFailed,
      total_ignored: totalIgnored,
      success_rate: successRate,
      active_automations: activeAutoSnap.data().count,
      connected_accounts: accountsSnap.data().count,
      recent_logs: recentLogs,
    };

    return NextResponse.json({ configured: true, data: payload });
  } catch (error) {
    return NextResponse.json(
      {
        configured: true,
        error:
          error instanceof Error
            ? error.message
            : "فشل تحميل إحصائيات النظرة العامة.",
      },
      { status: 500 }
    );
  }
}
