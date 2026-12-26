import { z } from "zod";
import { TOPICS } from "./blueprint.js";

export const taskTypeSchema = z.enum([
  // Reading
  "reading_complete_words",
  "reading_daily_life",
  "reading_academic_passage",
  // Listening
  "listening_choose_response",
  "listening_conversation",
  "listening_announcement",
  "listening_academic_talk",
  // Writing
  "writing_build_sentence",
  "writing_email",
  "writing_discussion",
  // Speaking
  "speaking_listen_repeat",
  "speaking_interview",
]);
export type TaskType = z.infer<typeof taskTypeSchema>;

export const sectionIdSchema = z.enum(["reading", "listening", "writing", "speaking"]);
export const examModeSchema = z.enum(["exam", "practice"]);
export const difficultySchema = z.number().int().min(1).max(5);
export const topicSchema = z.enum(TOPICS);

/* ---------- Shared MCQ Option ---------- */

export const mcqOptionSchema = z.object({
  id: z.string().min(1).max(16),
  text: z.string().min(1).max(600),
});
export type McqOption = z.infer<typeof mcqOptionSchema>;

/* ---------- Reading Payloads & Keys ---------- */

export const completeWordsBlankSchema = z.object({
  index: z.number().int().min(0).max(9),
  prefix: z.string(), // visible first half
  missingLength: z.number().int().min(1).max(20),
});

export const readingCompleteWordsPayloadSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  /** Full intact first sentence */
  firstSentence: z.string().min(1),
  /** Tokens for the rest of the passage; either plain text or a blank slot */
  segments: z.array(
    z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("text"), value: z.string() }),
      z.object({
        kind: z.literal("blank"),
        index: z.number().int().min(0).max(9),
        prefix: z.string(),
        missingLength: z.number().int().min(1).max(20),
      }),
    ]),
  ),
  blankCount: z.literal(10),
});
export type ReadingCompleteWordsPayload = z.infer<typeof readingCompleteWordsPayloadSchema>;

export const readingCompleteWordsKeySchema = z.object({
  /** Expected missing suffix (lowercase) for each blank index 0..9 */
  answers: z.array(z.string().min(1)).length(10),
  /** Full words for display in results */
  fullWords: z.array(z.string().min(1)).length(10),
  explanation: z.string().optional(),
});
export type ReadingCompleteWordsKey = z.infer<typeof readingCompleteWordsKeySchema>;

export const dailyLifeFormatSchema = z.enum([
  "notice",
  "email",
  "text_chain",
  "menu",
  "schedule",
  "invoice",
  "memo",
  "flyer",
]);
export type DailyLifeFormat = z.infer<typeof dailyLifeFormatSchema>;

export const readingDailyLifePayloadSchema = z.object({
  format: dailyLifeFormatSchema,
  title: z.string().min(1).max(160),
  /** Structured header metadata (From/To/Date/Subject/Location) */
  meta: z.record(z.string()).optional(),
  /** Full body text shown on the left pane (for notices, emails, menus, etc.) */
  body: z.string().min(1).max(3000),
  /** Optional chat messages for text_chain format */
  messages: z
    .array(
      z.object({
        sender: z.string().min(1).max(60),
        time: z.string().min(1).max(30).optional(),
        text: z.string().min(1).max(500),
      }),
    )
    .optional(),
  /** Optional tabular rows for schedules/invoices/menus */
  rows: z.array(z.array(z.string())).optional(),
  question: z.string().min(1).max(600),
  options: z.array(mcqOptionSchema).length(4),
  /** Groups questions sharing one text in UI */
  groupId: z.string().min(1).max(80),
  groupIndex: z.number().int().min(0),
  groupSize: z.number().int().min(2).max(5),
});
export type ReadingDailyLifePayload = z.infer<typeof readingDailyLifePayloadSchema>;

export const readingAcademicPassagePayloadSchema = z.object({
  title: z.string().min(1).max(160),
  paragraphs: z.array(z.string().min(1)).min(1),
  question: z.string().min(1).max(600),
  options: z.array(mcqOptionSchema).length(4),
  groupId: z.string().min(1).max(80),
  groupIndex: z.number().int().min(0),
  groupSize: z.number().int().min(2).max(6),
  skill: z
    .enum([
      "main_idea",
      "detail",
      "inference",
      "vocabulary",
      "purpose",
      "negative_detail",
      "sentence_insertion",
    ])
    .optional(),
});
export type ReadingAcademicPassagePayload = z.infer<typeof readingAcademicPassagePayloadSchema>;

export const mcqKeySchema = z.object({
  correctOptionId: z.string().min(1).max(16),
  explanation: z.string().min(1).max(1500),
  skill: z.string().optional(),
});
export type McqKey = z.infer<typeof mcqKeySchema>;

/* ---------- Listening Payloads & Keys ---------- */

export const audioTurnSchema = z.object({
  speaker: z.string().min(1).max(60),
  role: z.enum(["student", "professor", "advisor", "staff", "announcer", "narrator", "colleague"]),
  accent: z.enum(["us", "uk", "au"]).default("us"),
  text: z.string().min(1).max(2500),
});
export type AudioTurn = z.infer<typeof audioTurnSchema>;

