import "dotenv/config";
import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { prisma } from "./db.js";
import { ensureSeedBank } from "./seed/seed.js";
import {
  advanceAttempt,
  createAttemptWithEngine,
  getAttemptView,
  navigateWithinReadingModule,
  saveAnswer,
} from "./engine/examEngine.js";
import { scoreAttempt } from "./scoring/scorer.js";
import { LLMRouter, RateLimitError, type LLMProvider } from "./llm/providers.js";
import { runMcqQualityGate } from "./llm/generator.js";

beforeAll(async () => {
  await ensureSeedBank();
});

describe("exam engine, adaptive routing, and deadline integrity", () => {
  it("routes Reading M1 score >= 60% to m2_upper and < 60% to m2_lower", async () => {
    // --- Path A: Upper ---
    const highView = await createAttemptWithEngine(
      { mode: "practice", practiceSection: "reading" },
      { guestId: "g_test_upper_1234567890" },
    );
    expect(highView.stage).toBe("check");
    // Advance check -> directions -> task
    await advanceAttempt(highView.id, { guestId: "g_test_upper_1234567890" });
    const startedHigh = await advanceAttempt(highView.id, { guestId: "g_test_upper_1234567890" });
    expect(startedHigh.stage).toBe("task");

    // Answer every M1 Reading item correctly
    const highItems = await prisma.attemptItem.findMany({
      where: { attemptId: highView.id, section: "reading", module: "m1" },
      include: { question: true },
    });
    for (const it of highItems) {
      const key = it.question.answerKey as Record<string, unknown>;
      if (it.question.taskType === "reading_complete_words") {
        await saveAnswer(highView.id, {
          attemptItemId: it.id,
          answer: { kind: "complete_words", blanks: key.answers as string[] },
        });
      } else {
        await saveAnswer(highView.id, {
          attemptItemId: it.id,
          answer: { kind: "mcq", optionId: String(key.correctOptionId) },
        });
      }
    }

    // Answer key must NOT leak in client view
    const viewCheck = await getAttemptView(highView.id);
    expect((viewCheck.currentItem as unknown as Record<string, unknown>).answerKey).toBeUndefined();

    // Force end of M1 -> triggers adaptive routing
    const routedHigh = await advanceAttempt(
      highView.id,
      { guestId: "g_test_upper_1234567890" },
      { forceAdvanceModule: true },
    );
    expect(routedHigh.stage).toBe("module_routing");
    expect(routedHigh.state.readingPath).toBe("m2_upper");

    // --- Path B: Lower ---
    const lowView = await createAttemptWithEngine(
      { mode: "practice", practiceSection: "reading" },
      { guestId: "g_test_lower_1234567890" },
    );
    await advanceAttempt(lowView.id, { guestId: "g_test_lower_1234567890" });
    await advanceAttempt(lowView.id, { guestId: "g_test_lower_1234567890" });
    // Leave answers blank (0%) -> lower path
    const routedLow = await advanceAttempt(
      lowView.id,
      { guestId: "g_test_lower_1234567890" },
      { forceAdvanceModule: true },
    );
    expect(routedLow.stage).toBe("module_routing");
    expect(routedLow.state.readingPath).toBe("m2_lower");

    // Back navigation works inside Reading module
    await advanceAttempt(highView.id, { guestId: "g_test_upper_1234567890" });
    await advanceAttempt(highView.id, { guestId: "g_test_upper_1234567890" });
    const jumped = await navigateWithinReadingModule(highView.id, 3);
    expect(jumped.state.currentItemIndex).toBe(3);

    // Cleanup test attempts
    await prisma.attempt.deleteMany({ where: { id: { in: [highView.id, lowView.id] } } });
  });

  it("rejects answers submitted after server deadline + 3s grace period", async () => {
    const view = await createAttemptWithEngine(
      { mode: "practice", practiceSection: "reading" },
      { guestId: "g_test_grace_1234567890" },
    );
    await advanceAttempt(view.id, { guestId: "g_test_grace_1234567890" });
    const taskView = await advanceAttempt(view.id, { guestId: "g_test_grace_1234567890" });
    const itemId = taskView.currentItem!.attemptItemId;

    // Backdate deadline past grace period (5 seconds ago)
    const expiredState = { ...taskView.state, deadlineAtMs: Date.now() - 5000 };
    await prisma.attempt.update({
      where: { id: view.id },
      data: { state: expiredState as never },
    });

    await expect(
      saveAnswer(view.id, {
        attemptItemId: itemId,
        answer: { kind: "complete_words", blanks: Array(10).fill("") },
      }),
    ).rejects.toMatchObject({ code: "DEADLINE_EXPIRED" });

    await prisma.attempt.delete({ where: { id: view.id } });
  });
});

