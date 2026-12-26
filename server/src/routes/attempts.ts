import { Router } from "express";
import {
  navigateAttemptSchema,
  saveAnswerSchema,
  startAttemptSchema,
  type SectionId,
  type TaskType,
} from "@mockband/shared";
import { prisma } from "../db.js";
import { attachUser, ensureGuestId, ownsAttempt, type AuthedRequest } from "../auth.js";
import {
  advanceAttempt,
  createAttemptWithEngine,
  getAttemptView,
  navigateWithinReadingModule,
  saveAnswer,
  toggleFlagItem,
  togglePausePractice,
} from "../engine/examEngine.js";
import {
  PRONUNCIATION_DISCLAIMER,
  scoreAttempt,
  summarizeAttemptAnalytics,
} from "../scoring/scorer.js";

export const attemptRouter = Router();

attemptRouter.use(attachUser);

function handleErr(res: import("express").Response, err: unknown) {
  const e = err as { status?: number; code?: string; message?: string };
  if (e?.status && e?.message) {
    res.status(e.status).json({ error: e.message, code: e.code ?? "ERROR" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error", code: "INTERNAL" });
}

function toSummaryDto(a: {
  id: string;
  mode: string;
  status: string;
  stage: string;
  state: unknown;
  overallBand: number | null;
  cefr: string | null;
  readingPath: string | null;
  listeningPath: string | null;
  createdAt: Date;
  completedAt: Date | null;
}) {
  const st = (a.state ?? {}) as { currentSection?: SectionId };
  return {
    id: a.id,
    mode: a.mode,
    status: a.status,
    stage: a.stage,
    currentSection: st.currentSection ?? null,
    overallBand: a.overallBand,
    cefr: a.cefr,
    readingPath: a.readingPath,
    listeningPath: a.listeningPath,
    createdAt: a.createdAt.toISOString(),
    completedAt: a.completedAt ? a.completedAt.toISOString() : null,
  };
}

/** Start a new exam or practice attempt. Guests allowed (scoped via mb_guest cookie). */
attemptRouter.post("/", async (req: AuthedRequest, res) => {
  try {
    const parsed = startAttemptSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input", code: "VALIDATION" });
      return;
    }
    const guestId = req.userId ? undefined : ensureGuestId(req, res);
    const view = await createAttemptWithEngine(parsed.data, {
      userId: req.userId,
      guestId,
    });
    res.status(201).json({ view, attempt: { id: view.id, mode: view.mode, status: view.status, stage: view.stage, createdAt: view.createdAt } });
  } catch (err) {
    handleErr(res, err);
  }
});

/** List caller's attempts + progress chart data (registered users). */
attemptRouter.get("/", async (req: AuthedRequest, res) => {
  try {
    if (!req.userId && !req.guestId) {
      res.json({ attempts: [], history: [] });
      return;
    }
    const attempts = await prisma.attempt.findMany({
      where: req.userId ? { userId: req.userId } : { guestId: req.guestId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { sectionScores: true },
    });

    const history = [...attempts]
      .filter((a) => a.status !== "in_progress")
      .reverse()
      .map((a) => {
        const findBand = (s: string) =>
          a.sectionScores.find((sc) => sc.section === s && sc.status === "scored")?.band ?? null;
        return {
          attemptId: a.id,
          date: a.completedAt ? a.completedAt.toISOString() : a.createdAt.toISOString(),
          mode: a.mode,
          overallBand: a.overallBand,
          readingBand: findBand("reading"),
          listeningBand: findBand("listening"),
          writingBand: findBand("writing"),
          speakingBand: findBand("speaking"),
          status: a.status,
        };
      });

    res.json({ attempts: attempts.map(toSummaryDto), history });
  } catch (err) {
    handleErr(res, err);
  }
});

/** Fetch full live attempt view for resuming mid-question with server clock. */
attemptRouter.get("/:id", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    const explain = req.query.explain === "1";
    const view = await getAttemptView(attempt.id, explain);
    res.json({ view, attempt: toSummaryDto(attempt) });
  } catch (err) {
    handleErr(res, err);
  }
});

/** Autosave an answer (enforces deadline + 3s grace period). */
attemptRouter.post("/:id/answer", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    const parsed = saveAnswerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid answer payload", code: "VALIDATION" });
      return;
    }
    const result = await saveAnswer(attempt.id, {
      attemptItemId: parsed.data.attemptItemId,
      answer: parsed.data.answer as unknown as Record<string, unknown>,
      timeUsedMs: parsed.data.timeUsedMs,
      flagged: parsed.data.flagged,
    });
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

/** Advance state machine (directions -> task -> next item -> routing -> next section -> results). */
attemptRouter.post("/:id/advance", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    const forceAdvanceModule = Boolean(req.body?.forceAdvanceModule);
    const keepAudio = typeof req.body?.keepAudio === "boolean" ? req.body.keepAudio : undefined;
    const view = await advanceAttempt(
      attempt.id,
      { userId: req.userId, guestId: req.guestId ?? attempt.guestId ?? undefined },
      { forceAdvanceModule, keepAudio },
    );
    res.json({ view });
  } catch (err) {
    handleErr(res, err);
  }
});

/** Navigate inside a Reading module only (Back / Review jump). */
attemptRouter.post("/:id/navigate", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    const parsed = navigateAttemptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid index", code: "VALIDATION" });
      return;
    }
    const view = await navigateWithinReadingModule(attempt.id, parsed.data.targetIndex);
    res.json({ view });
  } catch (err) {
    handleErr(res, err);
  }
});

