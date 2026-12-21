import { describe, expect, it } from "vitest";
import type { Mention } from "@multiply/shared";
import { decideAction, explainConfidence } from "./confidence";
import { resolveMention, type KnownValues } from "./resolve";

const known: KnownValues = {
  salesRep: ["John Smith", "John Doe", "Sarah Lee"],
  customerName: ["Westfield Corp", "Acme Inc"],
  region: ["West", "East", "Central", "South"],
  currency: ["USD"],
};
const resolve = (field: Mention["field"], text: string) =>
  resolveMention({ field, text }, known);

describe("decideAction", () => {
  it("runs silently on exact or unique matches", () => {
    expect(decideAction([resolve("region", "west"), resolve("salesRep", "sarah")])).toBe("run");
  });

  it("flags a phrase match", () => {
    expect(decideAction([resolve("region", "west coast")])).toBe("flag");
  });

  it("asks when two reps tie", () => {
    expect(decideAction([resolve("salesRep", "john")])).toBe("ask");
  });

  it("asks on a weak typo match", () => {
    expect(decideAction([resolve("salesRep", "jhon smith")])).toBe("ask");
  });

  it("lets the weakest filter decide", () => {
    expect(decideAction([resolve("region", "west"), resolve("salesRep", "john")])).toBe("ask");
  });

  it("runs when there are no filters", () => {
    expect(decideAction([])).toBe("run");
  });
});

describe("explainConfidence", () => {
  it("names both options when ambiguous", () => {
    expect(explainConfidence([resolve("salesRep", "john")]))
      .toBe('Reading as: "john" could be John Smith or John Doe');
  });

  it("shows the source word for non-exact matches", () => {
    expect(explainConfidence([resolve("region", "west coast")]))
      .toBe('Reading as: Region = West (from "west coast")');
  });
});
