import { describe, expect, it } from 'vitest';
import { isUsedUp, readGuess } from '../src/lookup/describe';

const answer = { title: 'Un sospiro', composer: 'Liszt', year: '1849', era: 'Romantic', performer: 'André Watts', lead: 'Piano', instruments: '' };
const guess = { title: 'Un sospiro', composer: 'Liszt', year: '1849', era: 'Romantic', recording: 'André Watts', lead: 'Piano', inst: '' };

describe('reading the model’s answer', () => {
  it('takes the JSON, whatever is around it', () => {
    expect(readGuess(JSON.stringify(answer))).toEqual(guess);
    expect(readGuess(`Here you go:\n\`\`\`json\n${JSON.stringify(answer, null, 2)}\n\`\`\``)).toEqual(guess);
  });

  it('leaves a field empty when it makes no sense', () => {
    expect(readGuess(JSON.stringify({ ...answer, year: 1849, era: 'Jazz', lead: ['Piano'], performer: undefined }))).toEqual({
      ...guess,
      era: '',
      lead: '',
      recording: '',
    });
    expect(readGuess(JSON.stringify({ ...answer, title: 'x'.repeat(201) }))?.title).toBe('');
  });

  it('says so when there is nothing to use', () => {
    for (const text of ['', 'I don’t know.', '{"title": "Un sos', '{"title":"","composer":""}', '[]']) expect(readGuess(text)).toBeNull();
  });

  it('knows when the daily allowance has run out', () => {
    expect(isUsedUp(new Error('3036: You have used up your daily free allocation of 10,000 neurons.'))).toBe(true);
    expect(isUsedUp(new Error('3040: Capacity temporarily exceeded, please try again.'))).toBe(false);
  });
});
