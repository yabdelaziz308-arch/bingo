import { make } from './board';
import { allLines, corners, rows, type Content, type Size, type WinRule } from './rules';
import { WIN_LABEL, type Level, type Settings } from './settings';

interface Option {
  value: string;
  label: string;
  note?: string;
  picture: HTMLElement;
}

/** A tiny card with some squares filled in. */
function miniCard(size: Size, filled: number[] = []): HTMLElement {
  const el = make('span', 'mini');
  el.style.setProperty('--n', String(size));
  for (let i = 0; i < size * size; i++) el.append(make('i', filled.includes(i) ? 'on' : ''));
  return el;
}

function winPicture(win: WinRule, size: Size): HTMLElement {
  const lines = allLines(size);
  const filled: Record<WinRule, number[]> = {
    lines: [lines[0], lines[size - 1], lines[size], lines[size * 2 - 1], lines[size * 2]].flat(),
    row: rows(size)[Math.floor(size / 2)],
    corners: corners(size),
    full: rows(size).flat(),
  };
  return miniCard(size, filled[win]);
}

function samples(...items: string[]): HTMLElement {
  const el = make('span', 'samples');
  el.append(...items.map((item) => make('b', '', item)));
  return el;
}

function fill(root: HTMLElement, name: string, options: Option[], selected: string, onPick: (value: string) => void): void {
  root.replaceChildren(
    ...options.map(({ value, label, note, picture }) => {
      const tile = make('label', 'tile');
      const input = make('input');
      input.type = 'radio';
      input.name = name;
      input.value = value;
      input.checked = value === selected;
      input.addEventListener('change', () => onPick(value));
      const text = make('span', 'tile-text', label);
      if (note) text.append(make('small', '', note));
      picture.setAttribute('aria-hidden', 'true');
      tile.append(input, picture, text);
      return tile;
    }),
  );
}

export function fillTiles(
  roots: { win: HTMLElement; size: HTMLElement; content: HTMLElement; level: HTMLElement },
  settings: Settings,
  onPick: (change: Partial<Settings>) => void,
): void {
  const wins: WinRule[] = ['lines', 'row', 'corners', 'full'];
  const sizes: Size[] = [3, 4, 5];
  fill(
    roots.win,
    'win',
    wins.map((win) => ({
      value: win,
      label: WIN_LABEL[win],
      note: win === 'lines' ? 'Take turns calling' : 'Find each ball and tap it',
      picture: winPicture(win, settings.size),
    })),
    settings.win,
    (value) => onPick({ win: value as WinRule }),
  );
  fill(
    roots.size,
    'size',
    sizes.map((size) => ({ value: String(size), label: `${size} × ${size}`, picture: miniCard(size) })),
    String(settings.size),
    (value) => onPick({ size: Number(value) as Size }),
  );
  fill(
    roots.content,
    'content',
    [
      { value: 'numbers', label: 'Numbers', picture: samples('7', '24') },
      { value: 'words', label: 'My words', picture: samples('Cat', 'قطة') },
    ],
    settings.content,
    (value) => onPick({ content: value as Content }),
  );
  const lines = settings.win === 'lines';
  fill(
    roots.level,
    'level',
    [
      {
        value: 'easy',
        label: 'Easy',
        note: lines ? 'The computer makes careless choices' : '8 seconds for each ball, and the computer misses some',
        picture: miniCard(3, [1, 6]),
      },
      {
        value: 'normal',
        label: 'Normal',
        note: lines ? 'The computer always tries to win' : '5 seconds for each ball, and the computer misses nothing',
        picture: miniCard(3, [0, 1, 2, 4, 6, 8]),
      },
    ],
    settings.level,
    (value) => onPick({ level: value as Level }),
  );
}
