import { formatUnits, parseUnits } from 'viem';

/**
 * Amounts people type. Half the world writes 1.000 for a thousand and the other half for one, so a number that can mean
 * both is refused, never guessed. Everything else is read the way it can only be meant: 0,1 and 0.1, 1.000.000 and 1,000.50.
 */
function read(text: string): { plain?: string; unclear?: [string, string] } {
  const s = text.trim();
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return {};
  const marks = s.replace(/\d/g, '');
  if (!marks) return { plain: s };
  const last = marks.at(-1)!;
  const cut = s.lastIndexOf(last);
  const [head, tail] = [s.slice(0, cut), s.slice(cut + 1)];
  if (marks.length === 1) {
    if (tail.length !== 3 || !/^[1-9]\d{0,2}$/.test(head)) return { plain: `${head || '0'}.${tail || '0'}` };
    const short = tail.replace(/0+$/, '');
    return { unclear: [head + tail, short ? `${head}.${short.length === 3 ? `${short}0` : short}` : head] };
  }
  const group = marks[0]!;
  const grouped = (x: string) => new RegExp(`^[1-9]\\d{0,2}(\\${group}\\d{3})+$`).test(x);
  if (last === group) return grouped(s) ? { plain: s.replaceAll(group, '') } : {};
  return grouped(head) ? { plain: `${head.replaceAll(group, '')}.${tail || '0'}` } : {};
}

/** The amount in the smallest unit, or null when it is not a number, has too many decimals or can mean two things. */
export function toUnits(text: string, decimals: number): bigint | null {
  const { plain } = read(text);
  return plain === undefined || (plain.split('.')[1]?.replace(/0+$/, '').length ?? 0) > decimals ? null : parseUnits(plain, decimals);
}

/** NaN when it is not a number or can mean two things. */
export const toNumber = (text: string): number => Number(read(text).plain ?? NaN);

/** The two numbers the text can mean, each written so that it is accepted. */
export const unclear = (text: string) => read(text).unclear;

/** An amount to put into a field: 1.234 becomes 1.2340, which has one meaning. */
export function fromUnits(value: bigint, decimals: number): string {
  const s = formatUnits(value, decimals);
  return unclear(s) ? `${s}0` : s;
}
