import { getChannelAdapter } from "@/lib/adapters/registry";
import type { NormalizedIncomingEvent } from "@/lib/adapters/types";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  toSafeDocId,
} from "@/lib/firebase/admin";
import { syncScheduledInstagramDraftsForAccount } from "@/lib/engine/sync-scheduled";
import type {
  AccountRecord,
  AutomationRecord,
  ChannelPlatform,
  KeywordMatchType,
  WebhookLogStatus,
} from "@/types/domain";

/**
 * Normalizes Arabic and Latin text for reliable keyword matching:
 * - Lowercase & trim
 * - Removes Arabic diacritics (Tashkeel) and Tatweel
 * - Normalizes Alef variants (أ/إ/آ -> ا), Teh Marbuta (ة -> ه), Alef Maksura (ى -> ي)
 */
export function normalizeText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
}

export function matchesKeyword(
  commentText: string,
  triggerKeyword: string,
  matchType: KeywordMatchType
): boolean {
  const normalizedComment = normalizeText(commentText);
  const normalizedKeyword = normalizeText(triggerKeyword);

  if (!normalizedKeyword) return false;

  if (matchType === "exact") {
    return normalizedComment === normalizedKeyword;
  }

  return normalizedComment.includes(normalizedKeyword);
}

export interface EventProcessingOutcome {
  eventId: string;
  status: WebhookLogStatus | "duplicate";
  reason?: string;
}

export interface WebhookProcessingResult {
  ok: boolean;
  httpStatus: number;
  error?: string;
  outcomes: EventProcessingOutcome[];
}

async function writeLogEntry(params: {
  eventId: string;
  platform: ChannelPlatform;
  accountId: string | null;
  automationId: string | null;
  postId?: string | null;
  senderId?: string | null;
  senderUsername: string | null;
  commentText: string | null;
  status: WebhookLogStatus;
  errorMessage: string | null;
}): Promise<void> {
  const db = getFirestoreAdmin();
  const docId = toSafeDocId(params.eventId);
  const docRef = db.collection(COLLECTIONS.WEBHOOK_LOGS).doc(docId);

  try {
    await docRef.create({
      event_id: params.eventId,
      platform: params.platform,
      account_id: params.accountId,
      automation_id: params.automationId,
      post_id: params.postId ?? null,
      sender_id: params.senderId ?? null,
      sender_username: params.senderUsername,
      comment_text: params.commentText,
      status: params.status,
      error_message: params.errorMessage,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    // Code 6 = ALREADY_EXISTS in gRPC/Firestore (idempotent duplicate)
    const code = (err as { code?: number })?.code;
    if (code !== 6) {
      console.error("[webhook_logs] Firestore write failed:", err);
    }
  }
}

async function processSingleEvent(
  event: NormalizedIncomingEvent
): Promise<EventProcessingOutcome> {
  const db = getFirestoreAdmin();
  const adapter = getChannelAdapter(event.platform);

  // 1. O(1) Idempotency check using event_id as document ID
  const logDocRef = db
    .collection(COLLECTIONS.WEBHOOK_LOGS)
    .doc(toSafeDocId(event.eventId));
  const existingLog = await logDocRef.get();

  if (existingLog.exists) {
    return {
      eventId: event.eventId,
      status: "duplicate",
      reason: "تمت معالجة هذا الحدث مسبقاً.",
    };
  }

  // 2. Ignore self-authored comments silently to avoid infinite reply loops and noisy logs
  if (event.senderId && event.senderId === event.platformAccountId) {
    return { eventId: event.eventId, status: "ignored", reason: "self_comment" };
  }

  // 3. Find connected active account
  const accSnap = await db
    .collection(COLLECTIONS.ACCOUNTS)
    .where("platform", "==", event.platform)
    .where("platform_account_id", "==", event.platformAccountId)
    .where("is_active", "==", true)
    .limit(1)
    .get();

  if (accSnap.empty) {
    await writeLogEntry({
      eventId: event.eventId,
      platform: event.platform,
      accountId: null,
      automationId: null,
      postId: event.postId,
      senderUsername: event.senderUsername,
      commentText: event.text,
      status: "ignored",
      errorMessage: `لم يتم العثور على حساب نشط بالمعرف ${event.platformAccountId}.`,
    });
    return {
      eventId: event.eventId,
      status: "ignored",
      reason: "account_not_found",
    };
  }

  const accDoc = accSnap.docs[0];
  const account: AccountRecord = {
    id: accDoc.id,
    ...(accDoc.data() as Omit<AccountRecord, "id">),
  };

  // 4. Fetch active automation rules for this account & platform
  const fetchActiveRules = async (): Promise<AutomationRecord[]> => {
    const rulesSnap = await db
      .collection(COLLECTIONS.AUTOMATIONS)
      .where("account_id", "==", account.id)
      .where("platform", "==", event.platform)
      .where("is_active", "==", true)
      .get();

    return rulesSnap.docs
      .map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<AutomationRecord, "id">),
      }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  };

  let rules = await fetchActiveRules();

  // 4.5 Zero-delay auto-bind for newly published scheduled Reels:
  // If an Instagram comment arrives on a post that has no post-specific active rule yet,
  // check unbound drafts via strict `كلمة «...»` caption match and activate + unhide blog guide immediately.
  if (event.platform === "instagram" && event.postId) {
    const hasPostRule = rules.some((r) => r.post_id === event.postId);
    if (!hasPostRule) {
      const syncRes = await syncScheduledInstagramDraftsForAccount(account, {
        targetPostId: event.postId,
      });
      if (syncRes.activated.length > 0) {
        rules = await fetchActiveRules();
      }
    }
  }

  // 5. Prioritize post-specific rules over global rules (post_id === null)
  const postSpecificRules = rules.filter(
    (r) => r.post_id && event.postId && r.post_id === event.postId
  );
  const globalRules = rules.filter((r) => !r.post_id);
  const orderedRules = [...postSpecificRules, ...globalRules];

  const matchedRule = orderedRules.find((rule) =>
    matchesKeyword(event.text, rule.trigger_keyword, rule.match_type)
  );

  if (!matchedRule) {
    await writeLogEntry({
      eventId: event.eventId,
      platform: event.platform,
      accountId: account.id,
      automationId: null,
      postId: event.postId,
      senderId: event.senderId,
      senderUsername: event.senderUsername,
      commentText: event.text,
      status: "ignored",
      errorMessage: "لا توجد قاعدة مطابقة للكلمة المفتاحية.",
    });
    return { eventId: event.eventId, status: "ignored", reason: "no_match" };
  }

  // 6. Dispatch reply via the platform adapter
  const replyResult = await adapter.sendReply(account, {
    eventId: event.eventId,
    recipientId: event.senderId,
    dmMessage: matchedRule.dm_message,
    buttonText: matchedRule.dm_button_text,
    buttonUrl: matchedRule.dm_button_url,
    publicCommentReply: matchedRule.public_comment_reply,
  });

  const finalStatus: WebhookLogStatus = replyResult.ok ? "sent" : "failed";

  await writeLogEntry({
    eventId: event.eventId,
    platform: event.platform,
    accountId: account.id,
    automationId: matchedRule.id,
    postId: event.postId,
    senderId: event.senderId,
    senderUsername: event.senderUsername,
    commentText: event.text,
    status: finalStatus,
    errorMessage: replyResult.error ?? null,
  });

  return {
    eventId: event.eventId,
    status: finalStatus,
    reason: replyResult.error,
  };
}

