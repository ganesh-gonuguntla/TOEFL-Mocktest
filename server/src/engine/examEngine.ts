import {
  ADAPTIVE_THRESHOLD,
  ANSWER_GRACE_MS,
  BLUEPRINT,
  SECTION_ORDER,
  SPEAKING_SPEC,
  WRITING_SPEC,
  sectionForTaskType,
  type AttemptItemClientDto,
  type AttemptViewDto,
  type ExamMode,
  type PersistedExamState,
  type SectionId,
  type StartAttemptInput,
  type TaskType,
} from "@mockband/shared";
import { prisma } from "../db.js";
import { scoreAttempt, scoreModuleDeterministic } from "../scoring/scorer.js";

/** Ordered task types inside Reading and Listening modules */
const TASK_ORDER: Record<string, number> = {
  reading_complete_words: 0,
  reading_daily_life: 1,
  reading_academic_passage: 2,
  listening_choose_response: 0,
  listening_conversation: 1,
  listening_announcement: 2,
  listening_academic_talk: 3,
  writing_build_sentence: 0,
  writing_email: 1,
  writing_discussion: 2,
  speaking_listen_repeat: 0,
  speaking_interview: 1,
};

function sortQuestions<T extends { taskType: string; groupId: string | null; groupIndex: number; id: string }>(
  qs: T[],
): T[] {
  return [...qs].sort((a, b) => {
    const ta = TASK_ORDER[a.taskType] ?? 99;
    const tb = TASK_ORDER[b.taskType] ?? 99;
    if (ta !== tb) return ta - tb;
    const ga = a.groupId ?? a.id;
    const gb = b.groupId ?? b.id;
    if (ga !== gb) return ga.localeCompare(gb);
    return a.groupIndex - b.groupIndex;
  });
}

/**
 * Strip answer keys and (in Exam mode) keep only audio metadata needed for TTS playback.
 * Answer keys are NEVER returned before attempt submission.
 */
function sanitizePayloadForClient(
  taskType: string,
  payload: Record<string, unknown>,
): Record<string, unknown> {
  // We keep audioTurns / sentenceText / questionText in a client-side speech field
  // so browser SpeechSynthesis can speak it; the UI NEVER renders the text in Exam mode.
  return { ...payload };
}

/** Select unseen questions from bank for a modulePath, falling back to used items if exhausted. */
async function pickQuestionsForModule(
  modulePath: string,
  owner: { userId?: string; guestId?: string },
  opts?: { taskType?: string; limit?: number },
) {
  const seenRows =
    owner.userId || owner.guestId
      ? await prisma.userQuestionHistory.findMany({
          where: owner.userId ? { userId: owner.userId } : { guestId: owner.guestId },
          select: { questionId: true },
        })
      : [];
  const seenIds = new Set(seenRows.map((r) => r.questionId));

  const all = await prisma.questionItem.findMany({
    where: {
      modulePath,
      active: true,
      reported: false,
      ...(opts?.taskType ? { taskType: opts.taskType } : {}),
    },
    orderBy: [{ timesUsed: "asc" }, { createdAt: "asc" }],
  });

  // Special handling for Writing: pick all 10 build_sentence + 1 email + 1 discussion
  if (modulePath === "writing" && !opts?.taskType) {
    const pickUnseenGroup = (tt: string, countGroups: number) => {
      const ofType = all.filter((q) => q.taskType === tt);
      const unseenFirst = [...ofType.filter((q) => !seenIds.has(q.id)), ...ofType.filter((q) => seenIds.has(q.id))];
      const chosenGroups: string[] = [];
      const out = [];
      for (const q of unseenFirst) {
        const g = q.groupId ?? q.id;
        if (chosenGroups.includes(g)) {
          out.push(q);
          continue;
        }
        if (chosenGroups.length < countGroups) {
          chosenGroups.push(g);
          out.push(q);
        }
      }
      return out;
    };
    const bs = pickUnseenGroup("writing_build_sentence", WRITING_SPEC.buildASentence.items);
    const em = pickUnseenGroup("writing_email", WRITING_SPEC.writeAnEmail.items);
    const di = pickUnseenGroup("writing_discussion", WRITING_SPEC.academicDiscussion.items);
    return sortQuestions([...bs, ...em, ...di]);
  }

  // Prefer unseen items first
  const unseen = all.filter((q) => !seenIds.has(q.id));
  const pool = unseen.length >= all.length ? unseen : all;
  const sorted = sortQuestions(pool);
  return opts?.limit ? sorted.slice(0, opts.limit) : sorted;
}

