import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";
import {
  generateVoiceover,
  isElevenLabsConfigured,
} from "@/lib/company/elevenlabs";
import type { ApprovalItem } from "@/types/company";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 450KB base64 per chunk keeps every Firestore doc safely below the 1MB limit
const CHUNK_CHAR_SIZE = 450_000;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    const db = getFirestoreAdmin();

    const snap = await db
      .collection(COLLECTIONS.COMPANY_AUDIO)
      .where("approvalId", "==", id)
      .get();

    if (snap.empty) {
      return NextResponse.json(
        { error: "لم يتم توليد صوت لهذا العنصر بعد" },
        { status: 404 }
      );
    }

    const chunks = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);

    const fullBase64 = chunks.map((c) => c.data).join("");
    const audioBuffer = Buffer.from(fullBase64, "base64");

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audioBuffer.length),
        "Content-Disposition": `inline; filename="voice-${id}.mp3"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل تحميل الصوت" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isFirebaseConfigured()) {
    return NextResponse.json({ error: "Firebase غير مُهيأ" }, { status: 503 });
  }
  if (!isElevenLabsConfigured()) {
    return NextResponse.json(
      {
        error:
          "مفاتيح ElevenLabs غير مضبوطة بعد. أضف ELEVENLABS_API_KEY و ELEVENLABS_VOICE_ID في .env.local وإعدادات Vercel.",
        code: "ELEVENLABS_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const db = getFirestoreAdmin();
    const docRef = db.collection(COLLECTIONS.COMPANY_APPROVALS).doc(id);
    const snap = await docRef.get();

    if (!snap.exists) {
      return NextResponse.json({ error: "العنصر غير موجود" }, { status: 404 });
    }

    const existing = snap.data() as Omit<ApprovalItem, "id">;

    let customText = "";
    let customVoiceId = "";
    try {
      const body = await request.json();
      if (typeof body?.text === "string") customText = body.text.trim();
      if (typeof body?.voiceId === "string") customVoiceId = body.voiceId.trim();
    } catch {
      // optional body
    }

    const scriptToSpeak =
      customText || existing.voiceScript?.trim() || existing.content?.trim() || "";

    if (!scriptToSpeak) {
      return NextResponse.json(
        { error: "لا يوجد نص سكربت لتوليد الصوت منه" },
        { status: 400 }
      );
    }

    // 1. Call ElevenLabs API directly from the cloud (works 24/7 from mobile)
    const result = await generateVoiceover({
      text: scriptToSpeak,
      voiceId: customVoiceId || existing.metadata?.voiceId,
    });

    // 2. Replace old chunks (if regenerating) with new chunked base64 docs
    const oldChunksSnap = await db
      .collection(COLLECTIONS.COMPANY_AUDIO)
      .where("approvalId", "==", id)
      .get();

    const base64 = result.audioBuffer.toString("base64");
    const chunkCount = Math.ceil(base64.length / CHUNK_CHAR_SIZE);

    const batch = db.batch();
    oldChunksSnap.docs.forEach((doc) => batch.delete(doc.ref));

    const now = new Date().toISOString();
    for (let i = 0; i < chunkCount; i++) {
      const slice = base64.slice(i * CHUNK_CHAR_SIZE, (i + 1) * CHUNK_CHAR_SIZE);
      const chunkRef = db
        .collection(COLLECTIONS.COMPANY_AUDIO)
        .doc(`${id}_${i}`);
      batch.set(chunkRef, {
        approvalId: id,
        index: i,
        data: slice,
        createdAt: now,
      });
    }

    const updatedMetadata = {
      ...(existing.metadata || {}),
      hasAudio: true,
      audioGeneratedAt: now,
      audioCharCount: result.charCount,
      audioChunkCount: chunkCount,
      voiceId: result.voiceId,
    };

    const nextStatus =
      existing.status === "pending_approval" ? "approved" : existing.status;

    batch.update(docRef, {
      ...(customText ? { voiceScript: customText } : {}),
      status: nextStatus,
      metadata: updatedMetadata,
      updatedAt: now,
    });

    await batch.commit();

    return NextResponse.json({
      ok: true,
      audioUrl: `/api/company/approvals/${id}/voice?t=${Date.now()}`,
      item: {
        id,
        ...existing,
        ...(customText ? { voiceScript: customText } : {}),
        status: nextStatus,
        metadata: updatedMetadata,
        updatedAt: now,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "فشل توليد الصوت" },
      { status: 500 }
    );
  }
}
