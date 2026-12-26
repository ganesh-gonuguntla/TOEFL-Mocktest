import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  TASK_TYPE_LABELS,
  type AttemptDto,
  type SectionId,
  type TaskType,
} from "@mockband/shared";
import { api, ApiError } from "../api";
import { useAuth } from "../store";
import Disclaimer from "../components/Disclaimer";

const SECTION_CARDS: Array<{
  id: SectionId;
  title: string;
  items: string;
  time: string;
  adaptive: boolean;
  desc: string;
}> = [
  {
    id: "reading",
    title: "Reading",
    items: "50 items",
    time: "~30 min",
    adaptive: true,
    desc: "Complete the Words, Read in Daily Life, and Academic Passages.",
  },
  {
    id: "listening",
    title: "Listening",
    items: "47 items",
    time: "~29 min",
    adaptive: true,
    desc: "Listen & Choose a Response, Conversations, Announcements, and Talks.",
  },
  {
    id: "writing",
    title: "Writing",
    items: "12 items",
    time: "~23 min",
    adaptive: false,
    desc: "Build a Sentence, Write an Email, and Academic Discussion.",
  },
  {
    id: "speaking",
    title: "Speaking",
    items: "11 items",
    time: "~8 min",
    adaptive: false,
    desc: "Listen and Repeat (7 sentences) and Take an Interview (4 questions).",
  },
];

const TASK_TYPES_BY_SECTION: Record<SectionId, TaskType[]> = {
  reading: ["reading_complete_words", "reading_daily_life", "reading_academic_passage"],
  listening: [
    "listening_choose_response",
    "listening_conversation",
    "listening_announcement",
    "listening_academic_talk",
  ],
  writing: ["writing_build_sentence", "writing_email", "writing_discussion"],
  speaking: ["speaking_listen_repeat", "speaking_interview"],
};

