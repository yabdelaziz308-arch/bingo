export type Card = string[];
export type Winner = 'you' | 'computer' | 'draw';
export type Size = 3 | 4 | 5;
export type Content = 'numbers' | 'words';
/** lines: 5 full lines, taking turns. The other rules use a random caller. */
export type WinRule = 'lines' | 'row' | 'corners' | 'full';

export interface Game {
  size: Size;
  win: WinRule;
}

export interface Progress {
  done: number;
  needed: number;
  /** Cell positions that belong to a finished line, row, set of corners or card. */
  finished: Set<number>;
}

type Called = ReadonlySet<string>;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function rows(size: Size): number[][] {
  return range(size).map((r) => range(size).map((c) => r * size + c));
}

/** Every row, column and diagonal. */
export function allLines(size: Size): number[][] {
  return [
    ...rows(size),
    ...range(size).map((c) => range(size).map((r) => r * size + c)),
    range(size).map((i) => i * (size + 1)),
    range(size).map((i) => (i + 1) * (size - 1)),
  ];
}

export function corners(size: Size): number[] {
  return [0, size - 1, size * (size - 1), size * size - 1];
}

/** Swaps two cells of a card in place. */
export function swap<T>(card: T[], a: number, b: number): void {
  [card[a], card[b]] = [card[b], card[a]];
}

export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) swap(copy, i, Math.floor(Math.random() * (i + 1)));
  return copy;
}

/** Puts a missed ball back in to come up again later. Balls are drawn from the end. */
export function putBack(queue: string[], item: string): void {
  // Never straight back on top, unless it is the only ball left.
  queue.splice(Math.floor(Math.random() * queue.length), 0, item);
}

/** One word per line, without blanks or repeats. */
export function parseWords(text: string): string[] {
  const words = new Map<string, string>();
  for (const line of text.split('\n')) {
    const word = line.trim().replace(/\s+/g, ' ');
    const key = word.toLowerCase();
    if (word && !words.has(key)) words.set(key, word);
  }
  return [...words.values()];
}

/** A full card needs a spare word, or every card would finish at the same moment. */
export function wordsNeeded({ size, win }: Game): number {
  return size * size + (win === 'full' ? 1 : 0);
}

/**
 * Everything that can be called in one game. When players take turns, both cards
 * hold the same items; with a caller there are more items than cells.
 */
export function makePool({ size, win }: Game, content: Content, words: string[]): string[] {
  const cells = size * size;
  if (content === 'words') return win === 'lines' ? shuffled(words).slice(0, cells) : words;
  return range(win === 'lines' ? cells : cells * 3).map((i) => String(i + 1));
}

export function newCard(pool: readonly string[], size: Size): Card {
  return shuffled(pool).slice(0, size * size);
}

export function getProgress(card: Card, { size, win }: Game, called: Called): Progress {
  const marked = (cells: number[]) => cells.filter((i) => called.has(card[i])).length;
  const full = (groups: number[][]) => groups.filter((cells) => marked(cells) === cells.length);

  if (win === 'lines') {
    const lines = full(allLines(size));
    return { done: Math.min(lines.length, 5), needed: 5, finished: new Set(lines.flat()) };
  }
  const groups = win === 'row' ? rows(size) : win === 'corners' ? [corners(size)] : [range(size * size)];
  return {
    done: Math.max(...groups.map(marked)),
    needed: groups[0].length,
    finished: new Set(full(groups).flat()),
  };
}

/** Who has won, or null while the game is still going. */
export function getWinner(you: Card, computer: Card, game: Game, called: Called): Winner | null {
  const wins = (card: Card) => {
    const { done, needed } = getProgress(card, game, called);
    return done >= needed;
  };
  if (wins(you)) return wins(computer) ? 'draw' : 'you';
  return wins(computer) ? 'computer' : null;
}
