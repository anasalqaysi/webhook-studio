import type { AccountRecord, ChannelPlatform } from "@/types/domain";

export interface NormalizedIncomingEvent {
  eventId: string;
  platform: ChannelPlatform;
  platformAccountId: string;
  postId: string | null;
  senderId: string | null;
  senderUsername: string | null;
  text: string;
  timestamp?: number;
}

export interface ReplyPayload {
  eventId: string;
  recipientId: string | null;
  dmMessage: string;
  buttonText: string | null;
  buttonUrl: string | null;
  publicCommentReply: string | null;
}

export interface ReplyResult {
  ok: boolean;
  privateReplySent: boolean;
  publicReplySent: boolean;
  error?: string;
}

export interface WebhookVerificationResult {
  valid: boolean;
  challenge?: string;
  error?: string;
}

/**
 * Unified Channel Adapter contract (Adapter Pattern).
 * Implement this interface to onboard Messenger, WhatsApp Cloud API, Telegram, etc.
 */
export interface ChannelAdapter {
  readonly platform: ChannelPlatform;

  /**
   * Validates webhook subscription handshake (e.g., Meta GET hub.challenge).
   */
  verifyWebhook(
    params: URLSearchParams,
    validVerifyTokens: string[]
  ): WebhookVerificationResult;

  /**
   * Validates incoming webhook authenticity (e.g., X-Hub-Signature-256 or secret header).
   */
  verifySignature(rawBody: string, headers: Headers): boolean;

  /**
   * Extracts normalized incoming comment/message events from raw platform JSON.
   */
  parseIncomingEvents(payload: unknown): NormalizedIncomingEvent[];

  /**
   * Sends the configured private reply (and optional public reply) through the platform API.
   */
  sendReply(account: AccountRecord, payload: ReplyPayload): Promise<ReplyResult>;
}
