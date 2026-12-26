import { useRef } from "react";
import type {
  AnswerPayload,
  ReadingAcademicPassagePayload,
  ReadingCompleteWordsPayload,
  ReadingDailyLifePayload,
} from "@mockband/shared";

/* ==================== 1. COMPLETE THE WORDS ==================== */

export function CompleteWordsTask({
  payload,
  answer,
  onChange,
}: {
  payload: ReadingCompleteWordsPayload;
  answer: AnswerPayload | null;
  onChange: (next: AnswerPayload) => void;
}) {
  const blanks =
    answer?.kind === "complete_words" ? answer.blanks : Array<string>(10).fill("");

  // Flat map of input refs keyed by `${blankIndex}-${charIndex}`
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const setChar = (blankIdx: number, charIdx: number, totalLen: number, raw: string) => {
    const clean = raw.replace(/[^a-zA-Z'-]/g, "").slice(-1);
    const currentWord = blanks[blankIdx] ?? "";
    const chars = Array.from({ length: totalLen }, (_, i) => currentWord[i] ?? "");
    chars[charIdx] = clean;
    const nextBlanks = [...blanks];
    nextBlanks[blankIdx] = chars.join("").trimEnd();
    onChange({ kind: "complete_words", blanks: nextBlanks });

    if (clean) {
      if (charIdx + 1 < totalLen) {
        inputRefs.current[`${blankIdx}-${charIdx + 1}`]?.focus();
      } else if (blankIdx + 1 < 10) {
        inputRefs.current[`${blankIdx + 1}-0`]?.focus();
      }
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    blankIdx: number,
    charIdx: number,
    totalLen: number,
    prevLen: number,
  ) => {
    if (e.key === "Backspace" && !(blanks[blankIdx]?.[charIdx])) {
      e.preventDefault();
      if (charIdx > 0) {
        inputRefs.current[`${blankIdx}-${charIdx - 1}`]?.focus();
      } else if (blankIdx > 0) {
        inputRefs.current[`${blankIdx - 1}-${Math.max(0, prevLen - 1)}`]?.focus();
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (charIdx > 0) inputRefs.current[`${blankIdx}-${charIdx - 1}`]?.focus();
      else if (blankIdx > 0) inputRefs.current[`${blankIdx - 1}-${Math.max(0, prevLen - 1)}`]?.focus();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (charIdx + 1 < totalLen) inputRefs.current[`${blankIdx}-${charIdx + 1}`]?.focus();
      else if (blankIdx + 1 < 10) inputRefs.current[`${blankIdx + 1}-0`]?.focus();
    }
  };

  const handlePaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    blankIdx: number,
    charIdx: number,
    totalLen: number,
  ) => {
    const pasted = e.clipboardData.getData("text").replace(/[^a-zA-Z'-]/g, "");
    if (!pasted) return;
    e.preventDefault();
    const currentWord = blanks[blankIdx] ?? "";
    const chars = Array.from({ length: totalLen }, (_, i) => currentWord[i] ?? "");
    for (let i = 0; i < pasted.length && charIdx + i < totalLen; i++) {
      chars[charIdx + i] = pasted[i];
    }
    const nextBlanks = [...blanks];
    nextBlanks[blankIdx] = chars.join("").trimEnd();
    onChange({ kind: "complete_words", blanks: nextBlanks });
  };

  const blankLengths: number[] = Array(10).fill(1);
  for (const s of payload.segments) {
    if (s.kind === "blank") blankLengths[s.index] = s.missingLength;
  }

  const filledCount = blanks.filter((b, i) => (b ?? "").replace(/\s/g, "").length === blankLengths[i]).length;

  return (
    <div className="mx-auto w-full max-w-6xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-12">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Complete the Words
          </span>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            {payload.title ?? "Fill in the missing letters"}
          </h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {filledCount} / 10 completed
        </span>
      </div>

      <p className="mt-4 text-sm text-slate-500">
        Type one missing letter per box to complete the second half of each unfinished word.
        Spelling must be exact (capitalization is ignored).
      </p>

      <div className="font-serif-passage mt-6 rounded-xl bg-slate-50/70 p-6 text-lg leading-[2.4] text-slate-900 sm:p-8 sm:text-xl">
        <span>{payload.firstSentence} </span>
        {payload.segments.map((seg, si) => {
          if (seg.kind === "text") {
            return <span key={si}>{seg.value}</span>;
          }
          const val = blanks[seg.index] ?? "";
          const prevLen = seg.index > 0 ? blankLengths[seg.index - 1] : 1;
          return (
            <span
              key={si}
              className="mx-0.5 inline-flex items-baseline whitespace-nowrap align-baseline"
            >
              <span className="font-medium text-slate-900">{seg.prefix}</span>
              <span className="ml-0.5 inline-flex items-center gap-[2px]">
                {Array.from({ length: seg.missingLength }).map((_, ci) => {
                  const ch = val[ci] ?? "";
                  return (
                    <input
                      key={ci}
                      ref={(el) => {
                        inputRefs.current[`${seg.index}-${ci}`] = el;
                      }}
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={2}
                      aria-label={`Blank ${seg.index + 1}, letter ${ci + 1} of ${seg.missingLength}`}
                      value={ch}
                      onChange={(e) => setChar(seg.index, ci, seg.missingLength, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, seg.index, ci, seg.missingLength, prevLen)}
                      onPaste={(e) => handlePaste(e, seg.index, ci, seg.missingLength)}
                      className="h-8 w-6 rounded-[4px] border border-slate-400 bg-white text-center font-mono text-base font-semibold text-blue-800 shadow-2xs transition focus:border-blue-700 focus:bg-blue-50 focus:outline-none sm:w-7"
                    />
                  );
                })}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== SHARED MCQ OPTIONS ==================== */

export function McqQuestionPanel({
  question,
  options,
  selectedOptionId,
  onSelect,
  eyebrow,
  questionMeta,
}: {
  question: string;
  options: Array<{ id: string; text: string }>;
  selectedOptionId: string | null;
  onSelect: (optionId: string) => void;
  eyebrow?: string;
  questionMeta?: string;
}) {
  return (
    <div className="flex flex-col">
      {(eyebrow || questionMeta) && (
        <div className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <span className="text-blue-700">{eyebrow}</span>
          <span>{questionMeta}</span>
        </div>
      )}
      <h2 className="text-lg font-semibold leading-snug text-slate-900">{question}</h2>
      <div className="mt-5 space-y-3" role="radiogroup" aria-label={question}>
        {options.map((opt, idx) => {
          const selected = selectedOptionId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(opt.id)}
              className={`group flex w-full items-start gap-3.5 rounded-xl border-2 px-4 py-3.5 text-left text-sm transition ${
                selected
                  ? "border-blue-700 bg-blue-50/80 text-slate-950 shadow-xs"
                  : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                  selected
                    ? "border-blue-700 bg-blue-700 text-white"
                    : "border-slate-300 bg-slate-50 text-slate-600 group-hover:border-slate-400"
                }`}
              >
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="leading-relaxed">{opt.text}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-slate-400">Tip: Press keys 1–4 to choose an answer.</p>
    </div>
  );
}

/* ==================== 2. READ IN DAILY LIFE ==================== */

function DailyLifeDocument({ payload }: { payload: ReadingDailyLifePayload }) {
  if (payload.format === "email") {
    return (
      <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Email</div>
          <h3 className="mt-1 text-base font-bold text-slate-900">{payload.title}</h3>
          {payload.meta && (
            <dl className="mt-2 space-y-1 text-xs text-slate-600">
              {Object.entries(payload.meta).map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-16 shrink-0 font-semibold text-slate-500">{k}:</dt>
                  <dd className="text-slate-800">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="p-5 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
          {payload.body}
        </div>
      </article>
    );
  }

  if (payload.format === "text_chain" && payload.messages) {
    return (
      <article className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-xs">
        <div className="border-b border-slate-200 bg-white px-5 py-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Message Thread
          </div>
          <h3 className="mt-0.5 text-base font-bold text-slate-900">{payload.title}</h3>
        </div>
        <div className="space-y-3 p-5">
          {payload.messages.map((m, i) => {
            const alt = i % 2 === 1;
            return (
              <div key={i} className={`flex flex-col ${alt ? "items-end" : "items-start"}`}>
                <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{m.sender}</span>
                  {m.time && <span>{m.time}</span>}
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-2xs ${
                    alt
                      ? "rounded-tr-sm bg-blue-700 text-white"
                      : "rounded-tl-sm border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })}
        </div>
      </article>
    );
  }

  if (payload.rows && payload.rows.length > 0) {
    const [header, ...bodyRows] = payload.rows;
    return (
      <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            {payload.format.replace("_", " ")}
          </div>
          <h3 className="mt-0.5 text-base font-bold text-slate-900">{payload.title}</h3>
        </div>
        <div className="p-5">
          <p className="mb-4 text-sm text-slate-600">{payload.body}</p>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  {header.map((cell, ci) => (
                    <th key={ci} className="px-3 py-2.5">
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bodyRows.map((row, ri) => (
                  <tr key={ri} className="hover:bg-slate-50/70">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2.5 text-slate-800">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="overflow-hidden rounded-xl border-2 border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
          {payload.format.replace("_", " ")}
        </div>
        <h3 className="mt-0.5 text-base font-bold">{payload.title}</h3>
      </div>
      {payload.meta && Object.keys(payload.meta).length > 0 && (
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-600">
          {Object.entries(payload.meta).map(([k, v]) => (
            <span key={k}>
              <strong className="text-slate-800">{k}:</strong> {v}
            </span>
          ))}
        </div>
      )}
      <div className="p-6 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
        {payload.body}
      </div>
    </article>
  );
}

export function DailyLifeTask({
  payload,
  answer,
  onChange,
}: {
  payload: ReadingDailyLifePayload;
  answer: AnswerPayload | null;
  onChange: (next: AnswerPayload) => void;
}) {
  const selected = answer?.kind === "mcq" ? answer.optionId : null;
  return (
    <div className="mx-auto grid w-full max-w-[1480px] gap-8 lg:h-[calc(100vh-165px)] lg:grid-cols-2 xl:gap-10">
      <div className="overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-7 lg:p-9">
        <DailyLifeDocument payload={payload} />
      </div>
      <div className="overflow-y-auto rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-9 lg:p-10">
        <McqQuestionPanel
          eyebrow="Read in Daily Life"
          questionMeta={`Question ${payload.groupIndex + 1} of ${payload.groupSize}`}
          question={payload.question}
          options={payload.options}
          selectedOptionId={selected}
          onSelect={(optionId) => onChange({ kind: "mcq", optionId })}
        />
      </div>
    </div>
  );
}

/* ==================== 3. ACADEMIC PASSAGE ==================== */

export function AcademicPassageTask({
  payload,
  answer,
  onChange,
}: {
  payload: ReadingAcademicPassagePayload;
  answer: AnswerPayload | null;
  onChange: (next: AnswerPayload) => void;
}) {
  const selected = answer?.kind === "mcq" ? answer.optionId : null;
  return (
    <div className="mx-auto grid w-full max-w-[1480px] gap-8 lg:h-[calc(100vh-165px)] lg:grid-cols-2 xl:gap-10">
      <article className="overflow-y-auto rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-9 lg:p-10">
        <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">
          Academic Passage
        </div>
        <h2 className="font-serif-passage mt-1 text-2xl font-bold leading-tight text-slate-900">
          {payload.title}
        </h2>
        <div className="font-serif-passage mt-5 space-y-4 text-[17px] leading-[1.85] text-slate-800">
          {payload.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </article>
      <div className="overflow-y-auto rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-9 lg:p-10">
        <McqQuestionPanel
          eyebrow="Academic Reading"
          questionMeta={`Question ${payload.groupIndex + 1} of ${payload.groupSize}`}
          question={payload.question}
          options={payload.options}
          selectedOptionId={selected}
          onSelect={(optionId) => onChange({ kind: "mcq", optionId })}
        />
      </div>
    </div>
  );
}
