/** What the pages say when trades are missing from our records. */
export const gapsText = {
  "gap.day": "24-hour figures are incomplete",
  "gap.older": "Some older trades are not counted",
  "gap.loading": "Still loading: trades from {from} to {to}.",
  "gap.missing": "Not available: trades from {from} to {to}.",
  "gap.pools": "Still loading: PancakeSwap trades of {n} graduated tokens.",
  "kept.note": "This server has little storage. Tokens last traded before {d} may be missing here. They come back when someone trades them, without their history or Fair Score.",
  "cr.dropped": "{n} older launches count in these totals but are no longer listed.",
  "gap.dayBody": "Volume and trader counts marked ≥ are at least that high. Totals, holders and Fair Scores can be off too.",
  "gap.olderBody": "Totals, holders and Fair Scores that include this time can be off.",
} as const;