/**
 * Shared webhook ingestion pipeline for all platforms.
 */
export async function handleIncomingWebhook(
  platform: ChannelPlatform,
  rawBody: string,
  headers: Headers
): Promise<WebhookProcessingResult> {
  const adapter = getChannelAdapter(platform);

  // 1. Verify platform security signature
  const signatureValid = adapter.verifySignature(rawBody, headers);
  if (!signatureValid) {
    return {
      ok: false,
      httpStatus: 401,
      error: "توقيع الويب هوك الأمني غير صالح.",
      outcomes: [],
    };
  }

  // 2. Parse JSON payload safely
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return {
      ok: false,
      httpStatus: 400,
      error: "صيغة JSON الواردة غير صالحة.",
      outcomes: [],
    };
  }

  // 3. Normalize events and process sequentially
  const events = adapter.parseIncomingEvents(payload);
  const outcomes: EventProcessingOutcome[] = [];

  for (const event of events) {
    const outcome = await processSingleEvent(event);
    outcomes.push(outcome);
  }

  return {
    ok: true,
    httpStatus: 200,
    outcomes,
  };
}

/**
 * Shared GET verification handler for webhook subscription challenges.
 */
export async function handleWebhookVerification(
  platform: ChannelPlatform,
  params: URLSearchParams
): Promise<{ ok: boolean; status: number; body: string }> {
  const adapter = getChannelAdapter(platform);
  const validTokens: string[] = [];

  try {
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.ACCOUNTS)
      .where("platform", "==", platform)
      .where("is_active", "==", true)
      .get();

    for (const doc of snap.docs) {
      const token = doc.data().verify_token as string | undefined;
      if (token) validTokens.push(token);
    }
  } catch {
    // Allow fallback to env verify token even if Firestore is not yet seeded
  }

  const result = adapter.verifyWebhook(params, validTokens);
  if (!result.valid || !result.challenge) {
    return {
      ok: false,
      status: 403,
      body: result.error || "Forbidden",
    };
  }

  return {
    ok: true,
    status: 200,
    body: result.challenge,
  };
}