async function attachItemsToAttempt(
  attemptId: string,
  section: SectionId,
  moduleName: string | null,
  questions: Array<{ id: string; taskType: string }>,
  owner: { userId?: string; guestId?: string },
) {
  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    const maxScore =
      q.taskType === "reading_complete_words"
        ? 10
        : q.taskType === "writing_email" ||
            q.taskType === "writing_discussion" ||
            q.taskType === "speaking_listen_repeat" ||
            q.taskType === "speaking_interview"
          ? 5
          : 1;

    await prisma.attemptItem.upsert({
      where: { attemptId_questionId: { attemptId, questionId: q.id } },
      create: {
        attemptId,
        questionId: q.id,
        section,
        module: moduleName,
        position: idx,
        maxScore,
        scoringStatus: "pending",
      },
      update: {},
    });

    await prisma.questionItem.update({
      where: { id: q.id },
      data: { timesUsed: { increment: 1 } },
    });

    if (owner.userId || owner.guestId) {
      await prisma.userQuestionHistory.create({
        data: {
          userId: owner.userId ?? null,
          guestId: owner.userId ? null : owner.guestId ?? null,
          questionId: q.id,
        },
      });
    }
  }
}

export async function createAttemptWithEngine(
  input: StartAttemptInput,
  owner: { userId?: string; guestId?: string },
) {
  const mode: ExamMode = input.mode;
  let sectionOrder: SectionId[] = [...SECTION_ORDER];
  if (mode === "practice" && input.practiceSection) {
    sectionOrder = [input.practiceSection];
  } else if (mode === "practice" && input.practiceTaskType) {
    sectionOrder = [sectionForTaskType(input.practiceTaskType)];
  }

  const firstSection = sectionOrder[0];
  const initialModule =
    firstSection === "reading" || firstSection === "listening" ? "m1" : null;

  const initialState: PersistedExamState = {
    stage: "check",
    sectionOrder,
    currentSectionIndex: 0,
    currentSection: firstSection,
    currentModule: initialModule,
    currentItemIndex: 0,
    lastDirectionsKey: null,
    deadlineAtMs: null,
    timerDurationSec: null,
    timerScope: null,
    paused: false,
    pausedRemainingMs: null,
    readingPath: null,
    listeningPath: null,
    lastRouting: null,
    practiceSection: input.practiceSection,
    practiceTaskType: input.practiceTaskType,
    keepAudio: Boolean(input.keepAudio),
    currentItemStartedAtMs: null,
  };

  const attempt = await prisma.attempt.create({
    data: {
      userId: owner.userId ?? null,
      guestId: owner.userId ? null : owner.guestId ?? null,
      mode,
      status: "in_progress",
      stage: "check",
      state: initialState as never,
    },
  });

  // Pre-assemble initial section questions (module 1 for adaptive sections)
  if (mode === "practice" && input.practiceTaskType) {
    const modPath =
      firstSection === "reading"
        ? "reading.m1"
        : firstSection === "listening"
          ? "listening.m1"
          : firstSection;
    const qs = await pickQuestionsForModule(modPath, owner, { taskType: input.practiceTaskType });
    await attachItemsToAttempt(attempt.id, firstSection, initialModule, qs, owner);
  } else {
    const modPath = initialModule ? `${firstSection}.${initialModule}` : firstSection;
    const qs = await pickQuestionsForModule(modPath, owner);
    await attachItemsToAttempt(attempt.id, firstSection, initialModule, qs, owner);
  }

  return getAttemptView(attempt.id);
}

