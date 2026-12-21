import { NextResponse } from "next/server";
import { COLLECTIONS, getFirestoreAdmin, isFirebaseConfigured } from "@/lib/firebase/admin";
import type { CrmChannel, CrmClient, CrmStage } from "@/types/company";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ clients: [], configured: false });
  }
  try {
    const db = getFirestoreAdmin();
    const snap = await db
      .collection(COLLECTIONS.COMPANY_CLIENTS)
      .orderBy("updatedAt", "desc")
      .limit(100)
      .get();

    const clients: CrmClient[] = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<CrmClient, "id">),
    }));

    return NextResponse.json({ clients, configured: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل سجل العملاء" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ error: "اسم العميل مطلوب" }, { status: 400 });
    }

    const validChannels = new Set<CrmChannel>([
      "whatsapp",
      "instagram",
      "x",
      "tiktok",
      "phone",
      "email",
    ]);
    const validStages = new Set<CrmStage>([
      "lead",
      "replied",
      "proposal",
      "active_client",
      "completed",
      "cold",
    ]);

    const now = new Date().toISOString();
    const payload: Omit<CrmClient, "id"> = {
      name,
      roleOrCompany:
        typeof body.roleOrCompany === "string" ? body.roleOrCompany.trim() : "",
      channel: validChannels.has(body.channel) ? body.channel : "whatsapp",
      contactInfo:
        typeof body.contactInfo === "string" ? body.contactInfo.trim() : "",
      stage: validStages.has(body.stage) ? body.stage : "lead",
      projectTitle:
        typeof body.projectTitle === "string" ? body.projectTitle.trim() : "",
      budget: Number(body.budget) || 0,
      paidAmount: Number(body.paidAmount) || 0,
      nextFollowUp:
        typeof body.nextFollowUp === "string" ? body.nextFollowUp.trim() : "",
      notes: typeof body.notes === "string" ? body.notes.trim() : "",
      createdAt: now,
      updatedAt: now,
    };

    const db = getFirestoreAdmin();
    const ref = await db.collection(COLLECTIONS.COMPANY_CLIENTS).add(payload);

    return NextResponse.json(
      { client: { id: ref.id, ...payload } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل حفظ العميل" },
      { status: 500 }
    );
  }
}
