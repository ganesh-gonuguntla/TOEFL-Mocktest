import { describe, expect, it } from "vitest";
import { BLUEPRINT, TASK_TYPE_LABELS, overallBand } from "@mockband/shared";

describe("client shared integration", () => {
  it("loads blueprint counts and task labels", () => {
    expect(BLUEPRINT.reading.totalItems).toBe(50);
    expect(BLUEPRINT.listening.totalItems).toBe(47);
    expect(TASK_TYPE_LABELS.reading_complete_words).toBe("Complete the Words");
    expect(overallBand([5, 4.5, 4, 4.5])).toBe(4.5);
  });
});
