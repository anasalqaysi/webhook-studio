import { NextRequest, NextResponse } from "next/server";
import {
  handleIncomingWebhook,
  handleWebhookVerification,
} from "@/lib/engine/processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/webhooks/whatsapp (Placeholder — uses unified Adapter Pattern pipeline)
 */
export async function GET(request: NextRequest) {
  const result = await handleWebhookVerification(
    "whatsapp",
    request.nextUrl.searchParams
  );

  return new NextResponse(result.body, {
    status: result.status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

/**
 * POST /api/webhooks/whatsapp (Placeholder — ready for WhatsApp Cloud API adapter)
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const result = await handleIncomingWebhook(
      "whatsapp",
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
          error instanceof Error ? error.message : "خطأ في معالجة ويب هوك واتساب.",
      },
      { status: 500 }
    );
  }
}
