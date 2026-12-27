import { getProgress, type Card, type Game, type WinRule } from './rules';

export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

/** One font size step for all cards, so that the longest item fits in a cell. */
export function textSize(items: string[]): string {
  const longestWord = Math.max(...items.flatMap((item) => item.split(' ')).map((word) => word.length));
  const longestItem = Math.max(...items.map((item) => item.length));
  if (longestWord <= 2) return 'number';
  if (longestWord <= 5 && longestItem <= 10) return 'large';
  if (longestWord <= 8 && longestItem <= 18) return 'medium';
  return longestWord <= 12 && longestItem <= 30 ? 'small' : 'tiny';
}

const STRIP_LABEL: Record<Exclude<WinRule, 'lines'>, string> = {
  row: 'Best row',
  corners: 'Corners',
  full: 'Squares',
};

export interface BoardState {
  game: Game;
  card: Card;
  /** The font size step from textSize(). */
  text: string;
  called?: ReadonlySet<string>;
  last?: string | null;
  picked?: number | null;
  /** Shows the back of the card instead of its squares. */
  faceDown?: boolean;
  /** Shows progress along the top of the card. */
  strip?: boolean;
  isDisabled?: (item: string) => boolean;
}

function buildStrip(win: WinRule, done: number, needed: number): HTMLElement {
  const strip = make('div', 'strip');
  if (win === 'lines') {
    strip.setAttribute('role', 'img');
    strip.setAttribute('aria-label', `${done} of ${needed} lines complete`);
    [...'BINGO'].forEach((letter, i) => strip.append(make('span', i < done ? 'letter hit' : 'letter', letter)));
  } else {
    strip.append(make('span', '', STRIP_LABEL[win]), make('span', '', `${done} of ${needed}`));
  }
  return strip;
}

/** A card made of buttons when onTap is given, otherwise a plain picture of one. */
export class Board {
  readonly el = make('div', 'sheet');
  private readonly grid = make('div', 'grid');
  private cells: HTMLElement[] = [];
  private stripKey = '';

  constructor(private readonly onTap?: (position: number) => void) {
    this.el.append(this.grid);
  }

  update(state: BoardState): void {
    const { game, card, called = new Set<string>(), faceDown = false } = state;
    if (this.cells.length !== card.length) this.buildCells(card.length);
    this.el.style.setProperty('--n', String(game.size));
    this.el.dataset.text = state.text;
    this.el.classList.toggle('face-down', faceDown);

    const { done, needed, finished } = getProgress(card, game, called);
    if (state.strip) {
      const key = [game.win, done, needed].join();
      if (key !== this.stripKey) {
        this.el.querySelector('.strip')?.remove();
        this.el.prepend(buildStrip(game.win, done, needed));
        this.stripKey = key;
      }
    }

    this.cells.forEach((el, i) => {
      const item = card[i];
      const marked = !faceDown && called.has(item);
      el.textContent = faceDown ? '' : item;
      el.classList.toggle('marked', marked);
      el.classList.toggle('finished', marked && finished.has(i));
      el.classList.toggle('last', marked && item === state.last);
      el.classList.toggle('picked', state.picked === i);
      if (el instanceof HTMLButtonElement) {
        el.disabled = state.isDisabled?.(item) ?? false;
        el.setAttribute('aria-label', marked ? `${item}, called` : item);
      }
    });
  }

  private buildCells(count: number): void {
    this.cells = Array.from({ length: count }, (_, i) => {
      const el = make(this.onTap ? 'button' : 'div', 'cell');
      el.dir = 'auto';
      // Every stamp lands a little differently, like a real bingo marker.
      el.style.setProperty('--turn', `${(i * 137) % 360}deg`);
      el.style.setProperty('--dx', `${((i * 7) % 5) - 2}%`);
      el.style.setProperty('--dy', `${((i * 11) % 5) - 2}%`);
      if (this.onTap) el.addEventListener('click', () => this.onTap?.(i));
      return el;
    });
    this.grid.replaceChildren(...this.cells);
  }
}
