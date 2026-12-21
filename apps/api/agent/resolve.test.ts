import type { Mention } from "@multiply/shared";
import { describe, expect, it } from "vitest";
import { type KnownValues, resolveMention } from "./resolve";

const known: KnownValues = {
	salesRep: ["John Smith", "John Doe", "Sarah Lee"],
	customerName: ["Westfield Corp", "Acme Inc", "Golden Gate Logistics"],
	region: ["West", "East", "Central", "South"],
	currency: ["USD"],
};
const resolve = (field: Mention["field"], text: string) => resolveMention({ field, text }, known);

describe("resolveMention", () => {
	it("matches an exact name", () => {
		expect(resolve("salesRep", "john smith")).toMatchObject({
			value: "John Smith",
			matchType: "exact",
		});
	});

	it("keeps both Johns as equal candidates", () => {
		const result = resolve("salesRep", "john");
		expect(result.candidates.map((c) => c.value)).toEqual(["John Smith", "John Doe"]);
		expect(result.candidates[0]!.score).toBe(result.candidates[1]!.score);
	});

	it("handles possessives", () => {
		expect(resolve("salesRep", "sarah's").value).toBe("Sarah Lee");
	});

	it("does not confuse West with Westfield", () => {
		expect(resolve("region", "west")).toMatchObject({
			field: "region",
			value: "West",
		});
		expect(resolve("region", "westfield")).toMatchObject({
			field: "customerName",
			value: "Westfield Corp",
		});
	});

	it("reads a phrase containing the value", () => {
		expect(resolve("region", "west coast")).toMatchObject({
			value: "West",
			score: 0.85,
		});
	});

	it("tolerates typos with lower confidence", () => {
		const result = resolve("salesRep", "jhon smith");
		expect(result.value).toBe("John Smith");
		expect(result.score).toBeLessThan(0.7);
	});

	it("returns none for unknown text", () => {
		expect(resolve("salesRep", "zzz")).toMatchObject({
			value: null,
			matchType: "none",
		});
	});

	it("ignores filler words like region", () => {
		expect(resolve("region", "west region")).toMatchObject({
			value: "West",
			matchType: "exact",
		});
	});
	it("matches a partial multi-word name", () => {
		expect(resolve("customerName", "golden gate")).toMatchObject({
			value: "Golden Gate Logistics",
		});
	});
});
