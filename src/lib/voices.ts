/**
 * The voices students can pick for each speaker. All are Google's prebuilt Gemini voices, which work
 * for both read-aloud (/api/tts) and live calls (/api/live/token). Choices are saved on this device.
 */
export type VoiceSlot = "call" | "judge" | "counsel";
export type VoiceOption = { name: string; note: string };

export const VOICE_OPTIONS: Record<VoiceSlot, VoiceOption[]> = {
  call: [
    { name: "Puck", note: "Upbeat and friendly" },
    { name: "Kore", note: "Firm and clear" },
    { name: "Charon", note: "Deep and calm" },
    { name: "Aoede", note: "Warm and relaxed" },
    { name: "Fenrir", note: "Lively and fast" },
    { name: "Sulafat", note: "Soft and patient" },
  ],
  judge: [
    { name: "Charon", note: "Deep, calm High Court judge" },
    { name: "Kore", note: "Firm, no-nonsense judge" },
    { name: "Gacrux", note: "Older, experienced judge" },
    { name: "Alnilam", note: "Strict and steady" },
  ],
  counsel: [
    { name: "Orus", note: "Confident and firm" },
    { name: "Fenrir", note: "Quick and sharp" },
    { name: "Algieba", note: "Smooth and persuasive" },
    { name: "Despina", note: "Calm and precise" },
  ],
};

export const DEFAULT_VOICE: Record<VoiceSlot, string> = { call: "Puck", judge: "Charon", counsel: "Orus" };

/** Every voice name the server accepts. */
export const ALLOWED_VOICES = new Set(Object.values(VOICE_OPTIONS).flatMap((list) => list.map((v) => v.name)).concat("Aoede"));

/** The line each picker plays when you tap play. */
export const PREVIEW_LINE: Record<VoiceSlot, string> = {
  call: "Hi! I'm Legal Mouse. What would you like to study today?",
  judge: "Objection sustained. Counsel, kindly rephrase your question.",
  counsel: "My Lord, with the greatest respect, my learned friend has misread section thirty six of the Constitution.",
};

const KEY = "lm-voice-";

export function getVoicePref(slot: VoiceSlot): string {
  if (typeof window === "undefined") return DEFAULT_VOICE[slot];
  try {
    const saved = localStorage.getItem(KEY + slot);
    if (saved && VOICE_OPTIONS[slot].some((v) => v.name === saved)) return saved;
  } catch {
    /* storage blocked */
  }
  return DEFAULT_VOICE[slot];
}

export function setVoicePref(slot: VoiceSlot, name: string) {
  try {
    localStorage.setItem(KEY + slot, name);
  } catch {
    /* storage blocked */
  }
}
