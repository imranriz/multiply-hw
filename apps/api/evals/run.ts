/**
 * Eval CLI: runs labeled queries through parse (LLM), resolve and confidence (code)
 * and reports pass rate, so README accuracy numbers are measured, not claimed.
 * Usage: pnpm --filter @multiply/api eval [--only "text"] [--json]
 */
import { parseArgs } from "node:util";
import { decideAction } from "../agent/confidence";
import { parseMessage } from "../agent/parse";
import { type KnownValues, loadKnownValues, resolveMentions } from "../agent/resolve";
import { seedDatabase } from "../db/seed";
import { EVAL_CASES, type EvalCase } from "./queries";

const { values: args } = parseArgs({
	options: {
		only: { type: "string" },
		json: { type: "boolean", default: false },
	},
});

const describe = (filters: Record<string, string>) =>
	Object.entries(filters)
		.sort()
		.map(([k, v]) => `${k}=${v}`)
		.join(", ") || "none";

async function runCase(c: EvalCase, known: KnownValues) {
	const parsed = await parseMessage(c.text, {
		previousSummary: null,
		termRules: [],
	});
	const filters = resolveMentions(parsed.intent?.mentions ?? [], known);
	const action = decideAction(filters);
	const got: Record<string, string> = {};
	if (action !== "ask") for (const f of filters) if (f.value) got[f.field] = f.value;
	const expected = describe(c.filters as Record<string, string>);
	return {
		text: c.text,
		expectedAction: c.action,
		action,
		expected,
		got: describe(got),
		pass: action === c.action && expected === describe(got),
	};
}

await seedDatabase();
const known = loadKnownValues();
const cases = EVAL_CASES.filter((c) => !args.only || c.text.includes(args.only));
const results = [];
for (const c of cases) results.push(await runCase(c, known)); // sequential: gentle on rate limits

if (args.json) console.log(JSON.stringify(results, null, 2));
else
	for (const r of results) {
		console.log(
			`${r.pass ? "PASS" : "FAIL"}  ${r.text.padEnd(32)} ${r.expectedAction}/${r.action}` +
				(r.pass ? "" : `   want ${r.expected} | got ${r.got}`),
		);
	}
const passed = results.filter((r) => r.pass).length;
console.log(`\n${passed}/${results.length} passed`);
process.exitCode = passed === results.length ? 0 : 1;
