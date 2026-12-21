/**
 * Money: amounts are stored as integer cents, never floats, so totals add up
 * exactly. This is the only file that converts between dollars and cents.
 * Scope is USD only; multi-currency would add a rate table here.
 */
const MINOR_PER_MAJOR = 100; // USD has 2 decimals

// User input (19.99) to stored integer cents (1999).
export function toMinorUnits(amount: number): number {
	return Math.round(amount * MINOR_PER_MAJOR);
}

// Stored cents back to a decimal, for display only.
export function fromMinorUnits(amountMinor: number): number {
	return amountMinor / MINOR_PER_MAJOR;
}
