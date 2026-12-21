import type { AgentAction, FilterField } from "@multiply/shared";

export type EvalCase = {
	text: string;
	action: AgentAction;
	filters: Partial<Record<FilterField, string>>; // expected resolved values
};

export const EVAL_CASES: EvalCase[] = [
	{
		text: "show me deals by maria",
		action: "run",
		filters: { salesRep: "Maria Lopez" },
	},
	{ text: "show me john's deals", action: "ask", filters: {} },
	{
		text: "john smith deals",
		action: "run",
		filters: { salesRep: "John Smith" },
	},
	{ text: "doe's deals", action: "run", filters: { salesRep: "John Doe" } },
	{
		text: "deals by kowalski",
		action: "run",
		filters: { salesRep: "Brian Kowalski" },
	},
	{
		text: "deals from sam",
		action: "flag",
		filters: { salesRep: "Samantha Reed" },
	},
	{ text: "jhon smith", action: "ask", filters: {} },
	{ text: "deals by sarah", action: "ask", filters: {} },
	{ text: "west region", action: "run", filters: { region: "West" } },
	{ text: "west coast deals", action: "flag", filters: { region: "West" } },
	{
		text: "westfield deals",
		action: "run",
		filters: { customerName: "Westfield Corp" },
	},
	{
		text: "golden gate deals",
		action: "run",
		filters: { customerName: "Golden Gate Logistics" },
	},
	{
		text: "deals for sunridge",
		action: "run",
		filters: { customerName: "Sunridge Software" },
	},
	{
		text: "priya in the east",
		action: "run",
		filters: { salesRep: "Priya Patel", region: "East" },
	},
	{
		text: "central deals by samantha reed",
		action: "run",
		filters: { region: "Central", salesRep: "Samantha Reed" },
	},
	{
		text: "carlos deals over 50k",
		action: "run",
		filters: { salesRep: "Carlos Gutierrez" },
	},
	{
		text: "ashley's biggest deals",
		action: "run",
		filters: { salesRep: "Ashley Thompson" },
	},
	{
		text: "south region last week",
		action: "run",
		filters: { region: "South" },
	},
	{ text: "brian", action: "run", filters: { salesRep: "Brian Kowalski" } },
	{ text: "show all deals", action: "run", filters: {} },
];