export const listeningChooseResponsePayloadSchema = z.object({
  /** Spoken audio script — hidden during Exam mode! */
  audioTurns: z.array(audioTurnSchema).min(1).max(2),
  /** Written options (always visible) */
  options: z.array(mcqOptionSchema).length(4),
  /** Hint label only (never transcript) */
  promptLabel: z.string().default("Listen to the speaker and choose the best response."),
});
export type ListeningChooseResponsePayload = z.infer<typeof listeningChooseResponsePayloadSchema>;

export const listeningGroupPayloadSchema = z.object({
  audioType: z.enum(["conversation", "announcement", "academic_talk"]),
  title: z.string().min(1).max(160),
  sceneLabel: z.string().min(1).max(200),
  audioTurns: z.array(audioTurnSchema).min(1),
  question: z.string().min(1).max(600),
  options: z.array(mcqOptionSchema).length(4),
  groupId: z.string().min(1).max(80),
  groupIndex: z.number().int().min(0),
  groupSize: z.number().int().min(1).max(6),
});
export type ListeningGroupPayload = z.infer<typeof listeningGroupPayloadSchema>;

/* ---------- Writing Payloads & Keys ---------- */

export const writingBuildSentencePayloadSchema = z.object({
  context: z.string().min(1).max(400),
  promptLead: z.string().max(160).optional(), // e.g., fixed starting phrase or blank sentence cue
  promptTrail: z.string().max(160).optional(), // e.g., punctuation "." or "?"
  chunks: z.array(z.string().min(1).max(80)).min(3).max(12),
  slotCount: z.number().int().min(3).max(12),
});
export type WritingBuildSentencePayload = z.infer<typeof writingBuildSentencePayloadSchema>;

export const writingBuildSentenceKeySchema = z.object({
  /** Correct chunk texts in exact target order */
  correctOrder: z.array(z.string().min(1)).min(3).max(12),
  acceptedOrders: z.array(z.array(z.string().min(1))).optional(),
  fullSentence: z.string().min(1).max(400),
  explanation: z.string().min(1).max(1000),
});
export type WritingBuildSentenceKey = z.infer<typeof writingBuildSentenceKeySchema>;

export const writingEmailPayloadSchema = z.object({
  scenario: z.string().min(1).max(1200),
  recipientName: z.string().min(1).max(120),
  recipientRole: z.string().min(1).max(120),
  suggestedTo: z.string().min(1).max(160),
  requirements: z.array(z.string().min(1).max(300)).length(3),
  timeLimitSec: z.number().int().positive().default(7 * 60),
});
export type WritingEmailPayload = z.infer<typeof writingEmailPayloadSchema>;

export const writingDiscussionPayloadSchema = z.object({
  course: z.string().min(1).max(120),
  professorName: z.string().min(1).max(80),
  professorPost: z.string().min(1).max(1500),
  studentPosts: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        text: z.string().min(1).max(1000),
      }),
    )
    .length(2),
  minWords: z.number().int().min(50).default(100),
  timeLimitSec: z.number().int().positive().default(10 * 60),
});
export type WritingDiscussionPayload = z.infer<typeof writingDiscussionPayloadSchema>;

export const writingRubricKeySchema = z.object({
  sampleStrongResponse: z.string().min(1).max(2500),
  keyCriteria: z.array(z.string()).min(1).max(6),
  explanation: z.string().min(1).max(1500).optional(),
});

/* ---------- Speaking Payloads & Keys ---------- */

export const speakingListenRepeatPayloadSchema = z.object({
  scenarioTitle: z.string().min(1).max(160),
  scenarioDescription: z.string().min(1).max(400),
  illustrationKey: z.enum(["campus_tour", "library_desk", "science_lab", "cafe_counter", "museum_guide"]).default("campus_tour"),
  sequenceIndex: z.number().int().min(0).max(6),
  totalInScenario: z.number().int().min(1).max(10).default(7),
  accent: z.enum(["us", "uk", "au"]).default("us"),
  recordDurationSec: z.number().int().min(8).max(12),
  /** Kept in payload only on server; stripped before sending to client during exam! */
  sentenceText: z.string().min(1).max(400),
});
export type SpeakingListenRepeatPayload = z.infer<typeof speakingListenRepeatPayloadSchema>;

export const speakingListenRepeatKeySchema = z.object({
  targetSentence: z.string().min(1).max(400),
  explanation: z.string().max(500).optional(),
});

export const speakingInterviewPayloadSchema = z.object({
  topicTitle: z.string().min(1).max(160),
  interviewerName: z.string().min(1).max(80),
  sequenceIndex: z.number().int().min(0).max(3),
  totalInScenario: z.number().int().min(1).max(6).default(4),
  accent: z.enum(["us", "uk", "au"]).default("us"),
  recordDurationSec: z.number().int().min(20).max(60).default(45),
  questionFocus: z.enum(["experience", "detail", "comparison", "opinion"]),
  /** Spoken audio script — hidden during Exam mode! */
  questionText: z.string().min(1).max(600),
});
export type SpeakingInterviewPayload = z.infer<typeof speakingInterviewPayloadSchema>;

