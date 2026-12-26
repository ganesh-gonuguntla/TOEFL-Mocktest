/**
 * Raw-score -> band conversion. ETS does not publish the real mapping;
 * this is our approximation applied to raw / max * 100.
 */

export const BAND_THRESHOLDS: ReadonlyArray<{ minPct: number; band: number }> = [
  { minPct: 93, band: 6 },
  { minPct: 85, band: 5.5 },
  { minPct: 77, band: 5 },
  { minPct: 68, band: 4.5 },
  { minPct: 58, band: 4 },
  { minPct: 48, band: 3.5 },
  { minPct: 38, band: 3 },
  { minPct: 28, band: 2.5 },
  { minPct: 18, band: 2 },
  { minPct: 9, band: 1.5 },
  { minPct: 0, band: 1 },
];

export function pctToBand(pct: number): number {
  const clamped = Math.max(0, Math.min(100, pct));
  for (const t of BAND_THRESHOLDS) {
    if (clamped >= t.minPct) return t.band;
  }
  return 1;
}

export function rawToBand(raw: number, max: number): number {
  if (max <= 0) return 1;
  return pctToBand((raw / max) * 100);
}

/** Cap applied to a section taken on the lower adaptive path. */
export const LOWER_MODULE2_BAND_CAP = 4;

export function applyLowerPathCap(band: number, adaptivePath?: string | null): number {
  if (adaptivePath === "m2_lower") {
    return Math.min(band, LOWER_MODULE2_BAND_CAP);
  }
  return band;
}

export function roundToHalf(n: number): number {
  // Round to nearest 0.5; .25 and .75 round up.
  // Small epsilon guards against floating-point artifacts like 4.249999999999999.
  return Math.floor(n * 2 + 0.5 + 1e-9) / 2;
}

export function overallBand(sectionBands: number[]): number | null {
  if (sectionBands.length === 0) return null;
  return roundToHalf(sectionBands.reduce((a, b) => a + b, 0) / sectionBands.length);
}

export function cefrLevel(band: number): string {
  if (band >= 6) return "C2";
  if (band >= 5) return "C1";
  if (band >= 4) return "B2";
  if (band >= 3) return "B1";
  if (band >= 2) return "A2";
  return "A1";
}

/** Reading / Listening raw score from correct items out of total. */
export function mcRawScore(correct: number, total: number, maxRaw: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * maxRaw);
}

/** Exact case-insensitive spelling check for Complete the Words blanks. */
export function scoreCompleteWordsBlank(userInput: string, expectedSuffix: string): boolean {
  const normUser = (userInput ?? "").trim().toLowerCase().replace(/[^a-z'-]/g, "");
  const normExp = expectedSuffix.trim().toLowerCase().replace(/[^a-z'-]/g, "");
  return normExp.length > 0 && normUser === normExp;
}

/** Normalize tokens for Listen and Repeat word-diff scoring. */
export function tokenizeSpeech(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter(Boolean);
}

export interface WordDiffResult {
  targetTokens: string[];
  spokenTokens: string[];
  matched: number;
  substitutions: number;
  omissions: number;
  insertions: number;
  wordAccuracy: number; // 0..1
  wer: number; // word error rate
  suggestedScore: number; // 0..5
  exactMatch: boolean;
  label: string;
}

/**
 * Levenshtein-based word alignment for Speaking "Listen and Repeat" (0-5 rubric):
 * 5 = exact; 4 = same meaning / minor changes; 3 = full sentence most content altered meaning;
 * 2 = large parts missing; 1 = very little; 0 = nothing usable.
 */
export function computeWordDiff(targetText: string, spokenText: string): WordDiffResult {
  const t = tokenizeSpeech(targetText);
  const s = tokenizeSpeech(spokenText);

  if (t.length === 0) {
    return {
      targetTokens: [],
      spokenTokens: s,
      matched: 0,
      substitutions: 0,
      omissions: 0,
      insertions: s.length,
      wordAccuracy: 0,
      wer: 1,
      suggestedScore: 0,
      exactMatch: false,
      label: "Nothing usable",
    };
  }

  if (s.length === 0) {
    return {
      targetTokens: t,
      spokenTokens: [],
      matched: 0,
      substitutions: 0,
      omissions: t.length,
      insertions: 0,
      wordAccuracy: 0,
      wer: 1,
      suggestedScore: 0,
      exactMatch: false,
      label: "Blank or no usable speech",
    };
  }

  const m = t.length;
  const n = s.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = t[i - 1] === s[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }

  // Backtrack edit operations
  let i = m;
  let j = n;
  let matched = 0;
  let substitutions = 0;
  let omissions = 0;
  let insertions = 0;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && t[i - 1] === s[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      matched++;
      i--;
      j--;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      substitutions++;
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      omissions++;
      i--;
    } else {
      insertions++;
      j--;
    }
  }

  const edits = substitutions + omissions + insertions;
  const wer = edits / m;
  const wordAccuracy = Math.max(0, matched / m);
  const exactMatch = edits === 0;

  let suggestedScore = 0;
  let label = "Nothing usable";
  if (exactMatch) {
    suggestedScore = 5;
    label = "Exact match";
  } else if (wordAccuracy >= 0.85 && wer <= 0.2) {
    suggestedScore = 4;
    label = "Same meaning with minor changes";
  } else if (wordAccuracy >= 0.65 && wer <= 0.45) {
    suggestedScore = 3;
    label = "Most content present, some alteration";
  } else if (wordAccuracy >= 0.4) {
    suggestedScore = 2;
    label = "Large parts missing or changed";
  } else if (matched >= 1 && wordAccuracy >= 0.15) {
    suggestedScore = 1;
    label = "Very little matched";
  } else {
    suggestedScore = 0;
    label = "Nothing usable";
  }

  return {
    targetTokens: t,
    spokenTokens: s,
    matched,
    substitutions,
    omissions,
    insertions,
    wordAccuracy: Number(wordAccuracy.toFixed(3)),
    wer: Number(wer.toFixed(3)),
    suggestedScore,
    exactMatch,
    label,
  };
}

/**
 * Compute speaking fluency metrics from Whisper word timestamps.
 */
export function computeFluencyMetrics(
  transcript: string,
  durationMs: number,
  wordTimestamps?: ReadonlyArray<{ word: string; start: number; end: number }>,
): {
  wordCount: number;
  wordsPerMinute: number;
  fillerCount: number;
  fillerWords: string[];
  longPauseCount: number;
} {
  const words = tokenizeSpeech(transcript);
  const fillerSet = new Set(["um", "uh", "er", "ah", "hmm", "like"]);
  const foundFillers: string[] = [];
  for (const w of words) {
    if (fillerSet.has(w)) foundFillers.push(w);
  }
  const minutes = durationMs > 0 ? durationMs / 60_000 : 0;
  const wordsPerMinute = minutes > 0.05 ? Math.round(words.length / minutes) : 0;

  let longPauseCount = 0;
  if (wordTimestamps && wordTimestamps.length > 1) {
    for (let i = 1; i < wordTimestamps.length; i++) {
      if (wordTimestamps[i].start - wordTimestamps[i - 1].end >= 1.5) {
        longPauseCount++;
      }
    }
  }

  return {
    wordCount: words.length,
    wordsPerMinute,
    fillerCount: foundFillers.length,
    fillerWords: foundFillers,
    longPauseCount,
  };
}
