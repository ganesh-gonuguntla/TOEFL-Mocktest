import crypto from "node:crypto";
import { z } from "zod";
import {
  TOPICS,
  buildCompleteTheWords,
  isNearDuplicate,
  qualityGateResponseSchema,
  shuffleChunks,
  shuffleOptions,
  type TaskType,
  type Topic,
} from "@mockband/shared";
import { prisma } from "../db.js";
import { defaultLlmRouter, type LLMRouter } from "./providers.js";

/* ---------- Raw LLM generation schemas ---------- */

const generatedMcqSchema = z.object({
  question: z.string().min(8).max(400),
  options: z.array(z.string().min(1).max(300)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(10).max(800),
});

const generatedCompleteWordsSchema = z.object({
  title: z.string().min(3).max(120),
  paragraph: z.string().min(220).max(900),
  explanation: z.string().min(10).max(400),
});

const generatedAcademicPassageSchema = z.object({
  title: z.string().min(3).max(140),
  paragraphs: z.array(z.string().min(80)).min(2).max(4),
  questions: z.array(generatedMcqSchema).length(5),
});

const generatedDailyLifeSchema = z.object({
  format: z.enum(["notice", "email", "memo", "flyer"]),
  title: z.string().min(3).max(140),
  meta: z.record(z.string()).optional(),
  body: z.string().min(80).max(1200),
  questions: z.array(generatedMcqSchema).min(2).max(3),
});

const generatedChooseResponseSchema = z.object({
  speaker: z.string().min(2).max(40),
  role: z.enum(["student", "professor", "advisor", "staff", "colleague"]),
  accent: z.enum(["us", "uk", "au"]).default("us"),
  spokenLine: z.string().min(10).max(240),
  options: z.array(z.string().min(2).max(200)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(10).max(500),
});

const generatedBuildSentenceSchema = z.object({
  context: z.string().min(12).max(240),
  chunks: z.array(z.string().min(1).max(60)).min(4).max(7),
  fullSentence: z.string().min(12).max(240),
  explanation: z.string().min(10).max(400),
});

/**
 * Quality gate: a second blind LLM call answers the MCQ without seeing the key.
 * Rejects the item if it picks a different option or reports multiple valid answers.
 */
export async function runMcqQualityGate(
  router: LLMRouter,
  contextText: string,
  question: string,
  options: Array<{ id: string; text: string }>,
  claimedCorrectOptionId: string,
): Promise<{ passed: boolean; reason?: string }> {
  const prompt = [
    "Answer this multiple-choice English proficiency question strictly using the provided passage/context.",
    "Evaluate carefully whether more than one option could reasonably be considered correct.",
    `CONTEXT:\n${contextText}`,
    `QUESTION:\n${question}`,
    `OPTIONS:\n${options.map((o) => `${o.id}: ${o.text}`).join("\n")}`,
    'Respond in JSON: { "selectedOptionId": "a|b|c|d", "hasMultipleValidAnswers": boolean, "confidence": 0..1, "reasoning": "..." }',
  ].join("\n\n");

  const { data } = await router.generateJson(
    {
      system: "You are a strict exam item quality reviewer. Never guess blindly; flag ambiguous items.",
      prompt,
      temperature: 0.1,
    },
    qualityGateResponseSchema,
  );

  if (data.hasMultipleValidAnswers) {
    return { passed: false, reason: "Quality gate found multiple valid answers" };
  }
  if (data.selectedOptionId.toLowerCase() !== claimedCorrectOptionId.toLowerCase()) {
    return {
      passed: false,
      reason: `Quality gate disagreed (picked ${data.selectedOptionId}, key was ${claimedCorrectOptionId})`,
    };
  }
  return { passed: true };
}

export interface GenerateResult {
  createdCount: number;
  rejectedCount: number;
  provider?: string;
  reasons: string[];
}

export async function generateAndStoreQuestions(
  params: {
    taskType: TaskType;
    topic?: Topic;
    difficulty?: number;
    modulePath?: string;
  },
  router: LLMRouter = defaultLlmRouter,
): Promise<GenerateResult> {
  const topic = params.topic ?? TOPICS[Math.floor(Math.random() * TOPICS.length)];
  const difficulty = params.difficulty ?? 3;
  const reasons: string[] = [];

  if (!router.hasConfiguredProvider()) {
    throw new Error("No LLM provider configured. Set GEMINI_API_KEY or GROQ_API_KEY.");
  }

  // Load recent items for near-duplicate checking
  const existing = await prisma.questionItem.findMany({
    where: { taskType: params.taskType, active: true },
    select: { payload: true },
    take: 40,
  });
  const existingTexts = existing.map((e) => JSON.stringify(e.payload));

  const groupId = `llm_${params.taskType}_${crypto.randomUUID().slice(0, 8)}`;

  if (params.taskType === "reading_complete_words") {
    const prompt = [
      `Write ONE original 75-95 word academic paragraph on the topic "${topic}" (difficulty ${difficulty}/5).`,
      "Must contain 3-4 clear sentences. The first sentence will remain intact; code (not you) will delete half of words in the remaining sentences, so include at least 26 multi-letter words after sentence 1.",
      'Return JSON: { "title": "...", "paragraph": "...", "explanation": "..." }',
    ].join("\n\n");

    const { data, provider } = await router.generateJson(
      { prompt, temperature: 0.5 },
      generatedCompleteWordsSchema,
    );

    if (isNearDuplicate(data.paragraph, existingTexts)) {
      return { createdCount: 0, rejectedCount: 1, provider, reasons: ["Near-duplicate paragraph rejected"] };
    }

    const built = buildCompleteTheWords(data.paragraph, data.title, data.explanation);
    await prisma.questionItem.create({
      data: {
        taskType: "reading_complete_words",
        topic,
        difficulty,
        modulePath: params.modulePath ?? (difficulty >= 4 ? "reading.m2_upper" : "reading.m1"),
        groupId,
        groupIndex: 0,
        payload: built.payload as never,
        answerKey: built.answerKey as never,
        explanation: data.explanation,
        source: "llm",
        contentHash: `${groupId}_0`,
        active: true,
      },
    });
    return { createdCount: 1, rejectedCount: 0, provider, reasons: [] };
  }

  if (params.taskType === "reading_academic_passage") {
    const prompt = [
      `Write ONE original ~200-word university-level academic passage on "${topic}" (difficulty ${difficulty}/5) in 3 paragraphs, followed by exactly 5 multiple-choice questions.`,
      "Each question must have 4 distinct options and exactly 1 unambiguously correct answer supported by the text. Never copy ETS materials.",
      'Return JSON: { "title": "...", "paragraphs": ["...", "...", "..."], "questions": [{ "question": "...", "options": ["...","...","...","..."], "correctIndex": 0..3, "explanation": "..." }] }',
    ].join("\n\n");

    const { data, provider } = await router.generateJson(
      { prompt, temperature: 0.4, maxTokens: 2800 },
      generatedAcademicPassageSchema,
    );

    const fullText = data.paragraphs.join(" ");
    if (isNearDuplicate(fullText, existingTexts)) {
      return { createdCount: 0, rejectedCount: 5, provider, reasons: ["Near-duplicate passage rejected"] };
    }

    const ids = ["a", "b", "c", "d"];
    let created = 0;
    let rejected = 0;
    const validRecords: Array<{
      idx: number;
      q: z.infer<typeof generatedMcqSchema>;
      shuffled: Array<{ id: string; text: string }>;
      correctId: string;
    }> = [];

    for (let i = 0; i < data.questions.length; i++) {
      const q = data.questions[i];
      const baseOptions = q.options.map((text, oi) => ({ id: ids[oi], text }));
      const correctId = ids[q.correctIndex];
      const gate = await runMcqQualityGate(router, fullText, q.question, baseOptions, correctId);
      if (!gate.passed) {
        rejected++;
        reasons.push(`Q${i + 1}: ${gate.reason}`);
        continue;
      }
      const shuffled = shuffleOptions(baseOptions, `${groupId}_q${i}`);
      validRecords.push({ idx: i, q, shuffled, correctId });
    }

    if (validRecords.length === 5) {
      for (const rec of validRecords) {
        await prisma.questionItem.create({
          data: {
            taskType: "reading_academic_passage",
            topic,
            difficulty,
            modulePath: params.modulePath ?? (difficulty >= 4 ? "reading.m2_upper" : "reading.m1"),
            groupId,
            groupIndex: rec.idx,
            payload: {
              title: data.title,
              paragraphs: data.paragraphs,
              question: rec.q.question,
              options: rec.shuffled,
              groupId,
              groupIndex: rec.idx,
              groupSize: 5,
            },
            answerKey: {
              correctOptionId: rec.correctId,
              explanation: rec.q.explanation,
            },
            explanation: rec.q.explanation,
            source: "llm",
            contentHash: `${groupId}_q${rec.idx}`,
            active: true,
          },
        });
        created++;
      }
      return { createdCount: created, rejectedCount: rejected, provider, reasons };
    }

    return {
      createdCount: 0,
      rejectedCount: 5,
      provider,
      reasons: reasons.length ? reasons : ["Passage group did not pass quality gate on all 5 items"],
    };
  }

  if (params.taskType === "reading_daily_life") {
    const prompt = [
      `Write ONE original daily-life English document (notice, email, memo, or flyer; 50-130 words) on "${topic}" (difficulty ${difficulty}/5) with 2 or 3 multiple-choice questions.`,
      'Return JSON: { "format": "notice|email|memo|flyer", "title": "...", "meta": {}, "body": "...", "questions": [{ "question": "...", "options": ["...","...","...","..."], "correctIndex": 0..3, "explanation": "..." }] }',
    ].join("\n\n");

    const { data, provider } = await router.generateJson(
      { prompt, temperature: 0.4 },
      generatedDailyLifeSchema,
    );

    if (isNearDuplicate(data.body, existingTexts)) {
      return { createdCount: 0, rejectedCount: data.questions.length, provider, reasons: ["Near-duplicate document rejected"] };
    }

    const ids = ["a", "b", "c", "d"];
    const validRecords: Array<{ idx: number; q: z.infer<typeof generatedMcqSchema>; shuffled: Array<{ id: string; text: string }>; correctId: string }> = [];
    for (let i = 0; i < data.questions.length; i++) {
      const q = data.questions[i];
      const baseOptions = q.options.map((text, oi) => ({ id: ids[oi], text }));
      const correctId = ids[q.correctIndex];
      const gate = await runMcqQualityGate(router, `${data.title}\n${data.body}`, q.question, baseOptions, correctId);
      if (!gate.passed) {
        reasons.push(`Q${i + 1}: ${gate.reason}`);
        continue;
      }
      validRecords.push({ idx: i, q, shuffled: shuffleOptions(baseOptions, `${groupId}_q${i}`), correctId });
    }

    if (validRecords.length === data.questions.length) {
      for (const rec of validRecords) {
        await prisma.questionItem.create({
          data: {
            taskType: "reading_daily_life",
            topic,
            difficulty,
            modulePath: params.modulePath ?? (difficulty >= 4 ? "reading.m2_upper" : "reading.m1"),
            groupId,
            groupIndex: rec.idx,
            payload: {
              format: data.format,
              title: data.title,
              meta: data.meta ?? {},
              body: data.body,
              question: rec.q.question,
              options: rec.shuffled,
              groupId,
              groupIndex: rec.idx,
              groupSize: data.questions.length,
            },
            answerKey: {
              correctOptionId: rec.correctId,
              explanation: rec.q.explanation,
            },
            explanation: rec.q.explanation,
            source: "llm",
            contentHash: `${groupId}_q${rec.idx}`,
            active: true,
          },
        });
      }
      return { createdCount: validRecords.length, rejectedCount: 0, provider, reasons };
    }
    return { createdCount: 0, rejectedCount: data.questions.length, provider, reasons };
  }

  if (params.taskType === "listening_choose_response") {
    const prompt = [
      `Create ONE original TOEFL "Listen and Choose a Response" item on "${topic}" (difficulty ${difficulty}/5).`,
      "One short natural spoken sentence/question, 4 written responses (1 best natural reply, 3 clear distractors).",
      'Return JSON: { "speaker": "...", "role": "student|professor|advisor|staff|colleague", "accent": "us|uk|au", "spokenLine": "...", "options": ["...","...","...","..."], "correctIndex": 0..3, "explanation": "..." }',
    ].join("\n\n");

    const { data, provider } = await router.generateJson(
      { prompt, temperature: 0.5 },
      generatedChooseResponseSchema,
    );

    if (isNearDuplicate(data.spokenLine, existingTexts)) {
      return { createdCount: 0, rejectedCount: 1, provider, reasons: ["Near-duplicate prompt rejected"] };
    }

    const ids = ["a", "b", "c", "d"];
    const baseOptions = data.options.map((text, i) => ({ id: ids[i], text }));
    const correctId = ids[data.correctIndex];
    const gate = await runMcqQualityGate(
      router,
      `Speaker says: "${data.spokenLine}"`,
      "Which option is the most natural, appropriate response?",
      baseOptions,
      correctId,
    );
    if (!gate.passed) {
      return { createdCount: 0, rejectedCount: 1, provider, reasons: [gate.reason ?? "Quality gate rejected"] };
    }

    const shuffled = shuffleOptions(baseOptions, groupId);
    await prisma.questionItem.create({
      data: {
        taskType: "listening_choose_response",
        topic,
        difficulty,
        modulePath: params.modulePath ?? (difficulty >= 4 ? "listening.m2_upper" : "listening.m1"),
        groupId,
        groupIndex: 0,
        payload: {
          audioTurns: [{ speaker: data.speaker, role: data.role, accent: data.accent, text: data.spokenLine }],
          options: shuffled,
          promptLabel: "Listen to the speaker and choose the best response.",
        },
        answerKey: {
          correctOptionId: correctId,
          explanation: data.explanation,
          skill: "pragmatic_response",
        },
        explanation: data.explanation,
        source: "llm",
        contentHash: `${groupId}_0`,
        active: true,
      },
    });
    return { createdCount: 1, rejectedCount: 0, provider, reasons: [] };
  }

  if (params.taskType === "writing_build_sentence") {
    const prompt = [
      `Create ONE original "Build a Sentence" item on "${topic}" (difficulty ${difficulty}/5).`,
      "Provide a short context line and 5 natural grammatical word chunks in the EXACT correct order (code will shuffle them).",
      'Return JSON: { "context": "...", "chunks": ["...","...","...","...","..."], "fullSentence": "...", "explanation": "..." }',
    ].join("\n\n");

    const { data, provider } = await router.generateJson(
      { prompt, temperature: 0.5 },
      generatedBuildSentenceSchema,
    );

    if (isNearDuplicate(data.fullSentence, existingTexts)) {
      return { createdCount: 0, rejectedCount: 1, provider, reasons: ["Near-duplicate sentence rejected"] };
    }

    const shuffled = shuffleChunks(data.chunks, groupId);
    const isQuestion = data.fullSentence.trim().endsWith("?");
    await prisma.questionItem.create({
      data: {
        taskType: "writing_build_sentence",
        topic,
        difficulty,
        modulePath: "writing",
        groupId,
        groupIndex: 0,
        payload: {
          context: data.context,
          promptTrail: isQuestion ? "?" : ".",
          chunks: shuffled,
          slotCount: data.chunks.length,
        },
        answerKey: {
          correctOrder: data.chunks,
          fullSentence: data.fullSentence,
          explanation: data.explanation,
        },
        explanation: data.explanation,
        source: "llm",
        contentHash: `${groupId}_0`,
        active: true,
      },
    });
    return { createdCount: 1, rejectedCount: 0, provider, reasons: [] };
  }

  throw new Error(`On-demand LLM generation is not yet configured for task type: ${params.taskType}`);
}
