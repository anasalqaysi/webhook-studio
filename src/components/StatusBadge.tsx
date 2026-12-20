import {
  PLATFORM_LABELS,
  STATUS_LABELS,
  type ChannelPlatform,
  type WebhookLogStatus,
} from "@/types/domain";

export function LogStatusBadge({ status }: { status: WebhookLogStatus }) {
  const styles: Record<WebhookLogStatus, string> = {
    sent: "bg-emerald-50 text-emerald-800 border-emerald-200",
    failed: "bg-rose-50 text-rose-800 border-rose-200",
    ignored: "bg-slate-100 text-slate-700 border-slate-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${
        active
          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
          : "bg-slate-100 text-slate-600 border-slate-200"
      }`}
    >
      {active ? "نشط" : "متوقف"}
    </span>
  );
}

export function PlatformBadge({ platform }: { platform: ChannelPlatform }) {
  return (
    <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
      {PLATFORM_LABELS[platform]}
    </span>
  );
}
