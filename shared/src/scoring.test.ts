import { describe, expect, it } from "vitest";
import {
  BAND_THRESHOLDS,
  applyLowerPathCap,
  cefrLevel,
  computeFluencyMetrics,
  computeWordDiff,
  mcRawScore,
  overallBand,
  pctToBand,
  rawToBand,
  roundToHalf,
  scoreCompleteWordsBlank,
} from "./scoring.js";
import { BLUEPRINT, SECTION_ORDER, ADAPTIVE_THRESHOLD } from "./blueprint.js";
import {
  buildCompleteTheWords,
  isNearDuplicate,
  shuffleChunks,
  shuffleOptions,
  textSimilarity,
} from "./transforms.js";
import { canTransitionStage } from "./stateMachine.js";

describe("band conversion", () => {
  it("hits every threshold boundary", () => {
    expect(pctToBand(100)).toBe(6);
    expect(pctToBand(93)).toBe(6);
    expect(pctToBand(92.99)).toBe(5.5);
    expect(pctToBand(85)).toBe(5.5);
    expect(pctToBand(84.99)).toBe(5);
    expect(pctToBand(77)).toBe(5);
    expect(pctToBand(76.99)).toBe(4.5);
    expect(pctToBand(68)).toBe(4.5);
    expect(pctToBand(67.99)).toBe(4);
    expect(pctToBand(58)).toBe(4);
    expect(pctToBand(57.99)).toBe(3.5);
    expect(pctToBand(48)).toBe(3.5);
    expect(pctToBand(47.99)).toBe(3);
    expect(pctToBand(38)).toBe(3);
    expect(pctToBand(37.99)).toBe(2.5);
    expect(pctToBand(28)).toBe(2.5);
    expect(pctToBand(27.99)).toBe(2);
    expect(pctToBand(18)).toBe(2);
    expect(pctToBand(17.99)).toBe(1.5);
    expect(pctToBand(9)).toBe(1.5);
    expect(pctToBand(8.99)).toBe(1);
    expect(pctToBand(0)).toBe(1);
    expect(pctToBand(-5)).toBe(1);
    expect(pctToBand(120)).toBe(6);
  });

  it("rawToBand uses raw/max*100", () => {
    expect(rawToBand(25, 30)).toBe(5);
    expect(rawToBand(28, 30)).toBe(6);
    expect(rawToBand(0, 30)).toBe(1);
    expect(rawToBand(10, 0)).toBe(1);
  });

  it("caps lower Module 2 path at band 4", () => {
    expect(applyLowerPathCap(5.5, "m2_lower")).toBe(4);
    expect(applyLowerPathCap(6, "m2_lower")).toBe(4);
    expect(applyLowerPathCap(4, "m2_lower")).toBe(4);
    expect(applyLowerPathCap(3.5, "m2_lower")).toBe(3.5);
    expect(applyLowerPathCap(5.5, "m2_upper")).toBe(5.5);
    expect(applyLowerPathCap(5.5, null)).toBe(5.5);
  });

  it("thresholds are strictly descending", () => {
    for (let i = 1; i < BAND_THRESHOLDS.length; i++) {
      expect(BAND_THRESHOLDS[i].minPct).toBeLessThan(BAND_THRESHOLDS[i - 1].minPct);
    }
  });
});

describe("overall band and raw scores", () => {
  it("rounds .25/.75 up to nearest 0.5", () => {
    expect(roundToHalf(4.25)).toBe(4.5);
    expect(roundToHalf(4.75)).toBe(5);
    expect(roundToHalf(4.24)).toBe(4);
    expect(roundToHalf(4.74)).toBe(4.5);
    expect(roundToHalf(4.2)).toBe(4);
    expect(overallBand([6, 5.5, 5, 4.5])).toBe(5.5);
    expect(overallBand([4, 4, 4, 5])).toBe(4.5); // 4.25 -> 4.5
    expect(overallBand([4.5, 4.5, 5, 5])).toBe(5); // 4.75 -> 5
    expect(overallBand([])).toBeNull();
  });

  it("computes mcRawScore accurately", () => {
    expect(mcRawScore(50, 50, 30)).toBe(30);
    expect(mcRawScore(25, 50, 30)).toBe(15);
    expect(mcRawScore(47, 47, 30)).toBe(30);
    expect(mcRawScore(0, 47, 30)).toBe(0);
    expect(mcRawScore(1, 0, 30)).toBe(0);
  });
});

describe("cefr", () => {
  it("maps bands to CEFR", () => {
    expect(cefrLevel(6)).toBe("C2");
    expect(cefrLevel(5.5)).toBe("C1");
    expect(cefrLevel(5)).toBe("C1");
    expect(cefrLevel(4.5)).toBe("B2");
    expect(cefrLevel(4)).toBe("B2");
    expect(cefrLevel(3.5)).toBe("B1");
    expect(cefrLevel(3)).toBe("B1");
    expect(cefrLevel(2.5)).toBe("A2");
    expect(cefrLevel(2)).toBe("A2");
    expect(cefrLevel(1.5)).toBe("A1");
    expect(cefrLevel(1)).toBe("A1");
  });
});

