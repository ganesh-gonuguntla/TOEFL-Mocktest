import { Router } from "express";
import { generateQuestionsRequestSchema, reportQuestionSchema } from "@mockband/shared";
import { prisma } from "../db.js";
import { attachUser, type AuthedRequest } from "../auth.js";
import { defaultLlmRouter } from "../llm/providers.js";
import { generateAndStoreQuestions } from "../llm/generator.js";

export const bankRouter = Router();

bankRouter.use(attachUser);

/** Question bank counts & LLM provider status (no secrets leaked!). */
bankRouter.get("/status", async (_req, res) => {
  const items = await prisma.questionItem.groupBy({
    by: ["taskType", "modulePath", "source", "active", "reported"],
    _count: { _all: true },
  });

  const totalActive = await prisma.questionItem.count({ where: { active: true, reported: false } });
  const totalReported = await prisma.questionItem.count({ where: { reported: true } });
  const openReports = await prisma.questionReport.findMany({
    where: { status: "open" },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      question: {
        select: { id: true, taskType: true, topic: true, difficulty: true, source: true, active: true, reported: true },
      },
    },
  });

  res.json({
    totalActive,
    totalReported,
    providers: defaultLlmRouter.getStatus(),
    whisperConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    breakdown: items.map((i) => ({
      taskType: i.taskType,
      modulePath: i.modulePath,
      source: i.source,
      active: i.active,
      reported: i.reported,
      count: i._count._all,
    })),
    openReports,
  });
});

/** Report a question; marks it reported and removes from rotation after 2+ reports (or immediately pending review). */
bankRouter.post("/report", async (req: AuthedRequest, res) => {
  const parsed = reportQuestionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid report payload", code: "VALIDATION" });
    return;
  }
  const { questionId, attemptId, reason, details } = parsed.data;
  const q = await prisma.questionItem.findUnique({ where: { id: questionId } });
  if (!q) {
    res.status(404).json({ error: "Question not found", code: "NOT_FOUND" });
    return;
  }

  const report = await prisma.questionReport.create({
    data: {
      questionId,
      attemptId: attemptId ?? null,
      reason,
      details,
      status: "open",
    },
  });

  const newCount = q.reportCount + 1;
  await prisma.questionItem.update({
    where: { id: questionId },
    data: {
      reportCount: newCount,
      reported: true,
    },
  });

  res.status(201).json({ report, removedFromRotation: true });
});

/** Review action on a reported question: remove from rotation or restore it. */
bankRouter.post("/reports/:id/resolve", async (req, res) => {
  const action = String(req.body?.action ?? "");
  if (action !== "remove" && action !== "dismiss") {
    res.status(400).json({ error: "Action must be 'remove' or 'dismiss'", code: "VALIDATION" });
    return;
  }
  const report = await prisma.questionReport.findUnique({ where: { id: req.params.id } });
  if (!report) {
    res.status(404).json({ error: "Report not found", code: "NOT_FOUND" });
    return;
  }
  await prisma.questionReport.update({
    where: { id: report.id },
    data: { status: action === "remove" ? "removed" : "dismissed" },
  });
  await prisma.questionItem.update({
    where: { id: report.questionId },
    data:
      action === "remove"
        ? { active: false, reported: true }
        : { active: true, reported: false },
  });
  res.json({ ok: true, action });
});

/** Generate new bank items via LLM + quality gate (never runs synchronously during an exam!). */
bankRouter.post("/generate", async (req, res) => {
  const parsed = generateQuestionsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid generation request", code: "VALIDATION" });
    return;
  }
  if (!defaultLlmRouter.hasConfiguredProvider()) {
    res.status(503).json({
      error: "No LLM API key configured on the server. Add GEMINI_API_KEY or GROQ_API_KEY in server/.env.",
      code: "NO_LLM_PROVIDER",
    });
    return;
  }

  let totalCreated = 0;
  let totalRejected = 0;
  const reasons: string[] = [];
  let provider: string | undefined;

  for (let i = 0; i < parsed.data.count; i++) {
    try {
      const r = await generateAndStoreQuestions({
        taskType: parsed.data.taskType,
        topic: parsed.data.topic,
        difficulty: parsed.data.difficulty,
      });
      totalCreated += r.createdCount;
      totalRejected += r.rejectedCount;
      provider = r.provider ?? provider;
      reasons.push(...r.reasons);
    } catch (err) {
      totalRejected++;
      reasons.push(err instanceof Error ? err.message : "Generation failed");
    }
  }

  res.json({
    createdCount: totalCreated,
    rejectedCount: totalRejected,
    provider,
    reasons,
  });
});
