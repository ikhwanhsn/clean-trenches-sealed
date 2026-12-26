import { gapsText } from './gaps';
/** Texts of the market pages. */
export const marketText = {
  ...gapsText,
  "st.launched": "launched in the last {h} h",
  "st.graduated": "graduated",
  "st.volume": "traded",
  "st.grades": "Grades of the {n} new tokens with enough trades to judge",
  "pf.title": "Portfolio",
  "pf.lead": "Your Flap tokens, what they cost and what they are worth now.",
  "pf.empty": "No Flap trades by this wallet in our records.",
  "pf.open": "Not sold yet",
} as const satisfies Record<string, string>;
