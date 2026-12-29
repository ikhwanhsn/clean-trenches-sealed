import { gapsText } from './gaps';
/** Texts of the market pages. */
export const marketText = {
  ...gapsText,
} as const satisfies Record<string, string>;
