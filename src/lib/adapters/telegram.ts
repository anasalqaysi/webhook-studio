import type { AccountRecord } from "@/types/domain";
import { safeEqual } from "@/lib/utils/security";
import type {
  ChannelAdapter,
  NormalizedIncomingEvent,
  ReplyPayload,
  ReplyResult,
  WebhookVerificationResult,
} from "./types";

/**
 * Placeholder Adapter for Telegram Bot API.
 * Ready to implement update.message parsing and sendMessage / inline_keyboard replies.
 */
export class TelegramAdapter implements ChannelAdapter {
  readonly platform = "telegram" as const;

  verifyWebhook(
    _params: URLSearchParams,
    _validVerifyTokens: string[]
  ): WebhookVerificationResult {
    return {
      valid: false,
      error: "تيليقرام لا يستخدم GET hub.challenge؛ يتم التحقق عبر ترويسة X-Telegram-Bot-Api-Secret-Token.",
    };
  }

  verifySignature(_rawBody: string, headers: Headers): boolean {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const headerToken = headers.get("x-telegram-bot-api-secret-token");
    if (!secret || !headerToken) return false;
    return safeEqual(secret, headerToken);
  }

  parseIncomingEvents(_payload: unknown): NormalizedIncomingEvent[] {
    // TODO: Parse Telegram Bot Update object (message / channel_post)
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
      error: "محول Telegram Bot API قيد التجهيز ولم يتم تفعيل الإرسال بعد.",
    };
  }
}
