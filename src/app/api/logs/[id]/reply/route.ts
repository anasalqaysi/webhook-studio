import { NextRequest, NextResponse } from "next/server";
import { getChannelAdapter } from "@/lib/adapters/registry";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import type {
  AccountRecord,
  AutomationRecord,
  WebhookLogRecord,
  WebhookLogStatus,
} from "@/types/domain";

export const dynamic = "force-dynamic";

interface ManualReplyRequestBody {
  mode: "automation" | "custom";
  automation_id?: string;
  include_public_reply?: boolean;
  dm_message?: string;
  dm_button_text?: string | null;
  dm_button_url?: string | null;
  public_comment_reply?: string | null;
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json(
      { error: "إعدادات Firebase غير مكتملة." },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Partial<ManualReplyRequestBody>;

    const db = getFirestoreAdmin();
    const logRef = db.collection(COLLECTIONS.WEBHOOK_LOGS).doc(id);
    const logSnap = await logRef.get();

    if (!logSnap.exists) {
      return NextResponse.json(
        { error: "لم يتم العثور على سجل التعليق المطلوب." },
        { status: 404 }
      );
    }

    const logData = logSnap.data() as Omit<WebhookLogRecord, "id">;
    const log: WebhookLogRecord = { id: logSnap.id, ...logData };

    if (log.status === "sent") {
      return NextResponse.json(
        { error: "تم إرسال رد لهذا التعليق مسبقاً." },
        { status: 409 }
      );
    }

    if (!log.account_id) {
      return NextResponse.json(
        { error: "لا يمكن الرد على هذا السجل لعدم ارتباطه بحساب نشط." },
        { status: 400 }
      );
    }

    const accSnap = await db
      .collection(COLLECTIONS.ACCOUNTS)
      .doc(log.account_id)
      .get();

    if (!accSnap.exists) {
      return NextResponse.json(
        { error: "الحساب المرتبط بهذا التعليق غير موجود." },
        { status: 404 }
      );
    }

    const account: AccountRecord = {
      id: accSnap.id,
      ...(accSnap.data() as Omit<AccountRecord, "id">),
    };

    let dmMessage = "";
    let buttonText: string | null = null;
    let buttonUrl: string | null = null;
    let publicCommentReply: string | null = null;
    let usedAutomationId: string | null = null;

    if (body.mode === "automation") {
      if (!body.automation_id) {
        return NextResponse.json(
          { error: "يرجى اختيار قاعدة الأتمتة المراد إرسالها." },
          { status: 400 }
        );
      }

      const autoSnap = await db
        .collection(COLLECTIONS.AUTOMATIONS)
        .doc(body.automation_id)
        .get();

      if (!autoSnap.exists) {
        return NextResponse.json(
          { error: "قاعدة الأتمتة المختارة غير موجودة." },
          { status: 404 }
        );
      }

      const rule = autoSnap.data() as Omit<AutomationRecord, "id">;
      dmMessage = rule.dm_message;
      buttonText = rule.dm_button_text ?? null;
      buttonUrl = rule.dm_button_url ?? null;
      publicCommentReply =
        body.include_public_reply === false
          ? null
          : (rule.public_comment_reply ?? null);
      usedAutomationId = autoSnap.id;
    } else if (body.mode === "custom") {
      dmMessage = body.dm_message?.trim() ?? "";
      buttonText = body.dm_button_text?.trim() || null;
      buttonUrl = body.dm_button_url?.trim() || null;
      publicCommentReply = body.public_comment_reply?.trim() || null;

      if (!dmMessage) {
        return NextResponse.json(
          { error: "نص الرسالة الخاصة (DM) مطلوب." },
          { status: 400 }
        );
      }

      if ((buttonText && !buttonUrl) || (!buttonText && buttonUrl)) {
        return NextResponse.json(
          { error: "عند إضافة زر للرسالة يجب تعبئة كل من نص الزر والرابط معاً." },
          { status: 400 }
        );
      }

      if (buttonUrl && !isValidUrl(buttonUrl)) {
        return NextResponse.json(
          { error: "رابط الزر يجب أن يبدأ بـ https:// أو http://" },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        { error: "نوع الرد غير صالح." },
        { status: 400 }
      );
    }

    const adapter = getChannelAdapter(log.platform);
    const replyResult = await adapter.sendReply(account, {
      eventId: log.event_id,
      recipientId: log.sender_id ?? null,
      dmMessage,
      buttonText,
      buttonUrl,
      publicCommentReply,
    });

    const finalStatus: WebhookLogStatus = replyResult.ok ? "sent" : "failed";
    const now = new Date().toISOString();

    const updates: Partial<Omit<WebhookLogRecord, "id">> = {
      status: finalStatus,
      automation_id: usedAutomationId,
      error_message: replyResult.ok ? null : (replyResult.error ?? "فشل إرسال الرد."),
      manual_reply: true,
      replied_at: now,
    };

    await logRef.update(updates);

    const updatedLog: WebhookLogRecord = {
      ...log,
      ...updates,
    };

    if (!replyResult.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: replyResult.error || "فشل إرسال الرد عبر المنصة.",
          data: updatedLog,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: updatedLog,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "حدث خطأ أثناء إرسال الرد.",
      },
      { status: 500 }
    );
  }
}
