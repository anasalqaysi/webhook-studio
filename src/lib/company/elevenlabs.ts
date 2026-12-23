export function isElevenLabsConfigured(): boolean {
  return Boolean(
    process.env.ELEVENLABS_API_KEY?.trim() &&
      process.env.ELEVENLABS_VOICE_ID?.trim()
  );
}

export interface ElevenLabsResult {
  audioBuffer: Buffer;
  voiceId: string;
  modelId: string;
  charCount: number;
}

/**
 * Generates an MP3 voiceover directly via ElevenLabs REST API.
 * Uses mp3_44100_64 for crisp Arabic speech with compact file size.
 */
export async function generateVoiceover(params: {
  text: string;
  voiceId?: string;
}): Promise<ElevenLabsResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const voiceId = (
    params.voiceId?.trim() ||
    process.env.ELEVENLABS_VOICE_ID?.trim() ||
    ""
  );
  const modelId =
    process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_v4";

  if (!apiKey) {
    throw new Error(
      "مفتاح ELEVENLABS_API_KEY غير مضبوط في متغيرات البيئة (.env.local / Vercel)."
    );
  }
  if (!voiceId) {
    throw new Error(
      "معرّف الصوت ELEVENLABS_VOICE_ID غير مضبوط في متغيرات البيئة."
    );
  }

  const cleanText = params.text.trim();
  if (!cleanText) {
    throw new Error("نص السكربت الصوتي فارغ.");
  }

  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
    voiceId
  )}?output_format=mp3_44100_64`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text: cleanText,
      model_id: modelId,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.78,
        style: 0.2,
        use_speaker_boost: true,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `فشل توليد الصوت من ElevenLabs (${res.status}): ${errText.slice(0, 240)}`
    );
  }

  const arrayBuffer = await res.arrayBuffer();
  return {
    audioBuffer: Buffer.from(arrayBuffer),
    voiceId,
    modelId,
    charCount: cleanText.length,
  };
}
