import { NextRequest, NextResponse } from "next/server";
import { handleIncomingWebhook } from "@/lib/engine/processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/webhooks/telegram (Placeholder health endpoint)
 */
export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      platform: "telegram",
      status: "placeholder",
      message:
        "مسار تيليقرام جاهز للربط عبر POST مع ترويسة X-Telegram-Bot-Api-Secret-Token.",
    },
    { status: 200 }
  );
}

/**
 * POST /api/webhooks/telegram (Placeholder — uses unified Adapter Pattern pipeline)
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const result = await handleIncomingWebhook(
      "telegram",
      rawBody,
      request.headers
    );

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.httpStatus }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        status: "placeholder",
        processed: result.outcomes.length,
        outcomes: result.outcomes,
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "خطأ في معالجة ويب هوك تيليقرام.",
      },
      { status: 500 }
    );
  }
}
