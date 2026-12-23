/**
 * Antigravity <-> Company OS (Firestore) Direct Bridge
 *
 * Commands:
 *   node scripts/company-bridge.mjs queue
 *   node scripts/company-bridge.mjs list [limit]
 *   node scripts/company-bridge.mjs push <json-file-or-inline-json>
 *   node scripts/company-bridge.mjs update <id> <json-patch-or-file>
 *   node scripts/company-bridge.mjs download-audio <id> [output.mp3]
 */

import fs from "fs";
import path from "path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const APPROVALS_COLLECTION = "company_approvals";
const AUDIO_COLLECTION = "company_audio";

function loadEnvLocal() {
  const envPath = path.resolve(import.meta.dirname, "../.env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getDb() {
  loadEnvLocal();

  let serviceAccount = null;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    serviceAccount = {
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key.replace(/\\n/g, "\n"),
    };
  } else if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    };
  }

  if (!serviceAccount) {
    console.error("Firebase credentials not found in .env.local or environment.");
    process.exit(1);
  }

  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.projectId,
        });

  return getFirestore(app);
}

function parseJsonArg(arg) {
  if (!arg) throw new Error("Missing JSON argument.");
  const raw = fs.existsSync(arg) ? fs.readFileSync(arg, "utf8") : arg;
  return JSON.parse(raw);
}

const [command, arg1, arg2] = process.argv.slice(2);

if (!command) {
  console.log(
    "Usage:\n" +
      "  node scripts/company-bridge.mjs queue\n" +
      "  node scripts/company-bridge.mjs list [limit]\n" +
      "  node scripts/company-bridge.mjs push <json-or-file>\n" +
      "  node scripts/company-bridge.mjs update <id> <json-or-file>\n" +
      "  node scripts/company-bridge.mjs download-audio <id> [output.mp3]"
  );
  process.exit(0);
}

const db = getDb();

if (command === "queue") {
  const snap = await db
    .collection(APPROVALS_COLLECTION)
    .orderBy("updatedAt", "desc")
    .limit(50)
    .get();

  const actionable = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter(
      (item) =>
        item.status === "approved" ||
        item.status === "needs_revision" ||
        item.status === "in_progress"
    );

  console.log(JSON.stringify({ count: actionable.length, items: actionable }, null, 2));
} else if (command === "list") {
  const limit = Number(arg1) || 20;
  const snap = await db
    .collection(APPROVALS_COLLECTION)
    .orderBy("updatedAt", "desc")
    .limit(limit)
    .get();

  const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  console.log(JSON.stringify({ count: items.length, items }, null, 2));
} else if (command === "push") {
  const payload = parseJsonArg(arg1);
  const now = new Date().toISOString();
  const doc = {
    type: payload.type || "custom_request",
    title: payload.title || "عنصر جديد",
    summary: payload.summary || "",
    ...(payload.brand ? { brand: payload.brand } : {}),
    createdBy: payload.createdBy || "antigravity",
    status: payload.status || "pending_approval",
    executionMode: payload.executionMode || "local_antigravity",
    content: payload.content || "",
    ...(payload.voiceScript ? { voiceScript: payload.voiceScript } : {}),
    ...(payload.metadata ? { metadata: payload.metadata } : {}),
    createdAt: now,
    updatedAt: now,
  };
  const ref = await db.collection(APPROVALS_COLLECTION).add(doc);
  console.log(JSON.stringify({ ok: true, id: ref.id, item: { id: ref.id, ...doc } }, null, 2));
} else if (command === "update") {
  if (!arg1) {
    console.error("Usage: node scripts/company-bridge.mjs update <id> <json-or-file>");
    process.exit(1);
  }
  const patch = parseJsonArg(arg2);
  const ref = db.collection(APPROVALS_COLLECTION).doc(arg1);
  const snap = await ref.get();
  if (!snap.exists) {
    console.error(`Approval item not found: ${arg1}`);
    process.exit(1);
  }
  const existing = snap.data();
  const updates = {
    ...patch,
    ...(patch.metadata
      ? { metadata: { ...(existing.metadata || {}), ...patch.metadata } }
      : {}),
    updatedAt: new Date().toISOString(),
  };
  await ref.update(updates);
  console.log(JSON.stringify({ ok: true, id: arg1, updates }, null, 2));
} else if (command === "download-audio") {
  if (!arg1) {
    console.error("Usage: node scripts/company-bridge.mjs download-audio <id> [output.mp3]");
    process.exit(1);
  }
  const snap = await db
    .collection(AUDIO_COLLECTION)
    .where("approvalId", "==", arg1)
    .get();

  if (snap.empty) {
    console.error(`No generated audio found for approval item: ${arg1}`);
    process.exit(1);
  }

  const chunks = snap.docs
    .map((d) => d.data())
    .sort((a, b) => a.index - b.index);
  const buffer = Buffer.from(chunks.map((c) => c.data).join(""), "base64");

  const outPath = path.resolve(arg2 || `./voice-${arg1}.mp3`);
  fs.writeFileSync(outPath, buffer);
  console.log(JSON.stringify({ ok: true, id: arg1, outPath, bytes: buffer.length }, null, 2));
} else {
  console.error(`Unknown command: ${command}`);
  process.exit(1);
}
