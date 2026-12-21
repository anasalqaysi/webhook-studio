export type ChannelPlatform = "instagram" | "messenger" | "whatsapp" | "telegram";

export type KeywordMatchType = "exact" | "contains";

export type WebhookLogStatus = "sent" | "failed" | "ignored";

export interface AccountRecord {
  id: string;
  platform: ChannelPlatform;
  account_name: string;
  platform_account_id: string;
  access_token: string;
  verify_token: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Safe client-facing projection that masks sensitive tokens. */
export interface PublicAccountRecord {
  id: string;
  platform: ChannelPlatform;
  account_name: string;
  platform_account_id: string;
  access_token_masked: string;
  verify_token: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AutomationRecord {
  id: string;
  account_id: string;
  platform: ChannelPlatform;
  post_id: string | null;
  trigger_keyword: string;
  match_type: KeywordMatchType;
  dm_message: string;
  dm_button_text: string | null;
  dm_button_url: string | null;
  public_comment_reply: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  account?: {
    id: string;
    account_name: string;
    platform_account_id: string;
  };
}

export interface WebhookLogRecord {
  id: string;
  event_id: string;
  platform: ChannelPlatform;
  account_id: string | null;
  automation_id: string | null;
  post_id?: string | null;
  sender_id?: string | null;
  sender_username: string | null;
  comment_text: string | null;
  status: WebhookLogStatus;
  error_message: string | null;
  manual_reply?: boolean;
  replied_at?: string | null;
  created_at: string;
}

export interface LogMediaContext {
  id: string;
  caption: string;
  media_type: string;
  media_product_type: string | null;
  timestamp: string | null;
  permalink: string | null;
  thumbnail_url: string | null;
}

export interface OverviewStats {
  total_sent: number;
  total_failed: number;
  total_ignored: number;
  success_rate: number;
  active_automations: number;
  connected_accounts: number;
  recent_logs: WebhookLogRecord[];
}

export const PLATFORM_LABELS: Record<ChannelPlatform, string> = {
  instagram: "إنستقرام",
  messenger: "ماسنجر",
  whatsapp: "واتساب",
  telegram: "تيليقرام",
};

export const STATUS_LABELS: Record<WebhookLogStatus, string> = {
  sent: "تم الإرسال",
  failed: "فشل",
  ignored: "تم التجاهل",
};

export const MATCH_TYPE_LABELS: Record<KeywordMatchType, string> = {
  exact: "تطابق تام",
  contains: "يحتوي على الكلمة",
};
