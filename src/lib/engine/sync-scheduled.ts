import { COLLECTIONS, getFirestoreAdmin } from "@/lib/firebase/admin";
import type { AccountRecord, AutomationRecord } from "@/types/domain";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

interface GraphMediaItem {
  id?: string;
  caption?: string;
  timestamp?: string;
  permalink?: string;
}

export interface SyncedDraftItem {
  automation_id: string;
  trigger_keyword: string;
  post_id: string;
  permalink: string | null;
  unhidden_blog_key: string | null;
}

export interface SyncScheduledResult {
  checked_drafts: number;
  activated: SyncedDraftItem[];
  skipped_reason?: string;
}

/**
 * Normalizes Arabic text for exact CTA keyword comparison without substring collisions.
 */
export function normalizeKeyword(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // strip tashkeel & tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ");
}

/**
 * Strictly extracts ONLY the keyword inside the CTA pattern:
 *   كلمة «قيت»  /  كلمة "قيت هب"  /  كلمة 'أوامر'
 * Ignores any casual mentions of words (like GitHub / قيت هب) elsewhere in the caption.
 */
export function extractCtaKeyword(caption: string): string | null {
  if (!caption) return null;
  const match = caption.match(
    /كلمة\s*[«"'「『]\s*([^»"'」』\n]{1,40}?)\s*[»"'」』]/
  );
  if (!match?.[1]) return null;
  return normalizeKeyword(match[1]);
}

/**
 * Extracts "go:<slug>" or "blog:<slug>" from an anasalqaysi.me URL so we can unhide it automatically.
 */
function extractBlogVisibilityKey(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const m = parsed.pathname.match(/^\/(go|blog)\/([a-zA-Z0-9_-]+)\/?$/);
    if (!m) return null;
    return `${m[1]}:${m[2]}`;
  } catch {
    return null;
  }
}

async function fetchRecentInstagramMedia(
  account: AccountRecord
): Promise<GraphMediaItem[]> {
  const isInstagramLoginToken = account.access_token.startsWith("IG");
  const baseUrl = isInstagramLoginToken
    ? `https://graph.instagram.com/${GRAPH_VERSION}/me/media`
    : `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
        account.platform_account_id
      )}/media`;

  const params = new URLSearchParams({
    fields: "id,caption,timestamp,permalink",
    limit: "25",
  });

  const res = await fetch(`${baseUrl}?${params.toString()}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${account.access_token}` },
    cache: "no-store",
  });

  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as {
    data?: GraphMediaItem[];
  };
  return Array.isArray(data.data) ? data.data : [];
}

// Lightweight in-memory cooldown per postId so webhook bursts never spam Graph API
const recentPostSyncChecks = new Map<string, number>();
const COOLDOWN_MS = 30_000;

/**
 * Scans inactive unbound draft automations for an Instagram account,
 * matches them strictly against newly published Reels using `كلمة «...»`,
 * binds `post_id`, activates the rule, and unhides the matching blog guide page.
 */
export async function syncScheduledInstagramDraftsForAccount(
  account: AccountRecord,
  options?: { targetPostId?: string | null; bypassCooldown?: boolean }
): Promise<SyncScheduledResult> {
  if (account.platform !== "instagram") {
    return { checked_drafts: 0, activated: [], skipped_reason: "not_instagram" };
  }

  const cooldownKey = options?.targetPostId || `account:${account.id}`;
  if (!options?.bypassCooldown) {
    const last = recentPostSyncChecks.get(cooldownKey) ?? 0;
    if (Date.now() - last < COOLDOWN_MS) {
      return { checked_drafts: 0, activated: [], skipped_reason: "cooldown" };
    }
    recentPostSyncChecks.set(cooldownKey, Date.now());
  }

  const db = getFirestoreAdmin();

  // Load all Instagram automations for this account
  const allSnap = await db
    .collection(COLLECTIONS.AUTOMATIONS)
    .where("account_id", "==", account.id)
    .where("platform", "==", "instagram")
    .get();

  const allRules: AutomationRecord[] = allSnap.docs.map((doc) => ({
    id: doc.id,
    ...(doc.data() as Omit<AutomationRecord, "id">),
  }));

  // Drafts eligible for auto-binding: inactive AND not yet bound to any post_id
  const drafts = allRules.filter((r) => !r.is_active && !r.post_id);
  if (drafts.length === 0) {
    return { checked_drafts: 0, activated: [] };
  }

  // Track already-bound post IDs so no Reel can ever be bound to two rules
  const boundPostIds = new Set<string>(
    allRules.map((r) => r.post_id).filter((id): id is string => Boolean(id))
  );

  const mediaItems = await fetchRecentInstagramMedia(account);
  if (mediaItems.length === 0) {
    return { checked_drafts: drafts.length, activated: [] };
  }

  // Index unbound media items by their strictly extracted CTA keyword (newest first)
  const mediaByCtaKeyword = new Map<string, GraphMediaItem>();
  for (const item of mediaItems) {
    if (!item.id || boundPostIds.has(item.id)) continue;
    if (options?.targetPostId && item.id !== options.targetPostId) {
      // Still allow syncing all newly published reels, just prioritize targetPostId
    }
    const ctaKey = extractCtaKeyword(item.caption ?? "");
    if (ctaKey && !mediaByCtaKeyword.has(ctaKey)) {
      mediaByCtaKeyword.set(ctaKey, item);
    }
  }

  const activated: SyncedDraftItem[] = [];
  const keysToUnhide = new Set<string>();
  const now = new Date().toISOString();

  for (const draft of drafts) {
    const draftKey = normalizeKeyword(draft.trigger_keyword);
    const matchedMedia = mediaByCtaKeyword.get(draftKey);
    if (!matchedMedia?.id) continue;

    // Bind to exact post_id and activate
    await db
      .collection(COLLECTIONS.AUTOMATIONS)
      .doc(draft.id)
      .update({
        post_id: matchedMedia.id,
        is_active: true,
        updated_at: now,
      });

    boundPostIds.add(matchedMedia.id);
    mediaByCtaKeyword.delete(draftKey);

    const blogKey = extractBlogVisibilityKey(draft.dm_button_url);
    if (blogKey) {
      keysToUnhide.add(blogKey);
    }

    activated.push({
      automation_id: draft.id,
      trigger_keyword: draft.trigger_keyword,
      post_id: matchedMedia.id,
      permalink: matchedMedia.permalink ?? null,
      unhidden_blog_key: blogKey,
    });
  }

  // Automatically unhide matching blog /go/<slug> pages in Firestore
  if (keysToUnhide.size > 0) {
    const visRef = db.collection(COLLECTIONS.BLOG_SETTINGS).doc("visibility");
    const visSnap = await visRef.get();
    const existing = visSnap.data() as { hidden?: unknown } | undefined;
    const hiddenSet = new Set<string>(
      Array.isArray(existing?.hidden) ? existing.hidden.map(String) : []
    );

    let changed = false;
    for (const k of keysToUnhide) {
      if (hiddenSet.delete(k)) changed = true;
    }

    if (changed) {
      await visRef.set(
        {
          hidden: Array.from(hiddenSet).sort(),
          updated_at: now,
        },
        { merge: true }
      );
    }
  }

  return {
    checked_drafts: drafts.length,
    activated,
  };
}
