import type { Content, Game, Size, WinRule } from './rules';

export type Level = 'easy' | 'normal';

export interface Settings extends Game {
  level: Level;
  content: Content;
  words: string;
}

export const WIN_LABEL: Record<WinRule, string> = {
  lines: '5 lines',
  row: 'A row',
  corners: 'Four corners',
  full: 'Full card',
};

const KEY = 'bingo-settings';
const SAMPLE_WORDS = [
  'Lion', 'Tiger', 'Camel', 'Horse', 'Eagle', 'Falcon', 'Rabbit', 'Turtle', 'Monkey', 'Zebra',
  'Giraffe', 'Elephant', 'Dolphin', 'Whale', 'Shark', 'Penguin', 'Parrot', 'Owl', 'Fox', 'Wolf',
  'Bear', 'Panda', 'Deer', 'Goat', 'Sheep', 'Cow', 'Cat', 'Dog', 'Duck', 'Frog',
].join('\n');

const oneOf = <T>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** Turns anything (saved data, form values) into valid settings. */
export function cleanSettings(raw: Partial<Record<keyof Settings, unknown>>): Settings {
  return {
    size: oneOf<Size>([3, 4, 5], Number(raw.size), 5),
    content: oneOf<Content>(['numbers', 'words'], raw.content, 'numbers'),
    win: oneOf<WinRule>(['lines', 'row', 'corners', 'full'], raw.win, 'lines'),
    level: oneOf<Level>(['easy', 'normal'], raw.level, 'normal'),
    words: typeof raw.words === 'string' ? raw.words : SAMPLE_WORDS,
  };
}

export function loadSettings(): Settings {
  try {
    return cleanSettings(JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {});
  } catch {
    return cleanSettings({});
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage can be blocked. The game still works, it just won't remember.
  }
}
