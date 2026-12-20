import { AlertCircle } from "lucide-react";

export function SetupNotice({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <p className="font-semibold">يتطلب إكمال إعداد Firebase (Firestore)</p>
          <p className="text-amber-900">{message}</p>
          <p className="text-xs text-amber-800">
            انسخ ملف{" "}
            <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">
              .env.example
            </code>{" "}
            إلى{" "}
            <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">
              .env.local
            </code>{" "}
            وأضف بيانات مفتاح Service Account من Firebase Console، ثم ارفع القواعد
            والفهارس بالأمر{" "}
            <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">
              firebase deploy --only firestore
            </code>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
