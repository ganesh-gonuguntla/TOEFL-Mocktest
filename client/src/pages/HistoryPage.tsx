import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AttemptDto, HistoryPointDto } from "@mockband/shared";
import { api } from "../api";
import Disclaimer from "../components/Disclaimer";

function ProgressChart({ points }: { points: HistoryPointDto[] }) {
  const scored = points.filter((p) => p.overallBand !== null);
  if (scored.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-sm text-slate-500">
        Complete a full exam to see your estimated band progress chart.
      </div>
    );
  }

  const w = 640;
  const h = 210;
  const padX = 42;
  const padY = 24;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const xFor = (i: number) =>
    scored.length === 1 ? padX + plotW / 2 : padX + (i / (scored.length - 1)) * plotW;
  const yFor = (band: number) => padY + plotH - ((band - 1) / 5) * plotH;

  const linePath = scored
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(p.overallBand!).toFixed(1)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="Estimated band progress over time">
      {[1, 2, 3, 4, 5, 6].map((b) => (
        <g key={b}>
          <line
            x1={padX}
            y1={yFor(b)}
            x2={w - padX}
            y2={yFor(b)}
            stroke="#e2e8f0"
            strokeDasharray="4 4"
          />
          <text x={padX - 10} y={yFor(b) + 4} textAnchor="end" fontSize="11" fill="#64748b">
            {b}
          </text>
        </g>
      ))}
      <path d={linePath} fill="none" stroke="#1d4ed8" strokeWidth="3" strokeLinecap="round" />
      {scored.map((p, i) => (
        <g key={p.attemptId}>
          <circle cx={xFor(i)} cy={yFor(p.overallBand!)} r="5" fill="#1d4ed8" stroke="#fff" strokeWidth="2" />
          <text
            x={xFor(i)}
            y={yFor(p.overallBand!) - 10}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#0f172a"
          >
            {p.overallBand!.toFixed(1)}
          </text>
          <text x={xFor(i)} y={h - 6} textAnchor="middle" fontSize="10" fill="#64748b">
            {new Date(p.date).toLocaleDateString()}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function HistoryPage() {
  const [attempts, setAttempts] = useState<AttemptDto[]>([]);
  const [history, setHistory] = useState<HistoryPointDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listAttempts()
      .then((res) => {
        setAttempts(res.attempts);
        setHistory(res.history);
      })
      .finally(() => setLoading(false));
  }, []);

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
          <h1 className="text-3xl font-extrabold text-slate-900">Attempt History & Progress</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your estimated TOEFL iBT bands across completed exams and practice runs.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-3 text-base font-bold text-slate-900">Estimated Overall Band Trend</h2>
          <ProgressChart points={history} />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">All Attempts</h2>
          </div>
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading history…</p>
          ) : attempts.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No attempts yet. Start your first test from the home screen!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Mode</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Est. Band</th>
                    <th className="px-6 py-3">CEFR</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attempts.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 text-slate-700">
                        {new Date(a.createdAt).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 capitalize font-medium text-slate-900">
                        {a.mode}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                          {a.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-900">
                        {a.overallBand !== null ? a.overallBand.toFixed(1) : "—"}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">{a.cefr ?? "—"}</td>
                      <td className="px-6 py-3.5 text-right">
                        {a.status === "in_progress" ? (
                          <Link
                            to={`/attempt/${a.id}`}
                            className="text-xs font-bold text-blue-700 hover:underline"
                          >
                            Resume →
                          </Link>
                        ) : (
                          <Link
                            to={`/results/${a.id}`}
                            className="text-xs font-bold text-blue-700 hover:underline"
                          >
                            View Results →
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
      <Disclaimer />
    </div>
  );
}
