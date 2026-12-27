import { Board, make, textSize } from './board';
import { newCard, shuffled } from './rules';
import { WIN_LABEL, type Settings } from './settings';

const CARDS_PER_PAGE = 4;

function printCard(settings: Settings, pool: string[]): HTMLElement {
  const holder = make('div', 'print-card');
  const board = new Board();
  board.update({ game: settings, card: newCard(pool, settings.size), text: textSize(pool) });
  holder.append(make('p', 'print-name', 'Name'), board.el, make('p', 'print-win', `To win: ${WIN_LABEL[settings.win]}`));
  return holder;
}

/** Shows what the first page looks like. */
export function buildPreview(root: HTMLElement, settings: Settings, pool: string[], count: number): void {
  const cards = Array.from({ length: Math.min(count, CARDS_PER_PAGE) }, () => printCard(settings, pool));
  root.replaceChildren(...cards);
}

/** Fills the print area: pages of cards, then a call list in random order. */
export function buildPrint(root: HTMLElement, settings: Settings, pool: string[], count: number): void {
  root.replaceChildren();
  for (let first = 0; first < count; first += CARDS_PER_PAGE) {
    const page = make('div', 'print-page');
    for (let n = first; n < Math.min(first + CARDS_PER_PAGE, count); n++) page.append(printCard(settings, pool));
    root.append(page);
  }
  const list = make('ol', 'print-calls');
  for (const item of shuffled(pool)) {
    const line = make('li', '', item);
    line.dir = 'auto';
    list.append(line);
  }
  root.append(
    make('h2', '', 'Call list'),
    make('p', '', `Read from the top and tick off each one. To win: ${WIN_LABEL[settings.win]}.`),
    list,
  );
}
