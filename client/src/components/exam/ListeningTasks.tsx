import { useEffect, useRef, useState } from "react";
import type {
  AnswerPayload,
  ListeningChooseResponsePayload,
  ListeningGroupPayload,
} from "@mockband/shared";
import { ttsProvider, type SpeechTurn } from "../../audio/tts";
import { McqQuestionPanel } from "./ReadingTasks";
import { WaveformBars } from "./Illustrations";

export function ListeningTask({
  itemKey,
  taskType,
  payload,
  answer,
  volume,
  canReplay,
  onChange,
}: {
  itemKey: string;
  taskType:
    | "listening_choose_response"
    | "listening_conversation"
    | "listening_announcement"
    | "listening_academic_talk";
  payload: ListeningChooseResponsePayload | ListeningGroupPayload;
  answer: AnswerPayload | null;
  volume: number;
  canReplay: boolean;
  onChange: (next: AnswerPayload) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const playedGroupsRef = useRef<Set<string>>(new Set());

  const isGroup = taskType !== "listening_choose_response";
  const groupPayload = isGroup ? (payload as ListeningGroupPayload) : null;
  const playId = isGroup && groupPayload ? groupPayload.groupId : itemKey;
  const turns: SpeechTurn[] = payload.audioTurns;

  const playAudio = async () => {
    setTtsError(null);
    setPlaying(true);
    await ttsProvider.speakTurns(turns, {
      volume,
      onTurnStart: (_idx, turn) => setActiveSpeaker(`${turn.speaker} (${turn.accent?.toUpperCase() ?? "US"})`),
      onEnd: () => {
        setPlaying(false);
        setHasPlayed(true);
        setActiveSpeaker(null);
      },
      onError: (msg) => {
        setTtsError(msg);
        setPlaying(false);
        setHasPlayed(true);
      },
    });
  };

  useEffect(() => {
    setHasPlayed(playedGroupsRef.current.has(playId));
    // Auto-play audio once when entering a new item or new conversation/talk group
    if (!playedGroupsRef.current.has(playId)) {
      playedGroupsRef.current.add(playId);
      const t = window.setTimeout(() => {
        void playAudio();
      }, 250);
      return () => {
        window.clearTimeout(t);
        ttsProvider.stop();
      };
    }
    return () => {
      ttsProvider.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playId]);

  const selected = answer?.kind === "mcq" ? answer.optionId : null;
  const titleLabel =
    taskType === "listening_choose_response"
      ? "Listen and Choose a Response"
      : taskType === "listening_conversation"
        ? "Conversation"
        : taskType === "listening_announcement"
          ? "Announcement"
          : "Academic Talk";

  return (
    <div className="mx-auto grid w-full max-w-[1400px] gap-8 lg:grid-cols-12 xl:gap-10">
      {/* Left audio player card — audio text is NEVER shown! */}
      <div className="lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs lg:p-9">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-700">
              {titleLabel}
            </span>
            {isGroup && groupPayload && (
              <span className="text-xs font-medium text-slate-500">
                Q{groupPayload.groupIndex + 1}/{groupPayload.groupSize}
              </span>
            )}
          </div>

          <h2 className="mt-4 text-lg font-bold text-slate-900">
            {groupPayload ? groupPayload.title : "Listen Carefully"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {groupPayload
              ? groupPayload.sceneLabel
              : (payload as ListeningChooseResponsePayload).promptLabel}
          </p>

          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-7 text-center">
            <WaveformBars active={playing} />
            <div className="mt-4 text-sm font-semibold text-slate-800">
              {playing
                ? activeSpeaker
                  ? `Speaking: ${activeSpeaker}`
                  : "Playing audio…"
                : hasPlayed
                  ? "Audio complete"
                  : "Ready to play"}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {canReplay
                ? "Practice mode: replay allowed."
                : "Exam mode: audio plays once only. Text is hidden."}
            </p>

            <div className="mt-4 flex gap-2">
              {(canReplay || !hasPlayed) && (
                <button
                  type="button"
                  disabled={playing}
                  onClick={() => void playAudio()}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {playing ? "Playing…" : hasPlayed ? "Replay Audio" : "Play Audio"}
                </button>
              )}
              {playing && (
                <button
                  type="button"
                  onClick={() => {
                    ttsProvider.stop();
                    setPlaying(false);
                    setHasPlayed(true);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Stop
                </button>
              )}
            </div>
            {ttsError && (
              <p className="mt-3 rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {ttsError}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Right written options */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-10">
          <McqQuestionPanel
            eyebrow={titleLabel}
            question={
              groupPayload
                ? groupPayload.question
                : "Select the best response to what you just heard:"
            }
            options={payload.options}
            selectedOptionId={selected}
            onSelect={(optionId) => onChange({ kind: "mcq", optionId })}
          />
        </div>
      </div>
    </div>
  );
}
