import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { attachUser, type AuthedRequest } from "../auth.js";
import { transcribeWithGroqWhisper } from "../llm/providers.js";

export const audioRouter = Router();

audioRouter.use(attachUser);

const AUDIO_DIR = path.resolve(process.cwd(), "uploads/audio");

/**
 * Accept base64-encoded audio recording from MediaRecorder.
 * Transcribes with Groq Whisper when GROQ_API_KEY is configured.
 * Deletes audio immediately after transcription unless keepAudio === true.
 */
audioRouter.post("/transcribe", async (req: AuthedRequest, res) => {
  try {
    const audioBase64 = typeof req.body?.audioBase64 === "string" ? req.body.audioBase64 : "";
    const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType : "audio/webm";
    const keepAudio = Boolean(req.body?.keepAudio);

    if (!audioBase64) {
      res.status(400).json({ error: "Missing audio payload", code: "VALIDATION" });
      return;
    }

    const buffer = Buffer.from(audioBase64, "base64");
    // Hard cap 6 MB per short speaking recording
    if (buffer.length > 6 * 1024 * 1024) {
      res.status(413).json({ error: "Audio file too large (max 6 MB)", code: "TOO_LARGE" });
      return;
    }

    let savedAudioId: string | undefined;
    if (keepAudio) {
      await fs.mkdir(AUDIO_DIR, { recursive: true });
      const ext = mimeType.includes("mp4") ? "mp4" : mimeType.includes("ogg") ? "ogg" : "webm";
      savedAudioId = `${crypto.randomUUID()}.${ext}`;
      await fs.writeFile(path.join(AUDIO_DIR, savedAudioId), buffer);
    }

    if (!process.env.GROQ_API_KEY?.trim()) {
      res.json({
        transcript: "",
        wordTimestamps: [],
        transcriptSource: "none",
        whisperAvailable: false,
        audioId: savedAudioId,
        note: "GROQ_API_KEY is not configured; using browser speech transcript fallback when available.",
      });
      return;
    }

    const ext = mimeType.includes("mp4") ? "mp4" : mimeType.includes("ogg") ? "ogg" : "webm";
    const result = await transcribeWithGroqWhisper(buffer, mimeType, `speech.${ext}`);
    res.json({
      transcript: result.transcript,
      wordTimestamps: result.wordTimestamps,
      durationSec: result.durationSec,
      transcriptSource: "whisper",
      whisperAvailable: true,
      audioId: savedAudioId,
    });
  } catch (err) {
    console.error("Audio transcription error:", err);
    res.status(502).json({
      error: err instanceof Error ? err.message : "Transcription failed",
      code: "TRANSCRIPTION_FAILED",
    });
  }
});
