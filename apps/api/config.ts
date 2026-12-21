
export const CONFIDENCE_THRESHOLDS = {
  run: 0.9,            // at or above: run silently, show the ask
  flag: 0.7,           // at or above: run, then ask "Is that right?"
  candidateMin: 0.6,   // scores below this are not shown as options
  ambiguityMargin: 0.1,// top two candidates this close: always ask
  ambiguousScore: 0.5, // near-tied candidates: forced below flag, so we ask
  learnedBase: 0.85,   // starting trust of a learned rule (flag)
  retireAfterOverrides: 3, // overrides needed before a rule is retired
  trustPerConfirm: 0.05,  // one confirm: 0.85 -> 0.90, rule runs silently
  trustPerOverride: 0.15, // one override drops it to ask range fast
} as const;

export const DRIFT_RULES = {
  windowSize: 10,        // average over the region's last 30 deals, so
                         // one outlier can move it (all-time is too stable)
  minPriorDeals: 10,     // fewer deals: average is too noisy to judge
  minAverageChange: 0.10,// average must move at least 15%
  minRobustZ: 2.5,         // new deal must be a clear outlier (median/MAD)
  madScale: 1.4826,      // makes MAD comparable to a std dev
  cooldownMinutes: 2,   // max one alert per region per hour
} as const;


export const MATCH_SCORES = {
  exact: 1,         // "john smith" = "John Smith": run
  token: 0.9,       // "sarah" is a whole word of "Sarah Lee": run if unique
  contains: 0.85,   // "west coast" contains "West": flag
  prefix: 0.75,     // "westf" starts "Westfield Corp": flag
  fuzzyWeight: 0.8, // typo similarity is scaled down, never reaches run
} as const;