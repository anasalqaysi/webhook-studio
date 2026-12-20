import type { ChannelPlatform } from "@/types/domain";
import { InstagramAdapter } from "./instagram";
import { TelegramAdapter } from "./telegram";
import type { ChannelAdapter } from "./types";
import { WhatsAppAdapter } from "./whatsapp";

const adapters: Partial<Record<ChannelPlatform, ChannelAdapter>> = {
  instagram: new InstagramAdapter(),
  whatsapp: new WhatsAppAdapter(),
  telegram: new TelegramAdapter(),
};

export function getChannelAdapter(platform: ChannelPlatform): ChannelAdapter {
  const adapter = adapters[platform];
  if (!adapter) {
    throw new Error(`لا يوجد محول (Adapter) مسجل للمنصة: ${platform}`);
  }
  return adapter;
}