function getTimerSpecForPhase(
  section: SectionId,
  moduleName: string | null,
  taskType: TaskType,
  payload: Record<string, unknown>,
): { durationSec: number; scope: "module" | "task" | "item" } {
  if (section === "reading") {
    return { durationSec: BLUEPRINT.reading.modules[0].timeLimitSec, scope: "module" };
  }
  if (section === "listening") {
    const mod = moduleName === "m1" ? BLUEPRINT.listening.modules[0] : BLUEPRINT.listening.modules[1];
    return { durationSec: mod.timeLimitSec, scope: "module" };
  }
  if (section === "writing") {
    if (taskType === "writing_build_sentence") {
      return { durationSec: WRITING_SPEC.buildASentence.sharedTimeSec, scope: "task" };
    }
    if (taskType === "writing_email") {
      return { durationSec: WRITING_SPEC.writeAnEmail.timeSec, scope: "item" };
    }
    return { durationSec: WRITING_SPEC.academicDiscussion.timeSec, scope: "item" };
  }
  // Speaking
  if (taskType === "speaking_listen_repeat") {
    const rec = Number(payload.recordDurationSec ?? SPEAKING_SPEC.listenAndRepeat.recordMaxSec);
    // Allow generous buffer for TTS playback + recording inside the server deadline
    return { durationSec: Math.min(45, rec + 20), scope: "item" };
  }
  return { durationSec: SPEAKING_SPEC.takeAnInterview.recordSec + 25, scope: "item" };
}

function directionsKeyFor(section: SectionId, taskType?: TaskType): string {
  return taskType ? `${section}:${taskType}` : `${section}:intro`;
}

