import {
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

function parseServiceAccount(): ServiceAccount | null {
  // Option 1: Full service account JSON string (convenient for Vercel)
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      return null;
    }
  }

  // Option 2: Individual environment variables
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

export function isFirebaseConfigured(): boolean {
  return parseServiceAccount() !== null;
}

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;

/**
 * Returns a server-side Firestore instance via Firebase Admin SDK.
 * Must NEVER be imported in client components.
 */
export function getFirestoreAdmin(): Firestore {
  if (cachedDb) return cachedDb;

  const serviceAccount = parseServiceAccount();
  if (!serviceAccount) {
    throw new Error(
      "إعدادات Firebase غير مكتملة. يرجى تعيين FIREBASE_PROJECT_ID و FIREBASE_CLIENT_EMAIL و FIREBASE_PRIVATE_KEY (أو FIREBASE_SERVICE_ACCOUNT_JSON) في ملف .env.local"
    );
  }

  const existing = getApps();
  cachedApp =
    existing.length > 0
      ? existing[0]
      : initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.projectId,
        });

  cachedDb = getFirestore(cachedApp);
  return cachedDb;
}

export const COLLECTIONS = {
  ACCOUNTS: "accounts",
  AUTOMATIONS: "automations",
  WEBHOOK_LOGS: "webhook_logs",
  COURSE_WAITLIST: "course_waitlist",
  BLOG_SETTINGS: "blog_settings",
  BLOG_LIKES: "blog_likes",
  BLOG_ANALYTICS: "blog_analytics",
  TIKTOK_ACCOUNTS: "tiktok_accounts",
  // Virtual Company OS collections (same Firebase project)
  COMPANY_TASKS: "company_tasks",
  COMPANY_MESSAGES: "company_messages",
  COMPANY_KNOWLEDGE: "company_knowledge",
  COMPANY_IDEAS: "company_ideas",
  COMPANY_CLIENTS: "company_clients",
  COMPANY_APPROVALS: "company_approvals",
  COMPANY_AUDIO: "company_audio",
} as const;

/**
 * Encodes an external event_id safely so it can be used as a Firestore document ID.
 */
export function toSafeDocId(eventId: string): string {
  return Buffer.from(eventId, "utf8").toString("base64url");
}
