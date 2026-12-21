import type { CurrencyCode } from "@multiply/shared";

const MINOR_PER_MAJOR = 100; // all supported currencies have 2 decimals

// User input (19.99) to stored integer cents (1999).
export function toMinorUnits(amount: number): number {
  return Math.round(amount * MINOR_PER_MAJOR);
}

// Stored cents back to a decimal, for display only.
export function fromMinorUnits(amountMinor: number): number {
  return amountMinor / MINOR_PER_MAJOR;
}