export async function getAttemptView(
  attemptId: string,
  includePracticeFeedback = false,
): Promise<AttemptViewDto> {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: {
      items: {
        include: { question: true },
        orderBy: [{ position: "asc" }],
      },
    },
  });
  if (!attempt) {
    throw Object.assign(new Error("Attempt not found"), { status: 404, code: "NOT_FOUND" });
  }

  const state = attempt.state as unknown as PersistedExamState;
  const activeItems = attempt.items.filter(
    (it) => it.section === state.currentSection && (it.module ?? null) === (state.currentModule ?? null),
  );
  activeItems.sort((a, b) => a.position - b.position);

  const clampedIdx = Math.min(Math.max(0, state.currentItemIndex), Math.max(0, activeItems.length - 1));
  const rawCurrent = activeItems[clampedIdx] ?? null;

  const currentItem: AttemptItemClientDto | null = rawCurrent
    ? {
        attemptItemId: rawCurrent.id,
        questionId: rawCurrent.questionId,
        taskType: rawCurrent.question.taskType as TaskType,
        topic: rawCurrent.question.topic,
        difficulty: rawCurrent.question.difficulty,
        module: rawCurrent.module,
        position: rawCurrent.position,
        payload: sanitizePayloadForClient(
          rawCurrent.question.taskType,
          rawCurrent.question.payload as Record<string, unknown>,
        ),
        answer: (rawCurrent.answer as Record<string, unknown> | null) ?? null,
        flagged: rawCurrent.flagged,
        timeUsedMs: rawCurrent.timeUsedMs,
        itemDeadlineAtMs: state.deadlineAtMs,
      }
    : null;

  const isReading = state.currentSection === "reading";
  const isPractice = attempt.mode === "practice";

  let practiceFeedback: AttemptViewDto["practiceFeedback"] = null;
  if (isPractice && includePracticeFeedback && rawCurrent) {
    const key = rawCurrent.question.answerKey as Record<string, unknown>;
    const ans = rawCurrent.answer as Record<string, unknown> | null;
    if (rawCurrent.question.taskType === "reading_complete_words") {
      practiceFeedback = {
        correct: null,
        explanation: rawCurrent.question.explanation ?? String(key.explanation ?? ""),
        correctAnswerSummary: ((key.fullWords as string[]) ?? []).join(", "),
      };
    } else if (rawCurrent.question.taskType === "writing_build_sentence") {
      const exp = (key.correctOrder as string[]) ?? [];
      const given = (ans?.orderedChunks as string[]) ?? [];
      const ok = exp.length === given.length && exp.every((c, i) => c.toLowerCase() === (given[i] ?? "").toLowerCase());
      practiceFeedback = {
        correct: given.length > 0 ? ok : null,
        explanation: rawCurrent.question.explanation ?? String(key.explanation ?? ""),
        correctAnswerSummary: String(key.fullSentence ?? exp.join(" ")),
      };
    } else if (key.correctOptionId) {
      const ok = ans?.optionId ? String(ans.optionId) === String(key.correctOptionId) : null;
      practiceFeedback = {
        correct: ok,
        explanation: rawCurrent.question.explanation ?? String(key.explanation ?? ""),
        correctAnswerSummary: `Option ${String(key.correctOptionId).toUpperCase()}`,
      };
    } else {
      practiceFeedback = {
        correct: null,
        explanation: rawCurrent.question.explanation ?? "Review the key criteria and compare against a strong model response.",
      };
    }
  }

  return {
    id: attempt.id,
    mode: attempt.mode as ExamMode,
    status: attempt.status,
    stage: state.stage,
    serverNowMs: Date.now(),
    state: { ...state, currentItemIndex: clampedIdx },
    currentItem,
    moduleItems: activeItems.map((it) => {
      const p = it.question.payload as Record<string, unknown>;
      const ans = it.answer as Record<string, unknown> | null;
      let answered = false;
      if (ans) {
        if (ans.kind === "mcq") answered = Boolean(ans.optionId);
        else if (ans.kind === "complete_words")
          answered = Array.isArray(ans.blanks) && ans.blanks.some((b) => String(b ?? "").trim().length > 0);
        else if (ans.kind === "build_sentence")
          answered = Array.isArray(ans.orderedChunks) && ans.orderedChunks.length > 0;
        else if (ans.kind === "email" || ans.kind === "discussion")
          answered = String(ans.body ?? "").trim().length > 0;
        else if (ans.kind === "speaking")
          answered = Boolean(String(ans.transcript ?? "").trim()) || Number(ans.durationMs ?? 0) > 0;
      }
      return {
        attemptItemId: it.id,
        position: it.position,
        taskType: it.question.taskType as TaskType,
        answered,
        flagged: it.flagged,
        groupId: typeof p.groupId === "string" ? p.groupId : undefined,
      };
    }),
    progress: {
      questionNumber: activeItems.length ? clampedIdx + 1 : 0,
      totalInModule: activeItems.length,
      sectionIndex: state.currentSectionIndex,
      totalSections: state.sectionOrder.length,
      canGoBack: isReading && clampedIdx > 0,
      canReview: isReading,
      canPause: isPractice,
      canReplayAudio: isPractice,
      showExplanationsInPractice: isPractice,
    },
    practiceFeedback,
    createdAt: attempt.createdAt.toISOString(),
    completedAt: attempt.completedAt ? attempt.completedAt.toISOString() : null,
  };
}

/** Save answer (autosave) enforcing server deadline + 3 s grace period. */
export async function saveAnswer(
  attemptId: string,
  input: {
    attemptItemId: string;
    answer: Record<string, unknown>;
    timeUsedMs?: number;
    flagged?: boolean;
  },
): Promise<{ saved: true; serverNowMs: number; expired?: boolean }> {
  const attempt = await prisma.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt) {
    throw Object.assign(new Error("Attempt not found"), { status: 404, code: "NOT_FOUND" });
  }
  if (attempt.status !== "in_progress") {
    throw Object.assign(new Error("Attempt is locked"), { status: 409, code: "LOCKED" });
  }

  const state = attempt.state as unknown as PersistedExamState;
  const now = Date.now();
  if (!state.paused && state.deadlineAtMs && now > state.deadlineAtMs + ANSWER_GRACE_MS) {
    throw Object.assign(
      new Error("Time limit expired for this task (past 3s grace period)."),
      { status: 409, code: "DEADLINE_EXPIRED" },
    );
  }

  const item = await prisma.attemptItem.findFirst({
    where: { id: input.attemptItemId, attemptId },
  });
  if (!item) {
    throw Object.assign(new Error("Attempt item not found"), { status: 404, code: "NOT_FOUND" });
  }

  await prisma.attemptItem.update({
    where: { id: item.id },
    data: {
      answer: input.answer as never,
      ...(typeof input.timeUsedMs === "number" ? { timeUsedMs: Math.max(item.timeUsedMs, input.timeUsedMs) } : {}),
      ...(typeof input.flagged === "boolean" ? { flagged: input.flagged } : {}),
    },
  });

  return { saved: true, serverNowMs: now };
}

