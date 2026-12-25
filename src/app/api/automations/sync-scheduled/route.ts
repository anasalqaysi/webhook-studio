import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import { syncScheduledInstagramDraftsForAccount } from "@/lib/engine/sync-scheduled";
import type { AccountRecord } from "@/types/domain";

export const dynamic = "force-dynamic";

async function runSync() {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const db = getFirestoreAdmin();
    const accSnap = await db
      .collection(COLLECTIONS.ACCOUNTS)
      .where("platform", "==", "instagram")
      .where("is_active", "==", true)
      .get();

    const results = [];
    for (const doc of accSnap.docs) {
      const account: AccountRecord = {
        id: doc.id,
        ...(doc.data() as Omit<AccountRecord, "id">),
      };
      const res = await syncScheduledInstagramDraftsForAccount(account, {
        bypassCooldown: true,
      });
      results.push({
        account_id: account.id,
        account_name: account.account_name,
        ...res,
      });
    }

    const totalActivated = results.reduce(
      (sum, r) => sum + r.activated.length,
      0
    );

    return NextResponse.json({
      ok: true,
      total_activated: totalActivated,
      results,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "تعذر مزامنة الريلز المجدولة.",
      },
      { status: 500 }
    );
  }
}

export async function POST(_request: NextRequest) {
  return runSync();
}

export async function GET(_request: NextRequest) {
  return runSync();
}