export default function HomePage() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();

  const [mode, setMode] = useState<"exam" | "practice">("exam");
  const [practiceSection, setPracticeSection] = useState<SectionId>("reading");
  const [practiceTaskType, setPracticeTaskType] = useState<TaskType | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentAttempts, setRecentAttempts] = useState<AttemptDto[]>([]);

  useEffect(() => {
    api
      .listAttempts()
      .then((res) => setRecentAttempts(res.attempts))
      .catch(() => {});
  }, [user]);

  const inProgress = recentAttempts.find((a) => a.status === "in_progress");

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const { view } = await api.startAttempt({
        mode,
        ...(mode === "practice" ? { practiceSection } : {}),
        ...(mode === "practice" && practiceTaskType ? { practiceTaskType } : {}),
      });
      navigate(`/attempt/${view.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not start attempt");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col bg-slate-50">
      {/* Top nav */}
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 py-4 lg:px-12">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-black text-white">
              M
            </span>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Mock<span className="text-blue-700">Band</span>
            </span>
          </Link>

          <div className="flex items-center gap-5 text-sm">
            <Link to="/history" className="font-medium text-slate-600 hover:text-slate-900">
              History
            </Link>
            <Link to="/bank" className="font-medium text-slate-600 hover:text-slate-900">
              Question Bank
            </Link>
            {user ? (
              <div className="flex items-center gap-3 pl-2">
                <span className="hidden text-slate-700 sm:inline">
                  <strong>{user.name ?? user.email}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 pl-2">
                <Link to="/login" className="font-medium text-slate-700 hover:text-blue-700">
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-10 lg:px-12 lg:py-14">
        {/* Hero */}
        <section className="grid items-start gap-10 lg:grid-cols-12 xl:gap-14">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
              Updated 2026 TOEFL iBT Format · 1–6 Estimated Band Scale
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Realistic TOEFL iBT practice, built for focus.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Full adaptive Reading and Listening modules, authentic timed Writing tasks,
              audio-only Speaking prompts with live recording, server-owned timers, and
              structured feedback — runnable offline with a complete original question bank.
            </p>
            <p className="mt-3 text-xs font-medium text-amber-800">
              Unofficial practice tool. Not affiliated with or endorsed by ETS.
            </p>

            {/* Resume Banner */}
            {inProgress && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-blue-800">
                    Session in progress
                  </div>
                  <div className="mt-0.5 text-sm text-slate-800">
                    <span className="capitalize font-semibold">{inProgress.mode}</span> mode ·{" "}
                    <span className="capitalize">{inProgress.currentSection ?? inProgress.stage}</span>
                  </div>
                </div>
                <Link
                  to={`/attempt/${inProgress.id}`}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  Resume Session →
                </Link>
              </div>
            )}

            {/* Blueprint Cards */}
            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {SECTION_CARDS.map((card, i) => (
                <div
                  key={card.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      {i + 1}. {card.title}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {card.items} · {card.time}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{card.desc}</p>
                  {card.adaptive && (
                    <span className="mt-2 inline-block text-[11px] font-semibold text-blue-700">
                      Two-stage adaptive
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Start Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
              <h2 className="text-lg font-bold text-slate-900">Start a Session</h2>
              <p className="mt-1 text-xs text-slate-500">
                {user
                  ? "Attempts are saved to your account history."
                  : "Continue immediately as a guest, or sign in to keep long-term history."}
              </p>

              {/* Mode toggle */}
              <div className="mt-5 grid grid-cols-2 gap-3">
                {(["exam", "practice"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-xl border-2 p-4 text-left transition ${
                      mode === m
                        ? "border-blue-700 bg-blue-50/80"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="text-sm font-bold capitalize text-slate-900">{m} mode</div>
                    <div className="mt-1 text-xs text-slate-500">
                      {m === "exam"
                        ? "Full 4-section test, strict timing, no replay or hints."
                        : "Pick a section or task, pause & explanations enabled."}
                    </div>
                  </button>
                ))}
              </div>

              {/* Practice filters */}
              {mode === "practice" && (
                <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <label className="block text-xs font-semibold text-slate-700">
                    Section
                    <select
                      value={practiceSection}
                      onChange={(e) => {
                        setPracticeSection(e.target.value as SectionId);
                        setPracticeTaskType("");
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="reading">Reading (2 modules / adaptive)</option>
                      <option value="listening">Listening (2 modules / adaptive)</option>
                      <option value="writing">Writing (12 items)</option>
                      <option value="speaking">Speaking (11 items)</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Task Type <span className="font-normal text-slate-400">(optional)</span>
                    <select
                      value={practiceTaskType}
                      onChange={(e) => setPracticeTaskType(e.target.value as TaskType | "")}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option value="">All tasks in this section</option>
                      {TASK_TYPES_BY_SECTION[practiceSection].map((tt) => (
                        <option key={tt} value={tt}>
                          {TASK_TYPE_LABELS[tt]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => void start()}
                className="mt-6 w-full rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50"
              >
                {busy
                  ? "Preparing your session…"
                  : mode === "exam"
                    ? "Start Full Practice Exam →"
                    : `Start ${practiceSection.charAt(0).toUpperCase() + practiceSection.slice(1)} Practice →`}
              </button>
              {error && <p className="mt-3 text-xs font-medium text-red-600">{error}</p>}

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span>Server-owned timers</span>
                <span>•</span>
                <span>No API key required</span>
                <span>•</span>
                <span>Keyboard ready</span>
              </div>
            </div>

            {/* Recent Results Preview */}
            {recentAttempts.filter((a) => a.status !== "in_progress").length > 0 && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Recent Attempts</h3>
                  <Link to="/history" className="text-xs font-semibold text-blue-700 hover:underline">
                    View all →
                  </Link>
                </div>
                <ul className="mt-3 divide-y divide-slate-100 text-xs">
                  {recentAttempts
                    .filter((a) => a.status !== "in_progress")
                    .slice(0, 3)
                    .map((a) => (
                      <li key={a.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <span className="font-semibold capitalize text-slate-800">
                            {a.mode}
                          </span>
                          <span className="ml-2 text-slate-500">
                            {new Date(a.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <Link
                          to={`/results/${a.id}`}
                          className="font-semibold text-blue-700 hover:underline"
                        >
                          {a.overallBand !== null ? `Est. Band ${a.overallBand}` : "Pending / View"} →
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </main>

      <Disclaimer />
    </div>
  );
}
