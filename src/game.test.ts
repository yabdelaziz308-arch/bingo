import { describe, expect, it } from 'vitest';
import { computerPick, overlooksBall } from './computer';
import {
  allLines, getProgress, getWinner, makePool, newCard, parseWords, putBack, shuffled, wordsNeeded,
  type Game, type Size, type WinRule,
} from './rules';
import { cleanSettings } from './settings';

const SIZES: Size[] = [3, 4, 5];
const RULES: WinRule[] = ['lines', 'row', 'corners', 'full'];
const count = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));
const called = (...items: number[]) => new Set(items.map(String));

describe('cards', () => {
  it('has rows, columns and two diagonals at every size', () => {
    for (const size of SIZES) {
      const keys = allLines(size).map((line) => [...line].sort((a, b) => a - b).join());
      expect(new Set(keys).size).toBe(size * 2 + 2);
    }
  });

  it('fills each card without repeats', () => {
    for (const size of SIZES) {
      const card = newCard(count(75), size);
      expect(new Set(card).size).toBe(size * size);
    }
  });

  it('shares one set of items when taking turns, and has spares with a caller', () => {
    const words = count(40);
    expect(makePool({ size: 3, win: 'lines' }, 'numbers', [])).toEqual(count(9));
    expect(makePool({ size: 3, win: 'lines' }, 'words', words)).toHaveLength(9);
    expect(makePool({ size: 5, win: 'full' }, 'numbers', [])).toHaveLength(75);
    expect(makePool({ size: 3, win: 'row' }, 'words', words)).toEqual(words);
  });

  it('cleans up a word list', () => {
    expect(parseWords(' Cat \n\ncat\nBig   dog\r\nقطة\n')).toEqual(['Cat', 'Big dog', 'قطة']);
    expect(wordsNeeded({ size: 3, win: 'row' })).toBe(9);
    expect(wordsNeeded({ size: 3, win: 'full' })).toBe(10);
  });
});

describe('winning', () => {
  const card = count(9); // 1 2 3 / 4 5 6 / 7 8 9
  const progress = (win: WinRule, ...items: number[]) => {
    const { done, needed } = getProgress(card, { size: 3, win }, called(...items));
    return [done, needed];
  };

  it('counts lines in any direction', () => {
    expect(progress('lines', 1, 2)).toEqual([0, 5]);
    expect(progress('lines', 1, 5, 9)).toEqual([1, 5]);
    expect(progress('lines', 1, 2, 3, 4, 7)).toEqual([2, 5]);
    expect(progress('lines', 1, 2, 3, 4, 5, 6, 7)).toEqual([4, 5]);
    expect(progress('lines', 1, 2, 3, 4, 5, 6, 7, 8)).toEqual([5, 5]);
  });

  it('counts a row only from side to side', () => {
    expect(progress('row', 1, 4, 7)).toEqual([1, 3]);
    expect(progress('row', 4, 5, 6)).toEqual([3, 3]);
  });

  it('counts corners and the full card', () => {
    expect(progress('corners', 1, 3, 5, 7)).toEqual([3, 4]);
    expect(progress('corners', 1, 3, 7, 9)).toEqual([4, 4]);
    expect(progress('full', 1, 2, 3, 4, 5, 6, 7, 8)).toEqual([8, 9]);
    expect(progress('full', 1, 2, 3, 4, 5, 6, 7, 8, 9)).toEqual([9, 9]);
  });

  it('names the winner', () => {
    const game: Game = { size: 3, win: 'row' };
    const other = [...card].reverse().map((n) => (n === '1' ? '20' : n));
    expect(getWinner(card, other, game, called(1, 2))).toBeNull();
    expect(getWinner(card, other, game, called(1, 2, 3))).toBe('you');
    expect(getWinner(other, card, game, called(1, 2, 3))).toBe('computer');
    expect(getWinner(card, other, game, called(4, 5, 6))).toBe('draw');
  });

  it('always ends, in every combination', () => {
    for (const size of SIZES) {
      for (const win of RULES) {
        const game = { size, win };
        const pool = makePool(game, 'words', count(wordsNeeded(game)));
        const you = newCard(pool, size);
        const computer = newCard(pool, size);
        const done = new Set<string>();
        for (const item of shuffled(pool)) {
          if (getWinner(you, computer, game, done)) break;
          done.add(item);
        }
        expect(getWinner(you, computer, game, done)).not.toBeNull();
      }
    }
  });
});

describe('missed balls', () => {
  it('go back in, but not as the very next ball', () => {
    for (let i = 0; i < 200; i++) {
      const queue = count(3);
      putBack(queue, 'missed');
      expect([...queue].sort()).toEqual(['1', '2', '3', 'missed']);
      expect(queue.at(-1)).toBe('3');
    }
    const empty: string[] = [];
    putBack(empty, 'missed');
    expect(empty).toEqual(['missed']);
  });
});

describe('computer', () => {
  it('completes a line that is one short', () => {
    expect(computerPick(count(25), 5, called(1, 2, 3, 4))).toBe('5');
    expect(computerPick(count(9), 3, called(1, 2))).toBe('3');
  });

  it('only calls items that are still free', () => {
    const card = newCard(count(16), 4);
    const done = new Set<string>();
    while (done.size < 16) {
      const item = computerPick(card, 4, done);
      expect(done.has(item)).toBe(false);
      done.add(item);
    }
  });
});

describe('easy mode', () => {
  const tries = Array.from({ length: 2000 });

  it('sometimes misses the best choice, but still calls a free item', () => {
    const picks = tries.map(() => computerPick(count(25), 5, called(1, 2, 3, 4), true));
    expect(picks).toContain('5');
    expect(new Set(picks).size).toBeGreaterThan(5);
    for (const taken of ['1', '2', '3', '4']) expect(picks).not.toContain(taken);
  });

  it('overlooks some balls, and none in normal mode', () => {
    const missed = tries.filter(() => overlooksBall(true)).length;
    expect(missed).toBeGreaterThan(0);
    expect(missed).toBeLessThan(tries.length);
    expect(tries.some(() => overlooksBall(false))).toBe(false);
  });
});

describe('settings', () => {
  it('replaces anything invalid with the defaults', () => {
    const defaults = cleanSettings({});
    expect(defaults).toMatchObject({ size: 5, content: 'numbers', win: 'lines', level: 'normal' });
    expect(cleanSettings({ size: 9, content: 'x', win: null, words: 4, level: 'x' })).toEqual(defaults);
    expect(cleanSettings({ size: '3', win: 'full' })).toMatchObject({ size: 3, win: 'full' });
  });
});
