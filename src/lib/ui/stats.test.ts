import { describe, it, expect } from 'vitest';
import { countWords, readingTime } from './stats';

describe('countWords', () => {
  it('counts whitespace-separated tokens', () => {
    expect(countWords('one two three')).toBe(3);
    expect(countWords('')).toBe(0);
  });
  it('ignores blank lines', () => {
    expect(countWords('a\n\n\nb')).toBe(2);
  });
  it('counts whitespace-only input as zero words', () => {
    expect(countWords('   \n\t  ')).toBe(0);
  });
});

describe('readingTime', () => {
  it('reports under a minute for short text', () => {
    expect(readingTime('hello world')).toBe('< 1 min');
  });
  it('reports minutes for longer text at 200 wpm', () => {
    const text = Array.from({ length: 400 }, (_, i) => `word${i}`).join(' ');
    expect(readingTime(text)).toBe('2 min');
  });
  it('reports < 1 min at exactly 200 words', () => {
    const text = Array.from({ length: 200 }, (_, i) => `w${i}`).join(' ');
    expect(readingTime(text)).toBe('< 1 min');
  });
  it('reports 2 min at 201 words', () => {
    const text = Array.from({ length: 201 }, (_, i) => `w${i}`).join(' ');
    expect(readingTime(text)).toBe('2 min');
  });
});