/** Toggle flag for review on an item. */
attemptRouter.post("/:id/flag", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    const attemptItemId = String(req.body?.attemptItemId ?? "");
    if (!attemptItemId) {
      res.status(400).json({ error: "Missing attemptItemId", code: "VALIDATION" });
      return;
    }
    const out = await toggleFlagItem(attempt.id, attemptItemId);
    res.json(out);
  } catch (err) {
    handleErr(res, err);
  }
});

/** Pause/resume timer (Practice mode only). */
attemptRouter.post("/:id/pause", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    const view = await togglePausePractice(attempt.id);
    res.json({ view });
  } catch (err) {
    handleErr(res, err);
  }
});

/** Check explanation in Practice mode (never allowed in Exam mode). */
attemptRouter.post("/:id/check-explanation", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    if (attempt.mode !== "practice") {
      res.status(403).json({ error: "Explanations are disabled during Exam mode.", code: "EXAM_STRICT_MODE" });
      return;
    }
    const view = await getAttemptView(attempt.id, true);
    res.json({ view });
  } catch (err) {
    handleErr(res, err);
  }
});

/** Results payload — locked attempts only! Never leaks keys for in_progress attempts. */
attemptRouter.get("/:id/results", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({
      where: { id: req.params.id },
      include: {
        sectionScores: true,
        items: {
          include: { question: true },
          orderBy: [{ section: "asc" }, { module: "asc" }, { position: "asc" }],
        },
      },
    });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    if (attempt.status === "in_progress") {
      res.status(409).json({
        error: "Attempt is still in progress. Results are locked until submission.",
        code: "NOT_SUBMITTED",
      });
      return;
    }

    const sectionOrder: SectionId[] = ["reading", "listening", "writing", "speaking"];
    const sections = sectionOrder
      .map((sec) => {
        const sc = attempt.sectionScores.find((s) => s.section === sec);
        const hasItems = attempt.items.some((i) => i.section === sec);
        if (!sc && !hasItems) return null;
        return {
          section: sec,
          status: (sc?.status ?? "pending") as "pending" | "scoring" | "scored" | "failed",
          rawScore: sc?.rawScore ?? null,
          maxRaw: sc?.maxRaw ?? (sec === "reading" || sec === "listening" ? 30 : sec === "writing" ? 20 : 55),
          band: sc?.band ?? null,
          cefr: sc?.cefr ?? null,
          adaptivePath: sc?.adaptivePath ?? null,
          cappedAtFour: sc?.cappedAtFour ?? false,
          errorMessage: sc?.errorMessage ?? null,
          retryCount: sc?.retryCount ?? 0,
          scoredAt: sc?.scoredAt ? sc.scoredAt.toISOString() : null,
          details: (sc?.details as Record<string, unknown> | null) ?? null,
        };
      })
      .filter(Boolean);

    const presentSections = new Set(attempt.items.map((i) => i.section));
    const allSectionsScored =
      presentSections.size > 0 &&
      sections.every((s) => s && (!presentSections.has(s.section) || s.status === "scored"));

    const { weakestSkills, timingByTask } = summarizeAttemptAnalytics(attempt.items);

    const questions = attempt.items.map((it) => {
      const fb = (it.feedback ?? null) as Record<string, unknown> | null;
      return {
        attemptItemId: it.id,
        questionId: it.questionId,
        section: it.section as SectionId,
        taskType: it.question.taskType as TaskType,
        topic: it.question.topic,
        difficulty: it.question.difficulty,
        module: it.module,
        position: it.position,
        payload: it.question.payload as Record<string, unknown>,
        userAnswer: (it.answer as Record<string, unknown> | null) ?? null,
        answerKey: it.question.answerKey as Record<string, unknown>,
        explanation: it.question.explanation,
        correct: it.correct,
        score: it.score,
        maxScore: it.maxScore,
        timeUsedMs: it.timeUsedMs,
        transcript: it.transcript,
        feedback: fb && "strengths" in fb ? fb : null,
        wordDiff: fb && "wordDiff" in fb ? (fb.wordDiff as Record<string, unknown>) : null,
        fluency: fb && "fluency" in fb ? (fb.fluency as Record<string, unknown>) : null,
        scoringStatus: it.scoringStatus as "scored" | "pending" | "failed",
      };
    });

    res.json({
      attempt: toSummaryDto(attempt),
      overallBand: allSectionsScored ? attempt.overallBand : null,
      overallCefr: allSectionsScored ? attempt.cefr : null,
      estimatedLabel: "Estimated (unofficial approximation — not ETS official scoring)",
      pronunciationDisclaimer: PRONUNCIATION_DISCLAIMER,
      sections,
      weakestSkills,
      questions,
      timingByTask,
      allSectionsScored,
    });
  } catch (err) {
    handleErr(res, err);
  }
});

/** Retry scoring for any pending sections (e.g. after API key added or transient 429). */
attemptRouter.post("/:id/retry-scoring", async (req: AuthedRequest, res) => {
  try {
    const attempt = await prisma.attempt.findUnique({ where: { id: req.params.id } });
    if (!attempt) {
      res.status(404).json({ error: "Attempt not found", code: "NOT_FOUND" });
      return;
    }
    if (!ownsAttempt(req, attempt)) {
      res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
      return;
    }
    if (attempt.status === "in_progress") {
      res.status(409).json({ error: "Attempt not yet submitted", code: "NOT_SUBMITTED" });
      return;
    }
    const result = await scoreAttempt(attempt.id);
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});
