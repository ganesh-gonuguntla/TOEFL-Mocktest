import { useState } from "react";
import { TASK_TYPE_LABELS, type TaskType } from "@mockband/shared";
import { api } from "../../api";

export function ReviewModal({
  items,
  currentIndex,
  onJump,
  onSubmitModule,
  onClose,
}: {
  items: Array<{
    attemptItemId: string;
    position: number;
    taskType: TaskType;
    answered: boolean;
    flagged: boolean;
  }>;
  currentIndex: number;
  onJump: (idx: number) => void;
  onSubmitModule: () => void;
  onClose: () => void;
}) {
  const answeredCount = items.filter((i) => i.answered).length;
  const flaggedCount = items.filter((i) => i.flagged).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Review Reading module questions"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Review Questions</h2>
            <p className="text-xs text-slate-500">
              {answeredCount} of {items.length} answered · {flaggedCount} flagged
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto px-6 py-4">
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Task Type</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Go</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <tr
                    key={item.attemptItemId}
                    className={idx === currentIndex ? "bg-blue-50/70" : "hover:bg-slate-50"}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{idx + 1}</td>
                    <td className="px-4 py-2.5 text-slate-800">
                      {TASK_TYPE_LABELS[item.taskType]}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5">
                        {item.answered ? (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            Answered
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                            Not answered
                          </span>
                        )}
                        {item.flagged && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                            Flagged
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onJump(idx);
                          onClose();
                        }}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Jump →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Return to Question
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSubmitModule();
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Finish Reading Module →
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReportQuestionModal({
  questionId,
  attemptId,
  onClose,
}: {
  questionId: string;
  attemptId?: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<
    "wrong_answer_key" | "ambiguous" | "typo_grammar" | "audio_issue" | "inappropriate" | "other"
  >("ambiguous");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.reportQuestion({
        questionId,
        attemptId,
        reason,
        details: details.trim() || undefined,
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit report");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report question issue"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 className="text-lg font-bold text-slate-900">Report this question</h2>
        {done ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              Thank you. This item has been flagged for review and paused from rotation.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              Reason
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as typeof reason)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="wrong_answer_key">Wrong answer key</option>
                <option value="ambiguous">Ambiguous / multiple valid answers</option>
                <option value="typo_grammar">Typo or grammar error</option>
                <option value="audio_issue">Audio playback issue</option>
                <option value="inappropriate">Inappropriate content</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Details <span className="text-slate-400">(optional)</span>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Briefly describe what looks wrong..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void submit()}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? "Sending…" : "Submit Report"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