export const speakingInterviewKeySchema = z.object({
  questionText: z.string().min(1).max(600),
  sampleResponse: z.string().min(1).max(2000),
  criteria: z.array(z.string()).min(1).max(6),
});

/* ---------- Generic Question Item Schema ---------- */

export const questionPayloadSchema = z.record(z.unknown());

export const questionItemSchema = z.object({
  taskType: taskTypeSchema,
  topic: topicSchema,
  difficulty: difficultySchema,
  payload: questionPayloadSchema,
  /** Never sent to client before attempt submission. */
  answerKey: z.record(z.unknown()),
  explanation: z.string().optional(),
});
export type QuestionItemInput = z.infer<typeof questionItemSchema>;

/* ---------- User Answer Schemas ---------- */

export const completeWordsAnswerSchema = z.object({
  kind: z.literal("complete_words"),
  blanks: z.array(z.string().max(24)).length(10),
});

export const mcqAnswerSchema = z.object({
  kind: z.literal("mcq"),
  optionId: z.string().max(16),
});

export const buildSentenceAnswerSchema = z.object({
  kind: z.literal("build_sentence"),
  orderedChunks: z.array(z.string().max(80)).max(15),
});

export const emailAnswerSchema = z.object({
  kind: z.literal("email"),
  to: z.string().max(200),
  subject: z.string().max(200),
  body: z.string().max(8000),
});

export const discussionAnswerSchema = z.object({
  kind: z.literal("discussion"),
  body: z.string().max(8000),
});

export const speakingAnswerSchema = z.object({
  kind: z.literal("speaking"),
  transcript: z.string().max(4000).default(""),
  transcriptSource: z.enum(["whisper", "browser_speech", "none"]).default("none"),
  durationMs: z.number().int().min(0).max(120_000).default(0),
  wordTimestamps: z
    .array(
      z.object({
        word: z.string(),
        start: z.number(),
        end: z.number(),
      }),
    )
    .optional(),
  audioId: z.string().max(120).optional(),
  keepAudio: z.boolean().optional(),
  recordingSkippedReason: z.string().max(200).optional(),
});

export const answerPayloadSchema = z.discriminatedUnion("kind", [
  completeWordsAnswerSchema,
  mcqAnswerSchema,
  buildSentenceAnswerSchema,
  emailAnswerSchema,
  discussionAnswerSchema,
  speakingAnswerSchema,
]);
export type AnswerPayload = z.infer<typeof answerPayloadSchema>;

/* ---------- AI Scoring Feedback Schema ---------- */

export const scoringErrorItemSchema = z.object({
  quote: z.string().max(400),
  correction: z.string().max(400),
  reason: z.string().max(500),
});

export const aiScoringFeedbackSchema = z.object({
  score: z.number().int().min(0).max(5),
  strengths: z.array(z.string().max(400)).min(1).max(6),
  errors: z.array(scoringErrorItemSchema).max(12),
  improvedAnswer: z.string().max(3500),
  confidence: z.number().min(0).max(1),
});
export type AiScoringFeedback = z.infer<typeof aiScoringFeedbackSchema>;

/* ---------- Quality Gate Schema ---------- */

export const qualityGateResponseSchema = z.object({
  selectedOptionId: z.string().min(1).max(16),
  hasMultipleValidAnswers: z.boolean(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().max(600),
});
export type QualityGateResponse = z.infer<typeof qualityGateResponseSchema>;

/* ---------- API Request Schemas ---------- */

export const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(80).optional(),
});
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

export const startAttemptSchema = z.object({
  mode: z.enum(["exam", "practice"]).default("exam"),
  practiceSection: sectionIdSchema.optional(),
  practiceTaskType: taskTypeSchema.optional(),
  keepAudio: z.boolean().optional(),
});
export type StartAttemptInput = z.infer<typeof startAttemptSchema>;

export const saveAnswerSchema = z.object({
  attemptItemId: z.string().min(1).max(100),
  answer: answerPayloadSchema,
  timeUsedMs: z.number().int().min(0).max(3_600_000).optional(),
  flagged: z.boolean().optional(),
});

export const navigateAttemptSchema = z.object({
  targetIndex: z.number().int().min(0).max(200),
});

export const reportQuestionSchema = z.object({
  questionId: z.string().min(1).max(100),
  attemptId: z.string().max(100).optional(),
  reason: z.enum([
    "wrong_answer_key",
    "ambiguous",
    "typo_grammar",
    "audio_issue",
    "inappropriate",
    "other",
  ]),
  details: z.string().max(1000).optional(),
});

export const generateQuestionsRequestSchema = z.object({
  taskType: taskTypeSchema,
  topic: topicSchema.optional(),
  difficulty: difficultySchema.optional(),
  count: z.number().int().min(1).max(5).default(1),
});

export const apiErrorSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
});
