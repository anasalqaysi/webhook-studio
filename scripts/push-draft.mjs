import fs from "fs";
import path from "path";

const envPath = path.resolve(import.meta.dirname, "../.env.local");
const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
const keyMatch = envContent.match(/^AUTOMATION_API_KEY=(.+)$/m);
const apiKey = (process.env.AUTOMATION_API_KEY || keyMatch?.[1] || "").trim();

if (!apiKey) {
  console.error("Missing AUTOMATION_API_KEY in .env.local or environment.");
  process.exit(1);
}

const endpoint =
  process.env.AUTOMATION_DRAFT_URL ||
  "https://anas-auto-reply-dashboard.vercel.app/api/automations/draft";

const payloadArg = process.argv[2];
if (!payloadArg) {
  console.error("Usage: node scripts/push-draft.mjs <path-to-json-or-inline-json>");
  process.exit(1);
}

const rawJson = fs.existsSync(payloadArg)
  ? fs.readFileSync(payloadArg, "utf8")
  : payloadArg;
const payload = JSON.parse(rawJson);

const res = await fetch(endpoint, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": apiKey,
  },
  body: JSON.stringify(payload),
});

const data = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`FAILED (HTTP ${res.status}):`, JSON.stringify(data, null, 2));
  process.exit(1);
}

console.log("DRAFT CREATED SUCCESSFULLY:");
console.log(JSON.stringify(data, null, 2));
