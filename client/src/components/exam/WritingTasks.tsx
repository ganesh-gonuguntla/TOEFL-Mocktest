import { useState } from "react";
import type {
  AnswerPayload,
  WritingBuildSentencePayload,
  WritingDiscussionPayload,
  WritingEmailPayload,
} from "@mockband/shared";

/* ==================== 1. BUILD A SENTENCE (Drag + Tap) ==================== */

export function BuildSentenceTask({
  payload,
  answer,
  onChange,
}: {
  payload: WritingBuildSentencePayload;
  answer: AnswerPayload | null;
  onChange: (next: AnswerPayload) => void;
}) {
  const ordered =
    answer?.kind === "build_sentence" ? answer.orderedChunks : [];
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  // Track used chunk indices carefully so duplicate strings still work
  const remaining = [...payload.chunks];
  for (const used of ordered) {
    const pos = remaining.indexOf(used);
    if (pos !== -1) remaining.splice(pos, 1);
  }

  const addChunk = (chunk: string) => {
    const next = [...ordered, chunk];
    onChange({ kind: "build_sentence", orderedChunks: next });
  };

  const removeAt = (idx: number) => {
    const next = ordered.filter((_, i) => i !== idx);
    onChange({ kind: "build_sentence", orderedChunks: next });
  };

  const moveSlot = (from: number, to: number) => {
    if (from === to || to < 0 || to >= ordered.length) return;
    const next = [...ordered];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange({ kind: "build_sentence", orderedChunks: next });
  };

  return (
    <div className="mx-auto w-full max-w-6xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-12">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Build a Sentence
          </span>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            Arrange the word chunks into a correct sentence
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onChange({ kind: "build_sentence", orderedChunks: [] })}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Reset
        </button>
      </div>

      {/* Context prompt */}
      <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/60 px-5 py-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Context</div>
        <p className="mt-1 text-sm font-medium text-slate-800">{payload.context}</p>
      </div>

      {/* Target slots */}
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">
          <span>Your Sentence ({ordered.length} / {payload.slotCount} placed)</span>
          <span className="font-normal">Click a placed chunk to remove, or drag to reorder</span>
        </div>
        <div
          className="flex min-h-[84px] flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const chunk = e.dataTransfer.getData("text/chunk");
            if (chunk && dragIdx === null) addChunk(chunk);
            setDragIdx(null);
          }}
        >
          {payload.promptLead && (
            <span className="text-sm font-medium text-slate-700">{payload.promptLead}</span>
          )}
          {ordered.length === 0 && (
            <span className="text-sm text-slate-400">
              Tap or drag word chunks below into this area…
            </span>
          )}
          {ordered.map((chunk, idx) => (
            <button
              key={`${chunk}-${idx}`}
              type="button"
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (dragIdx !== null) moveSlot(dragIdx, idx);
                setDragIdx(null);
              }}
              onClick={() => removeAt(idx)}
              className="rounded-lg border-2 border-blue-700 bg-blue-700 px-3.5 py-2 text-sm font-medium text-white shadow-2xs transition hover:bg-blue-800"
              title="Click to remove or drag to reorder"
            >
              {chunk}
            </button>
          ))}
          {payload.promptTrail && ordered.length > 0 && (
            <span className="text-lg font-bold text-slate-700">{payload.promptTrail}</span>
          )}
        </div>
      </div>

      {/* Shuffled Word Bank */}
      <div className="mt-6">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Available Chunks
        </div>
        <div className="flex flex-wrap gap-2.5">
          {remaining.map((chunk, idx) => (
            <button
              key={`${chunk}-rem-${idx}`}
              type="button"
              draggable
              onDragStart={(e) => {
                setDragIdx(null);
                e.dataTransfer.setData("text/chunk", chunk);
              }}
              onClick={() => addChunk(chunk)}
              className="cursor-grab rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-2xs transition hover:border-blue-600 hover:bg-blue-50 active:cursor-grabbing"
            >
              {chunk}
            </button>
          ))}
          {remaining.length === 0 && (
            <span className="text-xs font-medium text-emerald-700">
              ✓ All chunks placed! Review your sentence and press Next.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 2. WRITE AN EMAIL ==================== */

export function WriteEmailTask({
  payload,
  answer,
  onChange,
}: {
  payload: WritingEmailPayload;
  answer: AnswerPayload | null;
  onChange: (next: AnswerPayload) => void;
}) {
  const email =
    answer?.kind === "email"
      ? answer
      : { kind: "email" as const, to: payload.suggestedTo, subject: "", body: "" };

  const wordCount = email.body.trim() ? email.body.trim().split(/\s+/).length : 0;

  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-8 lg:grid-cols-12 xl:gap-10">
      {/* Scenario & Requirements */}
      <div className="lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs lg:p-9">
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Write an Email · 7 minutes
          </span>
          <h2 className="mt-2 text-lg font-bold text-slate-900">Scenario</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{payload.scenario}</p>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Include all three points
            </div>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-800">
              {payload.requirements.map((req, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-800">
                    {i + 1}
                  </span>
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Recipient: <strong className="text-slate-700">{payload.recipientName}</strong> (
            {payload.recipientRole})
          </p>
        </div>
      </div>

      {/* Email editor */}
      <div className="lg:col-span-7">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="space-y-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
            <label className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0 font-semibold text-slate-500">To:</span>
              <input
                type="text"
                value={email.to}
                onChange={(e) => onChange({ ...email, to: e.target.value })}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
              />
            </label>
            <label className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0 font-semibold text-slate-500">Subject:</span>
              <input
                type="text"
                placeholder="Write a clear, concise subject line"
                value={email.subject}
                onChange={(e) => onChange({ ...email, subject: e.target.value })}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
              />
            </label>
          </div>
          <div className="p-5">
            <textarea
              rows={13}
              aria-label="Email body"
              placeholder="Write your email here..."
              value={email.body}
              onChange={(e) => onChange({ ...email, body: e.target.value })}
              className="w-full resize-y rounded-xl border border-slate-200 p-4 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>Autosaved automatically on every change</span>
              <span className="font-semibold text-slate-700">{wordCount} words</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. ACADEMIC DISCUSSION ==================== */

export function AcademicDiscussionTask({
  payload,
  answer,
  onChange,
}: {
  payload: WritingDiscussionPayload;
  answer: AnswerPayload | null;
  onChange: (next: AnswerPayload) => void;
}) {
  const body = answer?.kind === "discussion" ? answer.body : "";
  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;
  const meetsMin = wordCount >= payload.minWords;

  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-8 lg:grid-cols-12 xl:gap-10">
      {/* Professor & Student posts */}
      <div className="space-y-5 lg:col-span-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs lg:p-8">
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            {payload.course} · Academic Discussion
          </span>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
              PR
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{payload.professorName}</div>
              <div className="text-xs text-slate-500">Professor</div>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-800">{payload.professorPost}</p>
        </div>

        <div className="grid gap-3">
          {payload.studentPosts.map((sp, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-800">
                  {sp.name.slice(0, 2).toUpperCase()}
                </div>
                <span className="text-sm font-semibold text-slate-900">{sp.name}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{sp.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Response editor */}
      <div className="lg:col-span-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Your Response</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                meetsMin
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {wordCount} words {meetsMin ? "✓" : `· aim for at least ${payload.minWords}`}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            State a clear position, add your own idea, and support it with reasons or examples.
          </p>
          <textarea
            rows={15}
            aria-label="Academic discussion response"
            placeholder="Write your contribution to the class discussion..."
            value={body}
            onChange={(e) => onChange({ kind: "discussion", body: e.target.value })}
            className="mt-4 w-full resize-y rounded-xl border border-slate-200 p-4 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:outline-none"
          />
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>Guidance: at least {payload.minWords} words</span>
            <span>Autosaved</span>
          </div>
        </div>
      </div>
    </div>
  );
}