describe("LLM router, fallback, and quality gate", () => {
  it("falls back to secondary provider on 429 and rejects invalid schema output", async () => {
    const failing429: LLMProvider = {
      name: "mock-gemini",
      isConfigured: () => true,
      generateText: async () => {
        throw new RateLimitError("429");
      },
    };
    const badJson: LLMProvider = {
      name: "mock-bad",
      isConfigured: () => true,
      generateText: async () => JSON.stringify({ wrongField: 123 }),
    };
    const good: LLMProvider = {
      name: "mock-groq",
      isConfigured: () => true,
      generateText: async () => JSON.stringify({ ok: true, value: 42 }),
    };

    const router = new LLMRouter([failing429, good]);
    const res = await router.generateJson(
      { prompt: "test" },
      z.object({ ok: z.boolean(), value: z.number() }),
      { maxRetriesPerProvider: 1, baseDelayMs: 5 },
    );
    expect(res.provider).toBe("mock-groq");
    expect(res.data.value).toBe(42);

    const badRouter = new LLMRouter([badJson]);
    await expect(
      badRouter.generateJson(
        { prompt: "test" },
        z.object({ ok: z.boolean(), value: z.number() }),
        { maxRetriesPerProvider: 0, baseDelayMs: 5 },
      ),
    ).rejects.toThrow(/Schema validation failed/);
  });

  it("quality gate rejects disagreeing or ambiguous MCQs", async () => {
    const disagreeProvider: LLMProvider = {
      name: "gate-disagree",
      isConfigured: () => true,
      generateText: async () =>
        JSON.stringify({
          selectedOptionId: "b",
          hasMultipleValidAnswers: false,
          confidence: 0.9,
          reasoning: "B is clearly right",
        }),
    };
    const ambiguousProvider: LLMProvider = {
      name: "gate-ambig",
      isConfigured: () => true,
      generateText: async () =>
        JSON.stringify({
          selectedOptionId: "a",
          hasMultipleValidAnswers: true,
          confidence: 0.6,
          reasoning: "Both A and C fit",
        }),
    };

    const opts = [
      { id: "a", text: "One" },
      { id: "b", text: "Two" },
      { id: "c", text: "Three" },
      { id: "d", text: "Four" },
    ];
    const r1 = await runMcqQualityGate(new LLMRouter([disagreeProvider]), "ctx", "q?", opts, "a");
    expect(r1.passed).toBe(false);
    const r2 = await runMcqQualityGate(new LLMRouter([ambiguousProvider]), "ctx", "q?", opts, "a");
    expect(r2.passed).toBe(false);
  });
});

describe("automatic scoring and Pending state on AI failure", () => {
  it("scores Reading immediately and marks Writing Pending when AI scoring fails", async () => {
    const view = await createAttemptWithEngine(
      { mode: "exam" },
      { guestId: "g_test_score_1234567890" },
    );

    // Attach a non-blank Writing email item so LLM scoring is required
    const emailQ = await prisma.questionItem.findFirstOrThrow({ where: { taskType: "writing_email" } });
    await prisma.attemptItem.create({
      data: {
        attemptId: view.id,
        questionId: emailQ.id,
        section: "writing",
        position: 0,
        maxScore: 5,
        answer: { kind: "email", to: "prof@uni.edu", subject: "Test", body: "Hello professor, I cannot attend." },
      },
    });

    // Router with NO configured providers simulates AI failure/missing key
    const emptyRouter = new LLMRouter([]);
    const result = await scoreAttempt(view.id, emptyRouter);
    expect(result.allSectionsScored).toBe(false);

    const scores = await prisma.sectionScore.findMany({ where: { attemptId: view.id } });
    const reading = scores.find((s) => s.section === "reading");
    const writing = scores.find((s) => s.section === "writing");
    expect(reading?.status).toBe("scored");
    expect(writing?.status).toBe("pending");
    expect(writing?.band).toBeNull();

    const att = await prisma.attempt.findUnique({ where: { id: view.id } });
    // Overall band must stay null while any section is Pending
    expect(att?.overallBand).toBeNull();

    await prisma.attempt.delete({ where: { id: view.id } });
  });
});
