import type { ExamMode, SectionId } from "./blueprint.js";
import type { TaskType } from "./schemas.js";

export type ExamStage =
  | "check"
  | "directions"
  | "task"
  | "module_routing"
  | "next_section"
  | "results";

export const VALID_STAGE_TRANSITIONS: Readonly<Record<ExamStage, readonly ExamStage[]>> = {
  check: ["directions"],
  directions: ["task"],
  task: ["directions", "module_routing", "next_section", "results"],
  module_routing: ["directions", "task"],
  next_section: ["directions"],
  results: [],
};

export function canTransitionStage(from: ExamStage, to: ExamStage): boolean {
  return VALID_STAGE_TRANSITIONS[from].includes(to);
}

export interface AdaptiveRoutingResult {
  fromModule: "m1";
  toModule: "m2_upper" | "m2_lower";
  scoreRatio: number;
  correct: number;
  total: number;
}

export interface PersistedExamState {
  stage: ExamStage;
  sectionOrder: SectionId[];
  currentSectionIndex: number;
  currentSection: SectionId;
  currentModule: string | null; // "m1" | "m2_upper" | "m2_lower" | null
  currentItemIndex: number; // index inside current section/module ordered items
  /** Task type of the last shown directions screen so directions appear before every task type */
  lastDirectionsKey: string | null;
  /** Server-owned deadline (epoch ms) for the active phase (module / shared task / individual item) */
  deadlineAtMs: number | null;
  /** Total duration (sec) of the active timer so client can display progress */
  timerDurationSec: number | null;
  /** Timer scope label */
  timerScope: "module" | "task" | "item" | null;
  /** True when user paused in Practice mode */
  paused: boolean;
  pausedRemainingMs: number | null;
  /** Adaptive path chosen after module 1 */
  readingPath: "m2_upper" | "m2_lower" | null;
  listeningPath: "m2_upper" | "m2_lower" | null;
  /** Routing summary shown during module_routing stage (no answer key leak!) */
  lastRouting: {
    section: SectionId;
    toModule: "m2_upper" | "m2_lower";
  } | null;
  /** Practice mode filters */
  practiceSection?: SectionId;
  practiceTaskType?: TaskType;
  /** Audio preference */
  keepAudio: boolean;
  /** Server clock offset helper: startedAtMs of current item */
  currentItemStartedAtMs: number | null;
}

export interface AttemptViewDto {
  id: string;
  mode: ExamMode;
  status: string;
  stage: ExamStage;
  serverNowMs: number;
  state: PersistedExamState;
  currentItem: AttemptItemClientDto | null;
  /** Items in current module for Review drawer (Reading only) & progress */
  moduleItems: Array<{
    attemptItemId: string;
    position: number;
    taskType: TaskType;
    answered: boolean;
    flagged: boolean;
    groupId?: string;
  }>;
  progress: {
    questionNumber: number; // 1-based within current section/module or overall
    totalInModule: number;
    sectionIndex: number;
    totalSections: number;
    canGoBack: boolean;
    canReview: boolean;
    canPause: boolean;
    canReplayAudio: boolean;
    showExplanationsInPractice: boolean;
  };
  /** Present only when practice mode + user requested check or submitted */
  practiceFeedback?: {
    correct: boolean | null;
    explanation: string | null;
    correctAnswerSummary?: string;
  } | null;
  createdAt: string;
  completedAt: string | null;
}

export interface AttemptItemClientDto {
  attemptItemId: string;
  questionId: string;
  taskType: TaskType;
  topic: string;
  difficulty: number;
  module: string | null;
  position: number;
  /** Safe payload (audio text still present ONLY for TTS playback unless exam mode hides it in UI) */
  payload: Record<string, unknown>;
  answer: Record<string, unknown> | null;
  flagged: boolean;
  timeUsedMs: number;
  itemDeadlineAtMs?: number | null;
}