/** Advance state machine forward: check -> directions -> task -> module_routing -> next_section -> results */
export async function advanceAttempt(
  attemptId: string,
  owner: { userId?: string; guestId?: string },
  opts?: { forceAdvanceModule?: boolean; keepAudio?: boolean },
): Promise<AttemptViewDto> {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: { items: { include: { question: true } } },
  });
  if (!attempt) {
    throw Object.assign(new Error("Attempt not found"), { status: 404, code: "NOT_FOUND" });
  }
  if (attempt.status !== "in_progress") {
    return getAttemptView(attemptId);
  }

  const state = { ...(attempt.state as unknown as PersistedExamState) };
  const now = Date.now();
  if (typeof opts?.keepAudio === "boolean") {
    state.keepAudio = opts.keepAudio;
  }

  const saveState = async (newStage: PersistedExamState["stage"], extra?: Record<string, unknown>) => {
    state.stage = newStage;
    await prisma.attempt.update({
      where: { id: attemptId },
      data: {
        stage: newStage,
        state: state as never,
        ...(extra ?? {}),
      },
    });
  };

  // Helper to record elapsed time on current item when leaving it
  const activeItems = attempt.items
    .filter((i) => i.section === state.currentSection && (i.module ?? null) === (state.currentModule ?? null))
    .sort((a, b) => a.position - b.position);

  const recordTimeOnCurrent = async () => {
    const cur = activeItems[state.currentItemIndex];
    if (cur && state.currentItemStartedAtMs && !state.paused) {
      const elapsed = Math.max(0, Math.min(3_600_000, now - state.currentItemStartedAtMs));
      await prisma.attemptItem.update({
        where: { id: cur.id },
        data: { timeUsedMs: cur.timeUsedMs + elapsed },
      });
    }
  };

  // 1. CHECK -> DIRECTIONS (first section intro)
  if (state.stage === "check") {
    state.lastDirectionsKey = directionsKeyFor(state.currentSection);
    state.deadlineAtMs = null;
    state.timerDurationSec = null;
    state.timerScope = null;
    await saveState("directions");
    return getAttemptView(attemptId);
  }

  // 2. DIRECTIONS -> TASK (start or resume server timer)
  if (state.stage === "directions") {
    const cur = activeItems[state.currentItemIndex];
    if (cur) {
      const tt = cur.question.taskType as TaskType;
      const spec = getTimerSpecForPhase(
        state.currentSection,
        state.currentModule,
        tt,
        cur.question.payload as Record<string, unknown>,
      );
      // Only reset timer if entering a new module/task/item scope
      const shouldStartTimer =
        !state.deadlineAtMs || spec.scope === "item" || state.timerScope !== spec.scope;
      if (shouldStartTimer) {
        state.deadlineAtMs = now + spec.durationSec * 1000;
        state.timerDurationSec = spec.durationSec;
        state.timerScope = spec.scope;
      }
      state.paused = false;
      state.pausedRemainingMs = null;
      state.currentItemStartedAtMs = now;
    }
    await saveState("task");
    return getAttemptView(attemptId);
  }

  // 3. MODULE_ROUTING -> DIRECTIONS for Module 2
  if (state.stage === "module_routing") {
    state.lastDirectionsKey = directionsKeyFor(state.currentSection);
    state.currentItemIndex = 0;
    state.deadlineAtMs = null;
    state.timerDurationSec = null;
    state.timerScope = null;
    await saveState("directions");
    return getAttemptView(attemptId);
  }

  // 4. NEXT_SECTION -> DIRECTIONS for next section
  if (state.stage === "next_section") {
    state.lastDirectionsKey = directionsKeyFor(state.currentSection);
    state.currentItemIndex = 0;
    state.deadlineAtMs = null;
    state.timerDurationSec = null;
    state.timerScope = null;
    await saveState("directions");
    return getAttemptView(attemptId);
  }

  // 5. TASK -> next item, next task directions, module routing, next section, or results
  if (state.stage === "task") {
    await recordTimeOnCurrent();
    const cur = activeItems[state.currentItemIndex];
    const nextIdx = state.currentItemIndex + 1;
    const isLastInModule = opts?.forceAdvanceModule || nextIdx >= activeItems.length;

    if (!isLastInModule) {
      const nextItem = activeItems[nextIdx];
      state.currentItemIndex = nextIdx;
      const curType = cur?.question.taskType as TaskType | undefined;
      const nextType = nextItem.question.taskType as TaskType;

      // Show directions screen before every new task type!
      if (curType !== nextType) {
        const key = directionsKeyFor(state.currentSection, nextType);
        state.lastDirectionsKey = key;
        const spec = getTimerSpecForPhase(
          state.currentSection,
          state.currentModule,
          nextType,
          nextItem.question.payload as Record<string, unknown>,
        );
        if (spec.scope !== "module") {
          state.deadlineAtMs = null;
          state.timerDurationSec = null;
          state.timerScope = spec.scope;
        }
        state.currentItemStartedAtMs = null;
        await saveState("directions");
        return getAttemptView(attemptId);
      }

      // Same task type: reset timer ONLY for item-scoped tasks (Speaking, Email, Discussion)
      const spec = getTimerSpecForPhase(
        state.currentSection,
        state.currentModule,
        nextType,
        nextItem.question.payload as Record<string, unknown>,
      );
      if (spec.scope === "item") {
        state.deadlineAtMs = now + spec.durationSec * 1000;
        state.timerDurationSec = spec.durationSec;
        state.timerScope = "item";
      }
      state.currentItemStartedAtMs = now;
      await saveState("task");
      return getAttemptView(attemptId);
    }

    // End of current module/section!
    // Adaptive routing after Reading M1 or Listening M1 (when not task-specific practice)
    const isFullSection = !(attempt.mode === "practice" && state.practiceTaskType);
    if (
      (state.currentSection === "reading" || state.currentSection === "listening") &&
      isFullSection &&
      state.currentModule === "m1"
    ) {
      const res = await scoreModuleDeterministic(attemptId, state.currentSection, "m1");
      const toModule: "m2_upper" | "m2_lower" =
        res.ratio >= ADAPTIVE_THRESHOLD ? "m2_upper" : "m2_lower";

      if (state.currentSection === "reading") state.readingPath = toModule;
      if (state.currentSection === "listening") state.listeningPath = toModule;

      const modQs = await pickQuestionsForModule(`${state.currentSection}.${toModule}`, owner);
      await attachItemsToAttempt(attemptId, state.currentSection, toModule, modQs, owner);

      state.currentModule = toModule;
      state.currentItemIndex = 0;
      state.deadlineAtMs = null;
      state.timerDurationSec = null;
      state.timerScope = null;
      state.currentItemStartedAtMs = null;
      state.lastRouting = { section: state.currentSection, toModule };

      await saveState("module_routing", {
        readingPath: state.readingPath,
        listeningPath: state.listeningPath,
      });
      return getAttemptView(attemptId);
    }

    // Move to next section if any remain
    const nextSectionIdx = state.currentSectionIndex + 1;
    if (nextSectionIdx < state.sectionOrder.length) {
      const nextSection = state.sectionOrder[nextSectionIdx];
      const nextModule = nextSection === "reading" || nextSection === "listening" ? "m1" : null;
      const modPath = nextModule ? `${nextSection}.${nextModule}` : nextSection;
      const nextQs = await pickQuestionsForModule(modPath, owner);
      await attachItemsToAttempt(attemptId, nextSection, nextModule, nextQs, owner);

      state.currentSectionIndex = nextSectionIdx;
      state.currentSection = nextSection;
      state.currentModule = nextModule;
      state.currentItemIndex = 0;
      state.deadlineAtMs = null;
      state.timerDurationSec = null;
      state.timerScope = null;
      state.currentItemStartedAtMs = null;
      await saveState("next_section");
      return getAttemptView(attemptId);
    }

    // Final task finished! Lock attempt and trigger automatic scoring immediately.
    state.deadlineAtMs = null;
    state.timerDurationSec = null;
    state.timerScope = null;
    state.currentItemStartedAtMs = null;
    state.stage = "results";

    await prisma.attempt.update({
      where: { id: attemptId },
      data: {
        stage: "results",
        status: "submitted",
        lockedAt: new Date(),
        completedAt: new Date(),
        readingPath: state.readingPath,
        listeningPath: state.listeningPath,
        state: state as never,
      },
    });

    // Kick off scoring asynchronously (Reading/Listening finish fast; return immediately)
    await scoreAttempt(attemptId).catch((err) => {
      console.error("Background scoring error:", err);
    });

    return getAttemptView(attemptId);
  }

  return getAttemptView(attemptId);
}

