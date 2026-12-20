import { NextRequest, NextResponse } from "next/server";
import {
  handleIncomingWebhook,
  handleWebhookVerification,
} from "@/lib/engine/processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/webhooks/instagram
 * Handles Meta Webhook verification challenge (hub.mode, hub.verify_token, hub.challenge).
 */
export async function GET(request: NextRequest) {
  const result = await handleWebhookVerification(
    "instagram",
    request.nextUrl.searchParams
  );

  return new NextResponse(result.body, {
    status: result.status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

/**
 * POST /api/webhooks/instagram
 * Verifies X-Hub-Signature-256, deduplicates comment_id, matches automation rule,
 * and dispatches Private Reply + optional Public Comment Reply.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const result = await handleIncomingWebhook(
      "instagram",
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
      { ok: true, processed: result.outcomes.length, outcomes: result.outcomes },
      { status: 200 }
    );
  } catch (error) {
    console.error("[POST /api/webhooks/instagram] unexpected error:", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "حدث خطأ غير متوقع أثناء معالجة الويب هوك.",
      },
      { status: 500 }
    );
  }
}
