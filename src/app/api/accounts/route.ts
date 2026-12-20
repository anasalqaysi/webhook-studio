import { NextRequest, NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import { maskToken } from "@/lib/utils/security";
import type {
  AccountRecord,
  ChannelPlatform,
  PublicAccountRecord,
} from "@/types/domain";

export const dynamic = "force-dynamic";

const ALLOWED_PLATFORMS: ChannelPlatform[] = [
  "instagram",
  "messenger",
  "whatsapp",
  "telegram",
];

function toPublicAccount(row: AccountRecord): PublicAccountRecord {
  return {
    id: row.id,
    platform: row.platform,
    account_name: row.account_name,
    platform_account_id: row.platform_account_id,
    access_token_masked: maskToken(row.access_token),
    verify_token: row.verify_token,
    is_active: row.is_active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function GET() {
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
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.ACCOUNTS)
      .orderBy("created_at", "desc")
      .get();

    const accounts: PublicAccountRecord[] = snap.docs.map((doc) =>
      toPublicAccount({
        id: doc.id,
        ...(doc.data() as Omit<AccountRecord, "id">),
      })
    );

    return NextResponse.json({
      configured: true,
      data: accounts,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "تعذر جلب الحسابات المربوطة.",
      },
      { status: 500 }
    );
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
    const body = (await request.json()) as Partial<AccountRecord>;

    if (
      !body.platform ||
      !ALLOWED_PLATFORMS.includes(body.platform) ||
      !body.account_name?.trim() ||
      !body.platform_account_id?.trim() ||
      !body.access_token?.trim() ||
      !body.verify_token?.trim()
    ) {
      return NextResponse.json(
        {
          error:
            "جميع الحقول مطلوبة: المنصة، اسم الحساب، معرف الحساب، التوكن، ورمز التحقق.",
        },
        { status: 400 }
      );
    }

    const db = getFirestoreAdmin();
    const platformAccountId = body.platform_account_id.trim();

    // Prevent duplicate (platform, platform_account_id)
    const duplicateSnap = await db
      .collection(COLLECTIONS.ACCOUNTS)
      .where("platform", "==", body.platform)
      .where("platform_account_id", "==", platformAccountId)
      .limit(1)
      .get();

    if (!duplicateSnap.empty) {
      return NextResponse.json(
        { error: "هذا الحساب مربوط مسبقاً لنفس المنصة." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const recordData: Omit<AccountRecord, "id"> = {
      platform: body.platform,
      account_name: body.account_name.trim(),
      platform_account_id: platformAccountId,
      access_token: body.access_token.trim(),
      verify_token: body.verify_token.trim(),
      is_active: body.is_active ?? true,
      created_at: now,
      updated_at: now,
    };

    const docRef = await db.collection(COLLECTIONS.ACCOUNTS).add(recordData);

    return NextResponse.json(
      { data: toPublicAccount({ id: docRef.id, ...recordData }) },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "فشل حفظ بيانات الحساب.",
      },
      { status: 500 }
    );
  }
}
