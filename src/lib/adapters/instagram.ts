import type { AccountRecord } from "@/types/domain";
import { safeEqual, verifyMetaSignature } from "@/lib/utils/security";
import type {
  ChannelAdapter,
  NormalizedIncomingEvent,
  ReplyPayload,
  ReplyResult,
  WebhookVerificationResult,
} from "./types";

interface InstagramCommentValue {
  id?: string;
  text?: string;
  from?: {
    id?: string;
    username?: string;
  };
  media?: {
    id?: string;
    media_product_type?: string;
  };
}

interface InstagramChange {
  field?: string;
  value?: InstagramCommentValue;
}

interface InstagramEntry {
  id?: string;
  time?: number;
  changes?: InstagramChange[];
}

interface InstagramWebhookPayload {
  object?: string;
  entry?: InstagramEntry[];
}

interface GraphApiErrorResponse {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

function getGraphBaseUrl(accessToken: string): string {
  // Instagram API with Instagram Login tokens start with "IG" and use graph.instagram.com
  // Instagram API with Facebook Login tokens start with "EAA" and use graph.facebook.com
  if (accessToken.startsWith("IG")) {
    return `https://graph.instagram.com/${GRAPH_VERSION}`;
  }
  return `https://graph.facebook.com/${GRAPH_VERSION}`;
}

export class InstagramAdapter implements ChannelAdapter {
  readonly platform = "instagram" as const;

  verifyWebhook(
    params: URLSearchParams,
    validVerifyTokens: string[]
  ): WebhookVerificationResult {
    const mode = params.get("hub.mode");
    const token = params.get("hub.verify_token");
    const challenge = params.get("hub.challenge");

    if (mode !== "subscribe" || !token || !challenge) {
      return {
        valid: false,
        error: "معلمات التحقق غير مكتملة (hub.mode / hub.verify_token / hub.challenge).",
      };
    }

    const candidates = [...validVerifyTokens];
    if (process.env.INSTAGRAM_VERIFY_TOKEN) {
      candidates.push(process.env.INSTAGRAM_VERIFY_TOKEN);
    }

    const isMatched = candidates.some(
      (candidate) => candidate.length > 0 && safeEqual(candidate, token)
    );

    if (!isMatched) {
      return {
        valid: false,
        error: "رمز التحقق (verify_token) غير مطابق.",
      };
    }

    return { valid: true, challenge };
  }

  verifySignature(rawBody: string, headers: Headers): boolean {
    const signature = headers.get("x-hub-signature-256");
    return verifyMetaSignature(rawBody, signature, process.env.META_APP_SECRET);
  }

  parseIncomingEvents(payload: unknown): NormalizedIncomingEvent[] {
    if (!payload || typeof payload !== "object") {
      return [];
    }

    const body = payload as InstagramWebhookPayload;
    if (body.object !== "instagram" || !Array.isArray(body.entry)) {
      return [];
    }

    const events: NormalizedIncomingEvent[] = [];

    for (const entry of body.entry) {
      if (!entry.id || !Array.isArray(entry.changes)) continue;

      for (const change of entry.changes) {
        if (change.field !== "comments" || !change.value) continue;

        const val = change.value;
        if (!val.id || typeof val.text !== "string") continue;

        events.push({
          eventId: val.id,
          platform: "instagram",
          platformAccountId: entry.id,
          postId: val.media?.id ?? null,
          senderId: val.from?.id ?? null,
          senderUsername: val.from?.username ?? null,
          text: val.text,
          timestamp: entry.time,
        });
      }
    }

    return events;
  }

  async sendReply(
    account: AccountRecord,
    payload: ReplyPayload
  ): Promise<ReplyResult> {
    const errors: string[] = [];
    let privateReplySent = false;
    let publicReplySent = false;

    const graphBaseUrl = getGraphBaseUrl(account.access_token);
    const dmTargetId = account.access_token.startsWith("IG")
      ? "me"
      : encodeURIComponent(account.platform_account_id);

    // 1. Send Private Reply (DM linked directly to comment_id)
    try {
      const hasButton = Boolean(payload.buttonText && payload.buttonUrl);
      const messageBody = hasButton
        ? {
            attachment: {
              type: "template",
              payload: {
                template_type: "button",
                text: payload.dmMessage,
                buttons: [
                  {
                    type: "web_url",
                    url: payload.buttonUrl,
                    title: payload.buttonText,
                  },
                ],
              },
            },
          }
        : { text: payload.dmMessage };

      const dmResponse = await fetch(
        `${graphBaseUrl}/${dmTargetId}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${account.access_token}`,
          },
          body: JSON.stringify({
            recipient: {
              comment_id: payload.eventId,
            },
            message: messageBody,
          }),
        }
      );

      if (!dmResponse.ok) {
        const errData = (await dmResponse
          .json()
          .catch(() => ({}))) as GraphApiErrorResponse;
        const msg =
          errData.error?.message ||
          `فشل إرسال الرسالة الخاصة (HTTP ${dmResponse.status})`;
        const code = errData.error?.code ? ` [code: ${errData.error.code}]` : "";
        errors.push(`DM: ${msg}${code}`);
      } else {
        privateReplySent = true;
      }
    } catch (error) {
      errors.push(
        `DM Network Error: ${error instanceof Error ? error.message : "خطأ غير متوقع"}`
      );
    }

    // 2. Optional Public Comment Reply
    if (payload.publicCommentReply && payload.publicCommentReply.trim().length > 0) {
      try {
        const replyResponse = await fetch(
          `${graphBaseUrl}/${encodeURIComponent(payload.eventId)}/replies`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${account.access_token}`,
            },
            body: JSON.stringify({
              message: payload.publicCommentReply.trim(),
            }),
          }
        );

        if (!replyResponse.ok) {
          const errData = (await replyResponse
            .json()
            .catch(() => ({}))) as GraphApiErrorResponse;
          const msg =
            errData.error?.message ||
            `فشل الرد العام على التعليق (HTTP ${replyResponse.status})`;
          errors.push(`Public Reply: ${msg}`);
        } else {
          publicReplySent = true;
        }
      } catch (error) {
        errors.push(
          `Public Reply Network Error: ${
            error instanceof Error ? error.message : "خطأ غير متوقع"
          }`
        );
      }
    }

    return {
      ok: privateReplySent && errors.length === 0,
      privateReplySent,
      publicReplySent,
      error: errors.length > 0 ? errors.join(" | ") : undefined,
    };
  }
}