describe("complete the words scoring & transform", () => {
  it("checks exact spelling ignoring case", () => {
    expect(scoreCompleteWordsBlank("TION", "tion")).toBe(true);
    expect(scoreCompleteWordsBlank("  tion ", "tion")).toBe(true);
    expect(scoreCompleteWordsBlank("tio", "tion")).toBe(false);
    expect(scoreCompleteWordsBlank("", "tion")).toBe(false);
  });

  it("deletes second half of every second word after intact first sentence", () => {
    const paragraph =
      "Marine biologists recently mapped several deep hydrothermal vents along the ocean floor. These volcanic openings release heated minerals that support unusual communities of crabs, worms, and bacteria without sunlight. Researchers collected water samples using remote vehicles and analyzed chemical gradients near every active chimney.";
    const built = buildCompleteTheWords(paragraph, "Deep Sea Vents");
    expect(built.payload.firstSentence).toBe(
      "Marine biologists recently mapped several deep hydrothermal vents along the ocean floor.",
    );
    expect(built.payload.blankCount).toBe(10);
    expect(built.answerKey.answers).toHaveLength(10);
    expect(built.answerKey.fullWords).toHaveLength(10);
    const blanks = built.payload.segments.filter((s) => s.kind === "blank");
    expect(blanks).toHaveLength(10);
    for (const b of blanks) {
      if (b.kind === "blank") {
        expect(b.missingLength).toBe(built.answerKey.answers[b.index].length);
        expect((b.prefix + built.answerKey.answers[b.index]).toLowerCase()).toBe(
          built.answerKey.fullWords[b.index].toLowerCase(),
        );
      }
    }
  });
});

describe("speech word diff & fluency", () => {
  it("scores exact match as 5", () => {
    const res = computeWordDiff(
      "The campus library closes at ten tonight.",
      "The campus library closes at ten tonight!",
    );
    expect(res.exactMatch).toBe(true);
    expect(res.suggestedScore).toBe(5);
  });

  it("scores minor change as 4", () => {
    const res = computeWordDiff(
      "Please return all borrowed laboratory equipment before Friday afternoon.",
      "Please return all borrowed laboratory equipment before Friday morning.",
    );
    expect(res.suggestedScore).toBe(4);
    expect(res.substitutions).toBe(1);
  });

  it("scores blank response as 0", () => {
    const res = computeWordDiff("Welcome to the science museum.", "   ");
    expect(res.suggestedScore).toBe(0);
    expect(res.omissions).toBe(5);
  });

  it("computes fluency metrics with fillers and pauses", () => {
    const f = computeFluencyMetrics("Well um I think uh studying outdoors is great", 10_000, [
      { word: "Well", start: 0, end: 0.4 },
      { word: "um", start: 2.5, end: 2.9 },
      { word: "I", start: 3.1, end: 3.3 },
    ]);
    expect(f.fillerCount).toBe(2);
    expect(f.longPauseCount).toBe(1);
    expect(f.wordsPerMinute).toBeGreaterThan(0);
  });
});

describe("shuffling and near-duplicate detection", () => {
  it("shuffles chunks so order changes", () => {
    const chunks = ["She", "finished", "her", "research", "project"];
    const shuffled = shuffleChunks(chunks, "seed-1");
    expect(shuffled).toHaveLength(chunks.length);
    expect([...shuffled].sort()).toEqual([...chunks].sort());
    expect(shuffled.join(" ")).not.toBe(chunks.join(" "));
  });

  it("shuffles MCQ options deterministically", () => {
    const opts = [
      { id: "a", text: "One" },
      { id: "b", text: "Two" },
      { id: "c", text: "Three" },
      { id: "d", text: "Four" },
    ];
    expect(shuffleOptions(opts, "x")).toEqual(shuffleOptions(opts, "x"));
    expect(shuffleOptions(opts, "x").map((o) => o.id).sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("detects near-duplicate text", () => {
    const a = "The history museum opens at nine o'clock on weekdays and offers guided tours for students.";
    const b = "The history museum opens at nine o'clock on weekdays and offers guided tours to students.";
    const c = "Photosynthesis converts solar energy into chemical glucose inside plant chloroplasts.";
    expect(textSimilarity(a, b)).toBeGreaterThan(0.65);
    expect(isNearDuplicate(b, [a], 0.65)).toBe(true);
    expect(isNearDuplicate(c, [a], 0.65)).toBe(false);
  });
});

describe("blueprint and state machine sanity", () => {
  it("section order is fixed and threshold is 0.6", () => {
    expect(SECTION_ORDER).toEqual(["reading", "listening", "writing", "speaking"]);
    expect(ADAPTIVE_THRESHOLD).toBe(0.6);
  });
  it("module item counts match totals", () => {
    expect(BLUEPRINT.reading.modules[0].items).toBe(25);
    expect(BLUEPRINT.reading.totalItems).toBe(50);
    expect(BLUEPRINT.listening.modules[0].items + BLUEPRINT.listening.modules[1].items).toBe(47);
  });
  it("validates state transitions", () => {
    expect(canTransitionStage("check", "directions")).toBe(true);
    expect(canTransitionStage("check", "results")).toBe(false);
    expect(canTransitionStage("directions", "task")).toBe(true);
    expect(canTransitionStage("task", "module_routing")).toBe(true);
    expect(canTransitionStage("task", "results")).toBe(true);
    expect(canTransitionStage("results", "task")).toBe(false);
  });
});
