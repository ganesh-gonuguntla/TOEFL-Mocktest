/**
 * Deterministic code-based transforms for TOEFL tasks.
 * The LLM never deletes letters or shuffles chunks/options — code does it.
 */
import type {
  McqOption,
  ReadingCompleteWordsKey,
  ReadingCompleteWordsPayload,
} from "./schemas.js";

/** Simple deterministic PRNG (Mulberry32) from a string seed. */
export function seededRandom(seedStr: string): () => number {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle returning a new array. */
export function shuffleArray<T>(items: readonly T[], seed?: string): T[] {
  const rng = seed ? seededRandom(seed) : Math.random;
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shuffle MCQ options deterministically while preserving option IDs. */
export function shuffleOptions(options: McqOption[], seed: string): McqOption[] {
  return shuffleArray(options, seed);
}

/** Shuffle Build a Sentence chunks so they don't accidentally remain in exact solved order. */
export function shuffleChunks(chunks: string[], seed: string): string[] {
  if (chunks.length <= 1) return [...chunks];
  const shuffled = shuffleArray(chunks, seed);
  const same = shuffled.every((c, idx) => c === chunks[idx]);
  if (same) {
    // Rotate by 1 to guarantee visible shuffling
    return [...shuffled.slice(1), shuffled[0]];
  }
  return shuffled;
}

/**
 * Build a Complete the Words item from a plain 70-100 word paragraph:
 * - First sentence stays intact.
 * - After it, the second half of every second eligible word (length >= 2)
 *   is deleted, producing exactly 10 blanks.
 */
export function buildCompleteTheWords(
  paragraph: string,
  title?: string,
  explanation?: string,
): { payload: ReadingCompleteWordsPayload; answerKey: ReadingCompleteWordsKey } {
  const cleaned = paragraph.trim().replace(/\s+/g, " ");
  const sentenceMatch = cleaned.match(/^(.+?[.!?])(\s+)(.+)$/);
  if (!sentenceMatch) {
    throw new Error("Complete the Words paragraph must contain at least two sentences.");
  }

  const firstSentence = sentenceMatch[1];
  const remainder = sentenceMatch[3];

  // Tokenize remainder preserving whitespace and punctuation around words.
  const tokenRegex = /([A-Za-z]+)|([^A-Za-z]+)/g;
  const rawTokens: Array<{ isWord: boolean; value: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(remainder)) !== null) {
    if (m[1]) rawTokens.push({ isWord: true, value: m[1] });
    else if (m[2]) rawTokens.push({ isWord: false, value: m[2] });
  }

  const segments: ReadingCompleteWordsPayload["segments"] = [];
  const answers: string[] = [];
  const fullWords: string[] = [];

  let eligibleWordCounter = 0;
  for (const tok of rawTokens) {
    if (!tok.isWord) {
      segments.push({ kind: "text", value: tok.value });
      continue;
    }

    const w = tok.value;
    // Skip very short 1-letter words ("a", "I") so every blank has >= 1 missing char.
    if (w.length < 2 || answers.length >= 10) {
      segments.push({ kind: "text", value: w });
      continue;
    }

    eligibleWordCounter++;
    // Delete the second half of every second word (starting on the 2nd eligible word)
    if (eligibleWordCounter % 2 === 0) {
      const keepLen = Math.floor(w.length / 2);
      const prefix = w.slice(0, keepLen);
      const suffix = w.slice(keepLen);
      const idx = answers.length;
      answers.push(suffix.toLowerCase());
      fullWords.push(w);
      segments.push({
        kind: "blank",
        index: idx,
        prefix,
        missingLength: suffix.length,
      });
    } else {
      segments.push({ kind: "text", value: w });
    }
  }

  if (answers.length !== 10) {
    throw new Error(
      `Complete the Words paragraph yielded ${answers.length} blanks; expected 10 (need >= 20 multi-letter words after first sentence).`,
    );
  }

  return {
    payload: {
      ...(title ? { title } : {}),
      firstSentence,
      segments,
      blankCount: 10,
    },
    answerKey: {
      answers,
      fullWords,
      explanation: explanation ?? "Fill in the missing second half of each incomplete word using context and grammar.",
    },
  };
}

/**
 * Compute Jaccard similarity over word 3-shingles / tokens to reject near-duplicates.
 */
export function textSimilarity(a: string, b: string): number {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2);

  const tokensA = norm(a);
  const tokensB = norm(b);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const makeShingles = (toks: string[]) => {
    const set = new Set<string>();
    if (toks.length < 3) {
      for (const t of toks) set.add(t);
    } else {
      for (let i = 0; i <= toks.length - 3; i++) {
        set.add(`${toks[i]} ${toks[i + 1]} ${toks[i + 2]}`);
      }
      for (const t of toks) set.add(t);
    }
    return set;
  };

  const setA = makeShingles(tokensA);
  const setB = makeShingles(tokensB);
  let intersection = 0;
  for (const x of setA) {
    if (setB.has(x)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function isNearDuplicate(
  candidateText: string,
  existingTexts: readonly string[],
  threshold = 0.65,
): boolean {
  for (const existing of existingTexts) {
    if (textSimilarity(candidateText, existing) >= threshold) {
      return true;
    }
  }
  return false;
}
