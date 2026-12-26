export interface SpeechTurn {
  speaker: string;
  role?: string;
  accent?: "us" | "uk" | "au";
  text: string;
}

export interface TTSProvider {
  readonly isSupported: boolean;
  speakTurns(
    turns: SpeechTurn[],
    opts: {
      volume: number;
      rate?: number;
      onTurnStart?: (index: number, turn: SpeechTurn) => void;
      onEnd?: () => void;
      onError?: (msg: string) => void;
    },
  ): Promise<void>;
  stop(): void;
}

function accentToLangPrefixes(accent?: "us" | "uk" | "au"): string[] {
  if (accent === "uk") return ["en-GB", "en-IE", "en"];
  if (accent === "au") return ["en-AU", "en-NZ", "en"];
  return ["en-US", "en-CA", "en"];
}

function pickVoiceForSpeaker(
  voices: SpeechSynthesisVoice[],
  speakerKey: string,
  accent: "us" | "uk" | "au" | undefined,
  usedVoiceNames: Map<string, string>,
): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined;
  const existing = usedVoiceNames.get(speakerKey);
  if (existing) {
    const match = voices.find((v) => v.name === existing);
    if (match) return match;
  }

  const prefs = accentToLangPrefixes(accent);
  let pool: SpeechSynthesisVoice[] = [];
  for (const pref of prefs) {
    const found = voices.filter((v) => v.lang.toLowerCase().startsWith(pref.toLowerCase()));
    if (found.length > 0) {
      pool = found;
      break;
    }
  }
  if (pool.length === 0) pool = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  if (pool.length === 0) pool = voices;

  const alreadyTaken = new Set(usedVoiceNames.values());
  const distinct = pool.find((v) => !alreadyTaken.has(v.name)) ?? pool[usedVoiceNames.size % pool.length];
  if (distinct) usedVoiceNames.set(speakerKey, distinct.name);
  return distinct;
}

export class BrowserSpeechTTSProvider implements TTSProvider {
  private cancelled = false;

  get isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  private async loadVoices(): Promise<SpeechSynthesisVoice[]> {
    if (!this.isSupported) return [];
    const immediate = window.speechSynthesis.getVoices();
    if (immediate.length > 0) return immediate;
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => resolve(window.speechSynthesis.getVoices()), 500);
      window.speechSynthesis.onvoiceschanged = () => {
        window.clearTimeout(timer);
        resolve(window.speechSynthesis.getVoices());
      };
    });
  }

  async speakTurns(
    turns: SpeechTurn[],
    opts: {
      volume: number;
      rate?: number;
      onTurnStart?: (index: number, turn: SpeechTurn) => void;
      onEnd?: () => void;
      onError?: (msg: string) => void;
    },
  ): Promise<void> {
    if (!this.isSupported) {
      opts.onError?.("Text-to-speech is not supported in this browser.");
      opts.onEnd?.();
      return;
    }

    this.stop();
    this.cancelled = false;
    const voices = await this.loadVoices();
    const usedVoices = new Map<string, string>();

    for (let i = 0; i < turns.length; i++) {
      if (this.cancelled) break;
      const turn = turns[i];
      opts.onTurnStart?.(i, turn);

      await new Promise<void>((resolve) => {
        if (this.cancelled) {
          resolve();
          return;
        }
        const utter = new SpeechSynthesisUtterance(turn.text);
        utter.volume = Math.max(0, Math.min(1, opts.volume));
        utter.rate = opts.rate ?? 0.96;
        const voice = pickVoiceForSpeaker(voices, `${turn.speaker}:${turn.role ?? ""}`, turn.accent, usedVoices);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = turn.accent === "uk" ? "en-GB" : turn.accent === "au" ? "en-AU" : "en-US";
        }
        // Slight pitch offset per distinct speaker if device only has one English voice
        const speakerIdx = Array.from(usedVoices.keys()).indexOf(`${turn.speaker}:${turn.role ?? ""}`);
        utter.pitch = speakerIdx % 2 === 1 ? 1.08 : 0.97;

        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      });

      // Short natural pause between speakers
      if (!this.cancelled && i < turns.length - 1) {
        await new Promise((r) => window.setTimeout(r, 280));
      }
    }

    if (!this.cancelled) opts.onEnd?.();
  }

  stop(): void {
    this.cancelled = true;
    if (this.isSupported) {
      window.speechSynthesis.cancel();
    }
  }
}

export const ttsProvider: TTSProvider = new BrowserSpeechTTSProvider();

/** Play a pleasant gentle chime using Web Audio API for speaker verification. */
export function playTestTone(volume = 0.6): void {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(523.25, now); // C5
  osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.18); // E5
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(Math.max(0.02, volume * 0.25), now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.5);
  window.setTimeout(() => void ctx.close(), 700);
}
