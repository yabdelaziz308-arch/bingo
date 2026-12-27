import { allLines, type Card, type Size } from './rules';

/** Picks an item using only the computer's own card, preferring lines that are nearly full. */
export function computerPick(card: Card, size: Size, called: ReadonlySet<string>): string {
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
