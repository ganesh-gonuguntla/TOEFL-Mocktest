import type { ExamMode, SectionId } from "./blueprint.js";
import type { AiScoringFeedback, TaskType } from "./schemas.js";

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
}

export type AttemptStatus =
  | "in_progress"
  | "submitted"
  | "scoring"
  | "scored"
  | "expired";

export interface AttemptDto {
  id: string;
  mode: ExamMode;
  status: AttemptStatus;
  stage: string;
  currentSection: SectionId | null;
  overallBand: number | null;
  cefr: string | null;
  readingPath: string | null;
  listeningPath: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface SectionScoreDto {
  section: SectionId;
  status: "pending" | "scoring" | "scored" | "failed";
  rawScore: number | null;
  maxRaw: number;
  band: number | null; // null if not scored
  cefr: string | null;
  adaptivePath: string | null;
  cappedAtFour: boolean;
  errorMessage: string | null;
  retryCount: number;
  scoredAt: string | null;
  details: Record<string, unknown> | null;
}

export interface ResultQuestionDto {
  attemptItemId: string;
  questionId: string;
  section: SectionId;
  taskType: TaskType;
  topic: string;
  difficulty: number;
  module: string | null;
  position: number;
  payload: Record<string, unknown>;
  userAnswer: Record<string, unknown> | null;
  answerKey: Record<string, unknown>;
  explanation: string | null;
  correct: boolean | null;
  score: number | null;
  maxScore: number;
  timeUsedMs: number;
  transcript: string | null;
  feedback: AiScoringFeedback | null;
  wordDiff: Record<string, unknown> | null;
  fluency: Record<string, unknown> | null;
  scoringStatus: "scored" | "pending" | "failed";
}

export interface WeakSkillDto {
  skill: string;
  label: string;
  section: SectionId;
  accuracyPct: number;
  correct: number;
  total: number;
}

export interface AttemptResultsDto {
  attempt: AttemptDto;
  overallBand: number | null;
  overallCefr: string | null;
  estimatedLabel: string;
  pronunciationDisclaimer: string;
  sections: SectionScoreDto[];
  weakestSkills: WeakSkillDto[];
  questions: ResultQuestionDto[];
  timingByTask: Array<{
    taskType: TaskType;
    label: string;
    totalMs: number;
    avgMs: number;
    count: number;
  }>;
  allSectionsScored: boolean;
}

export interface HistoryPointDto {
  attemptId: string;
  date: string;
  mode: ExamMode;
  overallBand: number | null;
  readingBand: number | null;
  listeningBand: number | null;
  writingBand: number | null;
  speakingBand: number | null;
  status: string;
}

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  reading_complete_words: "Complete the Words",
  reading_daily_life: "Read in Daily Life",
  reading_academic_passage: "Academic Passage",
  listening_choose_response: "Listen & Choose a Response",
  listening_conversation: "Conversation",
  listening_announcement: "Announcement",
  listening_academic_talk: "Academic Talk",
  writing_build_sentence: "Build a Sentence",
  writing_email: "Write an Email",
  writing_discussion: "Academic Discussion",
  speaking_listen_repeat: "Listen and Repeat",
  speaking_interview: "Take an Interview",
};

export function sectionForTaskType(taskType: TaskType): SectionId {
  if (taskType.startsWith("reading_")) return "reading";
  if (taskType.startsWith("listening_")) return "listening";
  if (taskType.startsWith("writing_")) return "writing";
  return "speaking";
}
