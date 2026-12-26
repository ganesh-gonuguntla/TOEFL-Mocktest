import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TASK_TYPE_LABELS, TOPICS, type TaskType, type Topic } from "@mockband/shared";
import { api, type BankStatusDto } from "../api";
import Disclaimer from "../components/Disclaimer";

export default function BankPage() {
  const [status, setStatus] = useState<BankStatusDto | null>(null);
  const [taskType, setTaskType] = useState<TaskType>("reading_complete_words");
  const [topic, setTopic] = useState<Topic>("life science");
  const [difficulty, setDifficulty] = useState(3);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    api.getBankStatus().then(setStatus).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const hasLlm = status?.providers.some((p) => p.configured) ?? false;

  const generate = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.generateQuestions({ taskType, topic, difficulty, count: 1 });
      setMsg(
        `Created ${res.createdCount} item(s), rejected ${res.rejectedCount}${
          res.provider ? ` via ${res.provider}` : ""
        }.${res.reasons.length ? ` Notes: ${res.reasons.join("; ")}` : ""}`,
      );
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (id: string, action: "remove" | "dismiss") => {
    await api.resolveReport(id, action);
    load();
  };

  return (
    <div className="flex min-h-full flex-col bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 py-4 lg:px-12">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-slate-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs text-white">
              M
            </span>
            Mock<span className="text-blue-700">Band</span>
          </Link>
          <Link to="/" className="text-xs font-semibold text-blue-700 hover:underline">
            ← Back to Start
          </Link>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-8 px-6 py-10 lg:px-12">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Question Bank & Quality Gate</h1>
          <p className="mt-1 text-sm text-slate-500">
            Seed items run fully offline. When API keys are configured, generate extra items with
            automatic blind MCQ quality checks and near-duplicate filtering.
          </p>
        </div>

        {/* Status pills */}
        {status && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Active Bank Items</div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">
                {status.totalActive}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Reported / Paused</div>
              <div className="mt-1 text-2xl font-extrabold text-amber-700">
                {status.totalReported}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">LLM Generation</div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {hasLlm
                  ? status.providers
                      .filter((p) => p.configured)
                      .map((p) => p.name)
                      .join(", ")
                  : "Offline (seed bank active)"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Groq Whisper STT</div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {status.whisperConfigured ? "Configured" : "Browser fallback"}
              </div>
            </div>
          </div>
        )}

        {/* Background Generator */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Generate New Bank Items</h2>
          <p className="mt-1 text-xs text-slate-500">
            Generated items never block an active test session. Code handles letter deletion and
            option/chunk shuffling.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as TaskType)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="reading_complete_words">Complete the Words</option>
              <option value="reading_daily_life">Daily Life Text</option>
              <option value="reading_academic_passage">Academic Passage (5 Qs)</option>
              <option value="listening_choose_response">Listen & Choose a Response</option>
              <option value="writing_build_sentence">Build a Sentence</option>
            </select>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value as Topic)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm capitalize"
            >
              {TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d} value={d}>
                  Difficulty {d}/5
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy || !hasLlm}
              onClick={() => void generate()}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {busy ? "Generating…" : hasLlm ? "Generate & Gate" : "API Key Required"}
            </button>
          </div>
          {msg && <p className="mt-3 text-xs font-medium text-slate-700">{msg}</p>}
        </section>

        {/* Open Reports */}
        {status && status.openReports.length > 0 && (
          <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Reported Questions Queue</h2>
            <div className="mt-4 space-y-2.5">
              {status.openReports.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {TASK_TYPE_LABELS[r.question.taskType as TaskType] ?? r.question.taskType} ·{" "}
                      <span className="capitalize">{r.reason.replace(/_/g, " ")}</span>
                    </div>
                    {r.details && <div className="mt-0.5 text-slate-600">{r.details}</div>}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void resolve(r.id, "dismiss")}
                      className="rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => void resolve(r.id, "remove")}
                      className="rounded bg-red-600 px-3 py-1 font-semibold text-white"
                    >
                      Remove Permanently
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Bank Breakdown Table */}
        {status && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-bold text-slate-900">Question Bank Breakdown</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Task Type</th>
                    <th className="px-5 py-3">Module Path</th>
                    <th className="px-5 py-3">Source</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {status.breakdown.map((b, i) => (
                    <tr key={i}>
                      <td className="px-5 py-2.5 font-medium text-slate-900">
                        {TASK_TYPE_LABELS[b.taskType as TaskType] ?? b.taskType}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-slate-600">
                        {b.modulePath ?? "—"}
                      </td>
                      <td className="px-5 py-2.5 uppercase text-slate-600">{b.source}</td>
                      <td className="px-5 py-2.5">
                        {b.active && !b.reported ? (
                          <span className="text-emerald-700 font-semibold">Active</span>
                        ) : (
                          <span className="text-amber-700 font-semibold">Paused/Removed</span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-right font-bold text-slate-900">{b.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <Disclaimer />
    </div>
  );
}