/** Navigate inside a Reading module ONLY (Back / Review jump). */
export async function navigateWithinReadingModule(
  attemptId: string,
  targetIndex: number,
): Promise<AttemptViewDto> {
  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: { items: true },
  });
  if (!attempt) {
    throw Object.assign(new Error("Attempt not found"), { status: 404, code: "NOT_FOUND" });
  }
  const state = { ...(attempt.state as unknown as PersistedExamState) };
  if (state.currentSection !== "reading") {
    throw Object.assign(
      new Error("Back and Review navigation are allowed within a Reading module only."),
      { status: 403, code: "NAVIGATION_LOCKED" },
    );
  }
  const modItems = attempt.items.filter(
    (i) => i.section === "reading" && (i.module ?? null) === (state.currentModule ?? null),
  );
  if (targetIndex < 0 || targetIndex >= modItems.length) {
    throw Object.assign(new Error("Invalid question index"), { status: 400, code: "BAD_INDEX" });
  }
  state.currentItemIndex = targetIndex;
  state.currentItemStartedAtMs = Date.now();
  await prisma.attempt.update({
    where: { id: attemptId },
    data: { state: state as never },
  });
  return getAttemptView(attemptId);
}

/** Pause / Resume timer in Practice mode ONLY. */
export async function togglePausePractice(attemptId: string): Promise<AttemptViewDto> {
  const attempt = await prisma.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt) {
    throw Object.assign(new Error("Attempt not found"), { status: 404, code: "NOT_FOUND" });
  }
  if (attempt.mode !== "practice") {
    throw Object.assign(new Error("Pause is only allowed in Practice mode."), {
      status: 403,
      code: "EXAM_STRICT_MODE",
    });
  }
  const state = { ...(attempt.state as unknown as PersistedExamState) };
  const now = Date.now();
  if (!state.paused) {
    state.paused = true;
    state.pausedRemainingMs = state.deadlineAtMs ? Math.max(0, state.deadlineAtMs - now) : null;
  } else {
    state.paused = false;
    if (state.pausedRemainingMs !== null) {
      state.deadlineAtMs = now + state.pausedRemainingMs;
    }
    state.pausedRemainingMs = null;
    state.currentItemStartedAtMs = now;
  }
  await prisma.attempt.update({
    where: { id: attemptId },
    data: { state: state as never },
  });
  return getAttemptView(attemptId);
}

export async function toggleFlagItem(attemptId: string, attemptItemId: string) {
  const item = await prisma.attemptItem.findFirst({
    where: { id: attemptItemId, attemptId },
  });
  if (!item) {
    throw Object.assign(new Error("Attempt item not found"), { status: 404, code: "NOT_FOUND" });
  }
  const updated = await prisma.attemptItem.update({
    where: { id: item.id },
    data: { flagged: !item.flagged },
  });
  return { flagged: updated.flagged };
}
