import type { Era } from './types';

/** The stage light for each era, from candles to electric. */
export const LIGHT: Record<Era, string> = {
  Renaissance: '#d9822b',
  Baroque: '#f0b23e',
  Classical: '#f1e2bd',
  Romantic: '#d8324a',
  Impressionist: '#7d8fe0',
  '20th century on': '#3fb8b0',
};

export const lightFor = (era: Era | ''): string => (era ? LIGHT[era] : '#c98a5a');
