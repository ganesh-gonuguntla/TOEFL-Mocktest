import { useEffect, useRef, useState } from "react";
import type {
  AnswerPayload,
  SpeakingInterviewPayload,
  SpeakingListenRepeatPayload,
} from "@mockband/shared";
import { api } from "../../api";
import { ttsProvider } from "../../audio/tts";
import { AudioCaptureSession, isRecordingSupported } from "../../audio/recorder";
import { ScenarioIllustration, WaveformBars } from "./Illustrations";

type Phase = "playing" | "recording" | "transcribing" | "done" | "error";

export function SpeakingTask({
  itemKey,
  taskType,
  payload,
  volume,
  keepAudio,
  canReplay,
  onComplete,
}: {
  itemKey: string;
  taskType: "speaking_listen_repeat" | "speaking_interview";
  payload: SpeakingListenRepeatPayload | SpeakingInterviewPayload;
  volume: number;
  keepAudio: boolean;
  canReplay: boolean;
  onComplete: (answer: AnswerPayload, autoAdvance: boolean) => void;
}) {
  const [phase, setPhase] = useState<Phase>("playing");
  const [secondsLeft, setSecondsLeft] = useState<number>(payload.recordDurationSec);
  const [level, setLevel] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string>("Listening to prompt…");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcriptPreview, setTranscriptPreview] = useState<string>("");

  const sessionRef = useRef<AudioCaptureSession | null>(null);
  const countdownRef = useRef<number | null>(null);
  const startedForKey = useRef<string>("");
  const finishedRef = useRef(false);

  const isRepeat = taskType === "speaking_listen_repeat";
  const spokenText = isRepeat
    ? (payload as SpeakingListenRepeatPayload).sentenceText
    : (payload as SpeakingInterviewPayload).questionText;

  const stopRecordingAndSave = async (autoAdvance: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (countdownRef.current !== null) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }

    const session = sessionRef.current;
    sessionRef.current = null;
    if (!session) {
      onComplete(
        {
          kind: "speaking",
          transcript: "",
          transcriptSource: "none",
          durationMs: 0,
          recordingSkippedReason: errorMsg ?? "Recording unavailable",
        },
        autoAdvance,
      );
      return;
    }

    setPhase("transcribing");
    setStatusMsg("Processing your recording…");
    setLevel(0);

    try {
      const rec = await session.stop();
      let finalTranscript = rec.browserTranscript;
      let source: "whisper" | "browser_speech" | "none" = rec.browserTranscript
        ? "browser_speech"
        : "none";
      let wordTimestamps: Array<{ word: string; start: number; end: number }> = [];
      let audioId: string | undefined;

      // Upload to server for Groq Whisper transcription if configured
      try {
        const res = await api.transcribeAudio({
          audioBase64: rec.base64,
          mimeType: rec.mimeType,
          keepAudio,
        });
        audioId = res.audioId;
        if (res.whisperAvailable && res.transcript) {
          finalTranscript = res.transcript;
          source = "whisper";
          wordTimestamps = res.wordTimestamps;
        }
      } catch {
        // Gracefully keep browser transcript fallback if Whisper is unavailable/offline
      }

      setTranscriptPreview(finalTranscript);
      setPhase("done");
      setStatusMsg("Response saved.");
      onComplete(
        {
          kind: "speaking",
          transcript: finalTranscript,
          transcriptSource: source,
          durationMs: rec.durationMs,
          wordTimestamps: wordTimestamps.length > 0 ? wordTimestamps : undefined,
          audioId,
          keepAudio,
        },
        autoAdvance,
      );
    } catch {
      setPhase("error");
      setErrorMsg("Could not process recording. You may continue to the next item.");
      onComplete(
        {
          kind: "speaking",
          transcript: "",
          transcriptSource: "none",
          durationMs: 0,
          recordingSkippedReason: "Recording processing failed",
        },
        false,
      );
    }
  };

  const beginRecording = async () => {
    if (!isRecordingSupported()) {
      setPhase("error");
      setErrorMsg(
        "Your browser does not support audio recording (MediaRecorder). Please switch to Chrome, Edge, or Firefox.",
      );
      return;
    }

    try {
      const session = new AudioCaptureSession();
      sessionRef.current = session;
      setPhase("recording");
      setSecondsLeft(payload.recordDurationSec);
      setStatusMsg("Recording now — speak clearly into your microphone.");
      await session.start((lvl) => setLevel(lvl));

      const deadline = Date.now() + payload.recordDurationSec * 1000;
      countdownRef.current = window.setInterval(() => {
        const rem = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        setSecondsLeft(rem);
        if (rem <= 0) {
          void stopRecordingAndSave(true);
        }
      }, 200);
    } catch (err) {
      setPhase("error");
      setErrorMsg(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access in your browser settings to record Speaking answers."
          : "Could not start recording. Check that a microphone is connected.",
      );
    }
  };

  const playPromptAndRecord = async () => {
    finishedRef.current = false;
    setErrorMsg(null);
    setPhase("playing");
    setStatusMsg("Listen carefully — audio plays once (text hidden).");
    await ttsProvider.speakTurns(
      [{ speaker: isRepeat ? "Guide" : "Interviewer", accent: payload.accent, text: spokenText }],
      {
        volume,
        onEnd: () => {
          void beginRecording();
        },
        onError: (msg) => {
          setErrorMsg(msg);
          void beginRecording();
        },
      },
    );
  };

  useEffect(() => {
    if (startedForKey.current === itemKey) return;
    startedForKey.current = itemKey;
    const t = window.setTimeout(() => {
      void playPromptAndRecord();
    }, 300);

    return () => {
      window.clearTimeout(t);
      ttsProvider.stop();
      if (countdownRef.current !== null) window.clearInterval(countdownRef.current);
      sessionRef.current?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemKey]);

  const warning = phase === "recording" && secondsLeft <= 3;

  return (
    <div className="mx-auto w-full max-w-5xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            {isRepeat ? "Listen and Repeat" : "Take an Interview"}
          </span>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            {isRepeat
              ? (payload as SpeakingListenRepeatPayload).scenarioTitle
              : (payload as SpeakingInterviewPayload).topicTitle}
          </h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {payload.sequenceIndex + 1} of {payload.totalInScenario}
        </span>
      </div>

      <div className="mt-7 grid items-center gap-8 md:grid-cols-2">
      {/* Illustration or Interviewer badge (NO prompt text shown!) */}
      <div className="flex flex-col items-center text-center">
        {isRepeat ? (
          <>
            <ScenarioIllustration
              kind={(payload as SpeakingListenRepeatPayload).illustrationKey}
            />
            <p className="mt-3 max-w-md text-xs text-slate-500">
              {(payload as SpeakingListenRepeatPayload).scenarioDescription}
            </p>
          </>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 px-10 py-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-900 text-lg font-bold text-white shadow-sm">
              SB
            </div>
            <div className="mt-3 text-sm font-bold text-slate-900">
              {(payload as SpeakingInterviewPayload).interviewerName}
            </div>
            <div className="text-xs uppercase tracking-wide text-blue-700">
              Topic focus: {(payload as SpeakingInterviewPayload).questionFocus}
            </div>
            <p className="mt-2 max-w-sm text-xs text-slate-500">
              No preparation time. Recording begins automatically right after the question ends.
            </p>
          </div>
        )}
      </div>

      {/* Live audio / recording panel */}
      <div
        className={`rounded-xl border p-8 text-center transition ${
          phase === "recording"
            ? warning
              ? "border-red-300 bg-red-50/70"
              : "border-emerald-300 bg-emerald-50/60"
            : "border-slate-200 bg-slate-50"
        }`}
      >
        <div className="flex items-center justify-center gap-4">
          <WaveformBars
            active={phase === "playing" || phase === "recording"}
            color={phase === "recording" ? (warning ? "bg-red-600" : "bg-emerald-600") : "bg-blue-700"}
          />
          {phase === "recording" && (
            <div
              className={`font-mono text-2xl font-bold tabular-nums ${
                warning ? "text-red-700" : "text-emerald-800"
              }`}
            >
              0:{String(secondsLeft).padStart(2, "0")}
            </div>
          )}
        </div>

        <p className="mt-3 text-sm font-semibold text-slate-800">{statusMsg}</p>

        {phase === "recording" && (
          <div className="mx-auto mt-3 h-2.5 w-64 max-w-full overflow-hidden rounded-full bg-white/90">
            <div
              className={`h-full transition-all duration-75 ${warning ? "bg-red-500" : "bg-emerald-500"}`}
              style={{ width: `${Math.round(level * 100)}%` }}
            />
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {errorMsg}
          </div>
        )}

        {phase === "done" && transcriptPreview && (
          <p className="mt-3 text-xs text-slate-500">
            Captured transcript preview ready for scoring in your results.
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {phase === "recording" && (
            <button
              type="button"
              onClick={() => void stopRecordingAndSave(true)}
              className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Stop & Continue →
            </button>
          )}
          {canReplay && (phase === "done" || phase === "error") && (
            <button
              type="button"
              onClick={() => void playPromptAndRecord()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Retry (Practice Mode)
            </button>
          )}
          {phase === "error" && (
            <button
              type="button"
              onClick={() =>
                onComplete(
                  {
                    kind: "speaking",
                    transcript: "",
                    transcriptSource: "none",
                    durationMs: 0,
                    recordingSkippedReason: errorMsg ?? "Microphone skipped",
                  },
                  true,
                )
              }
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Skip & Continue →
            </button>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
