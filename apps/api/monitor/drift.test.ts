import { describe, expect, it } from "vitest";
import { isNoteworthy, robustZScore, severityOf, summarize } from "./drift";

// 30 prior deals between $18k and $22k (cents), median $20k, MAD $1k
const prior = Array.from({ length: 30 }, (_, i) => 2_000_000 + ((i % 5) - 2) * 100_000);
const before = summarize(prior);
const afterWith = (amount: number) => summarize([amount, ...prior.slice(0, 29)]);

describe("drift rules", () => {
  it("summarizes with robust stats", () => {
    expect(before).toMatchObject({ count: 30, median: 2_000_000, mad: 100_000 });
  });

  it("alerts on a $120k deal: average +16%, z = 67", () => {
    const z = robustZScore(12_000_000, before);
    expect(isNoteworthy(before, afterWith(12_000_000), z)).toBe(true);
    expect(severityOf(0.16, z)).toBe("high");
  });

  it("ignores an outlier that barely moves the average", () => {
    const z = robustZScore(2_600_000, before);          // z = 4, still an outlier
    expect(z).toBeGreaterThan(3);
    expect(isNoteworthy(before, afterWith(2_600_000), z)).toBe(false);
  });

  it("stays quiet with too little history", () => {
    const few = summarize(prior.slice(0, 5));
    expect(isNoteworthy(few, afterWith(12_000_000), 67)).toBe(false);
  });

  it("treats zero spread safely", () => {
    expect(robustZScore(5, summarize([5, 5, 5]))).toBe(0);
    expect(robustZScore(9, summarize([5, 5, 5]))).toBe(Infinity);
  });
});
