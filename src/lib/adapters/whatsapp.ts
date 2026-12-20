import type { AccountRecord } from "@/types/domain";
import { safeEqual, verifyMetaSignature } from "@/lib/utils/security";
import type {
  ChannelAdapter,
  NormalizedIncomingEvent,
  ReplyPayload,
  ReplyResult,
  WebhookVerificationResult,
} from "./types";

/**
 * Placeholder Adapter for WhatsApp Cloud API.
 * Ready to implement entry[].changes[].value.messages[] parsing and /messages sending.
 */
export class WhatsAppAdapter implements ChannelAdapter {
  readonly platform = "whatsapp" as const;

  verifyWebhook(
    params: URLSearchParams,
    validVerifyTokens: string[]
  ): WebhookVerificationResult {
    const mode = params.get("hub.mode");
    const token = params.get("hub.verify_token");
    const challenge = params.get("hub.challenge");

    if (mode !== "subscribe" || !token || !challenge) {
      return { valid: false, error: "معلمات تحقق واتساب غير مكتملة." };
    }

    const candidates = [...validVerifyTokens];
    if (process.env.WHATSAPP_VERIFY_TOKEN) {
      candidates.push(process.env.WHATSAPP_VERIFY_TOKEN);
    }

    const matched = candidates.some((c) => c.length > 0 && safeEqual(c, token));
    return matched
      ? { valid: true, challenge }
      : { valid: false, error: "رمز تحقق واتساب غير مطابق." };
  }

  verifySignature(rawBody: string, headers: Headers): boolean {
    const signature = headers.get("x-hub-signature-256");
    return verifyMetaSignature(
      rawBody,
      signature,
      process.env.WHATSAPP_APP_SECRET || process.env.META_APP_SECRET
    );
  }

  parseIncomingEvents(_payload: unknown): NormalizedIncomingEvent[] {
    // TODO: Parse WhatsApp Cloud API entry[].changes[].value.messages[]
    return [];
  }

  async sendReply(
    _account: AccountRecord,
    _payload: ReplyPayload
  ): Promise<ReplyResult> {
    return {
      ok: false,
      privateReplySent: false,
      publicReplySent: false,
      error: "محول WhatsApp Cloud API قيد التجهيز ولم يتم تفعيل الإرسال بعد.",
    };
  }
}
