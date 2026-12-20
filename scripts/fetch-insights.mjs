const endpoint =
  process.env.INSIGHTS_URL ||
  "https://anas-auto-reply-dashboard.netlify.app/api/insights";

const res = await fetch(endpoint, { method: "GET" });
const json = await res.json().catch(() => ({}));

if (!res.ok) {
  console.error(`FAILED (HTTP ${res.status}):`, JSON.stringify(json, null, 2));
  process.exit(1);
}

console.log(JSON.stringify(json.data, null, 2));
