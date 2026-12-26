import { useRef, useState } from "react";
import { playTestTone } from "../../audio/tts";
import { AudioCaptureSession, isRecordingSupported } from "../../audio/recorder";

export function EquipmentCheck({
  volume,
  onVolumeChange,
  keepAudio,
  onKeepAudioChange,
  mode,
  onContinue,
}: {
  volume: number;
  onVolumeChange: (v: number) => void;
  keepAudio: boolean;
  onKeepAudioChange: (v: boolean) => void;
  mode: "exam" | "practice";
  onContinue: () => void;
}) {
  const [speakerChecked, setSpeakerChecked] = useState(false);
  const [micStatus, setMicStatus] = useState<"idle" | "recording" | "ready" | "error">("idle");
  const [micError, setMicError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const sessionRef = useRef<AudioCaptureSession | null>(null);

  const testSpeaker = () => {
    playTestTone(volume);
    setSpeakerChecked(true);
  };

  const testMic = async () => {
    setMicError(null);
    if (!isRecordingSupported()) {
      setMicStatus("error");
      setMicError(
        "Microphone recording is unavailable in this browser. You can still take Reading, Listening, and Writing, or switch to Chrome/Edge for Speaking.",
      );
      return;
    }

    try {
      const session = new AudioCaptureSession();
      sessionRef.current = session;
      setMicStatus("recording");
      await session.start((lvl) => setLevel(lvl));

      window.setTimeout(async () => {
        if (sessionRef.current !== session) return;
        const result = await session.stop();
        sessionRef.current = null;
        setLevel(0);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(result.blob));
        setMicStatus("ready");
      }, 2800);
    } catch (err) {
      setMicStatus("error");
      setLevel(0);
      setMicError(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow access in your browser address bar to record Speaking answers."
          : "Could not access microphone. Check that a headset or mic is connected.",
      );
    }
  };

  const stopEarly = async () => {
    if (!sessionRef.current) return;
    const s = sessionRef.current;
    sessionRef.current = null;
    const result = await s.stop();
    setLevel(0);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(result.blob));
    setMicStatus("ready");
  };

  return (
    <div className="mx-auto w-full max-w-5xl py-6 lg:py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
        <div className="flex items-center gap-4">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-base font-bold text-blue-700">
            1
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Equipment & Audio Check</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Confirm your speakers and microphone before starting your{" "}
              <span className="font-medium capitalize text-slate-700">{mode}</span> session.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
        {/* Speaker check */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-slate-900">Speaker / Headphones Check</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Click play and adjust the slider to a comfortable listening volume.
              </p>
            </div>
            <button
              type="button"
              onClick={testSpeaker}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              {speakerChecked ? "Replay Test Tone" : "Play Test Tone"}
            </button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="text-xs font-medium text-slate-500">Volume</span>
            <input
              type="range"
              aria-label="Test volume"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer accent-blue-700"
            />
            <span className="w-10 text-right font-mono text-xs text-slate-600">
              {Math.round(volume * 100)}%
            </span>
          </div>
          {speakerChecked && (
            <p className="mt-2 text-xs font-medium text-emerald-700">
              ✓ Test tone played. You can adjust volume anytime in the top bar.
            </p>
          )}
        </div>

        {/* Microphone check */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-slate-900">Microphone Check</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Record a quick 3-second clip and verify your voice level.
              </p>
            </div>
            {micStatus === "recording" ? (
              <button
                type="button"
                onClick={stopEarly}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Stop Recording
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void testMic()}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {micStatus === "ready" ? "Test Again" : "Test Microphone"}
              </button>
            )}
          </div>

          {/* Live level bar */}
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all duration-75 ${
                micStatus === "recording" ? "bg-emerald-500" : "bg-slate-300"
              }`}
              style={{ width: `${Math.round(level * 100)}%` }}
            />
          </div>

          {micStatus === "recording" && (
            <p className="mt-2 text-xs font-medium text-emerald-700">
              Recording… say a short sentence such as “Testing my microphone.”
            </p>
          )}
          {previewUrl && micStatus === "ready" && (
            <div className="mt-3 flex items-center gap-3 rounded-lg bg-emerald-50 p-3">
              <span className="text-xs font-semibold text-emerald-800">✓ Sample ready:</span>
              <audio controls src={previewUrl} className="h-8 flex-1" />
            </div>
          )}
          {micError && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {micError}
            </div>
          )}
        </div>
        </div>

        {/* Privacy option */}
        <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={keepAudio}
            onChange={(e) => onKeepAudioChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-blue-700"
          />
          <span>
            <strong className="text-slate-800">Optional: keep my speaking audio recordings</strong>{" "}
            after transcription. By default, audio is deleted immediately once transcribed.
          </span>
        </label>

        {/* Disclaimer */}
        <div className="mt-5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
          Unofficial practice tool. Not affiliated with or endorsed by ETS. Scores are estimated
          approximations for study purposes.
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onContinue}
            className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
          >
            Continue to Directions →
          </button>
        </div>
      </div>
    </div>
  );
}
