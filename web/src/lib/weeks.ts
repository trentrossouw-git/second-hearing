const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Monday of week 1. */
const WEEK1 = new Date(2027, 0, 4);

export const weekNow = (): number => Math.floor((Date.now() - WEEK1.getTime()) / WEEK_MS) + 1;

export function weekDates(week: number): string {
  const day = (n: number) =>
    new Date(2027, 0, 4 + (week - 1) * 7 + n).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `${day(0)} to ${day(6)}`;
}

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const weekWord = (n: number): string => WORDS[n - 1] ?? String(n);
