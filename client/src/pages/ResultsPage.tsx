import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  TASK_TYPE_LABELS,
  type AttemptResultsDto,
  type ResultQuestionDto,
  type SectionId,
} from "@mockband/shared";
import { api } from "../api";
import Disclaimer from "../components/Disclaimer";
import { ReportQuestionModal } from "../components/exam/Modals";

function formatDuration(ms: number): string {
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return `${m}m ${r}s`;
}

function bandBarWidth(band: number | null): string {
  if (band === null) return "0%";
  return `${Math.round((band / 6) * 100)}%`;
}

function QuestionReviewCard({
  q,
  onReport,
}: {
  q: ResultQuestionDto;
  onReport: (questionId: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const badge =
    q.scoringStatus === "pending"
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : q.correct === true
        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
        : q.correct === false
          ? "bg-red-50 text-red-800 border-red-200"
          : "bg-slate-100 text-slate-700 border-slate-200";

  const statusText =
    q.scoringStatus === "pending"
      ? "Pending AI score"
      : q.score !== null
        ? `${q.score}/${q.maxScore}`
        : q.correct
          ? "Correct"
          : "Incorrect";

  const options = q.payload.options as Array<{ id: string; text: string }> | undefined;
  const userOptionId = q.userAnswer?.optionId ? String(q.userAnswer.optionId) : null;
  const correctOptionId = q.answerKey?.correctOptionId ? String(q.answerKey.correctOptionId) : null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50"
      >
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-slate-400">#{q.position + 1}</span>
          <div>
            <div className="text-sm font-semibold text-slate-900">
              {TASK_TYPE_LABELS[q.taskType]}
            </div>
            <div className="text-xs text-slate-500 capitalize">
              {q.topic} · {formatDuration(q.timeUsedMs)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge}`}>
            {statusText}
          </span>
          <span className="text-xs text-slate-400">{open ? "▲" : "▼"}</span>
        </div>
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-100 bg-slate-50/60 px-5 py-4 text-sm">
          {/* Prompt */}
          {typeof q.payload.question === "string" && (
            <p className="font-medium text-slate-900">{q.payload.question}</p>
          )}
          {typeof q.payload.scenario === "string" && (
            <p className="text-slate-700">{q.payload.scenario}</p>
          )}
          {typeof q.payload.sentenceText === "string" && (
            <p className="text-slate-700">
              <strong>Target sentence:</strong> “{q.payload.sentenceText}”
            </p>
          )}
          {typeof q.payload.questionText === "string" && (
            <p className="text-slate-700">
              <strong>Interview question:</strong> {q.payload.questionText}
            </p>
          )}

          {/* Complete the Words diff */}
          {q.taskType === "reading_complete_words" && (
            <div className="grid gap-2 sm:grid-cols-2">
              {((q.answerKey.fullWords as string[]) ?? []).map((word, idx) => {
                const expected = ((q.answerKey.answers as string[]) ?? [])[idx] ?? "";
                const given = ((q.userAnswer?.blanks as string[]) ?? [])[idx] ?? "";
                const ok = expected.toLowerCase() === given.trim().toLowerCase();
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      ok
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-red-200 bg-red-50 text-red-900"
                    }`}
                  >
                    <span className="font-semibold">#{idx + 1}:</span> {word} · Your input:{" "}
                    <code className="font-mono">{given || "(blank)"}</code>
                  </div>
                );
              })}
            </div>
          )}

          {/* MCQ comparison */}
          {options && (
            <div className="space-y-1.5">
              {options.map((opt) => {
                const isCorrect = opt.id === correctOptionId;
                const isUser = opt.id === userOptionId;
                return (
                  <div
                    key={opt.id}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      isCorrect
                        ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-950"
                        : isUser
                          ? "border-red-300 bg-red-50 text-red-900"
                          : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <span className="font-bold uppercase">{opt.id}.</span> {opt.text}{" "}
                    {isCorrect && <span className="ml-2 font-bold text-emerald-700">✓ Correct</span>}
                    {isUser && !isCorrect && (
                      <span className="ml-2 font-bold text-red-700">← Your answer</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Build a Sentence */}
          {q.taskType === "writing_build_sentence" && (
            <div className="space-y-1 text-xs">
              <p>
                <strong>Your sentence:</strong>{" "}
                {((q.userAnswer?.orderedChunks as string[]) ?? []).join(" ") || "(blank)"}
              </p>
              <p className="text-emerald-800">
                <strong>Correct:</strong> {String(q.answerKey.fullSentence ?? "")}
              </p>
            </div>
          )}

          {/* Writing / Speaking response or transcript */}
          {(q.taskType === "writing_email" || q.taskType === "writing_discussion") && (
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs whitespace-pre-wrap text-slate-800">
              <div className="mb-1 font-semibold text-slate-500">Your submission:</div>
              {String(q.userAnswer?.body ?? "") || "(blank)"}
            </div>
          )}

          {q.transcript !== null && q.section === "speaking" && (
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-800">
              <div className="mb-1 font-semibold text-slate-500">Transcript:</div>
              {q.transcript || "(no speech captured)"}
            </div>
          )}

          {/* AI Rubric Feedback */}
          {q.feedback && (
            <div className="space-y-3 rounded-xl border border-blue-200 bg-white p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-blue-900">
                  Estimated Rubric Score: {q.feedback.score} / 5
                </span>
                <span className="text-slate-500">
                  Confidence: {Math.round(q.feedback.confidence * 100)}%
                </span>
              </div>
              <div>
                <div className="font-semibold text-emerald-800">Strengths</div>
                <ul className="mt-1 list-disc pl-5 text-slate-700">
                  {q.feedback.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              {q.feedback.errors.length > 0 && (
                <div>
                  <div className="font-semibold text-red-800">Specific Feedback & Corrections</div>
                  <div className="mt-1.5 space-y-1.5">
                    {q.feedback.errors.map((err, i) => (
                      <div key={i} className="rounded border border-slate-200 bg-slate-50 p-2">
                        <div>
                          <span className="text-red-700 line-through">{err.quote}</span> →{" "}
                          <span className="font-semibold text-emerald-800">{err.correction}</span>
                        </div>
                        <div className="mt-0.5 text-slate-600">{err.reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <div className="font-semibold text-slate-800">Improved Answer Example</div>
                <p className="mt-1 rounded bg-blue-50/70 p-2.5 whitespace-pre-wrap text-slate-800">
                  {q.feedback.improvedAnswer}
                </p>
              </div>
            </div>
          )}

          {/* Explanation */}
          {q.explanation && (
            <p className="text-xs text-slate-600">
              <strong className="text-slate-800">Explanation:</strong> {q.explanation}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onReport(q.questionId)}
              className="text-xs text-slate-500 hover:text-red-600 hover:underline"
            >
              Report this question
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<AttemptResultsDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"overview" | SectionId | "timing">("overview");
  const [reportQId, setReportQId] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const load = async () => {
    if (!id) return;
    try {
      const res = await api.getResults(id);
      setData(res);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load results");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Poll automatically while any section is pending scoring
  useEffect(() => {
    if (!data || data.allSectionsScored) return;
    const t = window.setInterval(() => {
      void load();
    }, 6000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.allSectionsScored, id]);

  const handleRetry = async () => {
    if (!id) return;
    setRetrying(true);
    try {
      await api.retryScoring(id);
      await load();
    } finally {
      setRetrying(false);
    }
  };

  if (error) {
    return (
      <div className="flex min-h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Results unavailable</h1>
          <p className="mt-2 text-sm text-red-600">{error}</p>
          <Link to="/" className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
            Back Home
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
        Scoring your responses…
      </div>
    );
  }

  const hasPending = data.sections.some((s) => s.status !== "scored");
  const filteredQuestions =
    tab === "overview" || tab === "timing"
      ? []
      : data.questions.filter((q) => q.section === tab);

  return (
    <div className="flex min-h-full flex-col bg-slate-50">
      <nav className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 py-4 lg:px-12">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-slate-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs text-white">
              M
            </span>
            Mock<span className="text-blue-700">Band</span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link to="/history" className="text-slate-600 hover:text-slate-900">
              History
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              Print Report
            </button>
            <Link to="/" className="rounded-lg bg-blue-700 px-3 py-1.5 text-white hover:bg-blue-800">
              New Test
            </Link>
          </div>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-10 lg:px-12">
        {/* Summary Hero */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
                {data.estimatedLabel}
              </span>
              <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
                Score Report & Feedback
              </h1>
              <p className="mt-1 text-sm text-slate-500 capitalize">
                {data.attempt.mode} mode · Completed{" "}
                {new Date(data.attempt.completedAt ?? data.attempt.createdAt).toLocaleString()}
              </p>
            </div>

            {/* Overall Band ONLY shown once all sections are scored */}
            <div className="rounded-2xl border border-slate-200 bg-slate-900 px-7 py-5 text-center text-white min-w-[200px]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                Overall Band (Estimated)
              </div>
              {data.allSectionsScored && data.overallBand !== null ? (
                <>
                  <div className="mt-1 text-4xl font-black tabular-nums">
                    {data.overallBand.toFixed(1)}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-300">
                    out of 6.0 · CEFR {data.overallCefr}
                  </div>
                </>
              ) : (
                <div className="mt-2">
                  <div className="text-lg font-bold text-amber-300">Pending</div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    Shown once all sections are scored
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section cards */}
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.sections.map((sec) => (
              <div key={sec.section} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold capitalize text-slate-900">
                    {sec.section}
                  </span>
                  {sec.status === "scored" && sec.cefr ? (
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                      {sec.cefr}
                    </span>
                  ) : (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      Pending
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    {sec.status === "scored" && sec.band !== null ? sec.band.toFixed(1) : "—"}
                  </span>
                  <span className="text-xs text-slate-500">
                    {sec.status === "scored" ? "/ 6.0 est." : "awaiting scoring"}
                  </span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${
                      sec.status === "scored" ? "bg-blue-700" : "bg-amber-400"
                    }`}
                    style={{ width: bandBarWidth(sec.band) }}
                  />
                </div>

                <div className="mt-2 text-xs text-slate-600">
                  {sec.status === "scored" && sec.rawScore !== null
                    ? `Raw score: ${sec.rawScore} / ${sec.maxRaw}`
                    : sec.errorMessage
                      ? sec.errorMessage
                      : "Queued for retry"}
                </div>
                {sec.cappedAtFour && (
                  <p className="mt-1 text-[11px] font-medium text-amber-800">
                    Lower Module 2 path: capped at Band 4.0
                  </p>
                )}
              </div>
            ))}
          </div>

          {hasPending && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <span>
                Some Writing or Speaking tasks are marked <strong>Pending</strong> because AI
                scoring is temporarily unavailable or no API key is configured. Everything is saved.
              </span>
              <button
                type="button"
                disabled={retrying}
                onClick={() => void handleRetry()}
                className="rounded-lg bg-amber-800 px-3 py-1.5 font-semibold text-white hover:bg-amber-900 disabled:opacity-50"
              >
                {retrying ? "Retrying…" : "Retry Scoring"}
              </button>
            </div>
          )}

          {/* Pronunciation disclaimer */}
          <p className="mt-4 rounded-lg bg-slate-100 px-4 py-2.5 text-xs text-slate-600">
            <strong>Note on Speaking evaluation:</strong> {data.pronunciationDisclaimer}
          </p>
        </section>

        {/* Tabs */}
        <div className="no-print mt-6 flex flex-wrap gap-2">
          {(["overview", ...data.sections.map((s) => s.section), "timing"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t as typeof tab)}
              className={`rounded-lg px-4 py-2 text-xs font-bold capitalize transition ${
                tab === t
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Overview tab: 3 weakest skills */}
        {tab === "overview" && (
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-900">Three Weakest Skills</h2>
              <p className="mt-1 text-xs text-slate-500">
                Focus your next practice session on these lowest-scoring areas.
              </p>
              <div className="mt-4 space-y-3">
                {data.weakestSkills.length === 0 ? (
                  <p className="text-xs text-slate-500">No scored skills yet.</p>
                ) : (
                  data.weakestSkills.map((sk) => (
                    <div key={sk.skill} className="rounded-xl border border-slate-200 p-3.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-900">{sk.label}</span>
                        <span className="text-red-700">{sk.accuracyPct}%</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-red-500"
                          style={{ width: `${sk.accuracyPct}%` }}
                        />
                      </div>
                      <div className="mt-1 text-[11px] capitalize text-slate-500">
                        {sk.section} · {sk.correct} / {sk.total} points
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-900">Adaptive Path Summary</h2>
              <div className="mt-4 space-y-3 text-sm text-slate-700">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5">
                  <span>Reading Module 2</span>
                  <span className="font-semibold text-slate-900">
                    {data.attempt.readingPath === "m2_upper"
                      ? "Upper Path"
                      : data.attempt.readingPath === "m2_lower"
                        ? "Lower Path (cap 4.0)"
                        : "Module 1 / Practice"}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5">
                  <span>Listening Module 2</span>
                  <span className="font-semibold text-slate-900">
                    {data.attempt.listeningPath === "m2_upper"
                      ? "Upper Path"
                      : data.attempt.listeningPath === "m2_lower"
                        ? "Lower Path (cap 4.0)"
                        : "Module 1 / Practice"}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5">
                  <span>Total Questions Reviewed</span>
                  <span className="font-semibold text-slate-900">{data.questions.length}</span>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Section Question-by-Question tabs */}
        {tab !== "overview" && tab !== "timing" && (
          <div className="mt-5 space-y-3">
            {filteredQuestions.map((q) => (
              <QuestionReviewCard
                key={q.attemptItemId}
                q={q}
                onReport={(qid) => setReportQId(qid)}
              />
            ))}
          </div>
        )}

        {/* Timing breakdown tab */}
        {tab === "timing" && (
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Task Type</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Total Time</th>
                  <th className="px-5 py-3">Avg / Item</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.timingByTask.map((t) => (
                  <tr key={t.taskType}>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {TASK_TYPE_LABELS[t.taskType]}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{t.count}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700">
                      {formatDuration(t.totalMs)}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700">
                      {formatDuration(t.avgMs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {reportQId && (
        <ReportQuestionModal
          questionId={reportQId}
          attemptId={data.attempt.id}
          onClose={() => setReportQId(null)}
        />
      )}

      <Disclaimer />
    </div>
  );
}
