
import type { CurrencyCode } from "@multiply/shared";

export const CONFIDENCE_THRESHOLDS = {
  run: 0.9,            // at or above: run silently, show the ask
  flag: 0.7,           // at or above: run, then ask "Is that right?"
  candidateMin: 0.6,   // scores below this are not shown as options
  ambiguityMargin: 0.1,// top two candidates this close: always ask
  learnedBase: 0.85,   // starting trust of a learned rule (flag)
  retireAfterOverrides: 3, // overrides needed before a rule is retired
} as const;

export const DRIFT_RULES = {
  windowSize: 30,        // average over the region's last 30 deals, so
                         // one outlier can move it (all-time is too stable)
  minPriorDeals: 10,     // fewer deals: average is too noisy to judge
  minAverageChange: 0.15,// average must move at least 15%
  minRobustZ: 3,         // new deal must be a clear outlier (median/MAD)
  madScale: 1.4826,      // makes MAD comparable to a std dev
  cooldownMinutes: 10,   // max one alert per region per hour
} as const;
