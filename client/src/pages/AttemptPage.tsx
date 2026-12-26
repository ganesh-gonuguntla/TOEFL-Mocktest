import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  TASK_TYPE_LABELS,
  TIMER_WARNING_SEC,
  TIMER_WARNING_SHORT_SEC,
  type AnswerPayload,
  type AttemptViewDto,
  type ListeningChooseResponsePayload,
  type ListeningGroupPayload,
  type ReadingAcademicPassagePayload,
  type ReadingCompleteWordsPayload,
  type ReadingDailyLifePayload,
  type SpeakingInterviewPayload,
  type SpeakingListenRepeatPayload,
  type WritingBuildSentencePayload,
  type WritingDiscussionPayload,
  type WritingEmailPayload,
} from "@mockband/shared";
import { api } from "../api";
import { ttsProvider } from "../audio/tts";
import { EquipmentCheck } from "../components/exam/EquipmentCheck";
import { DirectionsScreen } from "../components/exam/DirectionsScreen";
import {
  AcademicPassageTask,
  CompleteWordsTask,
  DailyLifeTask,
} from "../components/exam/ReadingTasks";
import { ListeningTask } from "../components/exam/ListeningTasks";
import {
  AcademicDiscussionTask,
  BuildSentenceTask,
  WriteEmailTask,
} from "../components/exam/WritingTasks";
import { SpeakingTask } from "../components/exam/SpeakingTasks";
import { ReportQuestionModal, ReviewModal } from "../components/exam/Modals";

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [view, setView] = useState<AttemptViewDto | null>(null);
  const [draftAnswer, setDraftAnswer] = useState<AnswerPayload | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0); // serverNow - clientNow
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [timerHidden, setTimerHidden] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [keepAudio, setKeepAudio] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const autoAdvanceLockRef = useRef(false);

  const applyView = useCallback((next: AttemptViewDto) => {
    setClockOffsetMs(next.serverNowMs - Date.now());
    setView(next);
    setKeepAudio(next.state.keepAudio);
    setDraftAnswer((next.currentItem?.answer as AnswerPayload | null) ?? null);
    autoAdvanceLockRef.current = false;
    if (next.stage === "results" || next.status !== "in_progress") {
      navigate(`/results/${next.id}`, { replace: true });
    }
  }, [navigate]);

  // Initial load / refresh resume
  useEffect(() => {
    if (!id) return;
    api
      .getAttemptView(id)
      .then(({ view: v }) => applyView(v))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load attempt"));
    return () => {
      ttsProvider.stop();
    };
  }, [id, applyView]);

  // Warn on browser refresh/close while test is active
  useEffect(() => {
    if (!view || view.stage === "results" || view.status !== "in_progress") return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [view]);

  // Flush autosave helper
  const persistAnswer = useCallback(
    async (attemptItemId: string, ans: AnswerPayload) => {
      if (!id) return;
      setSaveState("saving");
      try {
        await api.saveAnswer(id, { attemptItemId, answer: ans });
        setSaveState("saved");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Save failed";
        setSaveState("error");
        setToast(msg);
        window.setTimeout(() => setToast(null), 4000);
      }
    },
    [id],
  );

  const handleAnswerChange = useCallback(
    (next: AnswerPayload) => {
      setDraftAnswer(next);
      const itemId = view?.currentItem?.attemptItemId;
      if (!itemId) return;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      // Debounce quick typing while saving almost immediately
      saveTimerRef.current = window.setTimeout(() => {
        void persistAnswer(itemId, next);
      }, 280);
    },
    [view?.currentItem?.attemptItemId, persistAnswer],
  );

  const handleAdvance = useCallback(
    async (opts?: { forceAdvanceModule?: boolean; keepAudio?: boolean; latestAnswer?: AnswerPayload }) => {
      if (!id || !view || busy) return;
      setBusy(true);
      ttsProvider.stop();
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      try {
        const item = view.currentItem;
        const ansToSave = opts?.latestAnswer ?? draftAnswer;
        if (view.stage === "task" && item && ansToSave) {
          await api.saveAnswer(id, { attemptItemId: item.attemptItemId, answer: ansToSave }).catch(() => {});
        }
        const { view: next } = await api.advanceAttempt(id, {
          forceAdvanceModule: opts?.forceAdvanceModule,
          keepAudio: opts?.keepAudio,
        });
        applyView(next);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not advance");
      } finally {
        setBusy(false);
      }
    },
    [id, view, busy, draftAnswer, applyView],
  );

  // Server-owned countdown timer with clock offset correction & auto-advance on expiry
  useEffect(() => {
    if (!view || view.stage !== "task") {
      setRemainingSec(null);
      return;
    }
    if (view.state.paused) {
      setRemainingSec(
        view.state.pausedRemainingMs !== null
          ? Math.ceil(view.state.pausedRemainingMs / 1000)
          : null,
      );
      return;
    }
    const deadline = view.state.deadlineAtMs;
    if (!deadline) {
      setRemainingSec(null);
      return;
    }

    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const rem = Math.max(0, Math.ceil((deadline - serverNow) / 1000));
      setRemainingSec(rem);
      if (rem <= 0 && !autoAdvanceLockRef.current) {
        autoAdvanceLockRef.current = true;
        const forceMod =
          view.state.timerScope === "module" ||
          (view.state.timerScope === "task" && view.state.currentSection === "writing");
        void handleAdvance({ forceAdvanceModule: forceMod });
      }
    };
    tick();
    const timer = window.setInterval(tick, 300);
    return () => window.clearInterval(timer);
  }, [view, clockOffsetMs, handleAdvance]);

  // Keyboard shortcuts: 1-4 selects MCQ options
  useEffect(() => {
    if (!view || view.stage !== "task" || !view.currentItem) return;
    const item = view.currentItem;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const options = item.payload.options as Array<{ id: string }> | undefined;
      if (options && options.length === 4 && ["1", "2", "3", "4"].includes(e.key)) {
        const opt = options[Number(e.key) - 1];
        if (opt) handleAnswerChange({ kind: "mcq", optionId: opt.id });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, handleAnswerChange]);

  const handleNavigate = async (targetIdx: number) => {
    if (!id || !view) return;
    if (view.currentItem && draftAnswer) {
      await persistAnswer(view.currentItem.attemptItemId, draftAnswer);
    }
    const { view: next } = await api.navigateAttempt(id, targetIdx);
    applyView(next);
  };

  const handleFlag = async () => {
    if (!id || !view?.currentItem) return;
    const { flagged } = await api.toggleFlag(id, view.currentItem.attemptItemId);
    setView((prev) =>
      prev
        ? {
            ...prev,
            currentItem: prev.currentItem ? { ...prev.currentItem, flagged } : null,
            moduleItems: prev.moduleItems.map((m) =>
              m.attemptItemId === prev.currentItem?.attemptItemId ? { ...m, flagged } : m,
            ),
          }
        : prev,
    );
  };

  const handlePause = async () => {
    if (!id) return;
    const { view: next } = await api.togglePause(id);
    applyView(next);
  };

  const handleCheckExplanation = async () => {
    if (!id || !view?.currentItem) return;
    if (draftAnswer) {
      await persistAnswer(view.currentItem.attemptItemId, draftAnswer);
    }
    const { view: next } = await api.checkExplanation(id);
    setView(next);
  };

  if (error && !view) {
    return (
      <div className="flex min-h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Unable to load exam</h1>
          <p className="mt-2 text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  if (!view) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-100 text-sm text-slate-500">
        Loading your test session…
      </div>
    );
  }

  const timerDuration = view.state.timerDurationSec ?? 0;
  const isShortTask = timerDuration > 0 && timerDuration <= 90;
  const warningThreshold = isShortTask ? TIMER_WARNING_SHORT_SEC : TIMER_WARNING_SEC;
  const timerWarning = remainingSec !== null && remainingSec <= warningThreshold;

  const isSpeakingTask = view.currentItem?.taskType.startsWith("speaking_");
  const isModuleEnd = view.progress.questionNumber >= view.progress.totalInModule;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      {/* ======== DISTRACTION-FREE DARK EXAM HEADER ======== */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white shadow-sm">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-3 lg:px-10">
          {/* Left: section name & question counter */}
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-bold tracking-wide uppercase">
              {view.state.currentSection}
            </span>
            {view.state.currentModule && (
              <span className="hidden text-xs font-medium text-slate-300 sm:inline">
                {view.state.currentModule === "m1" ? "Module 1" : "Module 2"}
              </span>
            )}
            {view.stage === "task" && view.progress.totalInModule > 0 && (
              <span className="text-sm font-semibold text-slate-100">
                Question {view.progress.questionNumber} of {view.progress.totalInModule}
              </span>
            )}
            {view.mode === "practice" && (
              <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                Practice
              </span>
            )}
          </div>

          {/* Center: server-owned timer with Hide/Show */}
          <div className="flex items-center gap-2">
            {view.stage === "task" && remainingSec !== null && (
              <div className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1">
                {!timerHidden ? (
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      view.state.paused
                        ? "text-amber-300"
                        : timerWarning
                          ? "text-red-400 animate-pulse"
                          : "text-white"
                    }`}
                    aria-live="polite"
                  >
                    {view.state.paused ? "PAUSED " : ""}
                    {formatTime(remainingSec)}
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">Timer hidden</span>
                )}
                <button
                  type="button"
                  onClick={() => setTimerHidden((h) => !h)}
                  className="text-[11px] font-medium text-slate-300 hover:text-white underline-offset-2 hover:underline"
                >
                  {timerHidden ? "Show" : "Hide"}
                </button>
              </div>
            )}

            {view.stage === "task" && view.progress.canPause && (
              <button
                type="button"
                onClick={() => void handlePause()}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                {view.state.paused ? "Resume" : "Pause"}
              </button>
            )}
          </div>

          {/* Right: volume, Back, Review, Next */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="hidden items-center gap-1.5 text-xs text-slate-300 md:flex">
              <span>Vol</span>
              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-16 accent-blue-500"
              />
            </label>

            {view.stage === "task" && view.progress.canGoBack && (
              <button
                type="button"
                onClick={() => void handleNavigate(view.state.currentItemIndex - 1)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
              >
                ← Back
              </button>
            )}

            {view.stage === "task" && view.progress.canReview && (
              <button
                type="button"
                onClick={() => setShowReview(true)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
              >
                Review
              </button>
            )}

            {view.stage === "task" && !isSpeakingTask && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAdvance()}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {busy ? "Saving…" : isModuleEnd ? "Finish Part →" : "Next →"}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Optional toast */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* ======== MAIN WORK AREA ======== */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
        {/* Stage 1: Equipment Check */}
        {view.stage === "check" && (
          <EquipmentCheck
            volume={volume}
            onVolumeChange={setVolume}
            keepAudio={keepAudio}
            onKeepAudioChange={setKeepAudio}
            mode={view.mode}
            onContinue={() => void handleAdvance({ keepAudio })}
          />
        )}

        {/* Stage 2: Directions Screen */}
        {view.stage === "directions" && (
          <DirectionsScreen
            section={view.state.currentSection}
            taskType={
              view.state.currentItemIndex > 0 ? view.currentItem?.taskType : undefined
            }
            isModule2={view.state.currentModule !== null && view.state.currentModule !== "m1"}
            mode={view.mode}
            onStart={() => void handleAdvance()}
          />
        )}

        {/* Stage 3: Adaptive Module Routing Transition */}
        {view.stage === "module_routing" && (
          <div className="mx-auto max-w-2xl py-16">
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-700">
                ✓
              </span>
              <h1 className="mt-4 text-2xl font-bold text-slate-900">
                Module 1 Complete
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Your responses have been saved. Based on your Module 1 performance, your second{" "}
                <span className="capitalize font-semibold">{view.state.currentSection}</span>{" "}
                module has been selected.
              </p>
              {view.mode === "practice" && view.state.lastRouting && (
                <p className="mt-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Practice mode routing info:{" "}
                  {view.state.lastRouting.toModule === "m2_upper"
                    ? "Upper Module 2"
                    : "Lower Module 2 (band capped at 4)"}
                </p>
              )}
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => void handleAdvance()}
                  className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Continue to Module 2 →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage 4: Next Section Transition */}
        {view.stage === "next_section" && (
          <div className="mx-auto max-w-2xl py-16">
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-xl font-bold text-emerald-700">
                ✓
              </span>
              <h1 className="mt-4 text-2xl font-bold text-slate-900">Section Complete</h1>
              <p className="mt-2 text-sm text-slate-600">
                Great focus. Next up:{" "}
                <strong className="capitalize text-slate-900">
                  {view.state.currentSection}
                </strong>
                .
              </p>
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => void handleAdvance()}
                  className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Continue to {view.state.currentSection.charAt(0).toUpperCase() + view.state.currentSection.slice(1)} →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage 5: Active Task */}
        {view.stage === "task" && view.currentItem && (
          <div className="space-y-4">
            {/* Paused overlay for Practice mode */}
            {view.state.paused ? (
              <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-white p-10 text-center shadow-sm">
                <h2 className="text-xl font-bold text-slate-900">Practice Paused</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Your timer is paused. Resume whenever you are ready.
                </p>
                <button
                  type="button"
                  onClick={() => void handlePause()}
                  className="mt-5 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Resume Session
                </button>
              </div>
            ) : (
              <>
                {view.currentItem.taskType === "reading_complete_words" && (
                  <CompleteWordsTask
                    payload={view.currentItem.payload as unknown as ReadingCompleteWordsPayload}
                    answer={draftAnswer}
                    onChange={handleAnswerChange}
                  />
                )}
                {view.currentItem.taskType === "reading_daily_life" && (
                  <DailyLifeTask
                    payload={view.currentItem.payload as unknown as ReadingDailyLifePayload}
                    answer={draftAnswer}
                    onChange={handleAnswerChange}
                  />
                )}
                {view.currentItem.taskType === "reading_academic_passage" && (
                  <AcademicPassageTask
                    payload={view.currentItem.payload as unknown as ReadingAcademicPassagePayload}
                    answer={draftAnswer}
                    onChange={handleAnswerChange}
                  />
                )}
                {(view.currentItem.taskType === "listening_choose_response" ||
                  view.currentItem.taskType === "listening_conversation" ||
                  view.currentItem.taskType === "listening_announcement" ||
                  view.currentItem.taskType === "listening_academic_talk") && (
                  <ListeningTask
                    itemKey={view.currentItem.attemptItemId}
                    taskType={view.currentItem.taskType}
                    payload={
                      view.currentItem.payload as unknown as
                        | ListeningChooseResponsePayload
                        | ListeningGroupPayload
                    }
                    answer={draftAnswer}
                    volume={volume}
                    canReplay={view.progress.canReplayAudio}
                    onChange={handleAnswerChange}
                  />
                )}
                {view.currentItem.taskType === "writing_build_sentence" && (
                  <BuildSentenceTask
                    payload={view.currentItem.payload as unknown as WritingBuildSentencePayload}
                    answer={draftAnswer}
                    onChange={handleAnswerChange}
                  />
                )}
                {view.currentItem.taskType === "writing_email" && (
                  <WriteEmailTask
                    payload={view.currentItem.payload as unknown as WritingEmailPayload}
                    answer={draftAnswer}
                    onChange={handleAnswerChange}
                  />
                )}
                {view.currentItem.taskType === "writing_discussion" && (
                  <AcademicDiscussionTask
                    payload={view.currentItem.payload as unknown as WritingDiscussionPayload}
                    answer={draftAnswer}
                    onChange={handleAnswerChange}
                  />
                )}
                {(view.currentItem.taskType === "speaking_listen_repeat" ||
                  view.currentItem.taskType === "speaking_interview") && (
                  <SpeakingTask
                    itemKey={view.currentItem.attemptItemId}
                    taskType={view.currentItem.taskType}
                    payload={
                      view.currentItem.payload as unknown as
                        | SpeakingListenRepeatPayload
                        | SpeakingInterviewPayload
                    }
                    volume={volume}
                    keepAudio={keepAudio}
                    canReplay={view.progress.canReplayAudio}
                    onComplete={(ans, autoAdv) => {
                      if (autoAdv) {
                        void handleAdvance({ latestAnswer: ans });
                      } else {
                        handleAnswerChange(ans);
                      }
                    }}
                  />
                )}

                {/* Practice-mode inline explanation panel */}
                {view.progress.showExplanationsInPractice && view.practiceFeedback && (
                  <div className="mx-auto w-full max-w-[1440px] rounded-xl border border-blue-200 bg-blue-50/70 p-5 text-sm text-slate-800">
                    <div className="flex items-center gap-2 font-semibold text-blue-900">
                      {view.practiceFeedback.correct === true && <span>✓ Correct!</span>}
                      {view.practiceFeedback.correct === false && <span>✗ Not quite</span>}
                      {view.practiceFeedback.correct === null && <span>Practice Explanation</span>}
                      {view.practiceFeedback.correctAnswerSummary && (
                        <span className="ml-auto rounded bg-white px-2 py-0.5 text-xs font-semibold text-slate-700">
                          Answer: {view.practiceFeedback.correctAnswerSummary}
                        </span>
                      )}
                    </div>
                    {view.practiceFeedback.explanation && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                        {view.practiceFeedback.explanation}
                      </p>
                    )}
                  </div>
                )}

                {/* Subtle status / utility bar inside task view */}
                <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500">
                  <div className="flex items-center gap-3">
                    <span>{TASK_TYPE_LABELS[view.currentItem.taskType]}</span>
                    <span className="capitalize">· {view.currentItem.topic}</span>
                    {saveState === "saving" && <span className="text-blue-700">· Saving…</span>}
                    {saveState === "saved" && <span className="text-emerald-700">· Saved</span>}
                    {saveState === "error" && <span className="text-red-600">· Save issue</span>}
                  </div>
                  <div className="flex items-center gap-4">
                    {view.progress.showExplanationsInPractice && !isSpeakingTask && (
                      <button
                        type="button"
                        onClick={() => void handleCheckExplanation()}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        Check Answer / Explanation
                      </button>
                    )}
                    {view.progress.canReview && (
                      <button
                        type="button"
                        onClick={() => void handleFlag()}
                        className={`font-medium hover:underline ${
                          view.currentItem.flagged ? "text-blue-700 font-semibold" : "text-slate-600"
                        }`}
                      >
                        {view.currentItem.flagged ? "★ Flagged" : "☆ Flag for review"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowReport(true)}
                      className="text-slate-500 hover:text-red-600 hover:underline"
                    >
                      Report this question
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      {showReview && (
        <ReviewModal
          items={view.moduleItems}
          currentIndex={view.state.currentItemIndex}
          onJump={(idx) => void handleNavigate(idx)}
          onSubmitModule={() => void handleAdvance({ forceAdvanceModule: true })}
          onClose={() => setShowReview(false)}
        />
      )}
      {showReport && view.currentItem && (
        <ReportQuestionModal
          questionId={view.currentItem.questionId}
          attemptId={view.id}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
}
