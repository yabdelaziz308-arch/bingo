import { allLines, type Card, type Size } from './rules';

/** How often the easy computer chooses without thinking, in the 5 lines game. */
const EASY_CARELESS = 0.5;
/** How often the easy computer overlooks a drawn ball that is on its card. */
const EASY_OVERLOOK = 0.25;

export function overlooksBall(easy: boolean): boolean {
  return easy && Math.random() < EASY_OVERLOOK;
}

/** Picks an item using only the computer's own card, preferring lines that are nearly full. */
export function computerPick(card: Card, size: Size, called: ReadonlySet<string>, easy = false): string {
  if (easy && Math.random() < EASY_CARELESS) {
    const free = card.filter((item) => !called.has(item));
    return free[Math.floor(Math.random() * free.length)];
  }
  const lines = allLines(size);
  let best: string[] = [];
  let bestScore = -1;
  card.forEach((item, i) => {
    if (called.has(item)) return;
    let score = 0;
    for (const line of lines) {
      if (line.includes(i)) score += 4 ** line.filter((k) => called.has(card[k])).length;
    }
    if (score > bestScore) {
      bestScore = score;
      best = [item];
    } else if (score === bestScore) {
      best.push(item);
    }
  });
  return best[Math.floor(Math.random() * best.length)];
}
