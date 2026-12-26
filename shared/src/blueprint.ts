/**
 * Single source of truth for exam blueprint: counts, timings, module splits.
 * TOEFL iBT format in use since 21 January 2026 (per product spec).
 */

export type SectionId = "reading" | "listening" | "writing" | "speaking";
export type ExamMode = "exam" | "practice";

export const SECTION_ORDER: SectionId[] = ["reading", "listening", "writing", "speaking"];

export const ADAPTIVE_THRESHOLD = 0.6; // Module 1 >= 60% -> upper Module 2

export const BLUEPRINT = {
  reading: {
    totalItems: 50,
    timeLimitSec: 30 * 60,
    modules: [
      { key: "m1", items: 25, timeLimitSec: 15 * 60 },
      { key: "m2_upper", items: 25, timeLimitSec: 15 * 60 },
      { key: "m2_lower", items: 25, timeLimitSec: 15 * 60 },
    ],
  },
  listening: {
    totalItems: 47,
    timeLimitSec: 29 * 60,
    modules: [
      { key: "m1", items: 24, timeLimitSec: 15 * 60 },
      { key: "m2_upper", items: 23, timeLimitSec: 14 * 60 },
      { key: "m2_lower", items: 23, timeLimitSec: 14 * 60 },
    ],
  },
  writing: {
    totalItems: 12,
    timeLimitSec: 23 * 60,
    // not adaptive
  },
  speaking: {
    totalItems: 11,
    timeLimitSec: 8 * 60,
    // not adaptive
  },
} as const;

/* ---------------- Reading task types ---------------- */

export interface ReadingModuleSpec {
  completeTheWords: number; // passages (each yields 10 blanks/items)
  dailyLifeTexts: number; // texts
  dailyLifeQuestionsPerText: [number, number]; // min,max questions per text
  academicPassages: number; // passages
  questionsPerAcademicPassage: number;
}

/** Per module: 25 items, 15 min. Composition per spec. */
export const READING_MODULE_SPEC: ReadingModuleSpec = {
  completeTheWords: 1, // 10 blanks = 10 items
  dailyLifeTexts: 2,
  dailyLifeQuestionsPerText: [2, 3], // 2 + 3 = 5 questions
  academicPassages: 2,
  questionsPerAcademicPassage: 5, // 2 * 5 = 10 items
};

/* ---------------- Listening task types ---------------- */

export interface ListeningModuleSpec {
  listenAndChoose: number; // items
  conversations: number; // each 2 questions
  announcements: number; // each 2 questions
  academicTalks: number; // each 4 questions
}

export const LISTENING_M1_SPEC: ListeningModuleSpec = {
  listenAndChoose: 10,
  conversations: 3, // 6 items
  announcements: 2, // 4 items
  academicTalks: 1, // 4 items
};

export const LISTENING_M2_SPEC: ListeningModuleSpec = {
  listenAndChoose: 9,
  conversations: 2, // 4 items
  announcements: 1, // 2 items
  academicTalks: 2, // 8 items
};

/* ---------------- Writing ---------------- */

export const WRITING_SPEC = {
  buildASentence: { items: 10, sharedTimeSec: 6 * 60 },
  writeAnEmail: { items: 1, timeSec: 7 * 60, minWords: 0 },
  academicDiscussion: { items: 1, timeSec: 10 * 60, minWords: 100 },
} as const;

/* ---------------- Speaking ---------------- */

export const SPEAKING_SPEC = {
  listenAndRepeat: {
    items: 7,
    recordMinSec: 8,
    recordMaxSec: 12,
    sharedTimeSec: 3 * 60, // scenario playback + recording inside 8-min section
  },
  takeAnInterview: {
    items: 4,
    recordSec: 45,
    prepSec: 0,
  },
} as const;

/* ---------------- Grading grace ---------------- */

/** Answers arriving within deadline + this many seconds are accepted. */
export const ANSWER_GRACE_MS = 3_000;

/** Timer warning threshold: last 5 minutes, or last 10 s for short tasks. */
export const TIMER_WARNING_SEC = 5 * 60;
export const TIMER_WARNING_SHORT_SEC = 10;

export const TOPICS = [
  "history",
  "art",
  "business",
  "life science",
  "physical science",
  "social science",
  "campus life",
] as const;
export type Topic = (typeof TOPICS)[number];
