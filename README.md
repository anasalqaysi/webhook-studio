# Auto-Reply & Content Operations Dashboard

A multi-channel webhook automation and creator operations dashboard built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Firebase Cloud Firestore (Admin SDK)**.

Designed to manage Instagram Graph API comment-to-DM automations, live webhook logs, Instagram insights, course waitlist analytics, and remote visibility toggles for [anasalqaysi.me](https://anasalqaysi.me).

---

## Key Capabilities

- **Multi-Channel Adapter Architecture** (`src/lib/adapters/`): Clean channel abstraction supporting Instagram Graph API (`v22.0`) with extensible adapters for WhatsApp and Telegram.
- **Automated Comment-to-DM Engine** (`src/lib/engine/processor.ts`): Keyword matching (`exact` / `contains`), idempotent event processing, and HMAC-SHA256 webhook signature verification (`X-Hub-Signature-256`).
- **Course Waitlist Webhook & Analytics** (`/course-waitlist`): Receives survey submissions from the blog, displays live breakdowns (AI level, tools, blockers, pricing), and supports CSV export.
- **Remote Blog Content Visibility Control** (`/blog-content`): Fetches the MDX content catalog from the blog via authenticated API (`x-api-key`) and toggles article/guide visibility in real time via Firestore.
- **Live Webhook Logs & Insights** (`/logs`, `/insights`): Real-time observability into incoming webhook events and Instagram performance metrics.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript (Strict Mode)
- **Database**: Firebase Cloud Firestore (`firebase-admin`)
- **Styling**: Tailwind CSS + `lucide-react`
- **Deployment**: Vercel

---

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local

# 3. Run development server
npm run dev
```

See [`.env.example`](.env.example) for required Firebase, Meta Graph API, and `AUTOMATION_API_KEY` variables.

---

## License

MIT © [Anas Alqaysi](https://anasalqaysi.tech)
