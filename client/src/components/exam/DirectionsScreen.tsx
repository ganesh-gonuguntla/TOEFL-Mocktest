import { TASK_TYPE_LABELS, type SectionId, type TaskType } from "@mockband/shared";

interface DirectionMeta {
  title: string;
  subtitle: string;
  timing: string;
  bullets: string[];
}

const SECTION_META: Record<SectionId, DirectionMeta> = {
  reading: {
    title: "Reading Section Directions",
    subtitle: "Two-stage adaptive module · 50 items total",
    timing: "15 minutes per module (about 30 minutes total)",
    bullets: [
      "Complete the Words: type the missing second half of every second word (10 blanks).",
      "Read in Daily Life: short notices, emails, text chains, menus, schedules, and memos.",
      "Academic Passage: university-level texts (~200 words) with 5 multiple-choice questions.",
      "You may use Back and Review within the current Reading module only.",
      "Your Module 1 score routes you to an upper or lower Module 2.",
    ],
  },
  listening: {
    title: "Listening Section Directions",
    subtitle: "Two-stage adaptive module · 47 items total",
    timing: "15 min (Module 1) + 14 min (Module 2)",
    bullets: [
      "Listen carefully: audio plays automatically using distinct speaker voices.",
      "In Exam mode, audio plays once and Back / Review are disabled.",
      "Listen and Choose a Response: the spoken prompt is heard only, never displayed.",
      "You may adjust your listening volume anytime in the top bar.",
    ],
  },
  writing: {
    title: "Writing Section Directions",
    subtitle: "3 task types · 12 items total (not adaptive)",
    timing: "About 23 minutes total",
    bullets: [
      "Build a Sentence (10 items, 6 min shared): arrange shuffled word chunks into slots.",
      "Write an Email (1 task, 7 min): address all three bullet requirements with proper tone.",
      "Academic Discussion (1 task, 10 min): respond to the professor and classmates (aim for 100+ words).",
      "Timed Writing tasks save automatically and advance when time runs out.",
    ],
  },
  speaking: {
    title: "Speaking Section Directions",
    subtitle: "2 task types · 11 items total (not adaptive)",
    timing: "About 8 minutes total",
    bullets: [
      "Listen and Repeat (7 sentences): listen once (no text shown), then repeat aloud for 8–12 s.",
      "Take an Interview (4 questions): listen to each question, then respond immediately for 45 s (no prep time).",
      "Speak clearly at a natural pace. Recording stops and advances automatically when time ends.",
    ],
  },
};

const TASK_DIRECTIONS: Partial<Record<TaskType, string[]>> = {
  reading_complete_words: [
    "Read the entire paragraph first. The opening sentence is complete.",
    "After it, fill one letter per box to complete the second half of every second word.",
    "Each blank requires exact spelling (case-insensitive) and counts as 1 item.",
  ],
  reading_daily_life: [
    "Read the short everyday text on the left (email, notice, chat, menu, or schedule).",
    "Answer the 2–3 multiple-choice questions on the right using details from the text.",
  ],
  reading_academic_passage: [
    "Read the academic passage carefully on the left pane.",
    "Answer all 5 multiple-choice questions on the right. Use Back/Review to revisit items in this module.",
  ],
  listening_choose_response: [
    "Listen to the spoken sentence carefully—it is heard only and never written on screen.",
    "Select the most natural and appropriate written response from the four options.",
  ],
  listening_conversation: [
    "You will hear a short conversation between two speakers.",
    "Answer 2 multiple-choice questions about what the speakers discuss and decide.",
  ],
  listening_announcement: [
    "Listen to the campus or workplace announcement carefully.",
    "Answer 2 multiple-choice questions about the key update, times, and instructions.",
  ],
  listening_academic_talk: [
    "Listen to the short academic lecture excerpt.",
    "Answer 4 multiple-choice questions about main ideas, examples, and details.",
  ],
  writing_build_sentence: [
    "Read the short context line.",
    "Drag or click/tap the shuffled word chunks to place them into the slots in grammatical order.",
    "All 10 sentences share a single 6-minute timer.",
  ],
  writing_email: [
    "Read the scenario and all three bullet requirements.",
    "Fill in the To and Subject lines, then write a polite, complete email within 7 minutes.",
  ],
  writing_discussion: [
    "Read the professor's question and both student posts.",
    "Write your own original contribution supporting a clear position. Aim for at least 100 words in 10 minutes.",
  ],
  speaking_listen_repeat: [
    "You will hear 7 sentences of rising length from a single campus scenario.",
    "Each sentence plays once with no text displayed. Immediately repeat it exactly as heard (8–12 s).",
  ],
  speaking_interview: [
    "Answer 4 connected interview questions moving from personal experience to opinion.",
    "There is no preparation time. Begin speaking immediately when recording starts (45 s per question).",
  ],
};

export function DirectionsScreen({
  section,
  taskType,
  isModule2,
  mode,
  onStart,
}: {
  section: SectionId;
  taskType?: TaskType;
  isModule2?: boolean;
  mode: "exam" | "practice";
  onStart: () => void;
}) {
  const sec = SECTION_META[section];
  const taskBullets = taskType ? TASK_DIRECTIONS[taskType] : undefined;
  const heading = taskType
    ? `${TASK_TYPE_LABELS[taskType]} — Directions`
    : isModule2
      ? `${section.charAt(0).toUpperCase() + section.slice(1)} Module 2 Directions`
      : sec.title;

  return (
    <div className="mx-auto w-full max-w-4xl py-8 lg:py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-700">
            {section} {isModule2 ? "· Module 2" : ""} · {mode} mode
          </span>
          <span className="text-xs font-medium text-slate-500">{sec.timing}</span>
        </div>

        <h1 className="mt-4 text-2xl font-bold text-slate-900">{heading}</h1>
        <p className="mt-1 text-sm text-slate-500">{sec.subtitle}</p>

        <ul className="mt-7 grid gap-4 text-sm text-slate-700 sm:grid-cols-2">
          {(taskBullets ?? sec.bullets).map((b, i) => (
            <li key={i} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                {i + 1}
              </span>
              <span className="leading-relaxed">{b}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            onClick={onStart}
            className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
          >
            Begin →
          </button>
        </div>
      </div>
    </div>
  );
}
